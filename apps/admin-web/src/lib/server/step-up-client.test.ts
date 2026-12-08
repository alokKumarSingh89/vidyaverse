import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  serviceRequest: vi.fn(),
  readServiceJson: vi.fn(),
}));

vi.mock('server-only', () => ({}));

vi.mock('./service-client', () => ({
  serviceRequest: mocks.serviceRequest,
  readServiceJson: mocks.readServiceJson,

  ServiceError: class extends Error {
    constructor(public readonly status: number) {
      super('Service request failed');
    }
  },
}));

import { createStepUpChallenge, verifyAndMutateRole } from './step-up-client';

import type { VerificationInput } from '@/lib/auth/step-up.validation';

const authorization = 'a'.repeat(43);

const input: VerificationInput = {
  targetUserId: '11111111-1111-4111-8111-111111111111',
  challengeId: '22222222-2222-4222-8222-222222222222',
  roleCode: 'CONTENT_MANAGER',
  operation: 'ASSIGN_ROLE',
  otp: '012345',
};

const expiresAt = () => new Date(Date.now() + 60_000).toISOString();

function successfulVerification() {
  mocks.readServiceJson
    .mockResolvedValueOnce({
      authorization,
      expiresAt: expiresAt(),
    })
    .mockResolvedValueOnce({
      success: true,
      userId: input.targetUserId,
      roleCode: input.roleCode,
      changed: true,
      revokedSessions: 2,
    });
}

describe('Step-up Identity client', () => {
  beforeEach(() => {
    vi.resetAllMocks();

    mocks.serviceRequest.mockResolvedValue(new Response('{}'));
  });

  it('returns only challenge metadata', async () => {
    const expiry = expiresAt();

    mocks.readServiceJson.mockResolvedValue({
      challengeId: input.challengeId,
      expiresAt: expiry,
      internalSecret: 'must-not-return',
    });

    const result = await createStepUpChallenge('access-token', {
      targetUserId: input.targetUserId,
      roleCode: input.roleCode,
      operation: input.operation,
      password: 'test-password',
    });

    expect(result).toEqual({
      challengeId: input.challengeId,
      expiresAt: expiry,
    });
  });

  it('forwards authorization only to Identity', async () => {
    successfulVerification();

    const result = await verifyAndMutateRole('access-token', input);

    expect(mocks.serviceRequest).toHaveBeenNthCalledWith(
      2,
      'identity',
      `/api/v1/admin/users/${input.targetUserId}/roles/${input.roleCode}`,
      {
        method: 'PUT',
        token: 'access-token',
        stepUpAuthorization: authorization,
      },
    );

    expect(result).toEqual({
      success: true,
      changed: true,
      revokedSessions: 2,
    });

    expect(result).not.toHaveProperty('authorization');
  });

  it('uses DELETE for role revocation', async () => {
    successfulVerification();

    await verifyAndMutateRole('access-token', {
      ...input,
      operation: 'REVOKE_ROLE',
    });

    expect(mocks.serviceRequest).toHaveBeenNthCalledWith(
      2,
      'identity',
      expect.any(String),
      expect.objectContaining({
        method: 'DELETE',
        stepUpAuthorization: authorization,
      }),
    );
  });

  it('never mutates a role after rejected OTP', async () => {
    mocks.readServiceJson.mockRejectedValue(new Error('Invalid OTP'));

    await expect(verifyAndMutateRole('access-token', input)).rejects.toThrow();

    expect(mocks.serviceRequest).toHaveBeenCalledTimes(1);
  });

  it('rejects malformed authorization tokens', async () => {
    mocks.readServiceJson.mockResolvedValue({
      authorization: 'invalid-token',
      expiresAt: expiresAt(),
    });

    await expect(verifyAndMutateRole('access-token', input)).rejects.toMatchObject({ status: 503 });

    expect(mocks.serviceRequest).toHaveBeenCalledTimes(1);
  });

  it('rejects expired authorization tokens', async () => {
    mocks.readServiceJson.mockResolvedValue({
      authorization,
      expiresAt: new Date(Date.now() - 1000).toISOString(),
    });

    await expect(verifyAndMutateRole('access-token', input)).rejects.toMatchObject({ status: 503 });

    expect(mocks.serviceRequest).toHaveBeenCalledTimes(1);
  });

  it('does not automatically retry failed mutations', async () => {
    mocks.readServiceJson.mockResolvedValueOnce({
      authorization,
      expiresAt: expiresAt(),
    });

    mocks.serviceRequest
      .mockResolvedValueOnce(new Response('{}'))
      .mockRejectedValueOnce(new Error('Mutation outcome unknown'));

    await expect(verifyAndMutateRole('access-token', input)).rejects.toThrow();

    expect(mocks.serviceRequest).toHaveBeenCalledTimes(2);
  });
});
