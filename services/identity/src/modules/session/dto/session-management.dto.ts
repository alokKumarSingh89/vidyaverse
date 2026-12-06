import { Type } from 'class-transformer';

import { IsInt, IsOptional, Max, Min } from 'class-validator';

export class ListSessionsQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit = 20;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(10_000)
  offset = 0;
}

export interface SessionDeviceDto {
  readonly id: string;

  readonly clientType: string;

  readonly displayName: string | null;
}

export interface ManagedSessionDto {
  readonly id: string;

  readonly current: boolean;

  readonly device: SessionDeviceDto;

  readonly authenticatedAt: string;

  readonly lastActivityAt: string;

  readonly expiresAt: string;

  readonly absoluteExpiresAt: string;
}

export interface ListSessionsResponseDto {
  readonly items: readonly ManagedSessionDto[];

  readonly limit: number;

  readonly offset: number;

  readonly hasMore: boolean;
}

export interface LogoutResponseDto {
  readonly revokedSessions: number;
}
