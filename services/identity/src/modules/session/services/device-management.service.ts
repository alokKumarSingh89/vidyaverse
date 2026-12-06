import { Inject, Injectable } from '@nestjs/common';

import { SessionStatus, UserStatus } from '../../../generated/prisma/enums.js';

import { PrismaService } from '../../database/prisma.service.js';

import type { AuthenticatedPrincipal } from '../../token/types/access-token.types.js';

import type {
  ListDevicesQueryDto,
  ListDevicesResponseDto,
  ManagedDeviceDto,
  RevokeDeviceResponseDto,
} from '../dto/device-management.dto.js';

import { SessionService } from './session.service.js';

import { SessionRevocationService } from './session-revocation.service.js';

@Injectable()
export class DeviceManagementService {
  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaService,

    @Inject(SessionService)
    private readonly sessions: SessionService,

    @Inject(SessionRevocationService)
    private readonly revocation: SessionRevocationService,
  ) {}

  async listDevices(
    principal: AuthenticatedPrincipal,

    query: ListDevicesQueryDto,
  ): Promise<ListDevicesResponseDto> {
    const currentSession = await this.sessions.requireActiveSession({
      userId: principal.userId,

      sessionId: principal.sessionId,
    });

    const now = new Date();

    const devices = await this.prisma.device.findMany({
      where: {
        userId: principal.userId,

        ...(query.includeRevoked
          ? {}
          : {
              revokedAt: null,
            }),

        user: {
          status: UserStatus.ACTIVE,

          emailVerifiedAt: {
            not: null,
          },
        },
      },

      select: {
        id: true,

        clientType: true,

        displayName: true,

        revokedAt: true,

        _count: {
          select: {
            sessions: {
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
              },
            },
          },
        },
      },

      orderBy: {
        id: 'asc',
      },

      skip: query.offset,

      take: query.limit + 1,
    });

    const items: ManagedDeviceDto[] = devices
      .slice(0, query.limit)
      .map((device) => ({
        id: device.id,

        clientType: device.clientType,

        displayName: device.displayName,

        current: device.id === currentSession.deviceId,

        revoked: device.revokedAt !== null,

        revokedAt: device.revokedAt?.toISOString() ?? null,

        activeSessionCount:
          device.revokedAt === null ? device._count.sessions : 0,
      }));

    return {
      items,

      limit: query.limit,

      offset: query.offset,

      hasMore: devices.length > query.limit,
    };
  }

  async revokeDevice(
    principal: AuthenticatedPrincipal,

    deviceId: string,
  ): Promise<RevokeDeviceResponseDto> {
    await this.revocation.revokeDevice({
      userId: principal.userId,

      deviceId,
    });

    return {
      success: true,
    };
  }
}
