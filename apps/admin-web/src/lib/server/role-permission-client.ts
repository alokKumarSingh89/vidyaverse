import 'server-only';

import { isRecord } from '@/lib/auth/validation';
import { isUuid } from '@/lib/auth/step-up.validation';

import {
  parsePermissionCodes,
  permissionDifference,
} from '@/lib/auth/role-permission.validation';

import type {
  RolePermissionChallenge,
  RolePermissionChallengeInput,
  RolePermissionVerificationInput,
  RolePermissionResult,
} from '@/lib/auth/role-permission.types';

import {
  readServiceJson,
  serviceRequest,
  ServiceError,
} from './service-client';

function validExpiry(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    Number.isFinite(Date.parse(value)) &&
    Date.parse(value) > Date.now()
  );
}

function validCount(value: unknown): value is number {
  return (
    typeof value === 'number' &&
    Number.isSafeInteger(value) &&
    value >= 0
  );
}

function equalCodes(
  first: readonly string[],
  second: readonly string[],
): boolean {
  return (
    first.length === second.length &&
    first.every((code, index) => code === second[index])
  );
}

export async function createPermissionChallenge(
  token: string,
  input: RolePermissionChallengeInput,
): Promise<RolePermissionChallenge> {
  const response = await serviceRequest(
    'identity',
    '/api/v1/admin/step-up/role-permission-challenges',
    {
      method: 'POST',
      token,
      body: input,
    },
  );

  const value = await readServiceJson(response, 8192);

  if (
    !isRecord(value) ||
    !isUuid(value.challengeId) ||
    !validExpiry(value.expiresAt)
  ) {
    throw new ServiceError(503);
  }

  return {
    challengeId: value.challengeId,
    expiresAt: value.expiresAt,
  };
}

export async function verifyAndUpdatePermissions(
  token: string,
  input: RolePermissionVerificationInput,
): Promise<RolePermissionResult> {
  const verification = await serviceRequest(
    'identity',
    \`/api/v1/admin/step-up/challenges/\${input.challengeId}/verify\`,
    {
      method: 'POST',
      token,
      body: {
        otp: input.otp,
      },
    },
  );

  const verified = await readServiceJson(verification, 8192);

  if (
    !isRecord(verified) ||
    typeof verified.authorization !== 'string' ||
    !/^[A-Za-z0-9_-]{43}$/.test(verified.authorization) ||
    !validExpiry(verified.expiresAt)
  ) {
    throw new ServiceError(503);
  }

  const response = await serviceRequest(
    'identity',
    \`/api/v1/admin/roles/\${input.roleCode}/permissions\`,
    {
      method: 'PUT',
      token,
      stepUpAuthorization: verified.authorization,
      body: {
        expectedPermissions: input.expectedPermissions,
        permissions: input.permissions,
      },
    },
  );

  const result = await readServiceJson(response, 262144);

  if (
    !isRecord(result) ||
    result.roleCode !== input.roleCode ||
    typeof result.changed !== 'boolean' ||
    !validCount(result.affectedUsers) ||
    !validCount(result.revokedSessions)
  ) {
    throw new ServiceError(503);
  }

  const permissions = parsePermissionCodes(result.permissions);
  const added = parsePermissionCodes(result.added);
  const removed = parsePermissionCodes(result.removed);

  const expected = permissionDifference(
    input.expectedPermissions,
    input.permissions,
  );

  if (
    !permissions ||
    !added ||
    !removed ||
    !equalCodes(permissions, [...input.permissions].sort()) ||
    !equalCodes(added, expected.added) ||
    !equalCodes(removed, expected.removed) ||
    result.changed !== (
      expected.added.length > 0 ||
      expected.removed.length > 0
    )
  ) {
    throw new ServiceError(503);
  }

  return {
    roleCode: input.roleCode,
    changed: result.changed,
    permissions,
    added,
    removed,
    affectedUsers: result.affectedUsers,
    revokedSessions: result.revokedSessions,
  };
}
