import 'server-only';

import { isUuid, type ChallengeInput, type VerificationInput } from '@/lib/auth/step-up.validation';

import { isRecord } from '@/lib/auth/validation';

import { readServiceJson, serviceRequest, ServiceError } from './service-client';

function validExpiry(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    Number.isFinite(Date.parse(value)) &&
    Date.parse(value) > Date.now()
  );
}

export async function createStepUpChallenge(token: string, input: ChallengeInput) {
  const response = await serviceRequest('identity', '/api/v1/admin/step-up/challenges', {
    method: 'POST',
    token,
    body: input,
  });

  const value = await readServiceJson(response, 8192);

  if (!isRecord(value) || !isUuid(value.challengeId) || !validExpiry(value.expiresAt)) {
    throw new ServiceError(503);
  }

  return {
    challengeId: value.challengeId,
    expiresAt: value.expiresAt,
  };
}

export async function verifyAndMutateRole(token: string, input: VerificationInput) {
  const verification = await serviceRequest(
    'identity',
    `/api/v1/admin/step-up/challenges/${input.challengeId}/verify`,
    {
      method: 'POST',
      token,
      body: {
        otp: input.otp,
      },
    },
  );

  const value = await readServiceJson(verification, 8192);

  if (
    !isRecord(value) ||
    typeof value.authorization !== 'string' ||
    !/^[A-Za-z0-9_-]{43}$/.test(value.authorization) ||
    !validExpiry(value.expiresAt)
  ) {
    throw new ServiceError(503);
  }

  const method = input.operation === 'ASSIGN_ROLE' ? 'PUT' : 'DELETE';

  const response = await serviceRequest(
    'identity',
    `/api/v1/admin/users/${input.targetUserId}/roles/${input.roleCode}`,
    {
      method,
      token,
      stepUpAuthorization: value.authorization,
    },
  );

  const result = await readServiceJson(response, 8192);

  if (
    !isRecord(result) ||
    result.success !== true ||
    result.userId !== input.targetUserId ||
    result.roleCode !== input.roleCode ||
    typeof result.changed !== 'boolean' ||
    typeof result.revokedSessions !== 'number' ||
    !Number.isSafeInteger(result.revokedSessions) ||
    result.revokedSessions < 0
  ) {
    throw new ServiceError(503);
  }

  return {
    success: true,
    changed: result.changed,
    revokedSessions: result.revokedSessions,
  };
}
