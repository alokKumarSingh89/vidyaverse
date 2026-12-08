import 'server-only';

import { randomBytes } from 'node:crypto';

import { decryptSession, encryptSession } from './session-crypto';

import { isSessionId, sessionExpiration, SESSION_POLICY } from './session-policy';

import { readySessionRedis, sessionKey } from './session-redis';

import type { StoredAdminSession } from './session.types';

export interface SessionSnapshot {
  readonly raw: string;
  readonly session: StoredAdminSession;
}

const COMPARE_AND_SET = `
if redis.call('GET', KEYS[1]) ~= ARGV[1] then
  return 0
end
redis.call('PSETEX', KEYS[1], ARGV[3], ARGV[2])
return 1
`;

const COMPARE_AND_DELETE = `
if redis.call('GET', KEYS[1]) == ARGV[1] then
  return redis.call('DEL', KEYS[1])
end
return 0
`;

const CLAIM_REFRESH = `
if redis.call('GET', KEYS[1]) ~= ARGV[1] then
  return 0
end
if redis.call('EXISTS', KEYS[2]) == 1 then
  return 0
end
redis.call('SET', KEYS[2], ARGV[2], 'PX', ARGV[3])
return 1
`;

export async function createSession(session: StoredAdminSession): Promise<string> {
  const redis = await readySessionRedis();

  const id = randomBytes(32).toString('hex');

  const ttl = sessionExpiration(session) - Date.now();

  if (ttl <= 0) {
    throw new Error('Session already expired');
  }

  const result = await redis.set(sessionKey(id), encryptSession(session, id), 'PX', ttl, 'NX');

  if (result !== 'OK') {
    throw new Error('Could not create admin session');
  }

  return id;
}

export async function readSession(id: string): Promise<SessionSnapshot | null> {
  if (!isSessionId(id)) return null;

  const redis = await readySessionRedis();

  const raw = await redis.get(sessionKey(id));

  if (!raw) return null;

  const session = decryptSession<StoredAdminSession>(raw, id);

  if (sessionExpiration(session) <= Date.now()) {
    await deleteSnapshot(id, raw);
    return null;
  }

  return { raw, session };
}

export async function replaceSession(
  id: string,
  previous: string,
  session: StoredAdminSession,
): Promise<boolean> {
  const redis = await readySessionRedis();

  const ttl = sessionExpiration(session) - Date.now();

  if (ttl <= 0) return false;

  const result = await redis.eval(
    COMPARE_AND_SET,
    1,
    sessionKey(id),
    previous,
    encryptSession(session, id),
    String(ttl),
  );

  return result === 1;
}

export async function deleteSnapshot(id: string, previous: string): Promise<void> {
  const redis = await readySessionRedis();

  await redis.eval(COMPARE_AND_DELETE, 1, sessionKey(id), previous);
}

export async function deleteSession(id: string): Promise<void> {
  if (!isSessionId(id)) return;

  const redis = await readySessionRedis();

  await redis.del(sessionKey(id));
}

export async function claimRefresh(id: string, previous: string, owner: string): Promise<boolean> {
  const redis = await readySessionRedis();

  const key = sessionKey(id);

  const result = await redis.eval(
    CLAIM_REFRESH,
    2,
    key,
    `${key}:refresh-lock`,
    previous,
    owner,
    String(SESSION_POLICY.refreshLockMs),
  );

  return result === 1;
}

export async function releaseRefresh(id: string, owner: string): Promise<void> {
  const redis = await readySessionRedis();

  await redis.eval(COMPARE_AND_DELETE, 1, `${sessionKey(id)}:refresh-lock`, owner);
}
