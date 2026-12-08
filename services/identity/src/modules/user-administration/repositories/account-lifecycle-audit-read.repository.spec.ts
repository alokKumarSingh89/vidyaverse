import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { Prisma } from '../../../generated/prisma/client.js';

import { AccountLifecycleAuditReadRepository } from './account-lifecycle-audit-read.repository.js';

describe('AccountLifecycleAuditReadRepository', () => {
  const targetUserId = '11111111-1111-4111-8111-111111111111';

  const where = { targetUserId };

  const transaction = {
    accountLifecycleAuditEvent: {
      count: vi.fn(),
      findMany: vi.fn(),
    },
  };

  const tx = transaction as unknown as Prisma.TransactionClient;

  const repository = new AccountLifecycleAuditReadRepository();

  beforeEach(() => {
    vi.resetAllMocks();

    transaction.accountLifecycleAuditEvent.count.mockResolvedValue(3);

    transaction.accountLifecycleAuditEvent.findMany.mockResolvedValue([
      { id: 'audit-id' },
    ]);
  });

  it('returns paginated audit events', async () => {
    await expect(repository.list(tx, where, 1, 0)).resolves.toEqual({
      items: [{ id: 'audit-id' }],
      pagination: {
        limit: 1,
        offset: 0,
        total: 3,
        hasMore: true,
      },
    });
  });

  it('uses identical filters for count and listing', async () => {
    await repository.list(tx, where, 20, 0);

    expect(transaction.accountLifecycleAuditEvent.count).toHaveBeenCalledWith({
      where,
    });

    expect(
      transaction.accountLifecycleAuditEvent.findMany,
    ).toHaveBeenCalledWith(expect.objectContaining({ where }));
  });

  it('uses deterministic ordering', async () => {
    await repository.list(tx, where, 20, 0);

    expect(
      transaction.accountLifecycleAuditEvent.findMany,
    ).toHaveBeenCalledWith(
      expect.objectContaining({
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      }),
    );
  });

  it('selects only approved audit fields', async () => {
    await repository.list(tx, where, 20, 0);

    const query =
      transaction.accountLifecycleAuditEvent.findMany.mock.calls[0][0];

    expect(Object.keys(query.select).sort()).toEqual([
      'action',
      'actorSessionId',
      'actorUserId',
      'changed',
      'createdAt',
      'id',
      'previousStatus',
      'reason',
      'resultingStatus',
      'revokedSessions',
      'targetSessionId',
      'targetUserId',
    ]);
  });

  it('applies pagination boundaries', async () => {
    await repository.list(tx, where, 10, 50);

    expect(
      transaction.accountLifecycleAuditEvent.findMany,
    ).toHaveBeenCalledWith(
      expect.objectContaining({
        skip: 50,
        take: 10,
      }),
    );
  });

  it('returns an empty page', async () => {
    transaction.accountLifecycleAuditEvent.count.mockResolvedValue(0);

    transaction.accountLifecycleAuditEvent.findMany.mockResolvedValue([]);

    await expect(repository.list(tx, where, 20, 0)).resolves.toEqual({
      items: [],
      pagination: {
        limit: 20,
        offset: 0,
        total: 0,
        hasMore: false,
      },
    });
  });

  it('propagates database failures', async () => {
    transaction.accountLifecycleAuditEvent.findMany.mockRejectedValue(
      new Error('Database unavailable'),
    );

    await expect(repository.list(tx, where, 20, 0)).rejects.toThrow(
      'Database unavailable',
    );
  });
});
