import { randomUUID } from 'node:crypto';

import { ForbiddenException, Inject, Injectable } from '@nestjs/common';

import type { Device, Prisma } from '../../../generated/prisma/client.js';

import { PrismaService } from '../../database/prisma.service.js';

import type { RegisterDeviceInput } from '../types/device.types.js';

import { normalizeDeviceInput } from '../utils/device-metadata.util.js';

@Injectable()
export class DeviceService {
  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaService,
  ) {}

  async registerOrRecognize(
    input: RegisterDeviceInput,

    transaction?: Prisma.TransactionClient,
  ): Promise<Device> {
    const normalized = normalizeDeviceInput(input);

    const database = transaction ?? this.prisma;

    const deviceId = randomUUID();

    const devices = await database.$queryRaw<Device[]>`
        INSERT INTO devices (
          id,
          user_id,
          client_id,
          client_type,
          display_name,
          last_seen_at,
          created_at,
          updated_at
        )
        VALUES (
          ${deviceId}::uuid,
          ${normalized.userId}::uuid,
          ${normalized.clientId}::uuid,
          ${normalized.clientType}::"ClientType",
          ${normalized.displayName},
          clock_timestamp(),
          clock_timestamp(),
          clock_timestamp()
        )
        ON CONFLICT (user_id, client_id)
        DO UPDATE SET
          client_type = EXCLUDED.client_type,
          display_name = COALESCE(
            EXCLUDED.display_name,
            devices.display_name
          ),
          last_seen_at = clock_timestamp(),
          updated_at = clock_timestamp()
        WHERE devices.revoked_at IS NULL
        RETURNING
          id,
          user_id AS "userId",
          client_id AS "clientId",
          client_type AS "clientType",
          display_name AS "displayName",
          last_seen_at AS "lastSeenAt",
          revoked_at AS "revokedAt",
          created_at AS "createdAt",
          updated_at AS "updatedAt"
      `;

    const device = devices[0];

    if (!device) {
      throw new ForbiddenException('Device is not available');
    }

    return device;
  }

  async findOwnedDevice(
    userId: string,

    deviceId: string,

    transaction?: Prisma.TransactionClient,
  ): Promise<Device | null> {
    const database = transaction ?? this.prisma;

    return database.device.findFirst({
      where: {
        id: deviceId,
        userId,
        revokedAt: null,
      },
    });
  }
}
