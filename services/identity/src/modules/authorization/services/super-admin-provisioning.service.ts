import {
  ConflictException,
  HttpException,
  Inject,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';

import { RoleCode, UserStatus } from '../../../generated/prisma/enums.js';

import { PrismaService } from '../../database/prisma.service.js';

import { SecurityAuditService } from '../../security-audit/services/security-audit.service.js';

import { IDENTITY_PERMISSION } from '../constants/permission.constants.js';

import { ROLE_MANAGEMENT_POLICY } from '../constants/role-management.constants.js';

import { RoleManagementRepository } from '../repositories/role-management.repository.js';

import type {
  ProvisionSuperAdminInput,
  ProvisionSuperAdminResult,
} from '../types/super-admin-provisioning.types.js';

import { acquireRoleManagementLock } from '../utils/authorization-lock.util.js';

import { normalizeResourceIdentifier } from '../utils/role-management-input.util.js';

import { RoleSessionInvalidationService } from './role-session-invalidation.service.js';

@Injectable()
export class SuperAdminProvisioningService {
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

  async provision(
    input: ProvisionSuperAdminInput,
  ): Promise<ProvisionSuperAdminResult> {
    const targetUserId = normalizeResourceIdentifier(input.targetUserId);

    try {
      return await this.prisma.$transaction(
        async (transaction) => {
          await acquireRoleManagementLock(transaction);

          const users = await this.repository.lockUsers(
            transaction,
            targetUserId,
            targetUserId,
          );

          const target = users.find((user) => user.id === targetUserId);

          if (!target) {
            throw new NotFoundException('Target user not found');
          }

          if (target.status !== UserStatus.ACTIVE || !target.emailVerifiedAt) {
            throw new ConflictException(
              'Target account must be active and verified',
            );
          }

          const hasCredential = await this.repository.hasCredential(
            transaction,
            targetUserId,
          );

          if (!hasCredential) {
            throw new ConflictException('Target account requires credentials');
          }

          const role = await transaction.role.findUnique({
            where: {
              code: RoleCode.SUPER_ADMIN,
            },

            select: {
              id: true,

              permissions: {
                select: {
                  permission: {
                    select: {
                      code: true,
                    },
                  },
                },
              },
            },
          });

          if (!role) {
            throw new ConflictException('SUPER_ADMIN role has not been seeded');
          }

          const permissions = new Set(
            role.permissions.map((grant) => grant.permission.code),
          );

          const requiredPermissions = [
            IDENTITY_PERMISSION.ROLE_READ,
            IDENTITY_PERMISSION.ROLE_ASSIGN,
            IDENTITY_PERMISSION.ROLE_REVOKE,
          ];

          if (
            !requiredPermissions.every((permission) =>
              permissions.has(permission),
            )
          ) {
            throw new ConflictException(
              'SUPER_ADMIN permission configuration is incomplete',
            );
          }

          const existingAssignment = await transaction.userRole.findUnique({
            where: {
              userId_roleId: {
                userId: targetUserId,

                roleId: role.id,
              },
            },

            select: {
              userId: true,
            },
          });

          if (existingAssignment) {
            return {
              success: true,

              userId: targetUserId,

              changed: false,

              revokedSessions: 0,
            };
          }

          const existingSuperAdmins = await transaction.userRole.count({
            where: {
              roleId: role.id,
            },
          });

          if (existingSuperAdmins > 0) {
            throw new ConflictException(
              'Initial SUPER_ADMIN provisioning has already been completed',
            );
          }

          const changed = await this.repository.assignRole(
            transaction,
            targetUserId,
            role.id,
          );

          if (!changed) {
            throw new ConflictException('SUPER_ADMIN provisioning conflict');
          }

          const revokedSessions = await this.sessionInvalidation.invalidate(
            transaction,
            targetUserId,
          );

          await this.audit.recordSuperAdminProvisioning(
            transaction,

            {
              targetUserId,
            },
          );

          return {
            success: true,

            userId: targetUserId,

            changed: true,

            revokedSessions,
          };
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

      throw new ServiceUnavailableException(
        'SUPER_ADMIN provisioning temporarily unavailable',
      );
    }
  }
}
