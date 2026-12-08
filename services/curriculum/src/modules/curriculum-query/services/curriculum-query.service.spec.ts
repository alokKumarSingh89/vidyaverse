import { randomUUID } from 'node:crypto';

import { NotFoundException } from '@nestjs/common';

import { beforeEach, describe, expect, it, vi } from 'vitest';

import { CatalogStatus, CurriculumStatus } from '../../../generated/prisma/enums.js';

import type { PrismaService } from '../../database/prisma.service.js';

import { CurriculumQueryService } from './curriculum-query.service.js';

describe('CurriculumQueryService', () => {
  const curriculumId = randomUUID();
  const versionId = randomUUID();
  const unitId = randomUUID();
  const conceptId = randomUUID();

  const tx = {
    curriculum: {
      count: vi.fn(),
      findMany: vi.fn(),
      findUnique: vi.fn(),
    },

    curriculumVersion: {
      count: vi.fn(),
      findMany: vi.fn(),
      findUnique: vi.fn(),
    },

    curriculumUnit: {
      count: vi.fn(),
      findMany: vi.fn(),
      findFirst: vi.fn(),
    },

    learningConcept: {
      count: vi.fn(),
      findMany: vi.fn(),
      findFirst: vi.fn(),
    },
  };

  const transaction = vi.fn();

  const prisma = {
    ...tx,
    $transaction: transaction,
  };

  const service = new CurriculumQueryService(prisma as unknown as PrismaService);

  const pagination = {
    page: 1,
    limit: 20,
  };

  beforeEach(() => {
    vi.resetAllMocks();

    transaction.mockImplementation(async (callback: (client: typeof tx) => Promise<unknown>) =>
      callback(tx),
    );

    tx.curriculum.count.mockResolvedValue(1);
    tx.curriculum.findMany.mockResolvedValue([{ id: curriculumId }]);

    tx.curriculum.findUnique.mockResolvedValue({
      id: curriculumId,
    });

    tx.curriculumVersion.count.mockResolvedValue(1);

    tx.curriculumVersion.findMany.mockResolvedValue([{ id: versionId }]);

    tx.curriculumVersion.findUnique.mockResolvedValue({
      id: versionId,
    });

    tx.curriculumUnit.count.mockResolvedValue(1);

    tx.curriculumUnit.findMany.mockResolvedValue([{ id: unitId }]);

    tx.curriculumUnit.findFirst.mockResolvedValue({
      id: unitId,
    });

    tx.learningConcept.count.mockResolvedValue(1);

    tx.learningConcept.findMany.mockResolvedValue([{ id: conceptId }]);

    tx.learningConcept.findFirst.mockResolvedValue({
      id: conceptId,
    });
  });

  it('returns paginated curricula', async () => {
    const result = await service.listCurricula(pagination);

    expect(result.items).toEqual([{ id: curriculumId }]);

    expect(result.pagination.total).toBe(1);
  });

  it('uses bounded pagination', async () => {
    await service.listCurricula({
      page: 3,
      limit: 10,
    });

    expect(tx.curriculum.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        skip: 20,
        take: 10,
      }),
    );
  });

  it('filters curriculum status', async () => {
    await service.listCurricula({
      ...pagination,
      status: CatalogStatus.ACTIVE,
    });

    expect(tx.curriculum.count).toHaveBeenCalledWith({
      where: {
        status: CatalogStatus.ACTIVE,
      },
    });
  });

  it('filters by program course', async () => {
    const programCourseId = randomUUID();

    await service.listCurricula({
      ...pagination,
      programCourseId,
    });

    expect(tx.curriculum.count).toHaveBeenCalledWith({
      where: {
        programCourseId,
      },
    });
  });

  it('supports case-insensitive search', async () => {
    await service.listCurricula({
      ...pagination,
      search: 'Mathematics',
    });

    expect(tx.curriculum.count).toHaveBeenCalledWith({
      where: {
        OR: [
          {
            name: {
              contains: 'Mathematics',
              mode: 'insensitive',
            },
          },
          {
            code: {
              contains: 'Mathematics',
              mode: 'insensitive',
            },
          },
        ],
      },
    });
  });

  it('uses consistent count and list filters', async () => {
    await service.listCurricula({
      ...pagination,
      search: 'Mathematics',
      status: CatalogStatus.ACTIVE,
    });

    const countArgs = tx.curriculum.count.mock.calls[0]?.[0];

    const listArgs = tx.curriculum.findMany.mock.calls[0]?.[0];

    expect(countArgs.where).toEqual(listArgs.where);
  });

  it('uses a repeatable read transaction', async () => {
    await service.listCurricula(pagination);

    expect(transaction).toHaveBeenCalledWith(expect.any(Function), {
      isolationLevel: 'RepeatableRead',
      maxWait: 5000,
      timeout: 10000,
    });
  });

  it('uses deterministic curriculum ordering', async () => {
    await service.listCurricula(pagination);

    expect(tx.curriculum.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        orderBy: [{ name: 'asc' }, { id: 'asc' }],
      }),
    );
  });

  it('scopes versions to the requested curriculum', async () => {
    await service.listVersions(curriculumId, pagination);

    expect(tx.curriculumVersion.count).toHaveBeenCalledWith({
      where: { curriculumId },
    });
  });

  it('filters curriculum version status', async () => {
    await service.listVersions(curriculumId, {
      ...pagination,
      status: CurriculumStatus.PUBLISHED,
    });

    expect(tx.curriculumVersion.count).toHaveBeenCalledWith({
      where: {
        curriculumId,
        status: CurriculumStatus.PUBLISHED,
      },
    });
  });

  it('rejects missing curricula', async () => {
    tx.curriculum.findUnique.mockResolvedValue(null);

    await expect(service.listVersions(curriculumId, pagination)).rejects.toThrow(NotFoundException);

    expect(tx.curriculumVersion.findMany).not.toHaveBeenCalled();
  });

  it('returns curriculum version details', async () => {
    await expect(service.getVersion(versionId)).resolves.toEqual({
      id: versionId,
    });
  });

  it('rejects missing curriculum versions', async () => {
    tx.curriculumVersion.findUnique.mockResolvedValue(null);

    await expect(service.getVersion(versionId)).rejects.toThrow(NotFoundException);
  });

  it('scopes units to the requested version', async () => {
    await service.listUnits(versionId, pagination);

    expect(tx.curriculumUnit.count).toHaveBeenCalledWith({
      where: {
        curriculumVersionId: versionId,
      },
    });
  });

  it('rejects unit queries for missing versions', async () => {
    tx.curriculumVersion.findUnique.mockResolvedValue(null);

    await expect(service.listUnits(versionId, pagination)).rejects.toThrow(NotFoundException);

    expect(tx.curriculumUnit.findMany).not.toHaveBeenCalled();
  });

  it('scopes concepts to the requested version', async () => {
    await service.listConcepts(versionId, pagination);

    expect(tx.learningConcept.count).toHaveBeenCalledWith({
      where: {
        curriculumVersionId: versionId,
      },
    });
  });

  it('filters concepts by unit', async () => {
    await service.listConcepts(versionId, {
      ...pagination,
      unitId,
    });

    expect(tx.learningConcept.count).toHaveBeenCalledWith({
      where: {
        curriculumVersionId: versionId,
        curriculumUnitId: unitId,
      },
    });
  });

  it('rejects units outside the requested version', async () => {
    tx.curriculumUnit.findFirst.mockResolvedValue(null);

    await expect(
      service.listConcepts(versionId, {
        ...pagination,
        unitId,
      }),
    ).rejects.toThrow(NotFoundException);

    expect(tx.curriculumUnit.findFirst).toHaveBeenCalledWith({
      where: {
        id: unitId,
        curriculumVersionId: versionId,
      },
      select: { id: true },
    });

    expect(tx.learningConcept.findMany).not.toHaveBeenCalled();
  });

  it('scopes concept details to the requested version', async () => {
    await service.getConcept(versionId, conceptId);

    expect(tx.learningConcept.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id: conceptId,
          curriculumVersionId: versionId,
        },
      }),
    );
  });

  it('rejects missing or cross-version concepts', async () => {
    tx.learningConcept.findFirst.mockResolvedValue(null);

    await expect(service.getConcept(versionId, conceptId)).rejects.toThrow(NotFoundException);
  });
});
