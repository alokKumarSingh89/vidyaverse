import { consumeStepUpAuthorization } from '../../step-up/utils/consume-step-up-authorization.util.js';

import { getStepUpSecret } from '../../step-up/utils/step-up-secret.util.js';

import { STEP_UP_ERROR } from '../../step-up/constants/step-up.constants.js';

import { isStepUpAuthorization } from '../../step-up/utils/step-up-crypto.util.js';

import {
  ConflictException,
  ForbiddenException,
  HttpException,
  Inject,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';

import type { Prisma } from '../../../generated/prisma/client.js';

import {
  RoleCode,
  SecurityAuditAction,
  SecurityAuditOutcome,
  StepUpOperation,
  UserStatus,
} from '../../../generated/prisma/enums.js';

import { PrismaService } from '../../database/prisma.service.js';

import { SecurityAuditService } from '../../security-audit/services/security-audit.service.js';

import {
  IDENTITY_PERMISSION,
  type IdentityPermission,
} from '../constants/permission.constants.js';

import {
  ROLE_MANAGEMENT_ERROR,
  ROLE_MANAGEMENT_POLICY,
} from '../constants/role-management.constants.js';

import { RoleManagementRepository } from '../repositories/role-management.repository.js';

import type {
  AssignRoleInput,
  RevokeRoleInput,
  ListUserRolesInput,
  RoleManagementActor,
  RoleMutationResult,
  UserRolesResult,
} from '../types/role-management.types.js';

import type { RoleManagementContext } from '../types/role-management-transaction.types.js';

import { acquireRoleManagementLock } from '../utils/authorization-lock.util.js';

import {
  assertOrdinaryAdministrativeReadTarget,
  assertOrdinaryAdministrativeTarget,
} from '../utils/child-account-protection.util.js';

import { canManagePermissionBoundary } from '../utils/effective-permission-policy.util.js';

import {
  canManageRole,
  canManageTarget,
  isAdministrativeRole,
  isSelfModification,
} from '../utils/role-management-policy.util.js';

import {
  assertValidRoleCode,
  normalizeResourceIdentifier,
  normalizeRoleManagementActor,
} from '../utils/role-management-input.util.js';

import { RoleSessionInvalidationService } from './role-session-invalidation.service.js';

type RoleMutationAction =
  | typeof SecurityAuditAction.ROLE_ASSIGNED
  | typeof SecurityAuditAction.ROLE_REVOKED;

@Injectable()
export class RoleManagementService {
  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaService,

    @Inject(RoleManagementRepository)
    private readonly repository: RoleManagementRepository,

    @Inject(SecurityAuditService)
    private readonly audit: SecurityAuditService,

    @Inject(RoleSessionInvalidationService)
    private readonly sessionInvalidation: RoleSessionInvalidationService,
  ) {}

  async listUserRoles(input: ListUserRolesInput): Promise<UserRolesResult> {
    const actor = normalizeRoleManagementActor(input.actor);

    const targetUserId = normalizeResourceIdentifier(input.targetUserId);

    return this.executeTransaction(async (transaction) => {
      const context = await this.loadContext(
        transaction,
        actor,
        targetUserId,
        IDENTITY_PERMISSION.ROLE_READ,
      );

      await assertOrdinaryAdministrativeReadTarget(
        transaction,
        targetUserId,
        ROLE_MANAGEMENT_ERROR.USER_NOT_FOUND,
      );

      this.assertTargetManagement(context);

      const roles = await this.repository.listUserRoles(
        transaction,
        targetUserId,
      );

      return {
        userId: targetUserId,
        roles,
      };
    });
  }

  async assignRole(input: AssignRoleInput): Promise<RoleMutationResult> {
    return this.mutateRole(
      input,
      SecurityAuditAction.ROLE_ASSIGNED,
      IDENTITY_PERMISSION.ROLE_ASSIGN,
    );
  }

  async revokeRole(input: RevokeRoleInput): Promise<RoleMutationResult> {
    return this.mutateRole(
      input,
      SecurityAuditAction.ROLE_REVOKED,
      IDENTITY_PERMISSION.ROLE_REVOKE,
    );
  }

  private async mutateRole(
    input: AssignRoleInput | RevokeRoleInput,

    action: RoleMutationAction,

    requiredPermission: IdentityPermission,
  ): Promise<RoleMutationResult> {
    const actor = normalizeRoleManagementActor(input.actor);

    const targetUserId = normalizeResourceIdentifier(input.targetUserId);

    assertValidRoleCode(input.roleCode);

    const roleCode = input.roleCode;

    if (!isStepUpAuthorization(input.authorization)) {
      throw new ForbiddenException(STEP_UP_ERROR.INVALID_AUTHORIZATION);
    }

    return this.executeTransaction(async (transaction) => {
      const context = await this.loadContext(
        transaction,
        actor,
        targetUserId,
        requiredPermission,
      );

      if (isSelfModification(actor.userId, targetUserId)) {
        throw new ForbiddenException(ROLE_MANAGEMENT_ERROR.SELF_MODIFICATION);
      }

      this.assertTargetManagement(context);

      if (!canManageRole(context.actorAuthorization.roles, roleCode)) {
        throw new ForbiddenException(ROLE_MANAGEMENT_ERROR.FORBIDDEN);
      }

      const role = await this.repository.findRole(transaction, roleCode);

      if (!role) {
        throw new NotFoundException(ROLE_MANAGEMENT_ERROR.ROLE_NOT_FOUND);
      }

      const rolePermissions = role.permissions.map(
        ({ permission }) => permission.code,
      );

      if (
        !canManagePermissionBoundary(
          context.actorAuthorization,
          rolePermissions,
        )
      ) {
        throw new ForbiddenException(ROLE_MANAGEMENT_ERROR.FORBIDDEN);
      }

      let changed: boolean;

      if (action === SecurityAuditAction.ROLE_ASSIGNED) {
        await assertOrdinaryAdministrativeTarget(transaction, targetUserId);

        await this.assertAssignmentEligibility(transaction, context, roleCode);

        await consumeStepUpAuthorization(transaction, getStepUpSecret(), {
          actorUserId: actor.userId,
          actorSessionId: actor.sessionId,
          targetUserId,
          roleCode,
          operation: StepUpOperation.ASSIGN_ROLE,
          authorization: input.authorization,
        });

        changed = await this.repository.assignRole(
          transaction,
          targetUserId,
          role.id,
        );
      } else {
        await this.assertRevocationAllowed(transaction, context, roleCode);

        await consumeStepUpAuthorization(transaction, getStepUpSecret(), {
          actorUserId: actor.userId,
          actorSessionId: actor.sessionId,
          targetUserId,
          roleCode,
          operation: StepUpOperation.REVOKE_ROLE,
          authorization: input.authorization,
        });

        changed = await this.repository.revokeRole(
          transaction,
          targetUserId,
          role.id,
        );
      }

      const revokedSessions = changed
        ? await this.sessionInvalidation.invalidate(transaction, targetUserId)
        : 0;

      await this.audit.recordRoleMutation(transaction, {
        action,

        outcome: changed
          ? SecurityAuditOutcome.SUCCESS
          : SecurityAuditOutcome.NO_CHANGE,

        actorUserId: actor.userId,

        actorSessionId: actor.sessionId,

        targetUserId,

        roleCode,
      });

      return {
        success: true,

        userId: targetUserId,

        roleCode,

        changed,

        revokedSessions,
      };
    });
  }

  private async loadContext(
    transaction: Prisma.TransactionClient,

    actor: RoleManagementActor,

    targetUserId: string,

    requiredPermission: IdentityPermission,
  ): Promise<RoleManagementContext> {
    const users = await this.repository.lockUsers(
      transaction,
      actor.userId,
      targetUserId,
    );

    const actorUser = users.find((user) => user.id === actor.userId);

    if (
      !actorUser ||
      actorUser.status !== UserStatus.ACTIVE ||
      !actorUser.emailVerifiedAt
    ) {
      throw new UnauthorizedException('Authentication required');
    }

    const activeSession = await this.repository.hasActiveSession(
      transaction,
      actor.userId,
      actor.sessionId,
    );

    if (!activeSession) {
      throw new UnauthorizedException('Authentication required');
    }

    const actorAuthorization = await this.repository.resolveAuthorization(
      transaction,
      actor.userId,
    );

    if (
      !actorAuthorization.roles.some(isAdministrativeRole) ||
      !actorAuthorization.permissions.includes(requiredPermission)
    ) {
      throw new ForbiddenException(ROLE_MANAGEMENT_ERROR.FORBIDDEN);
    }

    const targetUser = users.find((user) => user.id === targetUserId);

    if (!targetUser) {
      throw new NotFoundException(ROLE_MANAGEMENT_ERROR.USER_NOT_FOUND);
    }

    const targetAuthorization =
      actor.userId === targetUserId
        ? actorAuthorization
        : await this.repository.resolveAuthorization(transaction, targetUserId);

    return {
      actor: actorUser,

      target: targetUser,

      actorAuthorization,

      targetAuthorization,
    };
  }

  private assertTargetManagement(context: RoleManagementContext): void {
    if (
      !canManageTarget(
        context.actorAuthorization.roles,
        context.targetAuthorization.roles,
      ) ||
      !canManagePermissionBoundary(
        context.actorAuthorization,
        context.targetAuthorization.permissions,
      )
    ) {
      throw new ForbiddenException(ROLE_MANAGEMENT_ERROR.FORBIDDEN);
    }
  }

  private async assertAssignmentEligibility(
    transaction: Prisma.TransactionClient,

    context: RoleManagementContext,

    roleCode: RoleCode,
  ): Promise<void> {
    if (
      context.target.status !== UserStatus.ACTIVE ||
      !context.target.emailVerifiedAt
    ) {
      throw new ConflictException(ROLE_MANAGEMENT_ERROR.TARGET_NOT_ELIGIBLE);
    }

    if (isAdministrativeRole(roleCode)) {
      const hasCredential = await this.repository.hasCredential(
        transaction,
        context.target.id,
      );

      if (!hasCredential) {
        throw new ConflictException(ROLE_MANAGEMENT_ERROR.TARGET_NOT_ELIGIBLE);
      }
    }
  }

  private async assertRevocationAllowed(
    transaction: Prisma.TransactionClient,

    context: RoleManagementContext,

    roleCode: RoleCode,
  ): Promise<void> {
    if (
      roleCode !== RoleCode.SUPER_ADMIN ||
      !context.targetAuthorization.roles.includes(RoleCode.SUPER_ADMIN)
    ) {
      return;
    }

    const remaining = await this.repository.countOtherActiveSuperAdministrators(
      transaction,
      context.target.id,
    );

    if (remaining < 1) {
      throw new ConflictException(ROLE_MANAGEMENT_ERROR.LAST_SUPER_ADMIN);
    }
  }

  private async executeTransaction<TResult>(
    operation: (transaction: Prisma.TransactionClient) => Promise<TResult>,
  ): Promise<TResult> {
    try {
      return await this.prisma.$transaction(
        async (transaction) => {
          await acquireRoleManagementLock(transaction);

          return operation(transaction);
        },

        {
          isolationLevel: 'ReadCommitted',

          maxWait: ROLE_MANAGEMENT_POLICY.transactionMaxWaitMs,

          timeout: ROLE_MANAGEMENT_POLICY.transactionTimeoutMs,
        },
      );
    } catch (error) {
      if (error instanceof HttpException) {
        throw error;
      }

      throw new ServiceUnavailableException(ROLE_MANAGEMENT_ERROR.UNAVAILABLE);
    }
  }
}
