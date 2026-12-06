import { Transform } from 'class-transformer';

import { IsInt, IsBoolean, Min, Max } from 'class-validator';

import type { ClientType } from '../../../generated/prisma/enums.js';

function parseInteger(value: unknown): unknown {
  if (typeof value === 'string' && /^(0|[1-9]\d*)$/.test(value)) {
    return Number(value);
  }

  return value;
}

export class ListDevicesQueryDto {
  @Transform(({ value }) => parseInteger(value))
  @IsInt()
  @Min(1)
  @Max(100)
  limit = 20;

  @Transform(({ value }) => parseInteger(value))
  @IsInt()
  @Min(0)
  @Max(10_000)
  offset = 0;

  @Transform(({ value }) => {
    if (value === 'true') {
      return true;
    }

    if (value === 'false') {
      return false;
    }

    return value;
  })
  @IsBoolean()
  includeRevoked = false;
}

export interface ManagedDeviceDto {
  readonly id: string;

  readonly clientType: ClientType;

  readonly displayName: string | null;

  readonly current: boolean;

  readonly revoked: boolean;

  readonly revokedAt: string | null;

  readonly activeSessionCount: number;
}

export interface ListDevicesResponseDto {
  readonly items: readonly ManagedDeviceDto[];

  readonly limit: number;

  readonly offset: number;

  readonly hasMore: boolean;
}

export interface RevokeDeviceResponseDto {
  readonly success: true;
}
