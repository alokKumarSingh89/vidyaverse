import { randomUUID } from 'node:crypto';

import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { Prisma } from '../../../generated/prisma/client.js';

import {
  CurriculumStatus,
  CurriculumPublicationAuditAction,
} from '../../../generated/prisma/enums.js';

import type { PublicationAuditRepository } from '../repositories/publication-audit.repository.js';

import { PublicationAuditService } from './publication-audit.service.js';

describe('PublicationAuditService', () => {
  const tx = {} as Prisma.TransactionClient;

  const repository = {
    append: vi.fn(),
  };

  const input = {
    curriculumId: randomUUID(),
    curriculumVersionId: randomUUID(),
    actorUserId: randomUUID(),
    operationId: randomUUID(),
  };

  let service: PublicationAuditService;

  beforeEach(() => {
    vi.resetAllMocks();

    repository.append.mockResolvedValue(undefined);

    service = new PublicationAuditService(repository as unknown as PublicationAuditRepository);
  });

  it.each([
    [
      CurriculumStatus.DRAFT,
      CurriculumStatus.IN_REVIEW,
      CurriculumPublicationAuditAction.SUBMITTED_FOR_REVIEW,
    ],
    [
      CurriculumStatus.IN_REVIEW,
      CurriculumStatus.APPROVED,
      CurriculumPublicationAuditAction.APPROVED,
    ],
    [
      CurriculumStatus.IN_REVIEW,
      CurriculumStatus.CHANGES_REQUESTED,
      CurriculumPublicationAuditAction.CHANGES_REQUESTED,
    ],
    [
      CurriculumStatus.CHANGES_REQUESTED,
      CurriculumStatus.DRAFT,
      CurriculumPublicationAuditAction.REOPENED,
    ],
    [
      CurriculumStatus.APPROVED,
      CurriculumStatus.PUBLISHED,
      CurriculumPublicationAuditAction.PUBLISHED,
    ],
    [
      CurriculumStatus.PUBLISHED,
      CurriculumStatus.ARCHIVED,
      CurriculumPublicationAuditAction.ARCHIVED,
    ],
  ] as const)('records %s to %s', async (previousStatus, resultingStatus, action) => {
    await service.recordTransition(tx, {
      ...input,
      previousStatus,
      resultingStatus,
    });

    expect(repository.append).toHaveBeenCalledExactlyOnceWith(tx, {
      ...input,
      previousStatus,
      resultingStatus,
      action,
    });
  });

  it('records superseded publication', async () => {
    const replacementVersionId = randomUUID();

    await service.recordSuperseded(tx, {
      ...input,
      replacementVersionId,
    });

    expect(repository.append).toHaveBeenCalledExactlyOnceWith(tx, {
      ...input,
      replacementVersionId,
      previousStatus: CurriculumStatus.PUBLISHED,
      resultingStatus: CurriculumStatus.ARCHIVED,
      action: CurriculumPublicationAuditAction.SUPERSEDED,
    });
  });

  it('propagates audit persistence failure', async () => {
    repository.append.mockRejectedValue(new Error('Audit write failed'));

    await expect(
      service.recordTransition(tx, {
        ...input,
        previousStatus: CurriculumStatus.APPROVED,
        resultingStatus: CurriculumStatus.PUBLISHED,
      }),
    ).rejects.toThrow('Audit write failed');
  });
});
