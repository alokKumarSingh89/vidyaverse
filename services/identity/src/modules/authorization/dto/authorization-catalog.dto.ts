import type { RoleCode } from '../../../generated/prisma/enums.js';

export interface PermissionCatalogItemDto {
  readonly id: string;

  readonly code: string;

  readonly name: string;

  readonly description: string | null;
}

export interface RoleCatalogItemDto {
  readonly id: string;

  readonly code: RoleCode;

  readonly name: string;

  readonly description: string | null;

  readonly permissions: readonly PermissionCatalogItemDto[];
}

export interface RoleCatalogResponseDto {
  readonly items: readonly RoleCatalogItemDto[];
}

export interface PermissionCatalogResponseDto {
  readonly items: readonly PermissionCatalogItemDto[];
}
