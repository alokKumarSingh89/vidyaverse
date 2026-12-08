import { randomUUID } from 'node:crypto';

import { BadRequestException, ConflictException } from '@nestjs/common';

import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { CurriculumTransactionService } from '../../curriculum-version/services/curriculum-transaction.service.js';

import type { PublicationValidationService } from './publication-validation.service.js';

import type { PublicationAuditService } from './publication-audit.service.js';

import { CurriculumPublishingService } from './curriculum-publishing.service.js';

import { CurriculumStatus } from '../../../generated/prisma/enums.js';

describe('CurriculumPublishingService', () => {
  const versionId = randomUUID();
  const curriculumId = randomUUID();
  const actorUserId = randomUUID();
  const previousVersionId = randomUUID();

  const now = new Date();

  const version = {
    id: versionId,
    curriculumId,
    status: CurriculumStatus.DRAFT as CurriculumStatus,
  };

  const tx = {
    curriculumVersion: {
      findMany: vi.fn(),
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

  const audit = {
    recordTransition: vi.fn(),
    recordSuperseded: vi.fn(),
  };

  const service = new CurriculumPublishingService(
    transactions as unknown as CurriculumTransactionService,
    validation as unknown as PublicationValidationService,
    audit as unknown as PublicationAuditService,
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

    audit.recordTransition.mockResolvedValue(undefined);
    audit.recordSuperseded.mockResolvedValue(undefined);

    tx.curriculumVersion.findMany.mockResolvedValue([
      {
        id: previousVersionId,
      },
    ]);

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

    expect(audit.recordTransition).toHaveBeenCalledWith(tx, {
      curriculumId,
      curriculumVersionId: versionId,
      actorUserId,
      operationId: expect.any(String),
      previousStatus: CurriculumStatus.DRAFT,
      resultingStatus: CurriculumStatus.IN_REVIEW,
    });
  });

  it('rejects invalid actors', async () => {
    await expect(
      service.publish({
        ...input,
        actorUserId: 'invalid',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(transactions.execute).not.toHaveBeenCalled();

    expect(audit.recordTransition).not.toHaveBeenCalled();
  });

  it('rejects direct draft publication', async () => {
    await expect(service.publish(input)).rejects.toBeInstanceOf(ConflictException);

    expect(tx.curriculumVersion.update).not.toHaveBeenCalled();

    expect(audit.recordTransition).not.toHaveBeenCalled();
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

    expect(tx.curriculumVersion.update).toHaveBeenCalledWith({
      where: {
        id: versionId,
      },
      data: {
        status: CurriculumStatus.PUBLISHED,
        publishedAt: now,
        publishedByUserId: actorUserId,
      },
    });
  });

  it('archives the previously published version', async () => {
    version.status = CurriculumStatus.APPROVED;

    await service.publish(input);

    expect(tx.curriculumVersion.findMany).toHaveBeenCalledWith({
      where: {
        curriculumId,
        status: CurriculumStatus.PUBLISHED,
        id: {
          not: versionId,
        },
      },
      select: {
        id: true,
      },
    });

    expect(tx.curriculumVersion.updateMany).toHaveBeenCalledTimes(1);

    expect(tx.curriculumVersion.updateMany).toHaveBeenCalledWith({
      where: {
        id: previousVersionId,
        status: CurriculumStatus.PUBLISHED,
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

    expect(tx.curriculumVersion.findMany).not.toHaveBeenCalled();

    expect(tx.curriculumVersion.updateMany).not.toHaveBeenCalled();

    expect(tx.curriculumVersion.update).not.toHaveBeenCalled();

    expect(audit.recordTransition).not.toHaveBeenCalled();

    expect(audit.recordSuperseded).not.toHaveBeenCalled();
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

  it('correlates publication and superseded audit events', async () => {
    version.status = CurriculumStatus.APPROVED;

    await service.publish(input);

    expect(audit.recordSuperseded).toHaveBeenCalledTimes(1);

    expect(audit.recordTransition).toHaveBeenCalledTimes(1);

    const operationId = audit.recordSuperseded.mock.calls[0]?.[1]?.operationId;

    expect(operationId).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i);

    expect(audit.recordSuperseded).toHaveBeenCalledWith(tx, {
      curriculumId,
      curriculumVersionId: previousVersionId,
      replacementVersionId: versionId,
      actorUserId,
      operationId,
    });

    expect(audit.recordTransition).toHaveBeenCalledWith(tx, {
      curriculumId,
      curriculumVersionId: versionId,
      actorUserId,
      operationId,
      previousStatus: CurriculumStatus.APPROVED,
      resultingStatus: CurriculumStatus.PUBLISHED,
    });
  });

  it('publishes without archiving when no published version exists', async () => {
    version.status = CurriculumStatus.APPROVED;

    tx.curriculumVersion.findMany.mockResolvedValue([]);

    const result = await service.publish(input);

    expect(result.status).toBe(CurriculumStatus.PUBLISHED);

    expect(result.archivedVersionCount).toBe(0);

    expect(tx.curriculumVersion.updateMany).not.toHaveBeenCalled();

    expect(audit.recordSuperseded).not.toHaveBeenCalled();

    expect(audit.recordTransition).toHaveBeenCalledTimes(1);
  });

  it('rejects publication when the previous version changes concurrently', async () => {
    version.status = CurriculumStatus.APPROVED;

    tx.curriculumVersion.updateMany.mockResolvedValue({
      count: 0,
    });

    await expect(service.publish(input)).rejects.toThrow('Published version changed concurrently');

    expect(tx.curriculumVersion.update).not.toHaveBeenCalled();

    expect(audit.recordSuperseded).not.toHaveBeenCalled();

    expect(audit.recordTransition).not.toHaveBeenCalled();
  });

  it('rejects publication when database timestamp is unavailable', async () => {
    version.status = CurriculumStatus.APPROVED;

    tx.curriculumVersion.findMany.mockResolvedValue([]);

    tx.$queryRaw.mockResolvedValue([]);

    await expect(service.publish(input)).rejects.toThrow('Database timestamp unavailable');

    expect(tx.curriculumVersion.update).not.toHaveBeenCalled();

    expect(audit.recordTransition).not.toHaveBeenCalled();
  });

  it('rejects publication when superseded audit recording fails', async () => {
    version.status = CurriculumStatus.APPROVED;

    audit.recordSuperseded.mockRejectedValue(new Error('Audit persistence failed'));

    await expect(service.publish(input)).rejects.toThrow('Audit persistence failed');

    expect(tx.curriculumVersion.update).not.toHaveBeenCalled();

    expect(audit.recordTransition).not.toHaveBeenCalled();
  });

  it('rejects transition when audit recording fails', async () => {
    audit.recordTransition.mockRejectedValue(new Error('Audit persistence failed'));

    await expect(service.submitForReview(input)).rejects.toThrow('Audit persistence failed');

    expect(tx.curriculumVersion.update).toHaveBeenCalledTimes(1);

    expect(audit.recordTransition).toHaveBeenCalledTimes(1);
  });

  it('rejects unchanged curriculum status', async () => {
    version.status = CurriculumStatus.PUBLISHED;

    await expect(service.publish(input)).rejects.toBeInstanceOf(ConflictException);

    expect(validation.validate).not.toHaveBeenCalled();

    expect(tx.curriculumVersion.update).not.toHaveBeenCalled();

    expect(audit.recordTransition).not.toHaveBeenCalled();
  });
});
