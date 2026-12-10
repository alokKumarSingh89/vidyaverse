import {
  ConflictException,
  HttpException,
  Inject,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';

import {
  AccountDeletionSource,
  AccountLifecycleAction,
  RoleCode,
  UserStatus,
} from '../../../generated/prisma/enums.js';

import { PrismaService } from '../../database/prisma.service.js';

import { RoleManagementRepository } from '../../authorization/repositories/role-management.repository.js';

import { IDENTITY_PERMISSION } from '../../authorization/constants/permission.constants.js';

import { acquireRoleManagementLock } from '../../authorization/utils/authorization-lock.util.js';

import { assertOrdinaryAdministrativeTarget } from '../../authorization/utils/child-account-protection.util.js';

import {
  normalizeResourceIdentifier,
  normalizeRoleManagementActor,
} from '../../authorization/utils/role-management-input.util.js';

import {
  USER_ADMINISTRATION_ERROR,
  USER_ADMINISTRATION_POLICY,
} from '../constants/user-administration.constants.js';

import {
  assertAccountLifecycleTarget,
  assertAccountLifecyclePermissionBoundary,
  assertSuperAdminSuspensionAllowed,
} from '../utils/account-lifecycle-policy.util.js';

import { normalizeAccountLifecycleReason } from '../utils/account-lifecycle-reason.util.js';

import { AccountLifecycleRepository } from '../repositories/account-lifecycle.repository.js';

import { AdminUserDeletionRepository } from '../repositories/admin-user-deletion.repository.js';

import { AdminActorAuthorizationService } from './admin-actor-authorization.service.js';

export interface AdminUserDeletionInput {
  actor: {
    userId: string;
    sessionId: string;
  };
  targetUserId: string;
  reason: string;
}

export interface AdminUserDeletionResult {
  success: true;
  userId: string;
  status: typeof UserStatus.DEACTIVATED;
  deletedAt: string;
  changed: boolean;
  revokedSessions: number;
}

@Injectable()
export class AdminUserDeletionService {
  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaService,

    @Inject(RoleManagementRepository)
    private readonly roles: RoleManagementRepository,

    @Inject(AccountLifecycleRepository)
    private readonly lifecycle: AccountLifecycleRepository,

    @Inject(AdminUserDeletionRepository)
    private readonly repository: AdminUserDeletionRepository,

    @Inject(AdminActorAuthorizationService)
    private readonly actorAuthorization: AdminActorAuthorizationService,
  ) {}

  async delete(
    input: AdminUserDeletionInput,
  ): Promise<AdminUserDeletionResult> {
    const actor = normalizeRoleManagementActor(input.actor);

    const targetUserId = normalizeResourceIdentifier(input.targetUserId);

    const reason = normalizeAccountLifecycleReason(input.reason);

    try {
      return await this.prisma.$transaction(
        async (transaction) => {
          await acquireRoleManagementLock(transaction);

          await this.roles.lockUsers(transaction, actor.userId, targetUserId);

          const authorization =
            await this.actorAuthorization.authorizeEffective(
              transaction,
              actor,
              IDENTITY_PERMISSION.USER_DELETE,
            );

          assertAccountLifecycleTarget(
            actor.userId,
            targetUserId,
            authorization.roles,
            [],
          );

          const target = await transaction.user.findUnique({
            where: {
              id: targetUserId,
            },
            select: {
              id: true,
              status: true,
              deletedAt: true,
            },
          });

          if (!target) {
            throw new NotFoundException(
              USER_ADMINISTRATION_ERROR.USER_NOT_FOUND,
            );
          }

          const targetAuthorization = await this.roles.resolveAuthorization(
            transaction,
            targetUserId,
          );

          assertAccountLifecycleTarget(
            actor.userId,
            targetUserId,
            authorization.roles,
            targetAuthorization.roles,
          );

          assertAccountLifecyclePermissionBoundary(
            authorization,
            targetAuthorization,
          );

          await assertOrdinaryAdministrativeTarget(transaction, targetUserId);

          const changed = target.deletedAt === null;

          const deletedAt = target.deletedAt ?? new Date();

          let revokedSessions = 0;

          if (changed) {
            if (targetAuthorization.roles.includes(RoleCode.SUPER_ADMIN)) {
              const otherEligible =
                await this.lifecycle.countOtherEligibleSuperAdmins(
                  transaction,
                  targetUserId,
                );

              assertSuperAdminSuspensionAllowed(
                targetAuthorization.roles,
                otherEligible,
              );
            }

            const updated = await this.repository.markDeleted(transaction, {
              userId: targetUserId,
              actorUserId: actor.userId,
              reason,
              deletedAt,
              previousStatus: target.status,
              deletionSource: AccountDeletionSource.ADMINISTRATION,
            });

            if (!updated) {
              throw new ConflictException(
                USER_ADMINISTRATION_ERROR.INVALID_STATUS_TRANSITION,
              );
            }

            revokedSessions = await this.repository.revokeAuthentication(
              transaction,
              targetUserId,
              deletedAt,
            );
          }

          await transaction.accountLifecycleAuditEvent.create({
            data: {
              action: AccountLifecycleAction.ACCOUNT_DELETED,
              actorUserId: actor.userId,
              actorSessionId: actor.sessionId,
              targetUserId,
              previousStatus: target.status,
              resultingStatus: UserStatus.DEACTIVATED,
              reason,
              changed,
              revokedSessions,
            },
            select: {
              id: true,
            },
          });

          return {
            success: true,
            userId: targetUserId,
            status: UserStatus.DEACTIVATED,
            deletedAt: deletedAt.toISOString(),
            changed,
            revokedSessions,
          };
        },
        {
          isolationLevel: 'ReadCommitted',
          maxWait: USER_ADMINISTRATION_POLICY.transaction.maxWaitMs,
          timeout: USER_ADMINISTRATION_POLICY.transaction.timeoutMs,
        },
      );
    } catch (error) {
      if (error instanceof HttpException) {
        throw error;
      }

      throw new ServiceUnavailableException(
        USER_ADMINISTRATION_ERROR.UNAVAILABLE,
      );
    }
  }
}
