import 'server-only';

import { randomUUID } from 'node:crypto';

import { refreshFromIdentity, logoutFromIdentity } from '../identity-client';

import { ServiceError } from '../service-client';

import {
  claimRefresh,
  deleteSnapshot,
  readSession,
  releaseRefresh,
  replaceSession,
} from './session-repository';

import { requiresRefresh, SESSION_POLICY } from './session-policy';

import type { StoredAdminSession } from './session.types';

export async function resolveSession(id: string): Promise<StoredAdminSession | null> {
  const deadline = Date.now() + SESSION_POLICY.refreshWaitMs;

  while (Date.now() < deadline) {
    const snapshot = await readSession(id);

    if (!snapshot) return null;

    const current = snapshot.session;

    if (!requiresRefresh(current.accessExpiresAt)) {
      return current;
    }

    const owner = randomUUID();

    const acquired = await claimRefresh(id, snapshot.raw, owner);

    if (!acquired) {
      await new Promise((resolve) => setTimeout(resolve, SESSION_POLICY.refreshPollMs));

      continue;
    }

    try {
      // Invalidate the old token before making the external request.
      // If the process crashes, another worker must not reuse it.
      const pending: StoredAdminSession = {
        ...current,
        refreshToken: '',
      };

      const marked = await replaceSession(id, snapshot.raw, pending);

      if (!marked) continue;

      const pendingSnapshot = await readSession(id);

      if (!pendingSnapshot) return null;

      if (!current.refreshToken) {
        await deleteSnapshot(id, pendingSnapshot.raw);
        return null;
      }

      let issuedAccessToken: string | undefined;

      try {
        const startedAt = Date.now();

        const tokens = await refreshFromIdentity(current.refreshToken);

        issuedAccessToken = tokens.accessToken;

        const updated: StoredAdminSession = {
          ...current,
          accessToken: tokens.accessToken,
          accessExpiresAt: startedAt + tokens.expiresIn * 1000,
          refreshToken: tokens.refreshToken,
          refreshExpiresAt: tokens.refreshTokenExpiresAt,
        };

        const saved = await replaceSession(id, pendingSnapshot.raw, updated);

        if (!saved) {
          await logoutFromIdentity(tokens.accessToken).catch(() => undefined);

          return null;
        }

        return updated;
      } catch (error) {
        await deleteSnapshot(id, pendingSnapshot.raw);

        if (issuedAccessToken) {
          await logoutFromIdentity(issuedAccessToken).catch(() => undefined);
        }

        if (error instanceof ServiceError && error.status === 401) {
          return null;
        }

        // Never retry a refresh token after an ambiguous failure.
        throw new ServiceError(503);
      }
    } finally {
      await releaseRefresh(id, owner).catch(() => undefined);
    }
  }

  throw new ServiceError(503);
}
