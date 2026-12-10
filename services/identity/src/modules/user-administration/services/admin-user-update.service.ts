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
  type UserStatus,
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

import { AdminActorAuthorizationService } from './admin-actor-authorization.service.js';

import type { UpdateAdminUserDto } from '../dto/update-admin-user.dto.js';

export interface AdminUserUpdateInput {
  actor: {
    userId: string;
    sessionId: string;
  };
  targetUserId: string;
  body: UpdateAdminUserDto;
}

export interface AdminUserUpdateResult {
  success: true;
  userId: string;
  displayName: string;
  status: UserStatus;
  changed: boolean;
}

@Injectable()
export class AdminUserUpdateService {
  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaService,

    @Inject(RoleManagementRepository)
    private readonly roles: RoleManagementRepository,

    @Inject(AdminActorAuthorizationService)
    private readonly actorAuthorization: AdminActorAuthorizationService,
  ) {}

  async update(input: AdminUserUpdateInput): Promise<AdminUserUpdateResult> {
    const actor = normalizeRoleManagementActor(input.actor);

    const targetUserId = normalizeResourceIdentifier(input.targetUserId);

    const displayName = input.body.displayName.trim().normalize('NFC');

    const reason = normalizeAccountLifecycleReason(input.body.reason);

    try {
      return await this.prisma.$transaction(
        async (transaction) => {
          await acquireRoleManagementLock(transaction);

          await this.roles.lockUsers(transaction, actor.userId, targetUserId);

          const authorization =
            await this.actorAuthorization.authorizeEffective(
              transaction,
              actor,
              IDENTITY_PERMISSION.USER_UPDATE,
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
              displayName: true,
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

          if (target.deletedAt !== null) {
            throw new ConflictException(
              'Deleted accounts must be restored before editing',
            );
          }

          await assertOrdinaryAdministrativeTarget(
            transaction,
            targetUserId,
          );

          const changed = target.displayName !== displayName;

          if (changed) {
            const updated = await transaction.user.updateMany({
              where: {
                id: targetUserId,
                deletedAt: null,
              },
              data: {
                displayName,
              },
            });

            if (updated.count !== 1) {
              throw new ConflictException('Account could not be updated');
            }
          }

          await transaction.accountLifecycleAuditEvent.create({
            data: {
              action: AccountLifecycleAction.ACCOUNT_UPDATED,
              actorUserId: actor.userId,
              actorSessionId: actor.sessionId,
              targetUserId,
              previousStatus: target.status,
              resultingStatus: target.status,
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
            displayName,
            status: target.status,
            changed,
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
