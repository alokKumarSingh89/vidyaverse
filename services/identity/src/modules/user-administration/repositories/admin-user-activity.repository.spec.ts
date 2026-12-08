import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { Prisma } from '../../../generated/prisma/client.js';

import { SessionStatus } from '../../../generated/prisma/enums.js';

import { AdminUserActivityRepository } from './admin-user-activity.repository.js';

describe('AdminUserActivityRepository', () => {
  const userId = '11111111-1111-4111-8111-111111111111';

  const now = new Date('2026-01-01T00:00:00.000Z');

  const transaction = {
    session: {
      count: vi.fn(),
    },
    device: {
      count: vi.fn(),
    },
  };

  const tx = transaction as unknown as Prisma.TransactionClient;

  const repository = new AdminUserActivityRepository();

  beforeEach(() => {
    vi.resetAllMocks();

    transaction.session.count
      .mockResolvedValueOnce(10)
      .mockResolvedValueOnce(4)
      .mockResolvedValueOnce(3)
      .mockResolvedValueOnce(3);

    transaction.device.count
      .mockResolvedValueOnce(5)
      .mockResolvedValueOnce(3)
      .mockResolvedValueOnce(2);
  });

  it('returns session counts', async () => {
    await expect(
      repository.getSessionSummary(tx, userId, now),
    ).resolves.toEqual({
      total: 10,
      active: 4,
      revoked: 3,
      expired: 3,
    });
  });

  it('scopes every session query to the target user', async () => {
    await repository.getSessionSummary(tx, userId, now);

    for (const [query] of transaction.session.count.mock.calls) {
      expect(query.where.userId).toBe(userId);
    }
  });

  it('excludes expired and revoked sessions from active counts', async () => {
    await repository.getSessionSummary(tx, userId, now);

    expect(transaction.session.count).toHaveBeenNthCalledWith(2, {
      where: {
        userId,
        status: SessionStatus.ACTIVE,
        revokedAt: null,
        expiresAt: { gt: now },
        absoluteExpiresAt: { gt: now },
        device: {
          revokedAt: null,
        },
      },
    });
  });

  it('counts revoked sessions separately', async () => {
    await repository.getSessionSummary(tx, userId, now);

    expect(transaction.session.count).toHaveBeenNthCalledWith(3, {
      where: {
        userId,
        status: SessionStatus.REVOKED,
      },
    });
  });

  it('counts expired sessions before maintenance runs', async () => {
    await repository.getSessionSummary(tx, userId, now);

    expect(transaction.session.count).toHaveBeenNthCalledWith(4, {
      where: {
        userId,
        OR: [
          {
            status: SessionStatus.EXPIRED,
          },
          {
            status: SessionStatus.ACTIVE,
            revokedAt: null,
            OR: [
              { expiresAt: { lte: now } },
              { absoluteExpiresAt: { lte: now } },
            ],
          },
        ],
      },
    });
  });

  it('supports users without sessions', async () => {
    transaction.session.count.mockReset().mockResolvedValue(0);

    await expect(
      repository.getSessionSummary(tx, userId, now),
    ).resolves.toEqual({
      total: 0,
      active: 0,
      revoked: 0,
      expired: 0,
    });
  });

  it('returns device counts', async () => {
    await expect(repository.getDeviceSummary(tx, userId)).resolves.toEqual({
      total: 5,
      active: 3,
      revoked: 2,
    });
  });

  it('scopes device queries to the target user', async () => {
    await repository.getDeviceSummary(tx, userId);

    for (const [query] of transaction.device.count.mock.calls) {
      expect(query.where.userId).toBe(userId);
    }
  });

  it('distinguishes active and revoked devices', async () => {
    await repository.getDeviceSummary(tx, userId);

    expect(transaction.device.count).toHaveBeenNthCalledWith(2, {
      where: {
        userId,
        revokedAt: null,
      },
    });

    expect(transaction.device.count).toHaveBeenNthCalledWith(3, {
      where: {
        userId,
        revokedAt: { not: null },
      },
    });
  });

  it('supports users without devices', async () => {
    transaction.device.count.mockReset().mockResolvedValue(0);

    await expect(repository.getDeviceSummary(tx, userId)).resolves.toEqual({
      total: 0,
      active: 0,
      revoked: 0,
    });
  });

  it('propagates session database failures', async () => {
    transaction.session.count
      .mockReset()
      .mockRejectedValue(new Error('Database failure'));

    await expect(repository.getSessionSummary(tx, userId, now)).rejects.toThrow(
      'Database failure',
    );
  });

  it('propagates device database failures', async () => {
    transaction.device.count
      .mockReset()
      .mockRejectedValue(new Error('Database failure'));

    await expect(repository.getDeviceSummary(tx, userId)).rejects.toThrow(
      'Database failure',
    );
  });
});
