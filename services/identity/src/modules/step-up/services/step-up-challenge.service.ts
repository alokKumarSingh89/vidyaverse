import { assertCanManageRolePermissions } from '../../authorization/utils/role-permission-policy.util.js';

import { canManagePermissionBoundary } from '../../authorization/utils/effective-permission-policy.util.js';

import { acquireRoleManagementLock } from '../../authorization/utils/authorization-lock.util.js';

import { assertOrdinaryAdministrativeTarget } from '../../authorization/utils/child-account-protection.util.js';

import {
  canManageRole,
  canManageTarget,
  isAdministrativeRole,
} from '../../authorization/utils/role-management-policy.util.js';

import {
  ForbiddenException,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';

import {
  StepUpOperation,
  UserStatus,
} from '../../../generated/prisma/enums.js';

import { PrismaService } from '../../database/prisma.service.js';

import { CredentialVerificationService } from '../../auth/services/credential-verification.service.js';

import { RoleManagementRepository } from '../../authorization/repositories/role-management.repository.js';

import { IDENTITY_PERMISSION } from '../../authorization/constants/permission.constants.js';

import { OutboxService } from '../../outbox/services/outbox.service.js';

import { STEP_UP_ERROR } from '../constants/step-up.constants.js';

import { StepUpRepository } from '../repositories/step-up.repository.js';

import type {
  CreateStepUpChallengeInput,
  StepUpChallengeResult,
} from '../types/step-up.types.js';

import { issueStepUpChallenge } from '../utils/issue-step-up-challenge.util.js';

@Injectable()
export class StepUpChallengeService {
  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaService,

    @Inject(CredentialVerificationService)
    private readonly credentials: CredentialVerificationService,

    @Inject(RoleManagementRepository)
    private readonly roles: RoleManagementRepository,

    @Inject(StepUpRepository)
    private readonly repository: StepUpRepository,

    @Inject(OutboxService)
    private readonly outbox: OutboxService,
  ) {}

  async create(
    input: CreateStepUpChallengeInput,
  ): Promise<StepUpChallengeResult> {
    const actor = await this.prisma.user.findUnique({
      where: {
        id: input.actor.userId,
      },

      select: {
        email: true,
      },
    });

    if (!actor?.email) {
      throw this.invalidCredentials();
    }

    const verified = await this.credentials.verify({
      email: actor.email,
      password: input.password,
    });

    if (verified.userId !== input.actor.userId) {
      throw this.invalidCredentials();
    }

    return this.prisma.$transaction(
      async (transaction) => {
        await acquireRoleManagementLock(transaction);

        const users = await this.roles.lockUsers(
          transaction,
          input.actor.userId,
          input.targetUserId,
        );

        const actor = users.find((user) => user.id === input.actor.userId);

        if (
          !actor ||
          actor.status !== UserStatus.ACTIVE ||
          !actor.emailVerifiedAt
        ) {
          throw this.invalidCredentials();
        }

        const active = await this.roles.hasActiveSession(
          transaction,
          input.actor.userId,
          input.actor.sessionId,
        );

        if (!active) {
          throw this.invalidCredentials();
        }

        const currentUser = await transaction.user.findUnique({
          where: {
            id: input.actor.userId,
          },

          select: {
            authVersion: true,

            credential: {
              select: {
                id: true,
                passwordHash: true,
                passwordChangedAt: true,
              },
            },
          },
        });

        if (
          !currentUser?.credential ||
          currentUser.authVersion !== verified.authVersion ||
          currentUser.credential.id !== verified.credentialId ||
          currentUser.credential.passwordHash !== verified.passwordHash ||
          currentUser.credential.passwordChangedAt.getTime() !==
            verified.passwordChangedAt.getTime()
        ) {
          throw this.invalidCredentials();
        }

        const authorization = await this.roles.resolveAuthorization(
          transaction,
          input.actor.userId,
        );

        if (input.operation === StepUpOperation.UPDATE_ROLE_PERMISSIONS) {
          assertCanManageRolePermissions(authorization.roles, input.roleCode);

          if (
            input.targetUserId !== input.actor.userId ||
            !input.requestDigest ||
            !/^[a-f0-9]{64}$/.test(input.requestDigest) ||
            !authorization.permissions.includes(
              IDENTITY_PERMISSION.ROLE_READ,
            ) ||
            !authorization.permissions.includes(
              IDENTITY_PERMISSION.PERMISSION_READ,
            )
          ) {
            throw new ForbiddenException(STEP_UP_ERROR.INVALID_AUTHORIZATION);
          }

          return issueStepUpChallenge(
            transaction,
            this.repository,
            this.outbox,
            input,
          );
        }

        if (
          input.operation !== StepUpOperation.ASSIGN_ROLE &&
          input.operation !== StepUpOperation.REVOKE_ROLE
        ) {
          throw new ForbiddenException(STEP_UP_ERROR.INVALID_AUTHORIZATION);
        }

        const permission =
          input.operation === StepUpOperation.ASSIGN_ROLE
            ? IDENTITY_PERMISSION.ROLE_ASSIGN
            : IDENTITY_PERMISSION.ROLE_REVOKE;

        if (
          !authorization.roles.some(isAdministrativeRole) ||
          !authorization.permissions.includes(permission)
        ) {
          throw new ForbiddenException(STEP_UP_ERROR.INVALID_AUTHORIZATION);
        }

        const target = users.find((user) => user.id === input.targetUserId);

        if (!target || input.actor.userId === input.targetUserId) {
          throw new ForbiddenException(STEP_UP_ERROR.INVALID_AUTHORIZATION);
        }

        const targetAuthorization = await this.roles.resolveAuthorization(
          transaction,
          input.targetUserId,
        );

        if (
          !canManageRole(authorization.roles, input.roleCode) ||
          !canManageTarget(authorization.roles, targetAuthorization.roles) ||
          !canManagePermissionBoundary(
            authorization,
            targetAuthorization.permissions,
          )
        ) {
          throw new ForbiddenException(STEP_UP_ERROR.INVALID_AUTHORIZATION);
        }

        if (input.operation === StepUpOperation.ASSIGN_ROLE) {
          await assertOrdinaryAdministrativeTarget(
            transaction,
            input.targetUserId,
          );
        }

        const requestedRole = await this.roles.findRole(
          transaction,
          input.roleCode,
        );

        if (
          !requestedRole ||
          !canManagePermissionBoundary(
            authorization,
            requestedRole.permissions.map(({ permission }) => permission.code),
          )
        ) {
          throw new ForbiddenException(STEP_UP_ERROR.INVALID_AUTHORIZATION);
        }

        return issueStepUpChallenge(
          transaction,
          this.repository,
          this.outbox,
          input,
        );
      },

      {
        isolationLevel: 'ReadCommitted',
        maxWait: 5000,
        timeout: 10000,
      },
    );
  }

  private invalidCredentials(): UnauthorizedException {
    return new UnauthorizedException(STEP_UP_ERROR.INVALID_CREDENTIALS);
  }
}
