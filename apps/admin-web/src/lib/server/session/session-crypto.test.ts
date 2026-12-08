// @vitest-environment node

import { randomBytes } from 'node:crypto';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

import { decryptSession, encryptSession } from './session-crypto';

describe('Admin session encryption', () => {
  const id = 'a'.repeat(64);

  const payload = {
    accessToken: 'private-access-token',
    refreshToken: 'private-refresh-token',
  };

  beforeEach(() => {
    vi.stubEnv('ADMIN_SESSION_ENCRYPTION_KEY', randomBytes(32).toString('hex'));
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('encrypts and decrypts session data', () => {
    const encrypted = encryptSession(payload, id);

    expect(decryptSession(encrypted, id)).toEqual(payload);
  });

  it('does not expose plaintext tokens', () => {
    const encrypted = encryptSession(payload, id);

    expect(encrypted).not.toContain(payload.accessToken);
    expect(encrypted).not.toContain(payload.refreshToken);
  });

  it('uses a different IV for each encryption', () => {
    expect(encryptSession(payload, id)).not.toBe(encryptSession(payload, id));
  });

  it('rejects a different session identifier', () => {
    const encrypted = encryptSession(payload, id);

    expect(() => decryptSession(encrypted, 'b'.repeat(64))).toThrow();
  });

  it('rejects a different encryption key', () => {
    const encrypted = encryptSession(payload, id);

    vi.stubEnv('ADMIN_SESSION_ENCRYPTION_KEY', randomBytes(32).toString('hex'));

    expect(() => decryptSession(encrypted, id)).toThrow();
  });

  it('rejects malformed ciphertext', () => {
    expect(() => decryptSession('invalid', id)).toThrow();
  });

  it('rejects an invalid encryption key', () => {
    vi.stubEnv('ADMIN_SESSION_ENCRYPTION_KEY', 'invalid');

    expect(() => encryptSession(payload, id)).toThrow();
  });
});
