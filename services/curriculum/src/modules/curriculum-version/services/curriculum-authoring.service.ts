import { acquireCatalogMutationLock } from '../../academic-catalog/utils/catalog-transaction.util.js';
import { resolveProgramCourseRelations } from '../../academic-catalog/utils/program-course-relations.util.js';

import { ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';

import { CatalogStatus, CurriculumStatus } from '../../../generated/prisma/enums.js';

import { PrismaService } from '../../database/prisma.service.js';

import { CurriculumLockRepository } from '../repositories/curriculum-lock.repository.js';

import { CurriculumTransactionService } from './curriculum-transaction.service.js';

import { CURRICULUM_TRANSACTION_POLICY } from '../constants/curriculum-transaction.constants.js';

import { calculateNextVersion } from '../utils/clone-policy.util.js';

import { throwAuthoringError } from '../utils/authoring-error.util.js';

import type {
  CreateCurriculumDto,
  CreateCurriculumVersionDto,
  CreateCurriculumUnitDto,
  CreateLearningConceptDto,
  CreateLearningObjectiveDto,
} from '../dto/curriculum-authoring.dto.js';

@Injectable()
export class CurriculumAuthoringService {
  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaService,

    @Inject(CurriculumLockRepository)
    private readonly locks: CurriculumLockRepository,

    @Inject(CurriculumTransactionService)
    private readonly transactions: CurriculumTransactionService,
  ) {}

  async createCurriculum(input: CreateCurriculumDto) {
    try {
      return await this.prisma.$transaction(async (tx) => {
        await acquireCatalogMutationLock(tx);

        const course = await tx.programCourse.findUnique({
          where: {
            id: input.programCourseId,
          },
        });

        if (!course) {
          throw new NotFoundException('Academic program course not found');
        }

        if (course.status !== CatalogStatus.ACTIVE) {
          throw new ConflictException('Academic program course is not active');
        }

        await resolveProgramCourseRelations(tx, {
          code: course.code,
          academicTermId: course.academicTermId,
          subjectId: course.subjectId,
          academicSpecializationId: course.academicSpecializationId,
          requirementType: course.requirementType,
          credits: course.credits?.toNumber() ?? null,
          theoryHours: course.theoryHours,
          practicalHours: course.practicalHours,
          sortOrder: course.sortOrder,
          status: course.status,
        });

        return tx.curriculum.create({
          data: {
            programCourseId: input.programCourseId,
            code: input.code,
            name: input.name,
            status: CatalogStatus.ACTIVE,

            ...(input.description !== undefined ? { description: input.description } : {}),
          },
        });
      });
    } catch (error) {
      throwAuthoringError(error);
    }
  }

  async createVersion(
    curriculumId: string,
    input: CreateCurriculumVersionDto,
    actorUserId: string,
  ) {
    try {
      return await this.prisma.$transaction(
        async (tx) => {
          await this.locks.lockCurriculum(tx, curriculumId);

          const curriculum = await tx.curriculum.findUniqueOrThrow({
            where: {
              id: curriculumId,
            },
          });

          if (curriculum.status !== CatalogStatus.ACTIVE) {
            throw new ConflictException('Curriculum is not active');
          }

          const maximum = await tx.curriculumVersion.aggregate({
            where: {
              curriculumId,
            },
            _max: {
              version: true,
            },
          });

          const versionNumber =
            maximum._max.version === null ? 1 : calculateNextVersion(maximum._max.version);

          return tx.curriculumVersion.create({
            data: {
              curriculumId,
              version: versionNumber,
              title: input.title,
              status: CurriculumStatus.DRAFT,
              defaultLocale: input.defaultLocale ?? 'en',
              createdByUserId: actorUserId,

              ...(input.description !== undefined ? { description: input.description } : {}),

              ...(input.changeSummary !== undefined ? { changeSummary: input.changeSummary } : {}),
            },
          });
        },
        {
          isolationLevel: 'ReadCommitted',
          maxWait: CURRICULUM_TRANSACTION_POLICY.maxWait,
          timeout: CURRICULUM_TRANSACTION_POLICY.timeout,
        },
      );
    } catch (error) {
      throwAuthoringError(error);
    }
  }

  async createUnit(versionId: string, input: CreateCurriculumUnitDto) {
    return this.transactions.executeDraft(versionId, async (tx) => {
      try {
        const count = await tx.curriculumUnit.count({
          where: {
            curriculumVersionId: versionId,
          },
        });

        if (count >= CURRICULUM_TRANSACTION_POLICY.maxUnits) {
          throw new ConflictException('Curriculum unit limit exceeded');
        }

        if (input.parentUnitId !== undefined) {
          const parent = await tx.curriculumUnit.findFirst({
            where: {
              id: input.parentUnitId,
              curriculumVersionId: versionId,
            },
          });

          if (!parent) {
            throw new NotFoundException('Parent curriculum unit not found');
          }
        }

        return await tx.curriculumUnit.create({
          data: {
            ...input,
            curriculumVersionId: versionId,
          },
        });
      } catch (error) {
        throwAuthoringError(error);
      }
    });
  }

  async createConcept(versionId: string, input: CreateLearningConceptDto) {
    return this.transactions.executeDraft(versionId, async (tx) => {
      try {
        const unit = await tx.curriculumUnit.findFirst({
          where: {
            id: input.curriculumUnitId,
            curriculumVersionId: versionId,
          },
        });

        if (!unit) {
          throw new NotFoundException('Curriculum unit not found');
        }

        return await tx.learningConcept.create({
          data: {
            ...input,
            curriculumVersionId: versionId,
          },
        });
      } catch (error) {
        throwAuthoringError(error);
      }
    });
  }

  async createObjective(versionId: string, conceptId: string, input: CreateLearningObjectiveDto) {
    return this.transactions.executeDraft(versionId, async (tx) => {
      try {
        const concept = await tx.learningConcept.findFirst({
          where: {
            id: conceptId,
            curriculumVersionId: versionId,
          },
        });

        if (!concept) {
          throw new NotFoundException('Learning concept not found');
        }

        return await tx.learningObjective.create({
          data: {
            ...input,
            learningConceptId: conceptId,
          },
        });
      } catch (error) {
        throwAuthoringError(error);
      }
    });
  }
}
