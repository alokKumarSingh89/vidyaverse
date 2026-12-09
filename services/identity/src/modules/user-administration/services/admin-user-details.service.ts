import {
  HttpException,
  Inject,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';

import { PrismaService } from '../../database/prisma.service.js';

import { IDENTITY_PERMISSION } from '../../authorization/constants/permission.constants.js';

import { acquireRoleManagementLock } from '../../authorization/utils/authorization-lock.util.js';

import { normalizeResourceIdentifier } from '../../authorization/utils/role-management-input.util.js';

import {
  USER_ADMINISTRATION_ERROR,
  USER_ADMINISTRATION_POLICY,
} from '../constants/user-administration.constants.js';

import { UserAdministrationRepository } from '../repositories/user-administration.repository.js';

import { AdminUserActivityRepository } from '../repositories/admin-user-activity.repository.js';

import { AdminActorAuthorizationService } from './admin-actor-authorization.service.js';

import type { AdminUserDetailsInput } from '../types/user-administration.types.js';

import type { AdminUserDetailsResult } from '../types/admin-user-details.types.js';

@Injectable()
export class AdminUserDetailsService {
  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaService,

    @Inject(UserAdministrationRepository)
    private readonly repository: UserAdministrationRepository,

    @Inject(AdminActorAuthorizationService)
    private readonly actorAuthorization: AdminActorAuthorizationService,

    @Inject(AdminUserActivityRepository)
    private readonly activityRepository: AdminUserActivityRepository,
  ) {}

  async getUser(input: AdminUserDetailsInput): Promise<AdminUserDetailsResult> {
    const targetUserId = normalizeResourceIdentifier(input.targetUserId);

    try {
      return await this.prisma.$transaction(
        async (transaction) => {
          await acquireRoleManagementLock(transaction);

          const authorization =
            await this.actorAuthorization.authorizeEffective(
              transaction,
              input.actor,
              IDENTITY_PERMISSION.USER_READ,
            );

          const user = await this.repository.findById(
            transaction,
            targetUserId,
            authorization.roles,
            authorization.permissions,
          );

          if (!user) {
            throw new NotFoundException(
              USER_ADMINISTRATION_ERROR.USER_NOT_FOUND,
            );
          }

          if (
            !authorization.permissions.includes(
              IDENTITY_PERMISSION.SESSION_READ,
            )
          ) {
            return {
              ...user,
              sessions: null,
              devices: null,
            };
          }

          const clock = await transaction.$queryRaw<
            Array<{ now: Date }>
          >`SELECT clock_timestamp() AS now`;

          const now = clock[0]?.now;

          if (!(now instanceof Date)) {
            throw new ServiceUnavailableException(
              USER_ADMINISTRATION_ERROR.UNAVAILABLE,
            );
          }

          const sessions = await this.activityRepository.getSessionSummary(
            transaction,
            targetUserId,
            now,
          );

          const devices = await this.activityRepository.getDeviceSummary(
            transaction,
            targetUserId,
          );

          return {
            ...user,
            sessions,
            devices,
          };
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
