import { supabase } from './supabase';
import { getRawDb } from '@/src/db/client';

// Minimal shape shared by the native and web database adapters.
interface Adapter {
  getAllAsync<T = any>(sql: string, params?: unknown[]): Promise<T[]>;
  getFirstAsync<T = any>(sql: string, params?: unknown[]): Promise<T | null>;
  runAsync(sql: string, params?: unknown[]): Promise<unknown>;
}

interface Spec {
  cols: string[];
  bools: string[];
}

// Columns shared by the local SQLite table and the Supabase table. Parents come before children.
const SPECS: Record<string, Spec> = {
  categories: {
    cols: ['id', 'name', 'icon', 'color', 'type', 'sort_order', 'is_archived', 'created_at', 'updated_at'],
    bools: ['is_archived'],
  },
  budgets: {
    cols: ['id', 'category_id', 'period', 'amount_minor', 'currency', 'start_month', 'updated_at'],
    bools: [],
  },
  recurring_rules: {
    cols: [
      'id', 'amount_minor', 'currency', 'category_id', 'note', 'payment_method',
      'frequency', 'next_run_date', 'end_date', 'is_active', 'updated_at',
    ],
    bools: ['is_active'],
  },
  expenses: {
    cols: [
      'id', 'amount_minor', 'currency', 'category_id', 'note', 'local_date', 'occurred_at',
      'payment_method', 'recurring_id', 'created_at', 'updated_at', 'deleted_at',
    ],
    bools: [],
  },
};
const ORDER = Object.keys(SPECS);
const TS_COLS = new Set(['created_at', 'updated_at', 'occurred_at', 'deleted_at']);
const EPOCH = '1970-01-01T00:00:00.000Z';
const PAGE = 500;

export interface SyncState {
  status: 'idle' | 'syncing' | 'ok' | 'error';
  lastSynced: string | null;
  error: string | null;
}

let state: SyncState = { status: 'idle', lastSynced: null, error: null };
const listeners = new Set<(s: SyncState) => void>();
let running: Promise<void> | null = null;

function setState(patch: Partial<SyncState>): void {
  state = { ...state, ...patch };
  listeners.forEach((l) => l(state));
}

export function getSyncState(): SyncState {
  return state;
}

