import { isRecord } from './validation';
import { isUuid } from './step-up.validation';

import type {
  RolePermissionChange,
  RolePermissionChallengeInput,
  RolePermissionVerificationInput,
} from './role-permission.types';

const EDITABLE_ROLES = new Set([
  'STUDENT',
  'PARENT',
  'ADMIN',
  'CONTENT_MANAGER',
  'EXAM_MANAGER',
  'CONTENT_REVIEWER',
  'SUPPORT_AGENT',
]);

export function isEditableRole(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    EDITABLE_ROLES.has(value)
  );
}

export function parsePermissionCodes(
  value: unknown,
): string[] | null {
  if (
    !Array.isArray(value) ||
    value.length > 500 ||
    !value.every(
      (code: unknown): code is string =>
        typeof code === 'string' &&
        code.length <= 150 &&
        /^[a-z][a-z0-9._:-]*$/.test(code),
    )
  ) {
    return null;
  }

  const unique = new Set<string>(value);

  if (unique.size !== value.length) {
    return null;
  }

  return [...unique].sort();
}

export function parsePermissionChange(
  value: unknown,
): RolePermissionChange | null {
  if (!isRecord(value) || !isEditableRole(value.roleCode)) {
    return null;
  }

  const expectedPermissions =
    parsePermissionCodes(value.expectedPermissions);

  const permissions =
    parsePermissionCodes(value.permissions);

  if (!expectedPermissions || !permissions) {
    return null;
  }

  return {
    roleCode: value.roleCode,
    expectedPermissions,
    permissions,
  };
}

export function parsePermissionChallenge(
  value: unknown,
): RolePermissionChallengeInput | null {
  if (!isRecord(value)) return null;

  const change = parsePermissionChange(value);

  if (
    !change ||
    Object.keys(value).length !== 4 ||
    typeof value.password !== 'string' ||
    value.password.length === 0 ||
    value.password.length > 1024
  ) {
    return null;
  }

  return {
    ...change,
    password: value.password,
  };
}

export function parsePermissionVerification(
  value: unknown,
): RolePermissionVerificationInput | null {
  if (!isRecord(value)) return null;

  const change = parsePermissionChange(value);

  if (
    !change ||
    Object.keys(value).length !== 5 ||
    !isUuid(value.challengeId) ||
    typeof value.otp !== 'string' ||
    !/^[0-9]{6}$/.test(value.otp)
  ) {
    return null;
  }

  return {
    ...change,
    challengeId: value.challengeId,
    otp: value.otp,
  };
}

export function permissionDifference(
  previous: readonly string[],
  requested: readonly string[],
) {
  const before = new Set(previous);
  const after = new Set(requested);

  return {
    added: [...after].filter((code) => !before.has(code)).sort(),
    removed: [...before].filter((code) => !after.has(code)).sort(),
  };
}
