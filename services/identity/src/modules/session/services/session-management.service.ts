import { Inject, Injectable } from '@nestjs/common';

import { SessionStatus, UserStatus } from '../../../generated/prisma/enums.js';

import { PrismaService } from '../../database/prisma.service.js';

import type { AuthenticatedPrincipal } from '../../token/types/access-token.types.js';

import type {
  ListSessionsQueryDto,
  ListSessionsResponseDto,
  LogoutResponseDto,
  ManagedSessionDto,
} from '../dto/session-management.dto.js';

import { SessionRevocationService } from './session-revocation.service.js';

@Injectable()
export class SessionManagementService {
  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaService,

    @Inject(SessionRevocationService)
    private readonly revocation: SessionRevocationService,
  ) {}

  async listSessions(
    principal: AuthenticatedPrincipal,

    query: ListSessionsQueryDto,
  ): Promise<ListSessionsResponseDto> {
    const now = new Date();

    const sessions = await this.prisma.session.findMany({
      where: {
        userId: principal.userId,

        status: SessionStatus.ACTIVE,

        revokedAt: null,

        expiresAt: {
          gt: now,
        },

        absoluteExpiresAt: {
          gt: now,
        },

        user: {
          status: UserStatus.ACTIVE,

          emailVerifiedAt: {
            not: null,
          },
        },

        device: {
          revokedAt: null,
        },
      },

      select: {
        id: true,

        authenticatedAt: true,

        lastActivityAt: true,

        expiresAt: true,

        absoluteExpiresAt: true,

        device: {
          select: {
            id: true,

            clientType: true,

            displayName: true,
          },
        },
      },

      orderBy: [
        {
          lastActivityAt: 'desc',
        },

        {
          id: 'desc',
        },
      ],

      skip: query.offset,

      take: query.limit + 1,
    });

    const hasMore = sessions.length > query.limit;

    const items: ManagedSessionDto[] = sessions
      .slice(0, query.limit)
      .map((session) => ({
        id: session.id,

        current: session.id === principal.sessionId,

        device: {
          id: session.device.id,

          clientType: session.device.clientType,

          displayName: session.device.displayName,
        },

        authenticatedAt: session.authenticatedAt.toISOString(),

        lastActivityAt: session.lastActivityAt.toISOString(),

        expiresAt: session.expiresAt.toISOString(),

        absoluteExpiresAt: session.absoluteExpiresAt.toISOString(),
      }));

    return {
      items,

      limit: query.limit,

      offset: query.offset,

      hasMore,
    };
  }

  async logout(principal: AuthenticatedPrincipal): Promise<LogoutResponseDto> {
    return this.revocation.revokeSession({
      userId: principal.userId,

      sessionId: principal.sessionId,
    });
  }

  async logoutAll(
    principal: AuthenticatedPrincipal,
  ): Promise<LogoutResponseDto> {
    return this.revocation.revokeAllSessions(principal.userId);
  }

  async revokeSession(
    principal: AuthenticatedPrincipal,

    sessionId: string,
  ): Promise<LogoutResponseDto> {
    return this.revocation.revokeSession({
      userId: principal.userId,

      sessionId,
    });
  }
}
