import { Inject, Injectable, UnauthorizedException } from '@nestjs/common';

import { PrismaService } from '../../database/prisma.service.js';

import { SessionService } from '../../session/services/session.service.js';

import { UserStatus } from '../../../generated/prisma/enums.js';

import type { AuthenticatedPrincipal } from '../../token/types/access-token.types.js';

import type { CurrentUserResponseDto } from '../dto/user-profile.dto.js';

@Injectable()
export class ProfileService {
  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaService,

    @Inject(SessionService)
    private readonly sessions: SessionService,
  ) {}

  async getCurrentUser(
    principal: AuthenticatedPrincipal,
  ): Promise<CurrentUserResponseDto> {
    const session = await this.sessions.requireActiveSession({
      userId: principal.userId,
      sessionId: principal.sessionId,
    });

    const user = await this.prisma.user.findFirst({
      where: {
        id: principal.userId,

        status: UserStatus.ACTIVE,

        emailVerifiedAt: {
          not: null,
        },
      },

      select: {
        id: true,

        email: true,

        displayName: true,

        emailVerifiedAt: true,

        createdAt: true,
      },
    });

    if (!user) {
      throw new UnauthorizedException('Invalid or inactive user');
    }

    return {
      user: {
        id: user.id,

        email: user.email,

        displayName: user.displayName,

        emailVerified: user.emailVerifiedAt !== null,

        createdAt: user.createdAt.toISOString(),
      },

      session: {
        id: session.id,

        deviceId: session.deviceId,

        authenticatedAt: session.authenticatedAt.toISOString(),

        lastActivityAt: session.lastActivityAt.toISOString(),

        expiresAt: session.expiresAt.toISOString(),

        absoluteExpiresAt: session.absoluteExpiresAt.toISOString(),
      },
    };
  }
}
