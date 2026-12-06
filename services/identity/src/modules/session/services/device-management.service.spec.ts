import { randomUUID } from 'node:crypto';

import { UnauthorizedException } from '@nestjs/common';

import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  ClientType,
  SessionStatus,
  UserStatus,
} from '../../../generated/prisma/enums.js';

import type { PrismaService } from '../../database/prisma.service.js';

import type { AuthenticatedPrincipal } from '../../token/types/access-token.types.js';

import type { SessionService } from './session.service.js';

import type { SessionRevocationService } from './session-revocation.service.js';

import { DeviceManagementService } from './device-management.service.js';

describe('DeviceManagementService', () => {
  const userId = randomUUID();

  const sessionId = randomUUID();

  const deviceId = randomUUID();

  const principal: AuthenticatedPrincipal = {
    userId,

    sessionId,

    tokenId: randomUUID(),

    issuedAt: Math.floor(Date.now() / 1000),

    expiresAt: Math.floor(Date.now() / 1000) + 300,
  };

  const defaultQuery = {
    limit: 20,

    offset: 0,

    includeRevoked: false,
  };

  const findMany = vi.fn();

  const requireActiveSession = vi.fn();

  const revokeDevice = vi.fn();

  let service: DeviceManagementService;

  function createDevice(
    id: string = deviceId,

    revokedAt: Date | null = null,

    sessionCount = 2,
  ) {
    return {
      id,

      clientType: ClientType.WEB,

      displayName: 'Mac Browser',

      revokedAt,

      _count: {
        sessions: sessionCount,
      },
    };
  }

  beforeEach(() => {
    vi.resetAllMocks();

    findMany.mockResolvedValue([createDevice()]);

    requireActiveSession.mockResolvedValue({
      id: sessionId,

      userId,

      deviceId,
    });

    revokeDevice.mockResolvedValue(undefined);

    service = new DeviceManagementService(
      {
        device: {
          findMany,
        },
      } as unknown as PrismaService,

      {
        requireActiveSession,
      } as unknown as SessionService,

      {
        revokeDevice,
      } as unknown as SessionRevocationService,
    );
  });

  it('returns registered devices', async () => {
    const result = await service.listDevices(principal, defaultQuery);

    expect(result.items).toEqual([
      {
        id: deviceId,

        clientType: ClientType.WEB,

        displayName: 'Mac Browser',

        current: true,

        revoked: false,

        revokedAt: null,

        activeSessionCount: 2,
      },
    ]);
  });

  it('restricts device listing to the authenticated user', async () => {
    await service.listDevices(principal, defaultQuery);

    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          userId,
        }),
      }),
    );
  });

  it('validates the current session', async () => {
    await service.listDevices(principal, defaultQuery);

    expect(requireActiveSession).toHaveBeenCalledWith({
      userId,

      sessionId,
    });
  });

  it('rejects inactive sessions', async () => {
    requireActiveSession.mockRejectedValue(new UnauthorizedException());

    await expect(service.listDevices(principal, defaultQuery)).rejects.toThrow(
      UnauthorizedException,
    );

    expect(findMany).not.toHaveBeenCalled();
  });

  it('identifies the current device', async () => {
    findMany.mockResolvedValue([
      createDevice(deviceId),

      createDevice(randomUUID()),
    ]);

    const result = await service.listDevices(principal, defaultQuery);

    expect(result.items[0]?.current).toBe(true);

    expect(result.items[1]?.current).toBe(false);
  });

  it('excludes revoked devices by default', async () => {
    await service.listDevices(principal, defaultQuery);

    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          revokedAt: null,
        }),
      }),
    );
  });

  it('includes revoked devices when requested', async () => {
    const revokedAt = new Date();

    findMany.mockResolvedValue([createDevice(randomUUID(), revokedAt, 0)]);

    const result = await service.listDevices(principal, {
      ...defaultQuery,

      includeRevoked: true,
    });

    const query = findMany.mock.calls[0]?.[0];

    expect(query.where).not.toHaveProperty('revokedAt');

    expect(result.items[0]?.revoked).toBe(true);

    expect(result.items[0]?.revokedAt).toBe(revokedAt.toISOString());
  });

  it('reports zero active sessions for revoked devices', async () => {
    findMany.mockResolvedValue([createDevice(randomUUID(), new Date(), 5)]);

    const result = await service.listDevices(principal, {
      ...defaultQuery,

      includeRevoked: true,
    });

    expect(result.items[0]?.activeSessionCount).toBe(0);
  });

  it('counts only active unexpired sessions', async () => {
    await service.listDevices(principal, defaultQuery);

    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        select: expect.objectContaining({
          _count: {
            select: {
              sessions: {
                where: {
                  userId,

                  status: SessionStatus.ACTIVE,

                  revokedAt: null,

                  expiresAt: {
                    gt: expect.any(Date),
                  },

                  absoluteExpiresAt: {
                    gt: expect.any(Date),
                  },
                },
              },
            },
          },
        }),
      }),
    );
  });

  it('filters ineligible users', async () => {
    await service.listDevices(principal, defaultQuery);

    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          user: {
            status: UserStatus.ACTIVE,

            emailVerifiedAt: {
              not: null,
            },
          },
        }),
      }),
    );
  });

  it('supports bounded pagination', async () => {
    await service.listDevices(principal, {
      ...defaultQuery,

      limit: 10,

      offset: 20,
    });

    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        skip: 20,

        take: 11,
      }),
    );
  });

  it('indicates when more devices are available', async () => {
    findMany.mockResolvedValue([
      createDevice(),

      createDevice(randomUUID()),

      createDevice(randomUUID()),
    ]);

    const result = await service.listDevices(principal, {
      ...defaultQuery,

      limit: 2,
    });

    expect(result.items).toHaveLength(2);

    expect(result.hasMore).toBe(true);
  });

  it('handles an empty device list', async () => {
    findMany.mockResolvedValue([]);

    const result = await service.listDevices(principal, defaultQuery);

    expect(result.items).toEqual([]);

    expect(result.hasMore).toBe(false);
  });

  it('revokes a device for the authenticated user', async () => {
    const targetDeviceId = randomUUID();

    await expect(
      service.revokeDevice(principal, targetDeviceId),
    ).resolves.toEqual({
      success: true,
    });

    expect(revokeDevice).toHaveBeenCalledWith({
      userId,

      deviceId: targetDeviceId,
    });
  });

  it('allows revocation of the current device', async () => {
    await service.revokeDevice(principal, deviceId);

    expect(revokeDevice).toHaveBeenCalledWith({
      userId,

      deviceId,
    });
  });

  it('propagates database failures', async () => {
    findMany.mockRejectedValue(new Error('Database unavailable'));

    await expect(service.listDevices(principal, defaultQuery)).rejects.toThrow(
      'Database unavailable',
    );
  });

  it('propagates revocation failures', async () => {
    revokeDevice.mockRejectedValue(new Error('Revocation failed'));

    await expect(service.revokeDevice(principal, deviceId)).rejects.toThrow(
      'Revocation failed',
    );
  });
});
