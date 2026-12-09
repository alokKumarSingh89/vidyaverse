import { IDENTITY_PERMISSION_CATALOG } from './permission-catalog.constants.js';

import { IDENTITY_ROLE_CATALOG } from './role-catalog.constants.js';

import type { IdentityPermission } from './permission.constants.js';

export type { RoleDefinition } from './role-catalog.constants.js';

export interface PermissionDefinition {
  readonly code: IdentityPermission;

  readonly name: string;
}

export const PERMISSION_CATALOG = IDENTITY_PERMISSION_CATALOG;

export const ROLE_CATALOG = IDENTITY_ROLE_CATALOG;
