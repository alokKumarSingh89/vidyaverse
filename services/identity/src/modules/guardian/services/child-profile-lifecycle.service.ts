import {
  ConflictException,
  HttpException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';

import type { Prisma } from '../../../generated/prisma/client.js';

import {
  AccountDeletionSource,
  AccountLifecycleAction,
  GuardianChildRelationshipStatus,
  UserStatus,
} from '../../../generated/prisma/enums.js';

import { PrismaService } from '../../database/prisma.service.js';

import { AdminUserDeletionRepository } from '../../user-administration/repositories/admin-user-deletion.repository.js';

import { AdminUserRestorationRepository } from '../../user-administration/repositories/admin-user-restoration.repository.js';

import { GUARDIAN_OPERATION } from '../constants/guardian-permissions.constants.js';

import {
  GuardianAuthorizationService,
  type GuardianActor,
} from './guardian-authorization.service.js';

export interface ChildLifecycleInput {
  readonly actor: GuardianActor;
  readonly childUserId: string;
  readonly reason: string;
}

import { GuardianChildAuditAction } from '../../../generated/prisma/enums.js';

import { recordGuardianChildAudit } from '../utils/guardian-child-audit.util.js';

@Injectable()
export class ChildProfileLifecycleService {
  private readonly logger = new Logger(ChildProfileLifecycleService.name);

  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaService,

    @Inject(GuardianAuthorizationService)
    private readonly authorization: GuardianAuthorizationService,

    @Inject(AdminUserDeletionRepository)
    private readonly deletion: AdminUserDeletionRepository,

    @Inject(AdminUserRestorationRepository)
    private readonly restoration: AdminUserRestorationRepository,
  ) {}

  async delete(input: ChildLifecycleInput) {
    return this.execute(async (transaction) => {
      await this.authorization.authorizeChild(
        transaction,
        input.actor,
        input.childUserId,
        GUARDIAN_OPERATION.DELETE,
      );

      const target = await this.loadManagedChild(
        transaction,
        input.childUserId,
      );

      const changed = target.deletedAt === null;

      const deletedAt = target.deletedAt ?? new Date();

      let revokedSessions = 0;

      if (changed) {
        if (target.status !== UserStatus.PENDING_VERIFICATION) {
          throw new ConflictException(
            'Child account requires administrative lifecycle review',
          );
        }

        const updated = await this.deletion.markDeleted(transaction, {
          userId: target.id,
          actorUserId: input.actor.userId,
          reason: input.reason,
          deletedAt,
          previousStatus: target.status,
          deletionSource: AccountDeletionSource.GUARDIAN,
        });

        if (!updated) {
          throw new ConflictException('Child account changed concurrently');
        }

        revokedSessions = await this.deletion.revokeAuthentication(
          transaction,
          target.id,
          deletedAt,
        );
      } else if (
        target.status !== UserStatus.DEACTIVATED ||
        target.deletionSource !== AccountDeletionSource.GUARDIAN ||
        target.deletedByUserId !== input.actor.userId
      ) {
        throw new ConflictException(
          'Child account lifecycle state is inconsistent',
        );
      }

      await this.audit(transaction, {
        input,
        action: AccountLifecycleAction.ACCOUNT_DELETED,
        previousStatus: target.status,
        resultingStatus: UserStatus.DEACTIVATED,
        changed,
        revokedSessions,
      });

      return {
        success: true as const,
        userId: target.id,
        status: UserStatus.DEACTIVATED,
        deletedAt: deletedAt.toISOString(),
        changed,
        revokedSessions,
      };
    });
  }

  async restore(input: ChildLifecycleInput) {
    return this.execute(async (transaction) => {
      await this.authorization.authorizeChild(
        transaction,
        input.actor,
        input.childUserId,
        GUARDIAN_OPERATION.RESTORE,
      );

      const target = await this.loadManagedChild(
        transaction,
        input.childUserId,
      );

      const changed = target.deletedAt !== null;

      if (target.deletedAt) {
        if (
          target.status !== UserStatus.DEACTIVATED ||
          target.statusBeforeDeletion !== UserStatus.PENDING_VERIFICATION ||
          target.deletedByUserId !== input.actor.userId ||
          target.deletionSource !== AccountDeletionSource.GUARDIAN
        ) {
          throw new ConflictException(
            'Child account requires administrative restoration review',
          );
        }

        const updated = await this.restoration.restore(transaction, {
          userId: target.id,
          deletedAt: target.deletedAt,
          status: UserStatus.PENDING_VERIFICATION,
        });

        if (!updated) {
          throw new ConflictException('Child account changed concurrently');
        }
      } else if (target.status !== UserStatus.PENDING_VERIFICATION) {
        throw new ConflictException(
          'Child account requires administrative lifecycle review',
        );
      }

      await this.audit(transaction, {
        input,
        action: AccountLifecycleAction.ACCOUNT_RESTORED,
        previousStatus: target.status,
        resultingStatus: UserStatus.PENDING_VERIFICATION,
        changed,
        revokedSessions: 0,
      });

      return {
        success: true as const,
        userId: target.id,
        previousStatus: target.status,
        status: UserStatus.PENDING_VERIFICATION,
        deletedAt: null,
        changed,
      };
    });
  }

  private async loadManagedChild(
    transaction: Prisma.TransactionClient,
    childUserId: string,
  ) {
    const target = await transaction.user.findUnique({
      where: { id: childUserId },
      select: {
        id: true,
        status: true,
        deletedAt: true,
        deletedByUserId: true,
        deletionSource: true,
        statusBeforeDeletion: true,
        email: true,
        emailVerifiedAt: true,
        credential: {
          select: { id: true },
        },
        childProfile: {
          select: { userId: true },
        },
        roles: {
          take: 1,
          select: { roleId: true },
        },
      },
    });

    if (!target?.childProfile) {
      throw new NotFoundException('Child profile not found');
    }

    if (
      target.email !== null ||
      target.emailVerifiedAt !== null ||
      target.credential !== null ||
      target.roles.length !== 0
    ) {
      throw new ConflictException(
        'Child account requires administrative lifecycle review',
      );
    }

    const activeGuardians = await transaction.guardianChildRelationship.count({
      where: {
        childUserId,
        status: GuardianChildRelationshipStatus.ACTIVE,
        endedAt: null,
      },
    });

    if (activeGuardians !== 1) {
      throw new ConflictException(
        'Child account requires guardian authority review',
      );
    }

    return target;
  }

  private async audit(
    transaction: Prisma.TransactionClient,
    data: {
      input: ChildLifecycleInput;
      action: AccountLifecycleAction;
      previousStatus: UserStatus;
      resultingStatus: UserStatus;
      changed: boolean;
      revokedSessions: number;
    },
  ): Promise<void> {
    const relationship = await transaction.guardianChildRelationship.findFirst({
      where: {
        guardianUserId: data.input.actor.userId,
        childUserId: data.input.childUserId,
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

    await recordGuardianChildAudit(transaction, {
      relationshipId: relationship.id,
      actor: data.input.actor,
      action:
        data.action === AccountLifecycleAction.ACCOUNT_DELETED
          ? GuardianChildAuditAction.CHILD_DELETED
          : GuardianChildAuditAction.CHILD_RESTORED,
      changed: data.changed,
    });

    await transaction.accountLifecycleAuditEvent.create({
      data: {
        actorUserId: data.input.actor.userId,
        actorSessionId: data.input.actor.sessionId,
        targetUserId: data.input.childUserId,
        action: data.action,
        previousStatus: data.previousStatus,
        resultingStatus: data.resultingStatus,
        reason: data.input.reason,
        changed: data.changed,
        revokedSessions: data.revokedSessions,
      },
    });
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

      this.logger.error('Child account lifecycle operation failed');

      throw new ServiceUnavailableException(
        'Child account lifecycle is temporarily unavailable',
      );
    }
  }
}
