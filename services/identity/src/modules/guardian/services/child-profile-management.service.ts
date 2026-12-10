import {
  ConflictException,
  HttpException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';

import { GuardianChildRelationshipStatus } from '../../../generated/prisma/enums.js';

import type { Prisma } from '../../../generated/prisma/client.js';

import { PrismaService } from '../../database/prisma.service.js';

import { GUARDIAN_OPERATION } from '../constants/guardian-permissions.constants.js';

import { GuardianAuthorizationService } from './guardian-authorization.service.js';

import type {
  ChildProfileSummary,
  ChildProfileListResult,
  DeletedChildProfileListResult,
  DeletedChildProfileSummary,
  ChildProfileUpdateResult,
  GetChildProfileInput,
  ListChildProfilesInput,
  UpdateChildProfileInput,
} from '../types/child-profile-management.types.js';

const CHILD_PROFILE_SELECT = {
  id: true,
  status: true,

  child: {
    select: {
      user: {
        select: {
          id: true,
          displayName: true,
          status: true,
          createdAt: true,
        },
      },
    },
  },
} satisfies Prisma.GuardianChildRelationshipSelect;

type ChildProfileRecord = Prisma.GuardianChildRelationshipGetPayload<{
  select: typeof CHILD_PROFILE_SELECT;
}>;

const DELETED_CHILD_PROFILE_SELECT = {
  id: true,
  status: true,

  child: {
    select: {
      user: {
        select: {
          ...CHILD_PROFILE_SELECT.child.select.user.select,
          deletedAt: true,
        },
      },
    },
  },
} satisfies Prisma.GuardianChildRelationshipSelect;

type DeletedChildProfileRecord = Prisma.GuardianChildRelationshipGetPayload<{
  select: typeof DELETED_CHILD_PROFILE_SELECT;
}>;

import { GuardianChildAuditAction } from '../../../generated/prisma/enums.js';

import { recordGuardianChildAudit } from '../utils/guardian-child-audit.util.js';

@Injectable()
export class ChildProfileManagementService {
  private readonly logger = new Logger(ChildProfileManagementService.name);

  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaService,

    @Inject(GuardianAuthorizationService)
    private readonly authorization: GuardianAuthorizationService,
  ) {}

  async list(input: ListChildProfilesInput): Promise<ChildProfileListResult> {
    return this.execute(async (transaction) => {
      const guardian = await this.authorization.authorize(
        transaction,
        input.actor,
        GUARDIAN_OPERATION.READ,
      );

      const where = this.createVisibilityFilter(guardian.userId);

      const records = await transaction.guardianChildRelationship.findMany({
        where,
        select: CHILD_PROFILE_SELECT,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: input.offset,
        take: input.limit,
      });

      const total = await transaction.guardianChildRelationship.count({
        where,
      });

      return {
        items: records.map((record) => this.map(record)),
        pagination: {
          limit: input.limit,
          offset: input.offset,
          total,
          hasMore: input.offset + records.length < total,
        },
      };
    });
  }

  async listDeleted(
    input: ListChildProfilesInput,
  ): Promise<DeletedChildProfileListResult> {
    return this.execute(async (transaction) => {
      const guardian = await this.authorization.authorize(
        transaction,
        input.actor,
        GUARDIAN_OPERATION.DELETED_LIST,
      );

      const where = this.createVisibilityFilter(guardian.userId, 'deleted');

      const records = await transaction.guardianChildRelationship.findMany({
        where,
        select: DELETED_CHILD_PROFILE_SELECT,
        orderBy: [{ child: { user: { deletedAt: 'desc' } } }, { id: 'desc' }],
        skip: input.offset,
        take: input.limit,
      });

      const total = await transaction.guardianChildRelationship.count({
        where,
      });

      return {
        items: records.map((record) => this.mapDeleted(record)),
        pagination: {
          limit: input.limit,
          offset: input.offset,
          total,
          hasMore: input.offset + records.length < total,
        },
      };
    });
  }

  async get(input: GetChildProfileInput): Promise<ChildProfileSummary> {
    return this.execute(async (transaction) => {
      const guardian = await this.authorization.authorizeChild(
        transaction,
        input.actor,
        input.childUserId,
        GUARDIAN_OPERATION.READ,
      );

      const record = await this.findVisibleChild(
        transaction,
        guardian.userId,
        input.childUserId,
      );

      return this.map(record);
    });
  }

  async update(
    input: UpdateChildProfileInput,
  ): Promise<ChildProfileUpdateResult> {
    return this.execute(async (transaction) => {
      const guardian = await this.authorization.authorizeChild(
        transaction,
        input.actor,
        input.childUserId,
        GUARDIAN_OPERATION.UPDATE,
      );

      const record = await this.findVisibleChild(
        transaction,
        guardian.userId,
        input.childUserId,
      );

      const current = this.map(record);

      if (current.displayName === input.displayName) {
        await recordGuardianChildAudit(transaction, {
          relationshipId: record.id,
          actor: input.actor,
          action: GuardianChildAuditAction.CHILD_UPDATED,
          changed: false,
        });

        return {
          ...current,
          changed: false,
        };
      }

      const updated = await transaction.user.updateMany({
        where: {
          id: input.childUserId,
          deletedAt: null,
          displayName: current.displayName,
        },
        data: {
          displayName: input.displayName,
        },
      });

      if (updated.count !== 1) {
        throw new ConflictException('Child profile changed concurrently');
      }

      await recordGuardianChildAudit(transaction, {
        relationshipId: record.id,
        actor: input.actor,
        action: GuardianChildAuditAction.CHILD_UPDATED,
        changed: true,
      });

      return {
        ...current,
        displayName: input.displayName,
        changed: true,
      };
    });
  }

  private createVisibilityFilter(
    guardianUserId: string,
    scope: 'ordinary' | 'deleted' = 'ordinary',
  ): Prisma.GuardianChildRelationshipWhereInput {
    return {
      guardianUserId,

      status: GuardianChildRelationshipStatus.ACTIVE,

      endedAt: null,

      child: {
        is: {
          user: {
            is: {
              deletedAt: scope === 'deleted' ? { not: null } : null,
            },
          },
        },
      },
    };
  }

  private async findVisibleChild(
    transaction: Prisma.TransactionClient,
    guardianUserId: string,
    childUserId: string,
  ): Promise<ChildProfileRecord> {
    const record = await transaction.guardianChildRelationship.findFirst({
      where: {
        ...this.createVisibilityFilter(guardianUserId),
        childUserId,
      },
      select: CHILD_PROFILE_SELECT,
    });

    if (!record) {
      throw new NotFoundException('Child profile not found');
    }

    return record;
  }

  private map(record: ChildProfileRecord): ChildProfileSummary {
    return {
      userId: record.child.user.id,
      displayName: record.child.user.displayName,
      status: record.child.user.status,
      relationshipId: record.id,
      relationshipStatus: record.status,
      createdAt: record.child.user.createdAt,
    };
  }

  private mapDeleted(
    record: DeletedChildProfileRecord,
  ): DeletedChildProfileSummary {
    const deletedAt = record.child.user.deletedAt;

    if (!(deletedAt instanceof Date) || !Number.isFinite(deletedAt.getTime())) {
      throw new Error('Invalid deleted child profile record');
    }

    return {
      ...this.map(record),
      deletedAt,
    };
  }

  private async execute<T>(
    operation: (transaction: Prisma.TransactionClient) => Promise<T>,
  ): Promise<T> {
    try {
      return await this.prisma.$transaction(operation);
    } catch (error: unknown) {
      if (error instanceof HttpException) {
        throw error;
      }

      this.logger.error('Child profile management operation failed');

      throw new ServiceUnavailableException(
        'Child profile management is temporarily unavailable',
      );
    }
  }
}
