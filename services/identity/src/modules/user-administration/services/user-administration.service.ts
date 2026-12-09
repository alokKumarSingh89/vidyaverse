import {
  HttpException,
  Inject,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';

import { PrismaService } from '../../database/prisma.service.js';

import { IDENTITY_PERMISSION } from '../../authorization/constants/permission.constants.js';

import { acquireRoleManagementLock } from '../../authorization/utils/authorization-lock.util.js';

import {
  USER_ADMINISTRATION_ERROR,
  USER_ADMINISTRATION_POLICY,
} from '../constants/user-administration.constants.js';

import { UserAdministrationRepository } from '../repositories/user-administration.repository.js';

import { AdminActorAuthorizationService } from './admin-actor-authorization.service.js';

import type {
  AdminUserListInput,
  AdminUserListResult,
} from '../types/user-administration.types.js';

import type { DeletedUserListResult } from '../types/deleted-user.types.js';

@Injectable()
export class UserAdministrationService {
  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaService,

    @Inject(UserAdministrationRepository)
    private readonly repository: UserAdministrationRepository,

    @Inject(AdminActorAuthorizationService)
    private readonly actorAuthorization: AdminActorAuthorizationService,
  ) {}

  async listUsers(input: AdminUserListInput): Promise<AdminUserListResult> {
    try {
      return await this.prisma.$transaction(
        async (transaction) => {
          await acquireRoleManagementLock(transaction);

          const authorization =
            await this.actorAuthorization.authorizeEffective(
              transaction,
              input.actor,
              IDENTITY_PERMISSION.USER_LIST,
            );

          return this.repository.list(
            transaction,
            input.query,
            authorization.roles,
            authorization.permissions,
          );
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

  async listDeletedUsers(
    input: AdminUserListInput,
  ): Promise<DeletedUserListResult> {
    try {
      return await this.prisma.$transaction(
        async (transaction) => {
          await acquireRoleManagementLock(transaction);

          const authorization =
            await this.actorAuthorization.authorizeEffective(
              transaction,
              input.actor,
              IDENTITY_PERMISSION.USER_DELETED_LIST,
            );

          return this.repository.listDeleted(
            transaction,
            input.query,
            authorization.roles,
            authorization.permissions,
          );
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
