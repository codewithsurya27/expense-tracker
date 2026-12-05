import { sha1 } from '@noble/hashes/sha1';
import { bytesToHex, concatBytes, hexToBytes, utf8ToBytes } from '@noble/hashes/utils';

// Fixed namespace so the same name always gives the same ID on every device.
const NAMESPACE = '6ba7b810-9dad-11d1-80b4-00c04fd430c8';

/** Name-based UUID (version 5). The same input always gives the same UUID. */
export function uuidV5(name: string): string {
  const hash = sha1(concatBytes(hexToBytes(NAMESPACE.replace(/-/g, '')), utf8ToBytes(name))).slice(0, 16);
  hash[6] = (hash[6] & 0x0f) | 0x50;
  hash[8] = (hash[8] & 0x3f) | 0x80;
  const h = bytesToHex(hash);
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20, 32)}`;
}
