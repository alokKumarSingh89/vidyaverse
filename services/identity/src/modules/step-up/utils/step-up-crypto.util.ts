import {
  createHmac,
  randomBytes,
  randomInt,
  timingSafeEqual,
} from 'node:crypto';

import { STEP_UP_POLICY } from '../constants/step-up.constants.js';

function assertSecret(secret: Buffer): void {
  if (secret.length < STEP_UP_POLICY.minimumSecretBytes) {
    throw new Error('Invalid step-up cryptographic key');
  }
}

export function generateStepUpOtp(): string {
  return randomInt(0, 1_000_000)
    .toString()
    .padStart(STEP_UP_POLICY.otpLength, '0');
}

export function generateStepUpAuthorization(): string {
  return randomBytes(STEP_UP_POLICY.authorizationTokenBytes).toString(
    'base64url',
  );
}

export function isStepUpOtp(value: unknown): value is string {
  return typeof value === 'string' && /^[0-9]{6}$/.test(value);
}

export function isStepUpAuthorization(value: unknown): value is string {
  return typeof value === 'string' && /^[A-Za-z0-9_-]{43}$/.test(value);
}

export function hashStepUpOtp(
  secret: Buffer,
  challengeId: string,
  otp: string,
): string {
  assertSecret(secret);

  if (!isStepUpOtp(otp)) {
    throw new Error('Invalid OTP format');
  }

  return createHmac('sha256', secret)
    .update(JSON.stringify(['vidyaverse-step-up-otp-v1', challengeId, otp]))
    .digest('hex');
}

export function hashStepUpAuthorization(
  secret: Buffer,
  authorization: string,
): string {
  assertSecret(secret);

  if (!isStepUpAuthorization(authorization)) {
    throw new Error('Invalid authorization format');
  }

  return createHmac('sha256', secret)
    .update(
      JSON.stringify(['vidyaverse-step-up-authorization-v1', authorization]),
    )
    .digest('hex');
}

export function equalStepUpHashes(left: string, right: string): boolean {
  const validHash = /^[a-f0-9]{64}$/;

  if (!validHash.test(left) || !validHash.test(right)) {
    return false;
  }

  return timingSafeEqual(Buffer.from(left, 'hex'), Buffer.from(right, 'hex'));
}
