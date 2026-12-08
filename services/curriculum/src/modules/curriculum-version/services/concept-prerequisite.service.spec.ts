import { ConflictException, NotFoundException } from '@nestjs/common';

import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { CurriculumTransactionService } from './curriculum-transaction.service.js';

import { ConceptPrerequisiteService } from './concept-prerequisite.service.js';

describe('ConceptPrerequisiteService', () => {
  const tx = {
    learningConcept: {
      findMany: vi.fn(),
    },
    learningConceptPrerequisite: {
      findMany: vi.fn(),
      upsert: vi.fn(),
    },
  };

  const transactions = {
    executeDraft: vi.fn(),
  };

  const service = new ConceptPrerequisiteService(
    transactions as unknown as CurriculumTransactionService,
  );

  beforeEach(() => {
    vi.resetAllMocks();

    transactions.executeDraft.mockImplementation(async (_id, operation) => operation(tx));

    tx.learningConcept.findMany.mockResolvedValue([{ id: 'A' }, { id: 'B' }, { id: 'C' }]);

    tx.learningConceptPrerequisite.findMany.mockResolvedValue([
      {
        learningConceptId: 'B',
        prerequisiteConceptId: 'A',
      },
      {
        learningConceptId: 'C',
        prerequisiteConceptId: 'B',
      },
    ]);

    tx.learningConceptPrerequisite.upsert.mockResolvedValue({
      id: 'prerequisite',
    });
  });

  it('creates a valid prerequisite', async () => {
    await service.add({
      versionId: 'version',
      conceptId: 'C',
      prerequisiteConceptId: 'A',
    });

    expect(tx.learningConceptPrerequisite.upsert).toHaveBeenCalled();
  });

  it('rejects circular prerequisites', async () => {
    await expect(
      service.add({
        versionId: 'version',
        conceptId: 'A',
        prerequisiteConceptId: 'C',
      }),
    ).rejects.toBeInstanceOf(ConflictException);

    expect(tx.learningConceptPrerequisite.upsert).not.toHaveBeenCalled();
  });

  it('rejects self prerequisites', async () => {
    await expect(
      service.add({
        versionId: 'version',
        conceptId: 'A',
        prerequisiteConceptId: 'A',
      }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('rejects unknown concepts', async () => {
    await expect(
      service.add({
        versionId: 'version',
        conceptId: 'UNKNOWN',
        prerequisiteConceptId: 'A',
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('rejects unknown prerequisites', async () => {
    await expect(
      service.add({
        versionId: 'version',
        conceptId: 'A',
        prerequisiteConceptId: 'UNKNOWN',
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('supports idempotent prerequisite creation', async () => {
    await service.add({
      versionId: 'version',
      conceptId: 'B',
      prerequisiteConceptId: 'A',
    });

    expect(tx.learningConceptPrerequisite.upsert).toHaveBeenCalledWith({
      where: {
        learningConceptId_prerequisiteConceptId: {
          learningConceptId: 'B',
          prerequisiteConceptId: 'A',
        },
      },
      create: {
        curriculumVersionId: 'version',
        learningConceptId: 'B',
        prerequisiteConceptId: 'A',
      },
      update: {},
    });
  });
});
