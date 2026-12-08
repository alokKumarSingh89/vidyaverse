import { randomUUID } from 'node:crypto';

import { BadRequestException, ConflictException } from '@nestjs/common';

import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { Prisma } from '../../../generated/prisma/client.js';

import { CurriculumStatus } from '../../../generated/prisma/enums.js';

import { CurriculumCloningService } from './curriculum-cloning.service.js';

import type { CurriculumTransactionService } from './curriculum-transaction.service.js';

import type { CurriculumCloningRepository } from '../repositories/curriculum-cloning.repository.js';

describe('CurriculumCloningService', () => {
  const input = {
    sourceVersionId: randomUUID(),
    actorUserId: randomUUID(),
  };

  const tx = {} as Prisma.TransactionClient;

  const result = {
    sourceVersionId: input.sourceVersionId,
    versionId: randomUUID(),
    version: 2,
    clonedUnits: 2,
    clonedConcepts: 1,
    clonedObjectives: 5,
    clonedExperiences: 1,
    clonedPrerequisites: 0,
    clonedTranslations: 4,
  };

  let status: CurriculumStatus;

  const repository = {
    clone: vi.fn(),
  };

  const transactions = {
    execute: vi.fn(),
  };

  let service: CurriculumCloningService;

  beforeEach(() => {
    vi.resetAllMocks();

    status = CurriculumStatus.PUBLISHED;

    repository.clone.mockResolvedValue(result);

    transactions.execute.mockImplementation(
      async (
        _versionId: string,
        callback: (
          transaction: Prisma.TransactionClient,
          version: {
            id: string;
            status: CurriculumStatus;
          },
        ) => Promise<unknown>,
      ) =>
        callback(tx, {
          id: input.sourceVersionId,
          status,
        }),
    );

    service = new CurriculumCloningService(
      transactions as unknown as CurriculumTransactionService,
      repository as unknown as CurriculumCloningRepository,
    );
  });

  it('clones inside the transaction', async () => {
    await expect(service.clone(input)).resolves.toEqual(result);

    expect(transactions.execute).toHaveBeenCalledTimes(1);

    expect(repository.clone).toHaveBeenCalledWith(tx, expect.objectContaining(input));
  });

  it('supports archived versions', async () => {
    status = CurriculumStatus.ARCHIVED;

    await expect(service.clone(input)).resolves.toEqual(result);
  });

  it('rejects draft versions', async () => {
    status = CurriculumStatus.DRAFT;

    await expect(service.clone(input)).rejects.toThrow(ConflictException);

    expect(repository.clone).not.toHaveBeenCalled();
  });

  it('validates before opening transaction', async () => {
    await expect(
      service.clone({
        ...input,
        actorUserId: 'invalid',
      }),
    ).rejects.toThrow(BadRequestException);

    expect(transactions.execute).not.toHaveBeenCalled();
  });

  it('passes normalized title to repository', async () => {
    await service.clone({
      ...input,
      title: '  Geometry V2  ',
    });

    expect(repository.clone).toHaveBeenCalledWith(
      tx,
      expect.objectContaining({
        title: 'Geometry V2',
      }),
    );
  });

  it('propagates repository failure', async () => {
    repository.clone.mockRejectedValue(new Error('Clone failed'));

    await expect(service.clone(input)).rejects.toThrow('Clone failed');
  });
});
