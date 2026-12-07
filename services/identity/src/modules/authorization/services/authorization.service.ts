import {
  ForbiddenException,
  Inject,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';

import { UserStatus } from '../../../generated/prisma/enums.js';

import { PrismaService } from '../../database/prisma.service.js';

import { AUTHORIZATION_ERROR } from '../constants/authorization.constants.js';

import type {
  AuthorizationPolicy,
  AuthorizationSnapshot,
} from '../types/authorization.types.js';

import { satisfiesAuthorizationPolicy } from '../utils/authorization-policy.util.js';

@Injectable()
export class AuthorizationService {
  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaService,
  ) {}

  async resolve(userId: string): Promise<AuthorizationSnapshot> {
    const user = await this.loadUser(userId);

    if (!user || user.status !== UserStatus.ACTIVE || !user.emailVerifiedAt) {
      throw new ForbiddenException(AUTHORIZATION_ERROR.FORBIDDEN);
    }

    const roles = new Set<string>();

    const permissions = new Set<string>();

    for (const assignment of user.roles) {
      roles.add(assignment.role.code);

      for (const grant of assignment.role.permissions) {
        permissions.add(grant.permission.code);
      }
    }

    return Object.freeze({
      userId: user.id,

      roles: Object.freeze([...roles].sort()),

      permissions: Object.freeze([...permissions].sort()),
    });
  }

  async authorize(
    userId: string,

    policy: AuthorizationPolicy,
  ): Promise<AuthorizationSnapshot> {
    const snapshot = await this.resolve(userId);

    if (
      !satisfiesAuthorizationPolicy(
        snapshot,

        policy,
      )
    ) {
      throw new ForbiddenException(AUTHORIZATION_ERROR.FORBIDDEN);
    }

    return snapshot;
  }

  private async loadUser(userId: string) {
    try {
      return await this.prisma.user.findUnique({
        where: {
          id: userId,
        },

        select: {
          id: true,

          status: true,

          emailVerifiedAt: true,

          roles: {
            select: {
              role: {
                select: {
                  code: true,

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
              },
            },
          },
        },
      });
    } catch {
      throw new ServiceUnavailableException(AUTHORIZATION_ERROR.UNAVAILABLE);
    }
  }
}
