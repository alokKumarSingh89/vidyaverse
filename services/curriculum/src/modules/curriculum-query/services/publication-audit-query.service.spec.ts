import { randomUUID } from 'node:crypto';

import { NotFoundException } from '@nestjs/common';

import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { PrismaService } from '../../database/prisma.service.js';

import { PublicationAuditQueryService } from './publication-audit-query.service.js';

describe('PublicationAuditQueryService', () => {
  const versionId = randomUUID();
  const operationId = randomUUID();

  const repository = {
    count: vi.fn(),
    findMany: vi.fn(),
  };

  const tx = {
    curriculumVersion: {
      findUnique: vi.fn(),
    },

    curriculumPublicationAuditEvent: repository,
  };

  const transaction = vi.fn();

  const service = new PublicationAuditQueryService({
    $transaction: transaction,
  } as unknown as PrismaService);

  const query = {
    page: 1,
    limit: 20,
  };

  beforeEach(() => {
    vi.resetAllMocks();

    transaction.mockImplementation(async (callback: (client: typeof tx) => Promise<unknown>) =>
      callback(tx),
    );

    tx.curriculumVersion.findUnique.mockResolvedValue({
      id: versionId,
    });

    repository.count.mockResolvedValue(1);

    repository.findMany.mockResolvedValue([
      {
        id: randomUUID(),
        operationId,
        curriculumVersionId: versionId,
      },
    ]);
  });

  it('returns publication audit history', async () => {
    const result = await service.list(versionId, query);

    expect(result.items).toHaveLength(1);

    expect(result.pagination.total).toBe(1);

    expect(result.items[0]?.operationId).toBe(operationId);
  });

  it('scopes audit events to the requested version', async () => {
    await service.list(versionId, query);

    expect(repository.count).toHaveBeenCalledWith({
      where: {
        curriculumVersionId: versionId,
      },
    });

    expect(repository.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          curriculumVersionId: versionId,
        },
      }),
    );
  });

  it('uses stable descending audit ordering', async () => {
    await service.list(versionId, query);

    expect(repository.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      }),
    );
  });

  it('applies bounded pagination', async () => {
    await service.list(versionId, {
      page: 2,
      limit: 50,
    });

    expect(repository.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        skip: 50,
        take: 50,
      }),
    );
  });

  it('rejects missing curriculum versions', async () => {
    tx.curriculumVersion.findUnique.mockResolvedValue(null);

    await expect(service.list(versionId, query)).rejects.toThrow(NotFoundException);

    expect(repository.count).not.toHaveBeenCalled();
    expect(repository.findMany).not.toHaveBeenCalled();
  });

  it('returns empty audit history', async () => {
    repository.count.mockResolvedValue(0);
    repository.findMany.mockResolvedValue([]);

    const result = await service.list(versionId, query);

    expect(result.items).toEqual([]);
    expect(result.pagination.total).toBe(0);
  });

  it('uses a repeatable read transaction', async () => {
    await service.list(versionId, query);

    expect(transaction).toHaveBeenCalledWith(expect.any(Function), {
      isolationLevel: 'RepeatableRead',
      maxWait: 5000,
      timeout: 10000,
    });
  });
});
