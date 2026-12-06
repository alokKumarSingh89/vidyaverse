import type { RateLimitPolicy } from '../../rate-limit/types/rate-limit.types.js';

export const EMAIL_VERIFICATION_POLICY = {
  resendCooldownMs: 60_000,
  resendHourlyLimit: 3,
  resendHourlyWindowMs: 60 * 60_000,
} as const;

export const EMAIL_VERIFICATION_RATE_LIMITS = {
  COOLDOWN: {
    name: 'verification-email-cooldown',
    limit: 1,
    windowMs: EMAIL_VERIFICATION_POLICY.resendCooldownMs,
  },

  HOURLY: {
    name: 'verification-email-hourly',
    limit: EMAIL_VERIFICATION_POLICY.resendHourlyLimit,
    windowMs: EMAIL_VERIFICATION_POLICY.resendHourlyWindowMs,
  },
} as const satisfies Record<string, RateLimitPolicy>;

export const RESEND_VERIFICATION_RESPONSE = {
  status: 'ACCEPTED',
  message:
    'If your account requires verification, a new email will be sent when eligible.',
} as const;

export type ResendVerificationResponse = typeof RESEND_VERIFICATION_RESPONSE;