export function subscribeSync(listener: (s: SyncState) => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function toIso(value: unknown): string | null {
  if (value == null || value === '') return null;
  const d = new Date(value as string);
  return isNaN(d.getTime()) ? null : d.toISOString();
}

/** While on, the change triggers stay quiet, so applying remote data does not mark it for upload. */
async function setApplying(a: Adapter, on: boolean): Promise<void> {
  await a.runAsync("INSERT OR REPLACE INTO settings (key, value) VALUES ('sync_applying', ?)", [on ? '1' : '0']);
}

async function getSetting(a: Adapter, key: string): Promise<string | null> {
  const row = await a.getFirstAsync<{ value: string }>('SELECT value FROM settings WHERE key = ?', [key]);
  return row?.value ?? null;
}

async function setSetting(a: Adapter, key: string, value: string): Promise<void> {
  await a.runAsync('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)', [key, value]);
}

/** Newest edit wins: a local row that is unsent and newer than the remote copy is kept. */
async function applyRemote(a: Adapter, table: string, row: any): Promise<void> {
  const spec = SPECS[table];
  const local = await a.getFirstAsync<{ updated_at: string; sync_dirty: number }>(
    `SELECT updated_at, sync_dirty FROM ${table} WHERE id = ?`,
    [row.id]
  );
  if (local && local.sync_dirty === 1 && Date.parse(local.updated_at) > Date.parse(row.updated_at)) return;

  if (row.deleted_at != null && !spec.cols.includes('deleted_at')) {
    await a.runAsync(`DELETE FROM ${table} WHERE id = ?`, [row.id]);
    return;
  }

  const values = spec.cols.map((c) => {
    let v = row[c];
    if (spec.bools.includes(c)) return v ? 1 : 0;
    if (TS_COLS.has(c)) return toIso(v);
    return v ?? null;
  });
  const cols = [...spec.cols, 'sync_dirty'];
  const updates = cols.filter((c) => c !== 'id').map((c) => `${c} = excluded.${c}`).join(', ');
  await a.runAsync(
    `INSERT INTO ${table} (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')})
     ON CONFLICT(id) DO UPDATE SET ${updates}`,
    [...values, 0]
  );
}

async function pullTable(a: Adapter, client: any, table: string): Promise<void> {
  const key = `sync_pull_${table}`;
  let cursor = (await getSetting(a, key)) ?? EPOCH;
  for (;;) {
    const { data, error } = await client
      .from(table)
      .select('*')
      .gt('updated_at', cursor)
      .order('updated_at', { ascending: true })
      .limit(PAGE);
    if (error) throw new Error(`${table} download: ${error.message}`);
    if (!data || data.length === 0) return;

    await setApplying(a, true);
    try {
      for (const row of data) await applyRemote(a, table, row);
    } finally {
      await setApplying(a, false);
    }
    cursor = toIso(data[data.length - 1].updated_at) ?? cursor;
    await setSetting(a, key, cursor);
    if (data.length < PAGE) return;
  }
}

async function pushTable(a: Adapter, client: any, userId: string, table: string): Promise<void> {
  const spec = SPECS[table];
  for (;;) {
    const rows = await a.getAllAsync<any>(`SELECT * FROM ${table} WHERE sync_dirty = 1 LIMIT ${PAGE}`);
    if (rows.length === 0) return;

    const payload = rows.map((r) => {
      const out: Record<string, unknown> = { user_id: userId };
      for (const c of spec.cols) {
        const v = r[c];
        out[c] = spec.bools.includes(c) ? !!v : v ?? null;
      }
      return out;
    });
    const { error } = await client.from(table).upsert(payload, { onConflict: 'user_id,id' });
    if (error) throw new Error(`${table} upload: ${error.message}`);

    // Clear the flag only if the row did not change while uploading.
    await setApplying(a, true);
    try {
      for (const r of rows) {
        await a.runAsync(`UPDATE ${table} SET sync_dirty = 0 WHERE id = ? AND updated_at = ?`, [r.id, r.updated_at]);
      }
    } finally {
      await setApplying(a, false);
    }
    if (rows.length < PAGE) return;
  }
}

async function pushDeletes(a: Adapter, client: any): Promise<void> {
  const tombs = await a.getAllAsync<{ table_name: string; id: string; deleted_at: string }>(
    'SELECT table_name, id, deleted_at FROM sync_tombstones'
  );
  for (const t of tombs) {
    if (SPECS[t.table_name]) {
      const { error } = await client
        .from(t.table_name)
        .update({ deleted_at: t.deleted_at, updated_at: t.deleted_at })
        .eq('id', t.id);
      if (error) throw new Error(`${t.table_name} delete: ${error.message}`);
    }
    await a.runAsync('DELETE FROM sync_tombstones WHERE table_name = ? AND id = ?', [t.table_name, t.id]);
  }
}

async function runSync(): Promise<void> {
  const client = supabase;
  if (!client) return;
  const { data } = await client.auth.getSession();
  const userId = data.session?.user.id;
  if (!userId) return;

  setState({ status: 'syncing', error: null });
  try {
    const a = (await getRawDb()) as unknown as Adapter;
    // Pull first, so remote changes are not overwritten by stale local copies.
    for (const table of ORDER) await pullTable(a, client, table);
    for (const table of ORDER) await pushTable(a, client, userId, table);
    await pushDeletes(a, client);
    setState({ status: 'ok', lastSynced: new Date().toISOString(), error: null });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.warn('Sync failed:', message);
    setState({ status: 'error', error: message });
  }
}

/** Uploads local changes and downloads remote ones. Calls overlap safely: a run in progress is reused. */
export function syncNow(): Promise<void> {
  if (!supabase) return Promise.resolve();
  if (!running) {
    running = runSync().finally(() => {
      running = null;
    });
  }
  return running;
}
