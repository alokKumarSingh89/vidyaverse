import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Inject,
  ServiceUnavailableException,
} from '@nestjs/common';

import { ConfigService } from '@nestjs/config';

import { PrismaService } from '../../database/prisma.service.js';

import { acquireRoleManagementLock } from '../utils/authorization-lock.util.js';

import type {
  AdminPermissionOperation,
  AdminPermissionOperationResult,
  AdminPermissionState,
} from '../types/admin-permission-activation.types.js';
import {
  ADMIN_PERMISSION_ACTIVATION_ERROR,
  ADMIN_PERMISSION_ACTIVATION_POLICY,
} from '../constants/admin-permission-activation.constants.js';

@Injectable()
export class AdminPermissionActivationService {
  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaService,

    @Inject(ConfigService)
    private readonly config: ConfigService,
  ) {}

  async execute(
    operation: AdminPermissionOperation,
  ): Promise<AdminPermissionOperationResult> {
    this.assertEnvironment();

    if (
      operation !== 'enable' &&
      operation !== 'disable' &&
      operation !== 'status'
    ) {
      throw new BadRequestException(
        ADMIN_PERMISSION_ACTIVATION_ERROR.INVALID_OPERATION,
      );
    }

    try {
      return await this.prisma.$transaction(
        async (tx) => {
          await acquireRoleManagementLock(tx);

          let changed = 0;

          const permissions: AdminPermissionState[] = [];

          for (const policy of ADMIN_PERMISSION_ACTIVATION_POLICY.grants) {
            const role = await tx.role.findUniqueOrThrow({
              where: {
                code: policy.roleCode,
              },

              select: {
                id: true,
              },
            });

            for (const permissionCode of policy.permissions) {
              const permission = await tx.permission.findUniqueOrThrow({
                where: {
                  code: permissionCode,
                },

                select: {
                  id: true,
                },
              });

              const key = {
                roleId: role.id,

                permissionId: permission.id,
              };

              if (operation === 'enable') {
                const result = await tx.rolePermission.createMany({
                  data: [key],

                  skipDuplicates: true,
                });

                changed += result.count;
              }

              if (operation === 'disable') {
                const result = await tx.rolePermission.deleteMany({
                  where: key,
                });

                changed += result.count;
              }

              const existing = await tx.rolePermission.findUnique({
                where: {
                  roleId_permissionId: key,
                },

                select: {
                  roleId: true,
                },
              });

              permissions.push({
                roleCode: policy.roleCode,

                permissionCode,

                enabled: existing !== null,
              });
            }
          }

          return {
            success: true,

            operation,

            changed,

            permissions,
          };
        },
        {
          isolationLevel: 'ReadCommitted',

          maxWait: ADMIN_PERMISSION_ACTIVATION_POLICY.transactionMaxWaitMs,

          timeout: ADMIN_PERMISSION_ACTIVATION_POLICY.transactionTimeoutMs,
        },
      );
    } catch {
      throw new ServiceUnavailableException(
        ADMIN_PERMISSION_ACTIVATION_ERROR.UNAVAILABLE,
      );
    }
  }

  private assertEnvironment(): void {
    const environment = this.config.get<string>('NODE_ENV');

    const databaseUrl = this.config.get<string>('DATABASE_URL');

    if (
      process.env.NODE_ENV !== 'development' ||
      environment !== 'development' ||
      !databaseUrl
    ) {
      throw new ForbiddenException(
        ADMIN_PERMISSION_ACTIVATION_ERROR.ENVIRONMENT_NOT_ALLOWED,
      );
    }

    let url: URL;

    try {
      url = new URL(databaseUrl);
    } catch {
      throw new ForbiddenException(
        ADMIN_PERMISSION_ACTIVATION_ERROR.ENVIRONMENT_NOT_ALLOWED,
      );
    }

    if (
      !['postgres:', 'postgresql:'].includes(url.protocol) ||
      !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) ||
      url.pathname !== '/identity_db'
    ) {
      throw new ForbiddenException(
        ADMIN_PERMISSION_ACTIVATION_ERROR.ENVIRONMENT_NOT_ALLOWED,
      );
    }
  }
}
