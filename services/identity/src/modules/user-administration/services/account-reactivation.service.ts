import {
  ConflictException,
  HttpException,
  Inject,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';

import { UserStatus } from '../../../generated/prisma/enums.js';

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

import { AccountReactivationRepository } from '../repositories/account-reactivation.repository.js';

import { normalizeAccountLifecycleReason } from '../utils/account-lifecycle-reason.util.js';

import {
  assertAccountLifecycleTarget,
  assertAccountLifecyclePermissionBoundary,
} from '../utils/account-lifecycle-policy.util.js';

import {
  assertReactivationEligibility,
  resolveReactivationTransition,
} from '../utils/account-reactivation-policy.util.js';

import type {
  ReactivateAccountInput,
  ReactivateAccountResult,
} from '../types/account-reactivation.types.js';

import { AdminActorAuthorizationService } from './admin-actor-authorization.service.js';

import { AccountLifecycleAuditService } from './account-lifecycle-audit.service.js';

@Injectable()
export class AccountReactivationService {
  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaService,

    @Inject(RoleManagementRepository)
    private readonly roleRepository: RoleManagementRepository,

    @Inject(AccountReactivationRepository)
    private readonly repository: AccountReactivationRepository,

    @Inject(AdminActorAuthorizationService)
    private readonly actorAuthorization: AdminActorAuthorizationService,

    @Inject(AccountLifecycleAuditService)
    private readonly audit: AccountLifecycleAuditService,
  ) {}

  async reactivate(
    input: ReactivateAccountInput,
  ): Promise<ReactivateAccountResult> {
    const actor = normalizeRoleManagementActor(input.actor);

    const targetUserId = normalizeResourceIdentifier(input.targetUserId);

    const reason = normalizeAccountLifecycleReason(input.reason);

    try {
      return await this.prisma.$transaction(
        async (transaction) => {
          await acquireRoleManagementLock(transaction);

          const users = await this.roleRepository.lockUsers(
            transaction,
            actor.userId,
            targetUserId,
          );

          const actorRoles = await this.actorAuthorization.authorize(
            transaction,
            actor,
            IDENTITY_PERMISSION.USER_REACTIVATE,
          );

          assertAccountLifecycleTarget(
            actor.userId,
            targetUserId,
            actorRoles,
            [],
          );

          const target = users.find((user) => user.id === targetUserId);

          if (!target) {
            throw new NotFoundException(
              USER_ADMINISTRATION_ERROR.USER_NOT_FOUND,
            );
          }

          const targetAuthorization =
            await this.roleRepository.resolveAuthorization(
              transaction,
              targetUserId,
            );

          assertAccountLifecycleTarget(
            actor.userId,
            targetUserId,
            actorRoles,
            targetAuthorization.roles,
          );

          const currentActorAuthorization =
            await this.roleRepository.resolveAuthorization(
              transaction,
              actor.userId,
            );

          assertAccountLifecyclePermissionBoundary(
            currentActorAuthorization,
            targetAuthorization,
          );

          await assertOrdinaryAdministrativeTarget(
            transaction,
            targetUserId,
          );

          const changed = resolveReactivationTransition(target.status);

          if (changed) {
            const eligibility = await this.repository.getEligibility(
              transaction,
              targetUserId,
            );

            if (!eligibility) {
              throw new NotFoundException(
                USER_ADMINISTRATION_ERROR.USER_NOT_FOUND,
              );
            }

            assertReactivationEligibility(eligibility);

            const updated = await this.repository.reactivateAccount(
              transaction,
              targetUserId,
            );

            if (!updated) {
              throw new ConflictException(
                USER_ADMINISTRATION_ERROR.INVALID_STATUS_TRANSITION,
              );
            }
          }

          const result: ReactivateAccountResult = {
            success: true,
            userId: targetUserId,
            previousStatus: target.status,
            status: UserStatus.ACTIVE,
            changed,
            revokedSessions: 0,
          };

          await this.audit.recordReactivation(
            transaction,
            {
              actor,
              targetUserId,
              reason,
            },
            result,
          );

          return result;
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
