import type { RoleCode } from '../../../generated/prisma/enums.js';

export type AdminPermissionOperation = 'enable' | 'disable' | 'status';

export interface AdminPermissionState {
  readonly roleCode: RoleCode;

  readonly permissionCode: string;

  readonly enabled: boolean;
}

export interface AdminPermissionOperationResult {
  readonly success: true;

  readonly operation: AdminPermissionOperation;

  readonly changed: number;

  readonly permissions: readonly AdminPermissionState[];
}
