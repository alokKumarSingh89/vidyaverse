import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { Prisma } from '../../../generated/prisma/client.js';

import {
  SessionStatus,
  SessionRevocationReason,
} from '../../../generated/prisma/enums.js';

import { AdminSessionManagementRepository } from './admin-session-management.repository.js';

describe('AdminSessionManagementRepository', () => {
  const userId = '11111111-1111-4111-8111-111111111111';

  const sessionId = '22222222-2222-4222-8222-222222222222';

  const transaction = {
    session: {
      count: vi.fn(),
      findMany: vi.fn(),
      findFirst: vi.fn(),
    },
    $executeRaw: vi.fn(),
  };

  const tx = transaction as unknown as Prisma.TransactionClient;

  const repository = new AdminSessionManagementRepository();

  beforeEach(() => {
    vi.resetAllMocks();

    transaction.session.count.mockResolvedValue(3);

    transaction.session.findMany.mockResolvedValue([{ id: sessionId }]);

    transaction.session.findFirst.mockResolvedValue({
      id: sessionId,
    });

    transaction.$executeRaw.mockResolvedValue(1);
  });

  it('returns paginated sessions', async () => {
    await expect(repository.listSessions(tx, userId, 1, 0)).resolves.toEqual({
      items: [{ id: sessionId }],
      pagination: {
        limit: 1,
        offset: 0,
        total: 3,
        hasMore: true,
      },
    });
  });

  it('scopes listing and count to the target user', async () => {
    await repository.listSessions(tx, userId, 20, 0);

    expect(transaction.session.count).toHaveBeenCalledWith({
      where: { userId },
    });

    expect(transaction.session.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId },
      }),
    );
  });

  it('uses deterministic ordering', async () => {
    await repository.listSessions(tx, userId, 20, 0);

    expect(transaction.session.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      }),
    );
  });

  it('uses an explicit field allowlist', async () => {
    await repository.listSessions(tx, userId, 20, 0);

    const query = transaction.session.findMany.mock.calls[0][0];

    expect(Object.keys(query.select).sort()).toEqual([
      'absoluteExpiresAt',
      'createdAt',
      'deviceId',
      'expiresAt',
      'id',
      'revokedAt',
      'status',
    ]);
  });

  it('checks session ownership', async () => {
    await expect(repository.sessionExists(tx, userId, sessionId)).resolves.toBe(
      true,
    );

    expect(transaction.session.findFirst).toHaveBeenCalledWith({
      where: {
        id: sessionId,
        userId,
      },
      select: { id: true },
    });
  });

  it('rejects sessions belonging to another user', async () => {
    transaction.session.findFirst.mockResolvedValue(null);

    await expect(repository.sessionExists(tx, userId, sessionId)).resolves.toBe(
      false,
    );
  });

  it('revokes an individual session using both identifiers', async () => {
    await expect(repository.revokeSession(tx, userId, sessionId)).resolves.toBe(
      1,
    );

    const [strings, ...values] = transaction.$executeRaw.mock.calls[0];

    expect(strings.join('?')).toContain('user_id =');

    expect(values).toEqual([
      SessionStatus.REVOKED,
      SessionRevocationReason.SECURITY_POLICY,
      sessionId,
      userId,
      SessionStatus.ACTIVE,
    ]);
  });

  it('revokes all active sessions for the target user', async () => {
    transaction.$executeRaw.mockResolvedValue(5);

    await expect(repository.revokeAllSessions(tx, userId)).resolves.toBe(5);

    const [strings, ...values] = transaction.$executeRaw.mock.calls[0];

    expect(strings.join('?')).toContain('revoked_at IS NULL');

    expect(values).toEqual([
      SessionStatus.REVOKED,
      SessionRevocationReason.SECURITY_POLICY,
      userId,
      SessionStatus.ACTIVE,
    ]);
  });

  it('supports idempotent revocation', async () => {
    transaction.$executeRaw.mockResolvedValue(0);

    await expect(repository.revokeSession(tx, userId, sessionId)).resolves.toBe(
      0,
    );
  });

  it('propagates database failures', async () => {
    transaction.$executeRaw.mockRejectedValue(
      new Error('Database unavailable'),
    );

    await expect(repository.revokeAllSessions(tx, userId)).rejects.toThrow(
      'Database unavailable',
    );
  });
});
