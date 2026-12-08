import 'server-only';

import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

function encryptionKey(): Buffer {
  const value = process.env.ADMIN_SESSION_ENCRYPTION_KEY;

  if (!value || !/^[a-f0-9]{64}$/i.test(value)) {
    throw new Error('Invalid admin session encryption configuration');
  }

  return Buffer.from(value, 'hex');
}

export function encryptSession(value: unknown, sessionId: string): string {
  const iv = randomBytes(12);

  const cipher = createCipheriv('aes-256-gcm', encryptionKey(), iv);

  cipher.setAAD(Buffer.from(sessionId));

  const encrypted = Buffer.concat([cipher.update(JSON.stringify(value), 'utf8'), cipher.final()]);

  return [
    'v1',
    iv.toString('base64url'),
    cipher.getAuthTag().toString('base64url'),
    encrypted.toString('base64url'),
  ].join('.');
}

export function decryptSession<T>(value: string, sessionId: string): T {
  const [version, iv, tag, encrypted, ...extra] = value.split('.');

  if (version !== 'v1' || !iv || !tag || !encrypted || extra.length || value.length > 32768) {
    throw new Error('Invalid encrypted session');
  }

  const decipher = createDecipheriv('aes-256-gcm', encryptionKey(), Buffer.from(iv, 'base64url'));

  decipher.setAAD(Buffer.from(sessionId));

  decipher.setAuthTag(Buffer.from(tag, 'base64url'));

  const plaintext = Buffer.concat([
    decipher.update(Buffer.from(encrypted, 'base64url')),
    decipher.final(),
  ]);

  return JSON.parse(plaintext.toString('utf8')) as T;
}
