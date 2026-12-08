import {
  Inject,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';

import { ConfigService } from '@nestjs/config';

import { PrismaService } from '../../database/prisma.service.js';

import { acquireRoleManagementLock } from '../../authorization/utils/authorization-lock.util.js';

import {
  USER_ADMINISTRATION_ACTIVATION_ERROR,
  USER_ADMINISTRATION_ACTIVATION_PERMISSIONS,
  USER_ADMINISTRATION_ACTIVATION_ROLES,
} from '../constants/user-administration-activation.constants.js';

import type { UserAdministrationActivationOperation } from '../constants/user-administration-activation.constants.js';

import { assertActivationEnvironment } from '../utils/user-administration-activation.util.js';

@Injectable()
export class UserAdministrationActivationService {
  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaService,

    @Inject(ConfigService)
    private readonly config: ConfigService,
  ) {}

  async execute(operation: UserAdministrationActivationOperation) {
    assertActivationEnvironment(process.env.NODE_ENV, process.env.DATABASE_URL);

    assertActivationEnvironment(
      this.config.get<string>('NODE_ENV'),
      this.config.get<string>('DATABASE_URL'),
    );

    if (process.env.DATABASE_URL !== this.config.get<string>('DATABASE_URL')) {
      throw new Error(
        USER_ADMINISTRATION_ACTIVATION_ERROR.ENVIRONMENT_NOT_ALLOWED,
      );
    }

    if (!['enable', 'disable', 'status'].includes(operation)) {
      throw new Error(USER_ADMINISTRATION_ACTIVATION_ERROR.INVALID_OPERATION);
    }

    try {
      return await this.prisma.$transaction(
        async (transaction) => {
          await acquireRoleManagementLock(transaction);

          let changed = 0;

          const permissions = [];

          for (const roleCode of USER_ADMINISTRATION_ACTIVATION_ROLES) {
            const role = await transaction.role.findUniqueOrThrow({
              where: { code: roleCode },
              select: { id: true },
            });

            for (const permissionCode of USER_ADMINISTRATION_ACTIVATION_PERMISSIONS) {
              const permission = await transaction.permission.findUniqueOrThrow(
                {
                  where: { code: permissionCode },
                  select: { id: true },
                },
              );

              const mapping = {
                roleId: role.id,
                permissionId: permission.id,
              };

              if (operation === 'enable') {
                const result = await transaction.rolePermission.createMany({
                  data: [mapping],
                  skipDuplicates: true,
                });

                changed += result.count;
              }

              if (operation === 'disable') {
                const result = await transaction.rolePermission.deleteMany({
                  where: mapping,
                });

                changed += result.count;
              }

              const existing = await transaction.rolePermission.findFirst({
                where: mapping,
                select: {
                  roleId: true,
                },
              });

              permissions.push({
                roleCode,
                permissionCode,
                enabled: existing !== null,
              });
            }
          }

          return {
            success: true as const,
            operation,
            changed,
            permissions,
          };
        },
        {
          isolationLevel: 'ReadCommitted',
          maxWait: 5000,
          timeout: 10000,
        },
      );
    } catch {
      throw new ServiceUnavailableException(
        USER_ADMINISTRATION_ACTIVATION_ERROR.UNAVAILABLE,
      );
    }
  }
}
