import type {
  PermissionCatalog,
  PermissionCatalogItem,
  RoleCatalog,
  RoleCatalogItem,
} from './authorization-catalog.types';

import { isRecord } from './validation';

import { isUuid } from './admin-user.validation';

export function isRoleCode(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    /^[A-Z][A-Z0-9_]{0,79}$/.test(value)
  );
}

export function isPermissionCode(
  value: unknown,
): value is string {
  return (
    typeof value === 'string' &&
    /^[a-z][a-z0-9._:-]{0,127}$/.test(value)
  );
}

function isName(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value.trim().length > 0 &&
    value.length <= 500
  );
}

function isDescription(
  value: unknown,
): value is string | null {
  return (
    value === null ||
    (typeof value === 'string' && value.length <= 10000)
  );
}

export function parsePermission(
  value: unknown,
): PermissionCatalogItem | null {
  if (
    !isRecord(value) ||
    typeof value.id !== 'string' ||
    !isUuid(value.id) ||
    !isPermissionCode(value.code) ||
    !isName(value.name) ||
    !isDescription(value.description)
  ) {
    return null;
  }

  return {
    id: value.id,
    code: value.code,
    name: value.name,
    description: value.description,
  };
}

function parseItems<T>(
  values: unknown,
  parser: (value: unknown) => T | null,
): T[] | null {
  if (!Array.isArray(values) || values.length > 5000) {
    return null;
  }

  const result: T[] = [];

  for (const value of values) {
    const item = parser(value);

    if (item === null) {
      return null;
    }

    result.push(item);
  }

  return result;
}

export function parseRole(
  value: unknown,
): RoleCatalogItem | null {
  if (
    !isRecord(value) ||
    typeof value.id !== 'string' ||
    !isUuid(value.id) ||
    !isRoleCode(value.code) ||
    !isName(value.name) ||
    !isDescription(value.description)
  ) {
    return null;
  }

  const permissions = parseItems(
    value.permissions,
    parsePermission,
  );

  if (!permissions) {
    return null;
  }

  return {
    id: value.id,
    code: value.code,
    name: value.name,
    description: value.description,
    permissions,
  };
}

export function parseRoleCatalog(
  value: unknown,
): RoleCatalog | null {
  if (!isRecord(value)) {
    return null;
  }

  const items = parseItems(value.items, parseRole);

  return items ? { items } : null;
}

export function parsePermissionCatalog(
  value: unknown,
): PermissionCatalog | null {
  if (!isRecord(value)) {
    return null;
  }

  const items = parseItems(
    value.items,
    parsePermission,
  );

  return items ? { items } : null;
}
