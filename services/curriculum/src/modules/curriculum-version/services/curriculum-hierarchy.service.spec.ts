import { ConflictException, NotFoundException } from '@nestjs/common';

import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { CurriculumTransactionService } from './curriculum-transaction.service.js';

import { CurriculumHierarchyService } from './curriculum-hierarchy.service.js';

describe('CurriculumHierarchyService', () => {
  const tx = {
    curriculumUnit: {
      findMany: vi.fn(),
      update: vi.fn(),
    },
  };

  const transactions = {
    executeDraft: vi.fn(),
  };

  const service = new CurriculumHierarchyService(
    transactions as unknown as CurriculumTransactionService,
  );

  beforeEach(() => {
    vi.resetAllMocks();

    transactions.executeDraft.mockImplementation(async (_id, operation) => operation(tx));

    tx.curriculumUnit.findMany.mockResolvedValue([
      {
        id: 'A',
        parentUnitId: null,
      },
      {
        id: 'B',
        parentUnitId: 'A',
      },
      {
        id: 'C',
        parentUnitId: 'B',
      },
    ]);

    tx.curriculumUnit.update.mockResolvedValue({
      id: 'C',
    });
  });

  it('moves a unit to another parent', async () => {
    await service.moveUnit({
      versionId: 'version',
      unitId: 'C',
      parentUnitId: 'A',
    });

    expect(tx.curriculumUnit.update).toHaveBeenCalledWith({
      where: {
        id_curriculumVersionId: {
          id: 'C',
          curriculumVersionId: 'version',
        },
      },
      data: {
        parentUnitId: 'A',
      },
    });
  });

  it('moves a unit to the root', async () => {
    await service.moveUnit({
      versionId: 'version',
      unitId: 'C',
      parentUnitId: null,
    });

    expect(tx.curriculumUnit.update).toHaveBeenCalled();
  });

  it('rejects self parenting', async () => {
    await expect(
      service.moveUnit({
        versionId: 'version',
        unitId: 'A',
        parentUnitId: 'A',
      }),
    ).rejects.toBeInstanceOf(ConflictException);

    expect(tx.curriculumUnit.update).not.toHaveBeenCalled();
  });

  it('rejects indirect circular hierarchy', async () => {
    await expect(
      service.moveUnit({
        versionId: 'version',
        unitId: 'A',
        parentUnitId: 'C',
      }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('rejects unknown units', async () => {
    await expect(
      service.moveUnit({
        versionId: 'version',
        unitId: 'UNKNOWN',
        parentUnitId: 'A',
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('rejects unknown parents', async () => {
    await expect(
      service.moveUnit({
        versionId: 'version',
        unitId: 'A',
        parentUnitId: 'UNKNOWN',
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
