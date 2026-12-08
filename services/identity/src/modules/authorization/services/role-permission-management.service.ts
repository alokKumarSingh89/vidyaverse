import {
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
} from '@nestjs/common';

import {
  RoleCode,
  StepUpOperation,
  UserStatus,
} from '../../../generated/prisma/enums.js';

import { PrismaService } from '../../database/prisma.service.js';

import {
  consumeStepUpAuthorization,
} from '../../step-up/utils/consume-step-up-authorization.util.js';

import {
  getStepUpSecret,
} from '../../step-up/utils/step-up-secret.util.js';

import { IDENTITY_PERMISSION } from '../constants/permission.constants.js';

import { RoleManagementRepository } from '../repositories/role-management.repository.js';

import { RolePermissionRepository } from '../repositories/role-permission.repository.js';

import { acquireRoleManagementLock } from '../utils/authorization-lock.util.js';

import {
  assertCanManageRolePermissions,
} from '../utils/role-permission-policy.util.js';

import {
  calculateRolePermissionDiff,
  equalPermissionSets,
} from '../utils/role-permission-diff.util.js';

import {
  createRolePermissionDigest,
} from '../utils/role-permission-digest.util.js';

import {
  RolePermissionInvalidationService,
} from './role-permission-invalidation.service.js';

import {
  RolePermissionAuditService,
} from './role-permission-audit.service.js';

export interface UpdateRolePermissionsInput {
  readonly actorUserId: string;
  readonly actorSessionId: string;
  readonly roleCode: RoleCode;
  readonly expectedPermissions: readonly string[];
  readonly permissions: readonly string[];
  readonly authorization: string;
}

@Injectable()
export class RolePermissionManagementService {
  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaService,

    @Inject(RoleManagementRepository)
    private readonly roles: RoleManagementRepository,

    @Inject(RolePermissionRepository)
    private readonly repository: RolePermissionRepository,

    @Inject(RolePermissionInvalidationService)
    private readonly invalidation: RolePermissionInvalidationService,

    @Inject(RolePermissionAuditService)
    private readonly audit: RolePermissionAuditService,
  ) {}

  async update(input: UpdateRolePermissionsInput) {
    const digest = createRolePermissionDigest(
      input.roleCode,
      input.expectedPermissions,
      input.permissions,
    );

    return this.prisma.$transaction(
      async (transaction) => {
        await acquireRoleManagementLock(transaction);

        const users = await this.roles.lockUsers(
          transaction,
          input.actorUserId,
          input.actorUserId,
        );

        const actor = users.find(
          (user) => user.id === input.actorUserId,
        );

        if (
          !actor ||
          actor.status !== UserStatus.ACTIVE ||
          !actor.emailVerifiedAt
        ) {
          throw new ForbiddenException(
            'Administrator authorization is unavailable',
          );
        }

        const active = await this.roles.hasActiveSession(
          transaction,
          input.actorUserId,
          input.actorSessionId,
        );

        if (!active) {
          throw new ForbiddenException(
            'Administrator session is inactive',
          );
        }

        const currentAuthorization =
          await this.roles.resolveAuthorization(
            transaction,
            input.actorUserId,
          );

        assertCanManageRolePermissions(
          currentAuthorization.roles,
          input.roleCode,
        );

        if (
          !currentAuthorization.permissions.includes(
            IDENTITY_PERMISSION.ROLE_READ,
          ) ||
          !currentAuthorization.permissions.includes(
            IDENTITY_PERMISSION.PERMISSION_READ,
          )
        ) {
          throw new ForbiddenException(
            'Required authorization is unavailable',
          );
        }

        const role = await this.repository.findRole(
          transaction,
          input.roleCode,
        );

        const current = role.permissions.map(
          (assignment) => assignment.permission.code,
        );

        if (
          !equalPermissionSets(
            current,
            input.expectedPermissions,
          )
        ) {
          throw new ConflictException(
            'Role permissions have changed. Reload and try again.',
          );
        }

        const diff = calculateRolePermissionDiff(
          current,
          input.permissions,
        );

        const registered =
          await this.repository.resolvePermissions(
            transaction,
            diff.resulting,
          );

        await consumeStepUpAuthorization(
          transaction,
          getStepUpSecret(),
          {
            actorUserId: input.actorUserId,
            actorSessionId: input.actorSessionId,
            targetUserId: input.actorUserId,
            roleCode: input.roleCode,
            operation: StepUpOperation.UPDATE_ROLE_PERMISSIONS,
            authorization: input.authorization,
            requestDigest: digest,
          },
        );

        if (!diff.changed) {
          return {
            roleCode: input.roleCode,
            changed: false,
            permissions: diff.resulting,
            added: [],
            removed: [],
            affectedUsers: 0,
            revokedSessions: 0,
          };
        }

        const addedIds = registered
          .filter((permission) =>
            diff.added.includes(permission.code),
          )
          .map((permission) => permission.id);

        const removedIds = role.permissions
          .filter((assignment) =>
            diff.removed.includes(
              assignment.permission.code,
            ),
          )
          .map((assignment) =>
            assignment.permission.id,
          );

        const granted = await this.repository.grant(
          transaction,
          role.id,
          addedIds,
        );

        const revoked = await this.repository.revoke(
          transaction,
          role.id,
          removedIds,
        );

        if (
          granted !== addedIds.length ||
          revoked !== removedIds.length
        ) {
          throw new ConflictException(
            'Concurrent permission modification detected',
          );
        }

        const invalidation =
          await this.invalidation.invalidate(
            transaction,
            role.id,
          );

        await this.audit.record(transaction, {
          actorUserId: input.actorUserId,
          actorSessionId: input.actorSessionId,
          roleCode: input.roleCode,
          diff,
          invalidation,
        });

        return {
          roleCode: input.roleCode,
          changed: true,
          permissions: diff.resulting,
          added: diff.added,
          removed: diff.removed,
          ...invalidation,
        };
      },
      {
        isolationLevel: 'ReadCommitted',
        maxWait: 5000,
        timeout: 30000,
      },
    );
  }
}
