import { randomUUID } from 'node:crypto';

import { ConflictException, NotFoundException } from '@nestjs/common';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import type { PrismaClient } from '../src/generated/prisma/client.js';

import { CurriculumStatus } from '../src/generated/prisma/enums.js';

import { CurriculumCloningRepository } from '../src/modules/curriculum-version/repositories/curriculum-cloning.repository.js';

import { CurriculumLockRepository } from '../src/modules/curriculum-version/repositories/curriculum-lock.repository.js';

import { createTestDatabase } from './helpers/test-database.js';

import { createCurriculumCloningFixture } from './helpers/curriculum-cloning-test-fixture.js';

import { withRollbackTransaction } from './helpers/rollback-transaction.js';

describe('Curriculum cloning - PostgreSQL', () => {
  let prisma: PrismaClient;

  const repository = new CurriculumCloningRepository();

  const locks = new CurriculumLockRepository();

  beforeAll(async () => {
    prisma = createTestDatabase();

    await prisma.$connect();
  });

  afterAll(async () => {
    await prisma?.$disconnect();
  });

  it('creates a new draft curriculum version', async () => {
    await withRollbackTransaction(prisma, async (tx) => {
      const fixture = await createCurriculumCloningFixture(tx);

      await locks.lockVersion(tx, fixture.version.id);

      const result = await repository.clone(tx, {
        sourceVersionId: fixture.version.id,
        actorUserId: fixture.actorUserId,
        title: 'Geometry V2',
      });

      const target = await tx.curriculumVersion.findUniqueOrThrow({
        where: { id: result.versionId },
      });

      expect(target.version).toBe(2);
      expect(target.title).toBe('Geometry V2');
      expect(target.status).toBe(CurriculumStatus.DRAFT);

      expect(target.publishedAt).toBeNull();
      expect(target.publishedByUserId).toBeNull();
      expect(target.reviewedByUserId).toBeNull();

      expect(result).toMatchObject({
        clonedUnits: 2,
        clonedConcepts: 2,
        clonedObjectives: 2,
        clonedExperiences: 2,
        clonedPrerequisites: 1,
        clonedTranslations: 3,
      });
    });
  });

  it('preserves nested curriculum hierarchy', async () => {
    await withRollbackTransaction(prisma, async (tx) => {
      const fixture = await createCurriculumCloningFixture(tx);

      await locks.lockVersion(tx, fixture.version.id);

      const result = await repository.clone(tx, {
        sourceVersionId: fixture.version.id,
        actorUserId: fixture.actorUserId,
      });

      const chapter = await tx.curriculumUnit.findFirstOrThrow({
        where: {
          curriculumVersionId: result.versionId,
          code: 'GEOMETRY',
        },
      });

      const topic = await tx.curriculumUnit.findFirstOrThrow({
        where: {
          curriculumVersionId: result.versionId,
          code: 'SOLIDS',
        },
      });

      expect(chapter.id).not.toBe(fixture.chapter.id);

      expect(topic.id).not.toBe(fixture.topic.id);

      expect(topic.parentUnitId).toBe(chapter.id);
    });
  });

  it('remaps interactive experience references', async () => {
    await withRollbackTransaction(prisma, async (tx) => {
      const fixture = await createCurriculumCloningFixture(tx);

      await locks.lockVersion(tx, fixture.version.id);

      const result = await repository.clone(tx, {
        sourceVersionId: fixture.version.id,
        actorUserId: fixture.actorUserId,
      });

      const concept = await tx.learningConcept.findFirstOrThrow({
        where: {
          curriculumVersionId: result.versionId,
          code: 'CUBE',
        },
        include: {
          objectives: true,
          experiences: true,
        },
      });

      const objective = concept.objectives[0];

      const experience = concept.experiences.find((item) => item.code === 'CUBE_EXPLORER');

      const alternative = concept.experiences.find((item) => item.code === 'CUBE_ALTERNATIVE');

      if (!objective || !experience || !alternative) {
        throw new Error('Cloned content missing');
      }

      expect(objective.id).not.toBe(fixture.objective.id);

      expect(experience.id).not.toBe(fixture.experience.id);

      expect(alternative.id).not.toBe(fixture.alternative.id);

      expect(experience.configuration).toEqual({
        ...fixture.configuration,

        learningObjectiveIds: [objective.id],

        accessibility: {
          ...fixture.configuration.accessibility,
          alternativeExperienceId: alternative.id,
        },
      });
    });
  });

  it('remaps prerequisite relationships', async () => {
    await withRollbackTransaction(prisma, async (tx) => {
      const fixture = await createCurriculumCloningFixture(tx);

      await locks.lockVersion(tx, fixture.version.id);

      const result = await repository.clone(tx, {
        sourceVersionId: fixture.version.id,
        actorUserId: fixture.actorUserId,
      });

      const prerequisite = await tx.learningConceptPrerequisite.findFirstOrThrow({
        where: {
          curriculumVersionId: result.versionId,
        },
        include: {
          learningConcept: true,
          prerequisiteConcept: true,
        },
      });

      expect(prerequisite.learningConcept.code).toBe('CUBE');

      expect(prerequisite.prerequisiteConcept.code).toBe('BASIC_SHAPES');

      expect(prerequisite.learningConceptId).not.toBe(fixture.concept.id);

      expect(prerequisite.prerequisiteConceptId).not.toBe(fixture.foundation.id);

      expect(prerequisite.prerequisiteConcept.curriculumVersionId).toBe(result.versionId);
    });
  });

  it('preserves multilingual content', async () => {
    await withRollbackTransaction(prisma, async (tx) => {
      const fixture = await createCurriculumCloningFixture(tx);

      await locks.lockVersion(tx, fixture.version.id);

      const result = await repository.clone(tx, {
        sourceVersionId: fixture.version.id,
        actorUserId: fixture.actorUserId,
      });

      const translations = await tx.learningExperienceTranslation.findMany({
        where: {
          learningExperience: {
            learningConcept: {
              curriculumVersionId: result.versionId,
            },
          },
        },
      });

      expect(translations).toHaveLength(1);

      expect(translations[0]).toMatchObject({
        locale: 'hi',
        title: 'इंटरैक्टिव घन',
      });

      expect(translations[0]?.learningExperienceId).not.toBe(fixture.experience.id);
    });
  });

  it('does not modify the published source', async () => {
    await withRollbackTransaction(prisma, async (tx) => {
      const fixture = await createCurriculumCloningFixture(tx);

      await locks.lockVersion(tx, fixture.version.id);

      const before = await tx.curriculumVersion.findUniqueOrThrow({
        where: { id: fixture.version.id },
      });

      await repository.clone(tx, {
        sourceVersionId: fixture.version.id,
        actorUserId: fixture.actorUserId,
      });

      const after = await tx.curriculumVersion.findUniqueOrThrow({
        where: { id: fixture.version.id },
      });

      expect(after).toEqual(before);

      const experience = await tx.learningExperience.findUniqueOrThrow({
        where: { id: fixture.experience.id },
      });

      expect(experience).toEqual(fixture.experience);
    });
  });

  it('allocates successive version numbers', async () => {
    await withRollbackTransaction(prisma, async (tx) => {
      const fixture = await createCurriculumCloningFixture(tx);

      await locks.lockVersion(tx, fixture.version.id);

      const input = {
        sourceVersionId: fixture.version.id,
        actorUserId: fixture.actorUserId,
      };

      const first = await repository.clone(tx, input);

      const second = await repository.clone(tx, input);

      expect(first.version).toBe(2);
      expect(second.version).toBe(3);
      expect(first.versionId).not.toBe(second.versionId);
    });
  });

  it('rejects cloning draft versions', async () => {
    await withRollbackTransaction(prisma, async (tx) => {
      const fixture = await createCurriculumCloningFixture(tx);

      const draft = await tx.curriculumVersion.create({
        data: {
          curriculumId: fixture.curriculum.id,
          version: 2,
          title: 'Draft',
          status: CurriculumStatus.DRAFT,
        },
      });

      await expect(
        repository.clone(tx, {
          sourceVersionId: draft.id,
          actorUserId: fixture.actorUserId,
        }),
      ).rejects.toThrow(ConflictException);
    });
  });

  it('rejects unknown source versions', async () => {
    await withRollbackTransaction(prisma, async (tx) => {
      await expect(
        repository.clone(tx, {
          sourceVersionId: randomUUID(),
          actorUserId: randomUUID(),
        }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  it('rolls back all cloned records after failure', async () => {
    const failure = new Error('Simulated transaction failure');

    let targetVersionId: string | undefined;

    let curriculumId: string | undefined;

    await expect(
      prisma.$transaction(
        async (tx) => {
          const fixture = await createCurriculumCloningFixture(tx);

          curriculumId = fixture.curriculum.id;

          await locks.lockVersion(tx, fixture.version.id);

          const result = await repository.clone(tx, {
            sourceVersionId: fixture.version.id,
            actorUserId: fixture.actorUserId,
          });

          targetVersionId = result.versionId;

          throw failure;
        },
        {
          maxWait: 10000,
          timeout: 30000,
        },
      ),
    ).rejects.toBe(failure);

    if (!targetVersionId || !curriculumId) {
      throw new Error('Clone was not created');
    }

    expect(
      await prisma.curriculumVersion.count({
        where: { id: targetVersionId },
      }),
    ).toBe(0);

    expect(
      await prisma.curriculumUnit.count({
        where: {
          curriculumVersionId: targetVersionId,
        },
      }),
    ).toBe(0);

    expect(
      await prisma.learningConcept.count({
        where: {
          curriculumVersionId: targetVersionId,
        },
      }),
    ).toBe(0);

    expect(
      await prisma.curriculum.count({
        where: { id: curriculumId },
      }),
    ).toBe(0);
  });
});
