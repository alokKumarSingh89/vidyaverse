import { randomUUID } from 'node:crypto';

import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  ClientType,
  SessionStatus,
  UserStatus,
} from '../../../generated/prisma/enums.js';

import type { PrismaService } from '../../database/prisma.service.js';

import type { AuthenticatedPrincipal } from '../../token/types/access-token.types.js';

import type { SessionRevocationService } from './session-revocation.service.js';

import { SessionManagementService } from './session-management.service.js';

describe('SessionManagementService', () => {
  const userId = randomUUID();

  const sessionId = randomUUID();

  const deviceId = randomUUID();

  const principal: AuthenticatedPrincipal = {
    userId,

    sessionId,

    tokenId: randomUUID(),

    issuedAt: Math.floor(Date.now() / 1000),

    expiresAt: Math.floor(Date.now() / 1000) + 300,
  };

  const now = new Date();

  const expiresAt = new Date(now.getTime() + 60_000);

  const absoluteExpiresAt = new Date(now.getTime() + 120_000);

  const findMany = vi.fn();

  const revokeSession = vi.fn();

  const revokeAllSessions = vi.fn();

  let service: SessionManagementService;

  function createSession(id: string = sessionId) {
    return {
      id,

      authenticatedAt: now,

      lastActivityAt: now,

      expiresAt,

      absoluteExpiresAt,

      device: {
        id: deviceId,

        clientType: ClientType.WEB,

        displayName: 'Mac Browser',
      },
    };
  }

  beforeEach(() => {
    vi.resetAllMocks();

    findMany.mockResolvedValue([createSession()]);

    revokeSession.mockResolvedValue({
      revokedSessions: 1,
    });

    revokeAllSessions.mockResolvedValue({
      revokedSessions: 3,
    });

    service = new SessionManagementService(
      {
        session: {
          findMany,
        },
      } as unknown as PrismaService,

      {
        revokeSession,

        revokeAllSessions,
      } as unknown as SessionRevocationService,
    );
  });

  it('returns active sessions', async () => {
    const result = await service.listSessions(principal, {
      limit: 20,

      offset: 0,
    });

    expect(result.items).toHaveLength(1);

    expect(result.items[0]).toEqual({
      id: sessionId,

      current: true,

      device: {
        id: deviceId,

        clientType: ClientType.WEB,

        displayName: 'Mac Browser',
      },

      authenticatedAt: now.toISOString(),

      lastActivityAt: now.toISOString(),

      expiresAt: expiresAt.toISOString(),

      absoluteExpiresAt: absoluteExpiresAt.toISOString(),
    });
  });

  it('restricts sessions to the authenticated user', async () => {
    await service.listSessions(principal, {
      limit: 20,

      offset: 0,
    });

    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          userId,

          status: SessionStatus.ACTIVE,

          revokedAt: null,
        }),
      }),
    );
  });

  it('filters expired sessions', async () => {
    await service.listSessions(principal, {
      limit: 20,

      offset: 0,
    });

    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          expiresAt: {
            gt: expect.any(Date),
          },

          absoluteExpiresAt: {
            gt: expect.any(Date),
          },
        }),
      }),
    );
  });

  it('filters ineligible users and revoked devices', async () => {
    await service.listSessions(principal, {
      limit: 20,

      offset: 0,
    });

    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          user: {
            status: UserStatus.ACTIVE,

            emailVerifiedAt: {
              not: null,
            },
          },

          device: {
            revokedAt: null,
          },
        }),
      }),
    );
  });

  it('identifies the current session', async () => {
    findMany.mockResolvedValue([
      createSession(sessionId),

      createSession(randomUUID()),
    ]);

    const result = await service.listSessions(principal, {
      limit: 20,

      offset: 0,
    });

    expect(result.items[0]?.current).toBe(true);

    expect(result.items[1]?.current).toBe(false);
  });

  it('supports pagination', async () => {
    await service.listSessions(principal, {
      limit: 10,

      offset: 20,
    });

    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        skip: 20,

        take: 11,
      }),
    );
  });

  it('indicates when more sessions are available', async () => {
    findMany.mockResolvedValue([
      createSession(),

      createSession(randomUUID()),

      createSession(randomUUID()),
    ]);

    const result = await service.listSessions(principal, {
      limit: 2,

      offset: 0,
    });

    expect(result.items).toHaveLength(2);

    expect(result.hasMore).toBe(true);
  });

  it('indicates when no more sessions are available', async () => {
    const result = await service.listSessions(principal, {
      limit: 20,

      offset: 0,
    });

    expect(result.hasMore).toBe(false);
  });

  it('returns an empty session list', async () => {
    findMany.mockResolvedValue([]);

    const result = await service.listSessions(principal, {
      limit: 20,

      offset: 0,
    });

    expect(result.items).toEqual([]);

    expect(result.hasMore).toBe(false);
  });

  it('logs out the current session', async () => {
    await expect(service.logout(principal)).resolves.toEqual({
      revokedSessions: 1,
    });

    expect(revokeSession).toHaveBeenCalledWith({
      userId,

      sessionId,
    });
  });

  it('logs out all sessions for the current user', async () => {
    await expect(service.logoutAll(principal)).resolves.toEqual({
      revokedSessions: 3,
    });

    expect(revokeAllSessions).toHaveBeenCalledWith(userId);
  });

  it('revokes a specific owned session', async () => {
    const targetSessionId = randomUUID();

    await service.revokeSession(
      principal,

      targetSessionId,
    );

    expect(revokeSession).toHaveBeenCalledWith({
      userId,

      sessionId: targetSessionId,
    });
  });

  it('handles already revoked or missing sessions', async () => {
    revokeSession.mockResolvedValue({
      revokedSessions: 0,
    });

    await expect(
      service.revokeSession(
        principal,

        randomUUID(),
      ),
    ).resolves.toEqual({
      revokedSessions: 0,
    });
  });

  it('propagates database failures', async () => {
    findMany.mockRejectedValue(new Error('Database unavailable'));

    await expect(
      service.listSessions(
        principal,

        {
          limit: 20,

          offset: 0,
        },
      ),
    ).rejects.toThrow('Database unavailable');
  });

  it('propagates revocation failures', async () => {
    revokeSession.mockRejectedValue(new Error('Revocation failed'));

    await expect(service.logout(principal)).rejects.toThrow(
      'Revocation failed',
    );
  });
});
