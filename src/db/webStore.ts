import type { Database, SqlJsStatic } from 'sql.js';

// SQLite engine that runs in the browser. The database is saved to IndexedDB, which
// Safari and Chrome keep reliably, unlike the file system access used before.
// eslint-disable-next-line @typescript-eslint/no-var-requires
const initSqlJs: (config?: object) => Promise<SqlJsStatic> = require('sql.js/dist/sql-asm.js');

export interface WebDb {
  execAsync(sqlText: string): Promise<void>;
  runAsync(sqlText: string, params?: unknown[]): Promise<void>;
  getAllAsync<T = any>(sqlText: string, params?: unknown[]): Promise<T[]>;
  getFirstAsync<T = any>(sqlText: string, params?: unknown[]): Promise<T | null>;
  rawAllAsync(sqlText: string, params?: unknown[]): Promise<unknown[][]>;
  closeAsync(): Promise<void>;
}

const IDB_NAME = 'expense-tracker-storage';
const IDB_STORE = 'databases';

function openIdb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(IDB_STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function readBytes(name: string): Promise<Uint8Array | null> {
  const idb = await openIdb();
  return new Promise((resolve, reject) => {
    const req = idb.transaction(IDB_STORE, 'readonly').objectStore(IDB_STORE).get(name);
    req.onsuccess = () => resolve((req.result as Uint8Array) ?? null);
    req.onerror = () => reject(req.error);
  });
}

async function writeBytes(name: string, bytes: Uint8Array): Promise<void> {
  const idb = await openIdb();
  return new Promise((resolve, reject) => {
    const tx = idb.transaction(IDB_STORE, 'readwrite');
    tx.objectStore(IDB_STORE).put(bytes, name);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

let _sqlPromise: Promise<SqlJsStatic> | null = null;
function loadSql(): Promise<SqlJsStatic> {
  if (!_sqlPromise) _sqlPromise = initSqlJs();
  return _sqlPromise;
}

const clean = (params: unknown[] = []) => params.map((v) => (v === undefined ? null : v)) as any[];

export async function openWebDb(name: string): Promise<WebDb> {
  const SQL = await loadSql();
  const saved = await readBytes(name);
  const database: Database = saved ? new SQL.Database(saved) : new SQL.Database();

  let dirty = false;
  let timer: ReturnType<typeof setTimeout> | null = null;

  const persist = async () => {
    if (!dirty) return;
    dirty = false;
    await writeBytes(name, database.export());
  };

  const schedule = () => {
    dirty = true;
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      timer = null;
      persist().catch((err) => console.error('Could not save data:', err));
    }, 300);
  };

  if (typeof window !== 'undefined') {
    // Save right away when the page is hidden or closed so recent changes are not lost.
    const flush = () => {
      if (dirty) persist().catch(() => {});
    };
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') flush();
    });
  }

  const api: WebDb = {
    async execAsync(sqlText) {
      database.exec(sqlText);
      schedule();
    },
    async runAsync(sqlText, params = []) {
      database.run(sqlText, clean(params));
      schedule();
    },
    async getAllAsync(sqlText, params = []) {
      const stmt = database.prepare(sqlText);
      try {
        stmt.bind(clean(params));
        const rows: any[] = [];
        while (stmt.step()) rows.push(stmt.getAsObject());
        return rows;
      } finally {
        stmt.free();
      }
    },
    async getFirstAsync(sqlText, params = []) {
      const rows = await api.getAllAsync(sqlText, params);
      return rows[0] ?? null;
    },
    async rawAllAsync(sqlText, params = []) {
      const stmt = database.prepare(sqlText);
      try {
        stmt.bind(clean(params));
        const rows: unknown[][] = [];
        while (stmt.step()) rows.push(stmt.get());
        return rows;
      } finally {
        stmt.free();
      }
    },
    async closeAsync() {
      if (timer) {
        clearTimeout(timer);
        timer = null;
      }
      await persist();
      database.close();
    },
  };
  return api;
}
