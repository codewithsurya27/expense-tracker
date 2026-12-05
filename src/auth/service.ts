import { openDatabaseAsync, SQLiteDatabase } from 'expo-sqlite';
import * as Crypto from 'expo-crypto';
import {
  hashSecret,
  makeRecoveryCode,
  normalizeRecoveryCode,
  randomHex,
  safeEqual,
} from './crypto';

export interface Session {
  userId: string;
  name: string;
  email: string;
  dbName: string;
}

interface UserRow {
  id: string;
  email: string;
  name: string;
  salt: string;
  password_hash: string;
  recovery_salt: string;
  recovery_hash: string;
  db_name: string;
}

// The first account adopts the data that existed before accounts were added.
const LEGACY_DB_NAME = 'expense_tracker.db';
const MIN_PASSWORD_LENGTH = 8;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

let _authDb: SQLiteDatabase | null = null;

async function authDb(): Promise<SQLiteDatabase> {
  if (!_authDb) {
    const db = await openDatabaseAsync('auth.db');
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY NOT NULL,
        email TEXT NOT NULL UNIQUE,
        name TEXT NOT NULL,
        salt TEXT NOT NULL,
        password_hash TEXT NOT NULL,
        recovery_salt TEXT NOT NULL,
        recovery_hash TEXT NOT NULL,
        db_name TEXT NOT NULL,
        created_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS session (
        id INTEGER PRIMARY KEY NOT NULL CHECK (id = 1),
        user_id TEXT NOT NULL
      );
    `);
    _authDb = db;
  }
  return _authDb;
}

function toSession(u: UserRow): Session {
  return { userId: u.id, name: u.name, email: u.email, dbName: u.db_name };
}

function validatePassword(password: string): void {
  if (password.length < MIN_PASSWORD_LENGTH) {
    throw new Error(`Password must be at least ${MIN_PASSWORD_LENGTH} characters.`);
  }
}

function cleanEmail(email: string): string {
  return email.trim().toLowerCase();
}

async function findUserByEmail(email: string): Promise<UserRow | null> {
  const db = await authDb();
  return db.getFirstAsync<UserRow>('SELECT * FROM users WHERE email = ?', [email]);
}

async function findUserById(id: string): Promise<UserRow | null> {
  const db = await authDb();
  return db.getFirstAsync<UserRow>('SELECT * FROM users WHERE id = ?', [id]);
}

export async function signUp(input: {
  name: string;
  email: string;
  password: string;
}): Promise<{ userId: string; recoveryCode: string }> {
  const name = input.name.trim();
  const email = cleanEmail(input.email);
  if (!name) throw new Error('Please enter your name.');
  if (!EMAIL_RE.test(email)) throw new Error('Please enter a valid email address.');
  validatePassword(input.password);
  if (await findUserByEmail(email)) {
    throw new Error('An account with this email already exists.');
  }

  const db = await authDb();
  const count = await db.getFirstAsync<{ c: number }>('SELECT COUNT(*) AS c FROM users');
  const isFirst = (count?.c ?? 0) === 0;

  const id = Crypto.randomUUID();
  const salt = randomHex(16);
  const recoverySalt = randomHex(16);
  const recoveryCode = makeRecoveryCode();
  const dbName = isFirst ? LEGACY_DB_NAME : `expense_tracker_${id}.db`;

  await db.runAsync(
    `INSERT INTO users (id, email, name, salt, password_hash, recovery_salt, recovery_hash, db_name, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      email,
      name,
      salt,
      hashSecret(input.password, salt),
      recoverySalt,
      hashSecret(normalizeRecoveryCode(recoveryCode), recoverySalt),
      dbName,
      new Date().toISOString(),
    ]
  );
  return { userId: id, recoveryCode };
}

/** Makes this user the signed-in user on this device. */
export async function establishSession(userId: string): Promise<void> {
  const db = await authDb();
  await db.runAsync('INSERT OR REPLACE INTO session (id, user_id) VALUES (1, ?)', [userId]);
}

export async function signIn(email: string, password: string): Promise<void> {
  const user = await findUserByEmail(cleanEmail(email));
  if (!user || !safeEqual(hashSecret(password, user.salt), user.password_hash)) {
    throw new Error('Email or password is incorrect.');
  }
  await establishSession(user.id);
}

export async function signOut(): Promise<void> {
  const db = await authDb();
  await db.runAsync('DELETE FROM session');
}

export async function getCurrentSession(): Promise<Session | null> {
  const db = await authDb();
  const row = await db.getFirstAsync<UserRow>(
    'SELECT u.* FROM session s JOIN users u ON u.id = s.user_id WHERE s.id = 1'
  );
  return row ? toSession(row) : null;
}

/** Resets the password using the recovery code. Returns a new recovery code to save. */
export async function resetPassword(input: {
  email: string;
  recoveryCode: string;
  newPassword: string;
}): Promise<string> {
  const user = await findUserByEmail(cleanEmail(input.email));
  if (!user) throw new Error('No account found with this email.');

  const codeOk = safeEqual(
    hashSecret(normalizeRecoveryCode(input.recoveryCode), user.recovery_salt),
    user.recovery_hash
  );
  if (!codeOk) throw new Error('Recovery code is incorrect.');
  validatePassword(input.newPassword);

  const salt = randomHex(16);
  const recoverySalt = randomHex(16);
  const newCode = makeRecoveryCode();
  const db = await authDb();
  await db.runAsync(
    'UPDATE users SET salt = ?, password_hash = ?, recovery_salt = ?, recovery_hash = ? WHERE id = ?',
    [
      salt,
      hashSecret(input.newPassword, salt),
      recoverySalt,
      hashSecret(normalizeRecoveryCode(newCode), recoverySalt),
      user.id,
    ]
  );
  return newCode;
}

export async function changePassword(
  userId: string,
  currentPassword: string,
  newPassword: string
): Promise<void> {
  const user = await findUserById(userId);
  if (!user) throw new Error('Account not found.');
  if (!safeEqual(hashSecret(currentPassword, user.salt), user.password_hash)) {
    throw new Error('Current password is incorrect.');
  }
  validatePassword(newPassword);
  const salt = randomHex(16);
  const db = await authDb();
  await db.runAsync('UPDATE users SET salt = ?, password_hash = ? WHERE id = ?', [
    salt,
    hashSecret(newPassword, salt),
    userId,
  ]);
}

export async function updateName(userId: string, name: string): Promise<void> {
  const clean = name.trim();
  if (!clean) throw new Error('Name cannot be empty.');
  const db = await authDb();
  await db.runAsync('UPDATE users SET name = ? WHERE id = ?', [clean, userId]);
}
