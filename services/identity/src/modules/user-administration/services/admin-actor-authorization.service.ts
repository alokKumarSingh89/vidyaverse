import {
  ForbiddenException,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';

import type { Prisma } from '../../../generated/prisma/client.js';

import { RoleCode, UserStatus } from '../../../generated/prisma/enums.js';

import { RoleManagementRepository } from '../../authorization/repositories/role-management.repository.js';

import { normalizeRoleManagementActor } from '../../authorization/utils/role-management-input.util.js';

import type { EffectiveAuthorization } from '../../authorization/utils/effective-permission-policy.util.js';

import { USER_ADMINISTRATION_ERROR } from '../constants/user-administration.constants.js';

import type { UserAdministrationActor } from '../types/user-administration.types.js';

@Injectable()
export class AdminActorAuthorizationService {
  constructor(
    @Inject(RoleManagementRepository)
    private readonly repository: RoleManagementRepository,
  ) {}

  async authorize(
    transaction: Prisma.TransactionClient,
    actor: UserAdministrationActor,
    requiredPermission: string,
  ): Promise<readonly RoleCode[]> {
    const authorization = await this.authorizeEffective(
      transaction,
      actor,
      requiredPermission,
    );

    return authorization.roles;
  }

  async authorizeEffective(
    transaction: Prisma.TransactionClient,
    actor: UserAdministrationActor,
    requiredPermission: string,
  ): Promise<EffectiveAuthorization> {
    const normalized = normalizeRoleManagementActor(actor);

    const users = await this.repository.lockUsers(
      transaction,
      normalized.userId,
      normalized.userId,
    );

    const user = users.find((candidate) => candidate.id === normalized.userId);

    if (
      !user ||
      user.status !== UserStatus.ACTIVE ||
      user.emailVerifiedAt === null
    ) {
      throw new UnauthorizedException('Authentication required');
    }

    const hasCredential = await this.repository.hasCredential(
      transaction,
      normalized.userId,
    );

    if (!hasCredential) {
      throw new UnauthorizedException('Authentication required');
    }

    const hasActiveSession = await this.repository.hasActiveSession(
      transaction,
      normalized.userId,
      normalized.sessionId,
    );

    if (!hasActiveSession) {
      throw new UnauthorizedException('Authentication required');
    }

    const authorization = await this.repository.resolveAuthorization(
      transaction,
      normalized.userId,
    );

    const isAdministrator =
      authorization.roles.includes(RoleCode.ADMIN) ||
      authorization.roles.includes(RoleCode.SUPER_ADMIN);

    if (
      !isAdministrator ||
      !authorization.permissions.includes(requiredPermission)
    ) {
      throw new ForbiddenException(USER_ADMINISTRATION_ERROR.FORBIDDEN);
    }

    return authorization;
  }
}
