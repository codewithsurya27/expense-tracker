import React, { useEffect, useState } from 'react';
import { View, ActivityIndicator, Text, StyleSheet, Platform, Pressable } from 'react-native';
import { openDatabaseAsync, openDatabaseSync, SQLiteDatabase } from 'expo-sqlite';
import { drizzle as drizzleExpo } from 'drizzle-orm/expo-sqlite';
import { drizzle as drizzleProxy } from 'drizzle-orm/sqlite-proxy';
import * as schema from './schema';
import { seedCategoriesIfEmpty } from './seed';
import { openWebDb, WebDb } from './webStore';
import { prepareDatabase } from './syncSetup';

const SCHEMA_SQL = `
PRAGMA foreign_keys = ON;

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
`;

type AppDrizzle = ReturnType<typeof drizzleExpo<typeof schema>>;

let _dbName = 'expense_tracker.db';
let _native: SQLiteDatabase | null = null;
let _nativePromise: Promise<SQLiteDatabase> | null = null;
let _web: WebDb | null = null;
let _webPromise: Promise<WebDb> | null = null;
let _initPromise: Promise<void> | null = null;
let _drizzle: AppDrizzle | null = null;

/** Switches to a different database (one per account). Closes the previous one. */
export function setActiveDbName(name: string): void {
  if (name === _dbName) return;
  _dbName = name;
  if (_native) _native.closeAsync().catch(() => {});
  if (_web) _web.closeAsync().catch(() => {});
  _native = null;
  _nativePromise = null;
  _web = null;
  _webPromise = null;
  _initPromise = null;
  _drizzle = null;
}

export function getExpoDb(): SQLiteDatabase {
  if (!_native) _native = openDatabaseSync(_dbName);
  return _native;
}

async function getNativeAsync(): Promise<SQLiteDatabase> {
  if (_native) return _native;
  if (!_nativePromise) {
    _nativePromise = openDatabaseAsync(_dbName)
      .then((d) => {
        _native = d;
        return d;
      })
      .catch((err) => {
        _nativePromise = null;
        throw err;
      });
  }
  return _nativePromise;
}

async function getWebDb(): Promise<WebDb> {
  if (_web) return _web;
  if (!_webPromise) {
    _webPromise = openWebDb(_dbName)
      .then((d) => {
        _web = d;
        return d;
      })
      .catch((err) => {
        _webPromise = null;
        throw err;
      });
  }
  return _webPromise;
}

function createDrizzle(): AppDrizzle {
  if (Platform.OS === 'web') {
    return drizzleProxy(
      async (sqlText, params, method) => {
        const database = await getWebDb();
        const values = params.map((v) => (v === undefined ? null : v));
        if (method === 'run') {
          await database.runAsync(sqlText, values);
          return { rows: [] };
        }
        const rows = await database.rawAllAsync(sqlText, values);
        if (method === 'get') return { rows: (rows[0] ?? undefined) as any };
        return { rows: rows as any };
      },
      { schema }
    ) as unknown as AppDrizzle;
  }
  return drizzleExpo(getExpoDb(), { schema });
}

export const db = new Proxy({} as AppDrizzle, {
  get(_target, prop) {
    if (!_drizzle) _drizzle = createDrizzle();
    const val = (_drizzle as any)[prop];
    return typeof val === 'function' ? val.bind(_drizzle) : val;
  },
});

export const expoDb = new Proxy({} as SQLiteDatabase, {
  get(_target, prop) {
    const instance = getExpoDb();
    const val = (instance as any)[prop];
    return typeof val === 'function' ? val.bind(instance) : val;
  },
});

/** Raw access to the active account database, for the sync engine. Call only after setup. */
export async function getRawDb(): Promise<any> {
  return Platform.OS === 'web' ? getWebDb() : getNativeAsync();
}

/** Creates the tables for the active account database and seeds default categories. */
async function initializeSchema(): Promise<void> {
  if (_initPromise) return _initPromise;
  _initPromise = (async () => {
    if (Platform.OS === 'web') {
      const web = await getWebDb();
      await web.execAsync(SCHEMA_SQL);
    } else {
      const native = await getNativeAsync();
      await native.execAsync(`PRAGMA journal_mode = WAL;\n${SCHEMA_SQL}`);
    }
    const adapter = Platform.OS === 'web' ? await getWebDb() : await getNativeAsync();
    await prepareDatabase(adapter as any);
    _drizzle = createDrizzle();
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
    return (
      <View style={styles.center}>
        <Text style={styles.errorText}>Database Initialization Failed</Text>
        <Text style={styles.errorSub}>{error.message}</Text>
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
  loadingText: { marginTop: 12, fontSize: 14, color: '#6B7280', fontWeight: '500' },
  errorText: { fontSize: 18, color: '#EF4444', fontWeight: '700' },
  errorSub: { marginTop: 8, fontSize: 14, color: '#6B7280', textAlign: 'center', maxWidth: 420 },
  retryButton: {
    marginTop: 16,
    paddingHorizontal: 20,
    paddingVertical: 10,
    backgroundColor: '#6366F1',
    borderRadius: 8,
  },
  retryText: { color: '#FFFFFF', fontSize: 14, fontWeight: '600' },
});
