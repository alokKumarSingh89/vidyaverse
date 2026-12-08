import {
  BadRequestException,
  HttpException,
  Inject,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';

import type { CurriculumVersion, Prisma } from '../../../generated/prisma/client.js';

import { PrismaService } from '../../database/prisma.service.js';

import { CurriculumLockRepository } from '../repositories/curriculum-lock.repository.js';

import { CURRICULUM_TRANSACTION_POLICY } from '../constants/curriculum-transaction.constants.js';

import { assertCurriculumEditable } from '../utils/curriculum-lifecycle.util.js';

@Injectable()
export class CurriculumTransactionService {
  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaService,

    @Inject(CurriculumLockRepository)
    private readonly locks: CurriculumLockRepository,
  ) {}

  async execute<T>(
    versionId: string,
    operation: (tx: Prisma.TransactionClient, version: CurriculumVersion) => Promise<T>,
  ): Promise<T> {
    if (
      typeof versionId !== 'string' ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(versionId)
    ) {
      throw new BadRequestException('Invalid curriculum version identifier');
    }

    try {
      return await this.prisma.$transaction(
        async (tx) => {
          const version = await this.locks.lockVersion(tx, versionId);

          return operation(tx, version);
        },
        {
          isolationLevel: 'ReadCommitted',
          maxWait: CURRICULUM_TRANSACTION_POLICY.maxWait,
          timeout: CURRICULUM_TRANSACTION_POLICY.timeout,
        },
      );
    } catch (error) {
      if (error instanceof HttpException) {
        throw error;
      }

      throw new ServiceUnavailableException('Curriculum operation unavailable');
    }
  }

  async executeDraft<T>(
    versionId: string,
    operation: (tx: Prisma.TransactionClient, version: CurriculumVersion) => Promise<T>,
  ): Promise<T> {
    return this.execute(versionId, async (tx, version) => {
      assertCurriculumEditable(version.status);

      return operation(tx, version);
    });
  }
}
