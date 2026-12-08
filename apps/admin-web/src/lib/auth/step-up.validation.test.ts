import { describe, expect, it } from 'vitest';

import { parseChallengeInput, parseVerificationInput } from './step-up.validation';

const operation = {
  targetUserId: '11111111-1111-4111-8111-111111111111',
  roleCode: 'CONTENT_MANAGER',
  operation: 'ASSIGN_ROLE',
};

const challengeId = '22222222-2222-4222-8222-222222222222';

describe('Step-up challenge validation', () => {
  it('accepts a valid challenge', () => {
    const input = {
      ...operation,
      password: 'test-password',
    };

    expect(parseChallengeInput(input)).toEqual(input);
  });

  it.each(['', 'a'.repeat(1025), null, 123])('rejects invalid password', (password) => {
    expect(
      parseChallengeInput({
        ...operation,
        password,
      }),
    ).toBeNull();
  });

  it('preserves password whitespace', () => {
    const input = {
      ...operation,
      password: ' test-password ',
    };

    expect(parseChallengeInput(input)).toEqual(input);
  });

  it('rejects unexpected properties', () => {
    expect(
      parseChallengeInput({
        ...operation,
        password: 'password',
        actorUserId: operation.targetUserId,
      }),
    ).toBeNull();
  });

  it('rejects invalid target IDs', () => {
    expect(
      parseChallengeInput({
        ...operation,
        targetUserId: '../users',
        password: 'password',
      }),
    ).toBeNull();
  });

  it('rejects invalid role codes', () => {
    expect(
      parseChallengeInput({
        ...operation,
        roleCode: '../../admin',
        password: 'password',
      }),
    ).toBeNull();
  });

  it('rejects unsupported operations', () => {
    expect(
      parseChallengeInput({
        ...operation,
        operation: 'DELETE_USER',
        password: 'password',
      }),
    ).toBeNull();
  });
});

describe('Step-up verification validation', () => {
  it('accepts an OTP with a leading zero', () => {
    const input = {
      ...operation,
      challengeId,
      otp: '012345',
    };

    expect(parseVerificationInput(input)).toEqual(input);
  });

  it.each(['', '12345', '1234567', 'abcdef', '123 45', 123456, null])(
    'rejects invalid OTP %s',
    (otp) => {
      expect(
        parseVerificationInput({
          ...operation,
          challengeId,
          otp,
        }),
      ).toBeNull();
    },
  );

  it('rejects invalid challenge IDs', () => {
    expect(
      parseVerificationInput({
        ...operation,
        challengeId: 'invalid',
        otp: '123456',
      }),
    ).toBeNull();
  });

  it('rejects browser-supplied authorization tokens', () => {
    expect(
      parseVerificationInput({
        ...operation,
        challengeId,
        otp: '123456',
        authorization: 'a'.repeat(43),
      }),
    ).toBeNull();
  });
});
