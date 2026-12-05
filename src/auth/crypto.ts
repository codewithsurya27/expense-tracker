import { pbkdf2 } from '@noble/hashes/pbkdf2';
import { sha256 } from '@noble/hashes/sha256';
import { bytesToHex, hexToBytes, utf8ToBytes } from '@noble/hashes/utils';
import * as Crypto from 'expo-crypto';

// PBKDF2-SHA256 work factor. Higher is slower to brute-force but slower to sign in on a phone.
const ITERATIONS = 150000;
// Letters and digits without look-alikes (no I, L, O, 0, 1).
const RECOVERY_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

export function randomHex(bytes = 16): string {
  return bytesToHex(Crypto.getRandomBytes(bytes));
}

export function hashSecret(secret: string, saltHex: string): string {
  const key = pbkdf2(sha256, utf8ToBytes(secret.normalize('NFKC')), hexToBytes(saltHex), {
    c: ITERATIONS,
    dkLen: 32,
  });
  return bytesToHex(key);
}

/** Compares two hex strings without exiting early on the first mismatch. */
export function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

/** Recovery code shown once at sign-up, formatted as XXXX-XXXX-XXXX-XXXX. */
export function makeRecoveryCode(): string {
  const bytes = Crypto.getRandomBytes(16);
  let raw = '';
  for (let i = 0; i < 16; i++) {
    raw += RECOVERY_ALPHABET[bytes[i] % RECOVERY_ALPHABET.length];
  }
  return raw.match(/.{4}/g)!.join('-');
}

export function normalizeRecoveryCode(input: string): string {
  return input.toUpperCase().replace(/[^A-Z0-9]/g, '');
}
