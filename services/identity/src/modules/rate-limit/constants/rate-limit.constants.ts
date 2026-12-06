import type { RateLimitPolicy } from '../types/rate-limit.types.js';

const MINUTE_MS = 60_000;

export const RATE_LIMIT_METADATA_KEY = 'vidyaverse:rate-limit';

export const RATE_LIMIT_POLICIES = {
  REGISTRATION: {
    name: 'registration',
    limit: 5,
    windowMs: 15 * MINUTE_MS,
  },

  VERIFY_EMAIL: {
    name: 'verify-email',
    limit: 20,
    windowMs: 15 * MINUTE_MS,
  },

  RESEND_VERIFICATION: {
    name: 'resend-verification',
    limit: 5,
    windowMs: 15 * MINUTE_MS,
  },

  LOGIN: {
    name: 'login',
    limit: 20,
    windowMs: 15 * MINUTE_MS,
  },

  REFRESH_TOKEN: {
    name: 'refresh-token',
    limit: 30,
    windowMs: MINUTE_MS,
  },
} as const satisfies Record<string, RateLimitPolicy>;
