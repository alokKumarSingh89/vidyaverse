import {
  BadRequestException,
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

import {
  SUPER_ADMIN_PROVISIONING_ERROR,
  SUPER_ADMIN_PROVISIONING_POLICY,
} from '../constants/super-admin-provisioning.constants.js';

import { acquireRoleManagementLock } from '../utils/authorization-lock.util.js';

import type {
  ProvisionSuperAdminInput,
  ProvisionSuperAdminResult,
} from '../types/super-admin-provisioning.types.js';

interface LockedProvisioningUser {
  id: string;
  email: string | null;
  status: UserStatus;
  emailVerifiedAt: Date | null;
}

@Injectable()
export class SuperAdminProvisioningService {
  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaService,

    @Inject(SecurityAuditService)
    private readonly securityAudit: SecurityAuditService,
  ) {}

  async provision(
    input: ProvisionSuperAdminInput,
  ): Promise<ProvisionSuperAdminResult> {
    this.assertEnvironment();

    const userId = this.normalizeUserId(input?.userId);

    try {
      return await this.prisma.$transaction(
        async (tx) => {
          await acquireRoleManagementLock(tx);

          const users = await tx.$queryRaw<LockedProvisioningUser[]>`
              SELECT
                id,
                email,
                status,
                email_verified_at AS "emailVerifiedAt"
              FROM users
              WHERE id = ${userId}::uuid
              FOR UPDATE
            `;

          const user = users[0];

          if (!user) {
            throw new NotFoundException(
              SUPER_ADMIN_PROVISIONING_ERROR.USER_NOT_FOUND,
            );
          }

          if (
            user.status !== UserStatus.ACTIVE ||
            !user.email ||
            !user.emailVerifiedAt
          ) {
            throw new ConflictException(
              SUPER_ADMIN_PROVISIONING_ERROR.USER_NOT_ELIGIBLE,
            );
          }

          const credential = await tx.credential.findUnique({
            where: { userId },
            select: { id: true },
          });

          if (!credential) {
            throw new ConflictException(
              SUPER_ADMIN_PROVISIONING_ERROR.USER_NOT_ELIGIBLE,
            );
          }

          const role = await tx.role.findUnique({
            where: {
              code: RoleCode.SUPER_ADMIN,
            },
            select: {
              id: true,
            },
          });

          if (!role) {
            throw new ConflictException(
              SUPER_ADMIN_PROVISIONING_ERROR.ROLE_NOT_FOUND,
            );
          }

          const existingAssignment = await tx.userRole.findUnique({
            where: {
              userId_roleId: {
                userId,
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
              userId,
              changed: false,
              revokedSessions: 0,
            };
          }

          const bootstrapState = await tx.superAdminBootstrapState.findUnique({
            where: { id: 1 },
            select: { id: true },
          });

          const existingSuperAdmin = await tx.userRole.findFirst({
            where: {
              roleId: role.id,
            },
            select: {
              userId: true,
            },
          });

          const provisioningHistory = await tx.securityAuditEvent.findFirst({
            where: {
              action: 'SUPER_ADMIN_PROVISIONED',
            },
            select: {
              id: true,
            },
          });

          if (bootstrapState || existingSuperAdmin || provisioningHistory) {
            throw new ConflictException(
              SUPER_ADMIN_PROVISIONING_ERROR.ALREADY_PROVISIONED,
            );
          }

          await tx.userRole.create({
            data: {
              userId,
              roleId: role.id,
            },
          });

          const revokedSessions = await tx.$executeRaw`
              UPDATE sessions
              SET
                status = 'REVOKED',
                revoked_at = clock_timestamp(),
                revocation_reason = 'SECURITY_POLICY',
                updated_at = clock_timestamp()
              WHERE
                user_id = ${userId}::uuid
                AND status = 'ACTIVE'
                AND revoked_at IS NULL
            `;

          // The database trigger creates the permanent
          // bootstrap state in the same transaction.
          await this.securityAudit.recordSuperAdminProvisioning(tx, {
            targetUserId: userId,
          });

          return {
            success: true,
            userId,
            changed: true,
            revokedSessions,
          };
        },
        {
          isolationLevel: 'ReadCommitted',

          maxWait: SUPER_ADMIN_PROVISIONING_POLICY.transactionMaxWaitMs,

          timeout: SUPER_ADMIN_PROVISIONING_POLICY.transactionTimeoutMs,
        },
      );
    } catch (error) {
      if (error instanceof HttpException) {
        throw error;
      }

      throw new ServiceUnavailableException(
        SUPER_ADMIN_PROVISIONING_ERROR.UNAVAILABLE,
      );
    }
  }

  private assertEnvironment(): void {
    if (
      process.env.NODE_ENV !== 'development' &&
      process.env.NODE_ENV !== 'test'
    ) {
      throw new ServiceUnavailableException(
        SUPER_ADMIN_PROVISIONING_ERROR.ENVIRONMENT_NOT_ALLOWED,
      );
    }
  }

  private normalizeUserId(value: unknown): string {
    if (
      typeof value !== 'string' ||
      value.length !== 36 ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        value,
      )
    ) {
      throw new BadRequestException(
        SUPER_ADMIN_PROVISIONING_ERROR.INVALID_USER_ID,
      );
    }

    return value.toLowerCase();
  }
}
