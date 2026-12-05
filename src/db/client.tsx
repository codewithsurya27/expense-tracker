import React, { useEffect, useState } from 'react';
import { View, ActivityIndicator, Text, StyleSheet, Platform, Pressable } from 'react-native';
import { openDatabaseAsync, openDatabaseSync, SQLiteDatabase } from 'expo-sqlite';
import { drizzle as drizzleExpo } from 'drizzle-orm/expo-sqlite';
import { drizzle as drizzleProxy } from 'drizzle-orm/sqlite-proxy';
import * as schema from './schema';
import { seedCategoriesIfEmpty } from './seed';

let _expoDb: SQLiteDatabase | null = null;
let _expoDbPromise: Promise<SQLiteDatabase> | null = null;
let _initPromise: Promise<void> | null = null;
let _db: ReturnType<typeof drizzleExpo<typeof schema>> | ReturnType<typeof drizzleProxy<typeof schema>> | null = null;
let _unloadRegistered = false;
let _dbName = 'expense_tracker.db';

/**
 * Switches to a different database file (one per account). Closes the previous connection.
 */
export function setActiveDbName(name: string): void {
  if (name === _dbName) return;
  _dbName = name;
  const old = _expoDb;
  _expoDb = null;
  _expoDbPromise = null;
  _initPromise = null;
  _db = null;
  if (old) {
    old.closeAsync().catch(() => {});
  }
}

function isAccessHandleLockError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return (
    msg.includes('createSyncAccessHandle') ||
    msg.includes('Access Handle') ||
    msg.includes('NoModificationAllowedError') ||
    msg.includes('sqlite3_open_v2')
  );
}

function registerWebUnloadCleanup(): void {
  if (Platform.OS !== 'web' || _unloadRegistered || typeof window === 'undefined') {
    return;
  }
  _unloadRegistered = true;
  const closeOnUnload = () => {
    const dbToClose = _expoDb;
    _expoDb = null;
    _expoDbPromise = null;
    if (dbToClose) {
      dbToClose.closeAsync().catch(() => {});
    }
  };
  window.addEventListener('pagehide', closeOnUnload);
  window.addEventListener('beforeunload', closeOnUnload);
}

export function getExpoDb(): SQLiteDatabase {
  if (!_expoDb) {
    _expoDb = openDatabaseSync(_dbName);
  }
  return _expoDb;
}

export async function getExpoDbAsync(): Promise<SQLiteDatabase> {
  if (_expoDb) {
    return _expoDb;
  }
  if (!_expoDbPromise) {
    _expoDbPromise = (async () => {
      registerWebUnloadCleanup();
      try {
        const database = await openDatabaseAsync(_dbName);
        _expoDb = database;
        return database;
      } catch (err) {
        // On web refresh, the previous page's worker may still be releasing its OPFS handle.
        if (Platform.OS === 'web' && isAccessHandleLockError(err)) {
          // The previous connection can take a moment to release the file; retry a few times.
          let lastErr: unknown = err;
          for (let attempt = 1; attempt <= 4; attempt++) {
            await new Promise((resolve) => setTimeout(resolve, 500 * attempt));
            try {
              const database = await openDatabaseAsync(_dbName);
              _expoDb = database;
              return database;
            } catch (retryErr) {
              lastErr = retryErr;
              if (!isAccessHandleLockError(retryErr)) break;
            }
          }
          throw lastErr;
        }
        throw err;
      }
    })().catch((err) => {
      _expoDbPromise = null;
      throw err;
    });
  }
  return _expoDbPromise;
}

function createDrizzleInstance(currentDb: SQLiteDatabase) {
  if (Platform.OS === 'web') {
    // Use sqlite-proxy with async expo-sqlite calls on web so queries never require
    // SharedArrayBuffer (COOP/COEP) or block the main thread.
    return drizzleProxy(
      async (sql, params, method) => {
        const database = await getExpoDbAsync();
        const safeParams = params.map((p) => (p === undefined ? null : p)) as any[];
        const stmt = await database.prepareAsync(sql);
        try {
          if (method === 'run') {
            await stmt.executeAsync(safeParams);
            return { rows: [] };
          }
          const result = await stmt.executeForRawResultAsync(safeParams);
          if (method === 'get') {
            const first = await result.getFirstAsync();
            return { rows: (first ?? undefined) as any };
          }
          const rows = await result.getAllAsync();
          return { rows: rows as any[] };
        } finally {
          await stmt.finalizeAsync();
        }
      },
      { schema }
    );
  }
  return drizzleExpo(currentDb, { schema });
}

export const expoDb = new Proxy({} as SQLiteDatabase, {
  get(_target, prop) {
    const instance = getExpoDb();
    const val = (instance as any)[prop];
    return typeof val === 'function' ? val.bind(instance) : val;
  },
});

