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
}
