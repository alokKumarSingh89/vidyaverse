// @vitest-environment node

import { randomBytes, randomUUID } from 'node:crypto';

import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

import {
  createSession,
  readSession,
  deleteSession,
  replaceSession,
  claimRefresh,
  releaseRefresh,
} from '../../src/lib/server/session/session-repository';

import { readySessionRedis, sessionKey } from '../../src/lib/server/session/session-redis';

import type { StoredAdminSession } from '../../src/lib/server/session/session.types';

const ids: string[] = [];

function fixture(): StoredAdminSession {
  return {
    accessToken: 'header.payload.signature',
    refreshToken: randomBytes(32).toString('base64url'),
    accessExpiresAt: Date.now() + 300000,
    refreshExpiresAt: Date.now() + 3600000,
    absoluteExpiresAt: Date.now() + 7200000,
    userId: randomUUID(),
    identitySessionId: randomUUID(),
  };
}

async function createFixture() {
  const session = fixture();
  const id = await createSession(session);

  ids.push(id);

  return { id, session };
}

beforeAll(async () => {
  vi.stubEnv('ADMIN_REDIS_URL', 'redis://127.0.0.1:6380/1');

  vi.stubEnv('ADMIN_SESSION_NAMESPACE', `vidyaverse:admin:test:${randomUUID()}`);

  vi.stubEnv('ADMIN_SESSION_ENCRYPTION_KEY', randomBytes(32).toString('hex'));

  await readySessionRedis();
});

afterAll(async () => {
  const redis = await readySessionRedis();

  for (const id of ids) {
    await redis.del(sessionKey(id), `${sessionKey(id)}:refresh-lock`);
  }

  redis.disconnect();

  vi.unstubAllEnvs();
});

describe('Redis admin session repository', () => {
  it('persists and retrieves an encrypted session', async () => {
    const { id, session } = await createFixture();

    expect((await readSession(id))?.session).toEqual(session);

    const redis = await readySessionRedis();

    const raw = await redis.get(sessionKey(id));

    expect(raw).not.toContain(session.refreshToken);
  });

  it('sets a bounded session TTL', async () => {
    const { id } = await createFixture();

    const redis = await readySessionRedis();

    const ttl = await redis.pttl(sessionKey(id));

    expect(ttl).toBeGreaterThan(0);
    expect(ttl).toBeLessThanOrEqual(3600000);
  });

  it('deletes an existing session', async () => {
    const { id } = await createFixture();

    await deleteSession(id);

    expect(await readSession(id)).toBeNull();
  });

  it('rejects stale session updates', async () => {
    const { id, session } = await createFixture();

    const snapshot = await readSession(id);

    expect(snapshot).not.toBeNull();

    const updated = {
      ...session,
      accessToken: 'new.payload.signature',
    };

    expect(await replaceSession(id, snapshot!.raw, updated)).toBe(true);

    expect(await replaceSession(id, snapshot!.raw, session)).toBe(false);
  });

  it('allows only one concurrent refresh owner', async () => {
    const { id } = await createFixture();

    const snapshot = await readSession(id);

    const owners = Array.from({ length: 10 }, () => randomUUID());

    const results = await Promise.all(
      owners.map((owner) => claimRefresh(id, snapshot!.raw, owner)),
    );

    expect(results.filter(Boolean)).toHaveLength(1);

    await releaseRefresh(id, owners[results.indexOf(true)]);
  });

  it('does not recreate a deleted session', async () => {
    const { id, session } = await createFixture();

    const snapshot = await readSession(id);

    await deleteSession(id);

    expect(await replaceSession(id, snapshot!.raw, session)).toBe(false);

    expect(await readSession(id)).toBeNull();
  });
});
