import { uuidV5 } from '@/src/lib/ids';
import { DEFAULT_CATEGORIES } from './seed';

interface Adapter {
  getAllAsync<T = any>(sqlText: string, params?: unknown[]): Promise<T[]>;
  runAsync(sqlText: string, params?: unknown[]): Promise<unknown>;
  execAsync(sqlText: string): Promise<void>;
}

const SYNCED_TABLES = ['categories', 'expenses', 'budgets', 'recurring_rules'] as const;

/** Every change marks a row for upload. Remote changes are applied with the flag set, so they are not re-uploaded. */
async function ensureSyncColumns(adapter: Adapter): Promise<void> {
  for (const table of SYNCED_TABLES) {
    const cols = await adapter.getAllAsync<{ name: string }>(`PRAGMA table_info(${table})`);
    const names = cols.map((c) => c.name);
    if (!names.includes('updated_at')) {
      await adapter.execAsync(`ALTER TABLE ${table} ADD COLUMN updated_at TEXT NOT NULL DEFAULT ''`);
    }
    // Rows from before change tracking get a real timestamp, so they can be compared and uploaded.
    const fill = names.includes('created_at') ? 'created_at' : `strftime('%Y-%m-%dT%H:%M:%fZ', 'now')`;
    await adapter.execAsync(`UPDATE ${table} SET updated_at = ${fill} WHERE updated_at = ''`);
    if (!names.includes('sync_dirty')) {
      await adapter.execAsync(`ALTER TABLE ${table} ADD COLUMN sync_dirty INTEGER NOT NULL DEFAULT 1`);
    }
  }
  await adapter.execAsync(`
    CREATE TABLE IF NOT EXISTS sync_tombstones (
      table_name TEXT NOT NULL,
      id TEXT NOT NULL,
      deleted_at TEXT NOT NULL,
      PRIMARY KEY (table_name, id)
    );
  `);
}

async function ensureSyncTriggers(adapter: Adapter): Promise<void> {
  const now = `strftime('%Y-%m-%dT%H:%M:%fZ', 'now')`;
  for (const table of SYNCED_TABLES) {
    // Recreated every time, so databases made by earlier versions get the current rules.
    // A user's edit leaves updated_at and sync_dirty unchanged, so it is marked for upload.
    // Sync's own writes always change one of those two, so the trigger skips them.
    await adapter.execAsync(`
      DROP TRIGGER IF EXISTS sync_${table}_insert;
      DROP TRIGGER IF EXISTS sync_${table}_update;
      DROP TRIGGER IF EXISTS sync_${table}_delete;
      CREATE TRIGGER sync_${table}_insert AFTER INSERT ON ${table}
      WHEN NEW.sync_dirty = 1
      BEGIN
        UPDATE ${table} SET updated_at = ${now}, sync_dirty = 1 WHERE id = NEW.id;
      END;
      CREATE TRIGGER sync_${table}_update AFTER UPDATE ON ${table}
      WHEN NEW.updated_at = OLD.updated_at AND NEW.sync_dirty = OLD.sync_dirty
      BEGIN
        UPDATE ${table} SET updated_at = ${now}, sync_dirty = 1 WHERE id = NEW.id;
      END;
      CREATE TRIGGER sync_${table}_delete AFTER DELETE ON ${table}
      BEGIN
        INSERT OR REPLACE INTO sync_tombstones (table_name, id, deleted_at)
        VALUES ('${table}', OLD.id, ${now});
      END;
    `);
  }
}

/** Gives default categories their fixed IDs and moves existing references over. */
async function migrateDefaultCategoryIds(adapter: Adapter): Promise<void> {
  for (const cat of DEFAULT_CATEGORIES) {
    const targetId = uuidV5(`category:${cat.name}`);
    const rows = await adapter.getAllAsync<{ id: string }>(
      'SELECT id FROM categories WHERE name = ? AND sort_order = ? AND id <> ?',
      [cat.name, cat.sortOrder, targetId]
    );
    for (const row of rows) {
      const exists = await adapter.getAllAsync('SELECT id FROM categories WHERE id = ?', [targetId]);
      if (exists.length === 0) {
        await adapter.runAsync(
          `INSERT INTO categories (id, name, icon, color, type, sort_order, is_archived, created_at, updated_at, sync_dirty)
           SELECT ?, name, icon, color, type, sort_order, is_archived, created_at, updated_at, 1
           FROM categories WHERE id = ?`,
          [targetId, row.id]
        );
      }
      await adapter.runAsync('UPDATE expenses SET category_id = ? WHERE category_id = ?', [targetId, row.id]);
      await adapter.runAsync('UPDATE budgets SET category_id = ? WHERE category_id = ?', [targetId, row.id]);
      await adapter.runAsync('UPDATE recurring_rules SET category_id = ? WHERE category_id = ?', [targetId, row.id]);
      await adapter.runAsync('DELETE FROM categories WHERE id = ?', [row.id]);
    }
  }
}

/** Runs once per account database, every time it opens. All steps are safe to repeat. */
export async function prepareDatabase(adapter: Adapter): Promise<void> {
  await ensureSyncColumns(adapter);
  await ensureSyncTriggers(adapter);
  await migrateDefaultCategoryIds(adapter);
}
