import { normalizePermissionCodes } from './role-permission-policy.util.js';

export interface RolePermissionDiff {
  readonly previous: readonly string[];
  readonly resulting: readonly string[];
  readonly added: readonly string[];
  readonly removed: readonly string[];
  readonly changed: boolean;
}

export function calculateRolePermissionDiff(
  previousPermissions: readonly string[],
  requestedPermissions: readonly string[],
): RolePermissionDiff {
  const previous = normalizePermissionCodes(
    previousPermissions,
  );

  const resulting = normalizePermissionCodes(
    requestedPermissions,
  );

  const previousSet = new Set(previous);
  const resultingSet = new Set(resulting);

  const added = resulting.filter(
    (code) => !previousSet.has(code),
  );

  const removed = previous.filter(
    (code) => !resultingSet.has(code),
  );

  return {
    previous,
    resulting,
    added,
    removed,
    changed: added.length > 0 || removed.length > 0,
  };
}

export function equalPermissionSets(
  first: readonly string[],
  second: readonly string[],
): boolean {
  return !calculateRolePermissionDiff(
    first,
    second,
  ).changed;
}