export const db = new Proxy({} as ReturnType<typeof drizzleExpo<typeof schema>>, {
  get(_target, prop) {
    if (!_db) {
      if (Platform.OS === 'web') {
        _db = createDrizzleInstance(null as unknown as SQLiteDatabase);
      } else {
        _db = drizzleExpo(getExpoDb(), { schema });
      }
    }
    const val = (_db as any)[prop];
    return typeof val === 'function' ? val.bind(_db) : val;
  },
});

/**
 * Creates required tables directly to guarantee offline instant startup
 * even before external CLI migrations are executed.
 */
async function initializeSchema(): Promise<void> {
  if (_initPromise) {
    return _initPromise;
  }

  _initPromise = (async () => {
    // Use openDatabaseAsync so the SQLite web worker finishes loading on web
    const currentDb = await getExpoDbAsync();
    _db = createDrizzleInstance(currentDb);

    const walPragma = Platform.OS === 'web' ? '' : 'PRAGMA journal_mode = WAL;\n';

    // Execute table definitions
    await currentDb.execAsync(`
      ${walPragma}PRAGMA foreign_keys = ON;

      CREATE TABLE IF NOT EXISTS categories (
        id TEXT PRIMARY KEY NOT NULL,
        name TEXT NOT NULL,
        icon TEXT NOT NULL,
        color TEXT NOT NULL,
        type TEXT NOT NULL DEFAULT 'expense',
        sort_order INTEGER NOT NULL DEFAULT 0,
        is_archived INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS expenses (
        id TEXT PRIMARY KEY NOT NULL,
        amount_minor INTEGER NOT NULL,
        currency TEXT NOT NULL DEFAULT 'INR',
        category_id TEXT NOT NULL REFERENCES categories(id),
        note TEXT DEFAULT '',
        local_date TEXT NOT NULL,
        occurred_at TEXT NOT NULL,
        payment_method TEXT NOT NULL DEFAULT 'cash',
        recurring_id TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        deleted_at TEXT
      );

      CREATE INDEX IF NOT EXISTS idx_expenses_local_date ON expenses(local_date);
      CREATE INDEX IF NOT EXISTS idx_expenses_category_local_date ON expenses(category_id, local_date);

      CREATE TABLE IF NOT EXISTS budgets (
        id TEXT PRIMARY KEY NOT NULL,
        category_id TEXT REFERENCES categories(id),
        period TEXT NOT NULL DEFAULT 'monthly',
        amount_minor INTEGER NOT NULL,
        currency TEXT NOT NULL DEFAULT 'INR',
        start_month TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS recurring_rules (
        id TEXT PRIMARY KEY NOT NULL,
        amount_minor INTEGER NOT NULL,
        currency TEXT NOT NULL DEFAULT 'INR',
        category_id TEXT NOT NULL REFERENCES categories(id),
        note TEXT DEFAULT '',
        payment_method TEXT NOT NULL DEFAULT 'cash',
        frequency TEXT NOT NULL,
        next_run_date TEXT NOT NULL,
        end_date TEXT,
        is_active INTEGER NOT NULL DEFAULT 1
      );

      CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY NOT NULL,
        value TEXT NOT NULL
      );
    `);

    await seedCategoriesIfEmpty();
  })().catch((err) => {
    _initPromise = null;
    throw err;
  });

  return _initPromise;
}

interface DatabaseProviderProps {
  children: React.ReactNode;
  dbName: string;
}

export function DatabaseProvider({ children, dbName }: DatabaseProviderProps) {
  const [isReady, setIsReady] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let mounted = true;
    setError(null);
    setActiveDbName(dbName);
    initializeSchema()
      .then(() => {
        if (mounted) setIsReady(true);
      })
      .catch((err) => {
        console.error('Database initialization error:', err);
        if (mounted) setError(err instanceof Error ? err : new Error(String(err)));
      });
    return () => {
      mounted = false;
    };
  }, [attempt, dbName]);

  if (error) {
    const isTabLock = isAccessHandleLockError(error);
    return (
      <View style={styles.center}>
        <Text style={styles.errorText}>Database Initialization Failed</Text>
        <Text style={styles.errorSub}>
          {isTabLock
            ? 'The database is currently open in another browser tab. Close any other tab running this app and tap Retry.'
            : error.message}
        </Text>
        <Pressable style={styles.retryButton} onPress={() => setAttempt((a) => a + 1)}>
          <Text style={styles.retryText}>Retry</Text>
        </Pressable>
      </View>
    );
  }

  if (!isReady) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#6366F1" />
        <Text style={styles.loadingText}>Preparing expense database...</Text>
      </View>
    );
  }

  return <>{children}</>;
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F9FAFB',
    padding: 24,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: '#6B7280',
    fontWeight: '500',
  },
  errorText: {
    fontSize: 18,
    color: '#EF4444',
    fontWeight: '700',
  },
  errorSub: {
    marginTop: 8,
    fontSize: 14,
    color: '#6B7280',
    textAlign: 'center',
    maxWidth: 420,
  },
  retryButton: {
    marginTop: 16,
    paddingHorizontal: 20,
    paddingVertical: 10,
    backgroundColor: '#6366F1',
    borderRadius: 8,
  },
  retryText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
});
