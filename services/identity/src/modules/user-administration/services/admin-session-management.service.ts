import {
  BadRequestException,
  ForbiddenException,
  HttpException,
  Inject,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';

import { PrismaService } from '../../database/prisma.service.js';

import type { Prisma } from '../../../generated/prisma/client.js';

import { RoleManagementRepository } from '../../authorization/repositories/role-management.repository.js';

import { IDENTITY_PERMISSION } from '../../authorization/constants/permission.constants.js';

import { acquireRoleManagementLock } from '../../authorization/utils/authorization-lock.util.js';

import { assertOrdinaryAdministrativeReadTarget } from '../../authorization/utils/child-account-protection.util.js';

import { canManagePermissionBoundary } from '../../authorization/utils/effective-permission-policy.util.js';

import {
  normalizeResourceIdentifier,
  normalizeRoleManagementActor,
} from '../../authorization/utils/role-management-input.util.js';

import {
  USER_ADMINISTRATION_ERROR,
  USER_ADMINISTRATION_POLICY,
} from '../constants/user-administration.constants.js';

import {
  ADMIN_SESSION_MANAGEMENT_POLICY,
  ADMIN_SESSION_MANAGEMENT_ERROR,
} from '../constants/admin-session-management.constants.js';

import { AdminSessionManagementRepository } from '../repositories/admin-session-management.repository.js';

import { normalizeAccountLifecycleReason } from '../utils/account-lifecycle-reason.util.js';

import { assertAccountLifecycleTarget } from '../utils/account-lifecycle-policy.util.js';

import { AdminActorAuthorizationService } from './admin-actor-authorization.service.js';

import { AccountLifecycleAuditService } from './account-lifecycle-audit.service.js';

import type {
  AdminSessionListInput,
  AdminSessionListResult,
  AdminSessionRevocationInput,
  AdminSessionRevocationResult,
} from '../types/admin-session-management.types.js';

@Injectable()
export class AdminSessionManagementService {
  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaService,

    @Inject(RoleManagementRepository)
    private readonly roleRepository: RoleManagementRepository,

    @Inject(AdminSessionManagementRepository)
    private readonly repository: AdminSessionManagementRepository,

    @Inject(AdminActorAuthorizationService)
    private readonly actorAuthorization: AdminActorAuthorizationService,

    @Inject(AccountLifecycleAuditService)
    private readonly audit: AccountLifecycleAuditService,
  ) {}

  async listSessions(
    input: AdminSessionListInput,
  ): Promise<AdminSessionListResult> {
    const actor = normalizeRoleManagementActor(input.actor);

    const targetUserId = normalizeResourceIdentifier(input.targetUserId);

    this.assertPagination(input.limit, input.offset);

    return this.execute(async (transaction) => {
      const users = await this.roleRepository.lockUsers(
        transaction,
        actor.userId,
        targetUserId,
      );

      const actorAuthorization =
        await this.actorAuthorization.authorizeEffective(
          transaction,
          actor,
          IDENTITY_PERMISSION.SESSION_READ,
        );

      const target = users.find((user) => user.id === targetUserId);

      if (!target) {
        throw new NotFoundException(USER_ADMINISTRATION_ERROR.USER_NOT_FOUND);
      }

      await assertOrdinaryAdministrativeReadTarget(
        transaction,
        targetUserId,
        USER_ADMINISTRATION_ERROR.USER_NOT_FOUND,
      );

      const authorization = await this.roleRepository.resolveAuthorization(
        transaction,
        targetUserId,
      );

      assertAccountLifecycleTarget(
        actor.userId,
        targetUserId,
        actorAuthorization.roles,
        authorization.roles,
      );

      if (
        !canManagePermissionBoundary(
          actorAuthorization,
          authorization.permissions,
        )
      ) {
        throw new ForbiddenException(USER_ADMINISTRATION_ERROR.FORBIDDEN);
      }

      return this.repository.listSessions(
        transaction,
        targetUserId,
        input.limit,
        input.offset,
      );
    });
  }

  async revoke(
    input: AdminSessionRevocationInput,
  ): Promise<AdminSessionRevocationResult> {
    const actor = normalizeRoleManagementActor(input.actor);

    const targetUserId = normalizeResourceIdentifier(input.targetUserId);

    const sessionId =
      input.sessionId === undefined
        ? undefined
        : normalizeResourceIdentifier(input.sessionId);

    const reason = normalizeAccountLifecycleReason(input.reason);

    return this.execute(async (transaction) => {
      const users = await this.roleRepository.lockUsers(
        transaction,
        actor.userId,
        targetUserId,
      );

      const actorAuthorization =
        await this.actorAuthorization.authorizeEffective(
          transaction,
          actor,
          IDENTITY_PERMISSION.SESSION_REVOKE,
        );

      assertAccountLifecycleTarget(
        actor.userId,
        targetUserId,
        actorAuthorization.roles,
        [],
      );

      const target = users.find((user) => user.id === targetUserId);

      if (!target) {
        throw new NotFoundException(USER_ADMINISTRATION_ERROR.USER_NOT_FOUND);
      }

      const authorization = await this.roleRepository.resolveAuthorization(
        transaction,
        targetUserId,
      );

      assertAccountLifecycleTarget(
        actor.userId,
        targetUserId,
        actorAuthorization.roles,
        authorization.roles,
      );

      if (
        !canManagePermissionBoundary(
          actorAuthorization,
          authorization.permissions,
        )
      ) {
        throw new ForbiddenException(USER_ADMINISTRATION_ERROR.FORBIDDEN);
      }

      let revokedSessions: number;

      if (sessionId !== undefined) {
        const exists = await this.repository.sessionExists(
          transaction,
          targetUserId,
          sessionId,
        );

        if (!exists) {
          throw new NotFoundException(
            ADMIN_SESSION_MANAGEMENT_ERROR.SESSION_NOT_FOUND,
          );
        }

        revokedSessions = await this.repository.revokeSession(
          transaction,
          targetUserId,
          sessionId,
        );
      } else {
        revokedSessions = await this.repository.revokeAllSessions(
          transaction,
          targetUserId,
        );
      }

      const result: AdminSessionRevocationResult = {
        success: true,
        userId: targetUserId,
        sessionId: sessionId ?? null,
        previousStatus: target.status,
        status: target.status,
        changed: revokedSessions > 0,
        revokedSessions,
      };

      await this.audit.recordSessionRevocation(
        transaction,
        {
          actor,
          targetUserId,
          reason,
          ...(sessionId !== undefined ? { sessionId } : {}),
        },
        result,
      );

      return result;
    });
  }

  private assertPagination(limit: number, offset: number): void {
    if (
      !Number.isInteger(limit) ||
      limit < 1 ||
      limit > ADMIN_SESSION_MANAGEMENT_POLICY.maxLimit ||
      !Number.isInteger(offset) ||
      offset < 0 ||
      offset > ADMIN_SESSION_MANAGEMENT_POLICY.maxOffset
    ) {
      throw new BadRequestException(
        ADMIN_SESSION_MANAGEMENT_ERROR.INVALID_PAGINATION,
      );
    }
  }

  private async execute<T>(
    callback: (transaction: Prisma.TransactionClient) => Promise<T>,
  ): Promise<T> {
    try {
      return await this.prisma.$transaction(
        async (transaction) => {
          await acquireRoleManagementLock(transaction);

          return callback(transaction);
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
