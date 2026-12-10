import {
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';

import type { Prisma } from '../../../generated/prisma/client.js';

import { RoleManagementRepository } from '../../authorization/repositories/role-management.repository.js';

import { acquireRoleManagementLock } from '../../authorization/utils/authorization-lock.util.js';

import {
  GUARDIAN_OPERATION,
  type GuardianOperation,
} from '../constants/guardian-permissions.constants.js';

import {
  assertGuardianOperation,
  hasActiveGuardianRelationship,
} from '../utils/guardian-authorization-policy.util.js';

export interface GuardianActor {
  readonly userId: string;
  readonly sessionId: string;
}

export interface AuthorizedGuardian {
  readonly userId: string;
}

@Injectable()
export class GuardianAuthorizationService {
  constructor(private readonly roles: RoleManagementRepository) {}

  async authorize(
    transaction: Prisma.TransactionClient,
    actor: GuardianActor,
    operation: GuardianOperation,
  ): Promise<AuthorizedGuardian> {
    await acquireRoleManagementLock(transaction);

    await this.roles.lockUsers(transaction, actor.userId, actor.userId);

    const user = await transaction.user.findUnique({
      where: { id: actor.userId },
      select: {
        id: true,
        status: true,
        deletedAt: true,
        emailVerifiedAt: true,
        childProfile: {
          select: {
            userId: true,
          },
        },
        credential: {
          select: { id: true },
        },
      },
    });

    if (!user || user.childProfile !== null) {
      throw new UnauthorizedException('Guardian authentication is not active');
    }

    const hasActiveSession = await this.roles.hasActiveSession(
      transaction,
      actor.userId,
      actor.sessionId,
    );

    const authorization = await this.roles.resolveAuthorization(
      transaction,
      actor.userId,
    );

    assertGuardianOperation(
      {
        status: user.status,
        deletedAt: user.deletedAt,
        emailVerifiedAt: user.emailVerifiedAt,
        hasCredential: user.credential !== null,
        hasActiveSession,
        roles: authorization.roles,
        permissions: authorization.permissions,
      },
      operation,
    );

    return { userId: user.id };
  }

  async authorizeChild(
    transaction: Prisma.TransactionClient,
    actor: GuardianActor,
    childUserId: string,
    operation: Exclude<
      GuardianOperation,
      typeof GUARDIAN_OPERATION.CREATE | typeof GUARDIAN_OPERATION.DELETED_LIST
    >,
  ): Promise<AuthorizedGuardian> {
    const guardian = await this.authorize(transaction, actor, operation);

    await this.roles.lockUsers(transaction, guardian.userId, childUserId);

    const relationship = await transaction.guardianChildRelationship.findUnique(
      {
        where: {
          guardianUserId_childUserId: {
            guardianUserId: guardian.userId,
            childUserId,
          },
        },
        select: {
          guardianUserId: true,
          childUserId: true,
          status: true,
          endedAt: true,
        },
      },
    );

    if (
      !hasActiveGuardianRelationship(guardian.userId, childUserId, relationship)
    ) {
      throw new NotFoundException('Child profile not found');
    }

    return guardian;
  }
}
