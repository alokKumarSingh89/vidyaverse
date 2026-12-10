import {
  ConflictException,
  HttpException,
  Inject,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';

import {
  AccountLifecycleAction,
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
} from '../utils/account-lifecycle-policy.util.js';

import { normalizeAccountLifecycleReason } from '../utils/account-lifecycle-reason.util.js';

import { resolveRestorationStatus } from '../utils/account-restoration-policy.util.js';

import { AdminUserRestorationRepository } from '../repositories/admin-user-restoration.repository.js';

import { AdminActorAuthorizationService } from './admin-actor-authorization.service.js';

import type {
  AdminUserRestorationInput,
  AdminUserRestorationResult,
} from '../types/admin-user-restoration.types.js';

@Injectable()
export class AdminUserRestorationService {
  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaService,

    @Inject(RoleManagementRepository)
    private readonly roles: RoleManagementRepository,

    @Inject(AdminUserRestorationRepository)
    private readonly repository: AdminUserRestorationRepository,

    @Inject(AdminActorAuthorizationService)
    private readonly actorAuthorization: AdminActorAuthorizationService,
  ) {}

  async restore(
    input: AdminUserRestorationInput,
  ): Promise<AdminUserRestorationResult> {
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
              IDENTITY_PERMISSION.USER_RESTORE,
            );

          assertAccountLifecycleTarget(
            actor.userId,
            targetUserId,
            authorization.roles,
            [],
          );

          const target = await this.repository.findTarget(
            transaction,
            targetUserId,
          );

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

          const changed = target.deletedAt !== null;

          let status = target.status;

          if (target.deletedAt !== null) {
            if (target.status !== UserStatus.DEACTIVATED) {
              throw new ConflictException(
                'Deleted account has an inconsistent status',
              );
            }

            status = resolveRestorationStatus(target.statusBeforeDeletion, {
              email: target.email,
              emailVerifiedAt: target.emailVerifiedAt,
              hasCredential: target.credential !== null,
            });

            const updated = await this.repository.restore(transaction, {
              userId: targetUserId,
              deletedAt: target.deletedAt,
              status,
            });

            if (!updated) {
              throw new ConflictException(
                USER_ADMINISTRATION_ERROR.INVALID_STATUS_TRANSITION,
              );
            }
          }

          await transaction.accountLifecycleAuditEvent.create({
            data: {
              action: AccountLifecycleAction.ACCOUNT_RESTORED,
              actorUserId: actor.userId,
              actorSessionId: actor.sessionId,
              targetUserId,
              previousStatus: target.status,
              resultingStatus: status,
              reason,
              changed,
              revokedSessions: 0,
            },
            select: {
              id: true,
            },
          });

          return {
            success: true,
            userId: targetUserId,
            previousStatus: target.status,
            status,
            deletedAt: null,
            changed,
            verificationRequired: status === UserStatus.PENDING_VERIFICATION,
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
