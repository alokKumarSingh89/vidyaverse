import {
  BadRequestException,
  ForbiddenException,
  HttpException,
  Inject,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';

import { RoleCode } from '../../../generated/prisma/enums.js';

import type { Prisma } from '../../../generated/prisma/client.js';

import { PrismaService } from '../../database/prisma.service.js';

import { IDENTITY_PERMISSION } from '../../authorization/constants/permission.constants.js';

import { RoleManagementRepository } from '../../authorization/repositories/role-management.repository.js';

import { acquireRoleManagementLock } from '../../authorization/utils/authorization-lock.util.js';

import {
  normalizeRoleManagementActor,
  normalizeResourceIdentifier,
} from '../../authorization/utils/role-management-input.util.js';

import {
  ACCOUNT_LIFECYCLE_AUDIT_ERROR,
  ACCOUNT_LIFECYCLE_AUDIT_POLICY,
} from '../constants/account-lifecycle-audit.constants.js';

import { USER_ADMINISTRATION_POLICY } from '../constants/user-administration.constants.js';

import { AccountLifecycleAuditReadRepository } from '../repositories/account-lifecycle-audit-read.repository.js';

import type { AccountLifecycleAuditQueryDto } from '../dto/account-lifecycle-audit-query.dto.js';

import type { AccountLifecycleAuditPage } from '../types/account-lifecycle-audit-read.types.js';

import type { SuspendAccountInput } from '../types/account-lifecycle.types.js';

import { AdminActorAuthorizationService } from './admin-actor-authorization.service.js';

@Injectable()
export class AccountLifecycleAuditReadService {
  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaService,

    @Inject(RoleManagementRepository)
    private readonly roleRepository: RoleManagementRepository,

    @Inject(AccountLifecycleAuditReadRepository)
    private readonly repository: AccountLifecycleAuditReadRepository,

    @Inject(AdminActorAuthorizationService)
    private readonly actorAuthorization: AdminActorAuthorizationService,
  ) {}

  async list(
    inputActor: SuspendAccountInput['actor'],
    query: AccountLifecycleAuditQueryDto,
  ): Promise<AccountLifecycleAuditPage> {
    const actor = normalizeRoleManagementActor(inputActor);

    this.assertPagination(query.limit, query.offset);

    const where = this.buildWhere(query);

    try {
      return await this.prisma.$transaction(
        async (transaction) => {
          await acquireRoleManagementLock(transaction);

          await this.roleRepository.lockUsers(
            transaction,
            actor.userId,
            actor.userId,
          );

          const roles = await this.actorAuthorization.authorize(
            transaction,
            actor,
            IDENTITY_PERMISSION.AUDIT_READ,
          );

          if (!roles.includes(RoleCode.SUPER_ADMIN)) {
            throw new ForbiddenException('Audit access forbidden');
          }

          return this.repository.list(
            transaction,
            where,
            query.limit,
            query.offset,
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
        ACCOUNT_LIFECYCLE_AUDIT_ERROR.UNAVAILABLE,
      );
    }
  }

  private buildWhere(
    query: AccountLifecycleAuditQueryDto,
  ): Prisma.AccountLifecycleAuditEventWhereInput {
    const where: Prisma.AccountLifecycleAuditEventWhereInput = {};

    if (query.action !== undefined) {
      where.action = query.action;
    }

    if (query.actorUserId !== undefined) {
      where.actorUserId = normalizeResourceIdentifier(query.actorUserId);
    }

    if (query.targetUserId !== undefined) {
      where.targetUserId = normalizeResourceIdentifier(query.targetUserId);
    }

    if (query.targetSessionId !== undefined) {
      where.targetSessionId = normalizeResourceIdentifier(
        query.targetSessionId,
      );
    }

    const from = this.parseDate(query.from);
    const to = this.parseDate(query.to);

    if (from && to && from.getTime() >= to.getTime()) {
      throw new BadRequestException(
        ACCOUNT_LIFECYCLE_AUDIT_ERROR.INVALID_DATE_RANGE,
      );
    }

    if (from || to) {
      where.createdAt = {
        ...(from ? { gte: from } : {}),
        ...(to ? { lt: to } : {}),
      };
    }

    return where;
  }

  private parseDate(value?: string): Date | undefined {
    if (value === undefined) {
      return undefined;
    }

    if (typeof value !== 'string' || !/T.*(?:Z|[+-]\d{2}:\d{2})$/.test(value)) {
      throw new BadRequestException(
        ACCOUNT_LIFECYCLE_AUDIT_ERROR.INVALID_DATE_RANGE,
      );
    }

    const date = new Date(value);

    if (!Number.isFinite(date.getTime())) {
      throw new BadRequestException(
        ACCOUNT_LIFECYCLE_AUDIT_ERROR.INVALID_DATE_RANGE,
      );
    }

    return date;
  }

  private assertPagination(limit: number, offset: number): void {
    if (
      !Number.isInteger(limit) ||
      limit < 1 ||
      limit > ACCOUNT_LIFECYCLE_AUDIT_POLICY.maxLimit ||
      !Number.isInteger(offset) ||
      offset < 0 ||
      offset > ACCOUNT_LIFECYCLE_AUDIT_POLICY.maxOffset
    ) {
      throw new BadRequestException(
        ACCOUNT_LIFECYCLE_AUDIT_ERROR.INVALID_PAGINATION,
      );
    }
  }
}
