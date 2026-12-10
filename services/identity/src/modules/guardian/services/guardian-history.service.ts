import {
  HttpException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';

import type { Prisma } from '../../../generated/prisma/client.js';

import { GuardianChildRelationshipStatus } from '../../../generated/prisma/enums.js';

import { PrismaService } from '../../database/prisma.service.js';

import { GUARDIAN_OPERATION } from '../constants/guardian-permissions.constants.js';

import type {
  GuardianAuditHistoryResult,
  GuardianConsentHistoryResult,
  GuardianHistoryInput,
  GuardianHistoryPagination,
} from '../types/guardian-history.types.js';

import { GuardianAuthorizationService } from './guardian-authorization.service.js';

const CONSENT_HISTORY_SELECT = {
  id: true,
  policyVersionId: true,
  action: true,
  recordedAt: true,
  policyVersion: {
    select: {
      policyCode: true,
      version: true,
      documentHash: true,
    },
  },
} satisfies Prisma.GuardianConsentRecordSelect;

const AUDIT_HISTORY_SELECT = {
  id: true,
  action: true,
  changed: true,
  createdAt: true,
} satisfies Prisma.GuardianChildAuditEventSelect;

type HistoryOperation =
  typeof GUARDIAN_OPERATION.CONSENT_READ | typeof GUARDIAN_OPERATION.AUDIT_READ;

@Injectable()
export class GuardianHistoryService {
  private readonly logger = new Logger(GuardianHistoryService.name);

  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaService,

    @Inject(GuardianAuthorizationService)
    private readonly authorization: GuardianAuthorizationService,
  ) {}

  listConsents(
    input: GuardianHistoryInput,
  ): Promise<GuardianConsentHistoryResult> {
    return this.execute(async (transaction) => {
      const relationshipId = await this.resolveRelationship(
        transaction,
        input,
        GUARDIAN_OPERATION.CONSENT_READ,
      );

      const where = {
        relationshipId,
      };

      const records = await transaction.guardianConsentRecord.findMany({
        where,
        select: CONSENT_HISTORY_SELECT,
        orderBy: {
          eventSequence: 'desc',
        },
        skip: input.offset,
        take: input.limit,
      });

      const total = await transaction.guardianConsentRecord.count({
        where,
      });

      return {
        items: records.map((record) => ({
          recordId: record.id,
          policyVersionId: record.policyVersionId,
          policyCode: record.policyVersion.policyCode,
          policyVersion: record.policyVersion.version,
          documentHash: record.policyVersion.documentHash,
          action: record.action,
          recordedAt: record.recordedAt,
        })),

        pagination: this.createPagination(input, total, records.length),
      };
    });
  }

  listAuditEvents(
    input: GuardianHistoryInput,
  ): Promise<GuardianAuditHistoryResult> {
    return this.execute(async (transaction) => {
      const relationshipId = await this.resolveRelationship(
        transaction,
        input,
        GUARDIAN_OPERATION.AUDIT_READ,
      );

      const where = {
        relationshipId,
      };

      const records = await transaction.guardianChildAuditEvent.findMany({
        where,
        select: AUDIT_HISTORY_SELECT,
        orderBy: [
          {
            createdAt: 'desc',
          },
          {
            id: 'desc',
          },
        ],
        skip: input.offset,
        take: input.limit,
      });

      const total = await transaction.guardianChildAuditEvent.count({
        where,
      });

      return {
        items: records.map((record) => ({
          eventId: record.id,
          action: record.action,
          changed: record.changed,
          createdAt: record.createdAt,
        })),

        pagination: this.createPagination(input, total, records.length),
      };
    });
  }

  private async resolveRelationship(
    transaction: Prisma.TransactionClient,
    input: GuardianHistoryInput,
    operation: HistoryOperation,
  ): Promise<string> {
    const guardian = await this.authorization.authorizeChild(
      transaction,
      input.actor,
      input.childUserId,
      operation,
    );

    const relationship = await transaction.guardianChildRelationship.findFirst({
      where: {
        guardianUserId: guardian.userId,
        childUserId: input.childUserId,
        status: GuardianChildRelationshipStatus.ACTIVE,
        endedAt: null,
      },
      select: {
        id: true,
      },
    });

    if (!relationship) {
      throw new NotFoundException('Child profile not found');
    }

    return relationship.id;
  }

  private createPagination(
    input: GuardianHistoryInput,
    total: number,
    returned: number,
  ): GuardianHistoryPagination {
    return {
      limit: input.limit,
      offset: input.offset,
      total,
      hasMore: input.offset + returned < total,
    };
  }

  private async execute<T>(
    callback: (transaction: Prisma.TransactionClient) => Promise<T>,
  ): Promise<T> {
    try {
      return await this.prisma.$transaction(callback);
    } catch (error) {
      if (error instanceof HttpException) {
        throw error;
      }

      this.logger.error('Guardian history operation failed');

      throw new ServiceUnavailableException(
        'Guardian history operation unavailable',
      );
    }
  }
}
