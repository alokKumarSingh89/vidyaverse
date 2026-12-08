import { beforeEach, describe, expect, it, vi } from 'vitest';

import { RoleCode, StepUpOperation } from '../../../generated/prisma/enums.js';

import type { AuthenticatedPrincipal } from '../../token/types/access-token.types.js';

import type { StepUpChallengeService } from '../services/step-up-challenge.service.js';

import type { StepUpVerificationService } from '../services/step-up-verification.service.js';

import { AdminStepUpController } from './admin-step-up.controller.js';

const principal = {
  userId: '11111111-1111-4111-8111-111111111111',

  sessionId: '22222222-2222-4222-8222-222222222222',
} as AuthenticatedPrincipal;

const targetUserId = '33333333-3333-4333-8333-333333333333';

const challengeId = '44444444-4444-4444-8444-444444444444';

const expiresAt = '2026-12-08T12:00:00.000Z';

const create = vi.fn();

const verify = vi.fn();

describe('AdminStepUpController', () => {
  let controller: AdminStepUpController;

  beforeEach(() => {
    vi.resetAllMocks();

    controller = new AdminStepUpController(
      { create } as unknown as StepUpChallengeService,

      { verify } as unknown as StepUpVerificationService,
    );
  });

  it.each([StepUpOperation.ASSIGN_ROLE, StepUpOperation.REVOKE_ROLE])(
    'creates a challenge for %s',
    async (operation) => {
      const result = {
        challengeId,
        expiresAt,
      };

      create.mockResolvedValue(result);

      await expect(
        controller.create(principal, {
          targetUserId,

          roleCode: RoleCode.ADMIN,

          operation,

          password: 'test-only-password',
        }),
      ).resolves.toEqual(result);

      expect(create).toHaveBeenCalledExactlyOnceWith({
        actor: {
          userId: principal.userId,

          sessionId: principal.sessionId,
        },

        targetUserId,

        roleCode: RoleCode.ADMIN,

        operation,

        password: 'test-only-password',
      });
    },
  );

  it('verifies the OTP for the authenticated actor', async () => {
    const result = {
      authorization: 'a'.repeat(43),

      expiresAt,
    };

    verify.mockResolvedValue(result);

    await expect(
      controller.verify(principal, challengeId, { otp: '012345' }),
    ).resolves.toEqual(result);

    expect(verify).toHaveBeenCalledExactlyOnceWith({
      actor: {
        userId: principal.userId,

        sessionId: principal.sessionId,
      },

      challengeId,

      otp: '012345',
    });
  });

  it('propagates challenge creation failures', async () => {
    create.mockRejectedValue(new Error('Challenge creation failed'));

    await expect(
      controller.create(principal, {
        targetUserId,

        roleCode: RoleCode.ADMIN,

        operation: StepUpOperation.ASSIGN_ROLE,

        password: 'test-only-password',
      }),
    ).rejects.toThrow('Challenge creation failed');
  });

  it('propagates verification failures', async () => {
    verify.mockRejectedValue(new Error('Invalid verification code'));

    await expect(
      controller.verify(principal, challengeId, { otp: '123456' }),
    ).rejects.toThrow('Invalid verification code');
  });
});
