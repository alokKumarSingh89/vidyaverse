import { randomUUID } from 'node:crypto';

import { BadRequestException, ConflictException } from '@nestjs/common';

import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { CurriculumTransactionService } from '../../curriculum-version/services/curriculum-transaction.service.js';

import type { PublicationValidationService } from './publication-validation.service.js';

import { CurriculumPublishingService } from './curriculum-publishing.service.js';

import { CurriculumStatus } from '../../../generated/prisma/enums.js';

describe('CurriculumPublishingService', () => {
  const versionId = randomUUID();
  const curriculumId = randomUUID();
  const actorUserId = randomUUID();

  const now = new Date();

  const version = {
    id: versionId,
    curriculumId,
    status: CurriculumStatus.DRAFT as CurriculumStatus,
  };

  const tx = {
    curriculumVersion: {
      update: vi.fn(),
      updateMany: vi.fn(),
    },
    $queryRaw: vi.fn(),
  };

  const transactions = {
    execute: vi.fn(),
  };

  const validation = {
    validate: vi.fn(),
  };

  const service = new CurriculumPublishingService(
    transactions as unknown as CurriculumTransactionService,
    validation as unknown as PublicationValidationService,
  );

  const input = {
    versionId,
    actorUserId,
  };

  beforeEach(() => {
    vi.resetAllMocks();

    version.status = CurriculumStatus.DRAFT;

    transactions.execute.mockImplementation(async (_id, operation) => operation(tx, version));

    validation.validate.mockResolvedValue(undefined);

    tx.curriculumVersion.updateMany.mockResolvedValue({
      count: 1,
    });

    tx.$queryRaw.mockResolvedValue([{ now }]);

    tx.curriculumVersion.update.mockImplementation(async ({ data }) => ({
      ...version,
      publishedAt: null,
      ...data,
    }));
  });

  it('submits a valid draft for review', async () => {
    const result = await service.submitForReview(input);

    expect(result.status).toBe(CurriculumStatus.IN_REVIEW);

    expect(validation.validate).toHaveBeenCalledWith(tx, versionId);
  });

  it('rejects invalid actors', async () => {
    await expect(
      service.publish({
        ...input,
        actorUserId: 'invalid',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(transactions.execute).not.toHaveBeenCalled();
  });

  it('rejects direct draft publication', async () => {
    await expect(service.publish(input)).rejects.toBeInstanceOf(ConflictException);

    expect(tx.curriculumVersion.update).not.toHaveBeenCalled();
  });

  it('approves reviewed curriculum', async () => {
    version.status = CurriculumStatus.IN_REVIEW;

    await service.approve(input);

    expect(tx.curriculumVersion.update).toHaveBeenCalledWith({
      where: {
        id: versionId,
      },
      data: {
        status: CurriculumStatus.APPROVED,
        reviewedByUserId: actorUserId,
      },
    });
  });

  it('requests changes to reviewed curriculum', async () => {
    version.status = CurriculumStatus.IN_REVIEW;

    const result = await service.requestChanges(input);

    expect(result.status).toBe(CurriculumStatus.CHANGES_REQUESTED);
  });

  it('reopens curriculum after requested changes', async () => {
    version.status = CurriculumStatus.CHANGES_REQUESTED;

    const result = await service.reopenDraft(input);

    expect(result.status).toBe(CurriculumStatus.DRAFT);
  });

  it('publishes approved curriculum', async () => {
    version.status = CurriculumStatus.APPROVED;

    const result = await service.publish(input);

    expect(result).toEqual({
      versionId,
      previousStatus: CurriculumStatus.APPROVED,
      status: CurriculumStatus.PUBLISHED,
      archivedVersionCount: 1,
      publishedAt: now,
    });
  });

  it('archives the previously published version', async () => {
    version.status = CurriculumStatus.APPROVED;

    await service.publish(input);

    expect(tx.curriculumVersion.updateMany).toHaveBeenCalledWith({
      where: {
        curriculumId,
        status: CurriculumStatus.PUBLISHED,
        id: {
          not: versionId,
        },
      },
      data: {
        status: CurriculumStatus.ARCHIVED,
      },
    });
  });

  it('does not archive existing content when validation fails', async () => {
    version.status = CurriculumStatus.APPROVED;

    validation.validate.mockRejectedValue(new ConflictException('Invalid content'));

    await expect(service.publish(input)).rejects.toBeInstanceOf(ConflictException);

    expect(tx.curriculumVersion.updateMany).not.toHaveBeenCalled();

    expect(tx.curriculumVersion.update).not.toHaveBeenCalled();
  });

  it('archives published curriculum', async () => {
    version.status = CurriculumStatus.PUBLISHED;

    const result = await service.archive(input);

    expect(result.status).toBe(CurriculumStatus.ARCHIVED);
  });

  it('rejects reopening archived curriculum', async () => {
    version.status = CurriculumStatus.ARCHIVED;

    await expect(service.reopenDraft(input)).rejects.toBeInstanceOf(ConflictException);
  });
});
