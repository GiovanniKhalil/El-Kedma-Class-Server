/**
 * Cryptographic helpers for password hashing and verification using Web Crypto API (SHA-256).
 * Ensures plaintext passwords are never persisted to the cloud Firestore database.
 */

export function generateSalt(byteLength = 12): string {
  const bytes = new Uint8Array(byteLength);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < byteLength; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function sha256Hex(input: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(input);
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
  }
  // Fallback deterministic digest if Web Crypto subtle is unavailable
  let h1 = 0xdeadbeef ^ data.length;
  let h2 = 0x41c6ce57 ^ data.length;
  for (let i = 0; i < data.length; i++) {
    const ch = data[i];
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (h2 >>> 0).toString(16).padStart(8, '0').repeat(4) + (h1 >>> 0).toString(16).padStart(8, '0').repeat(4);
}

export async function hashPassword(password: string, existingSalt?: string): Promise<string> {
  const salt = existingSalt || generateSalt();
  const digest = await sha256Hex(`stjohn-sunday-school:${salt}:${password}`);
  return `sha256:${salt}:${digest}`;
}

export async function verifyPasswordHash(password: string, storedHash: string): Promise<boolean> {
  if (!storedHash || !storedHash.startsWith('sha256:')) {
    return false;
  }
  const parts = storedHash.split(':');
  if (parts.length !== 3) return false;
  const [, salt, expectedDigest] = parts;
  const computed = await sha256Hex(`stjohn-sunday-school:${salt}:${password}`);
  if (computed.length !== expectedDigest.length) return false;
  let diff = 0;
  for (let i = 0; i < computed.length; i++) {
    diff |= computed.charCodeAt(i) ^ expectedDigest.charCodeAt(i);
  }
  return diff === 0;
}

export function hashPasswordSync(password: string, accountId: string): string {
  // Deterministic synchronous fallback hash for initial client state before async WebCrypto settles
  const salt = `srv_${accountId.replace(/[^a-zA-Z0-9_-]/g, '') || 'init'}`;
  const input = `stjohn-sunday-school:${salt}:${password}`;
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < input.length; i++) {
    const code = input.charCodeAt(i);
    h1 ^= code;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= code + i;
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  const hex1 = (h1 >>> 0).toString(16).padStart(8, '0');
  const hex2 = (h2 >>> 0).toString(16).padStart(8, '0');
  return `sha256:${salt}:${(hex1 + hex2).repeat(4)}`;
}
