import type { RateLimitPolicy } from '../../rate-limit/types/rate-limit.types.js';

import { PASSWORD_RESET_POLICY } from './password-reset.constants.js';

export const PASSWORD_RESET_RATE_LIMITS = {
  IP: {
    name: 'forgot-password-ip',

    limit: PASSWORD_RESET_POLICY.ipRequestLimit,

    windowMs: PASSWORD_RESET_POLICY.ipRequestWindowMs,
  },

  COOLDOWN: {
    name: 'forgot-password-cooldown',

    limit: 1,

    windowMs: PASSWORD_RESET_POLICY.requestCooldownMs,
  },

  HOURLY: {
    name: 'forgot-password-hourly',

    limit: PASSWORD_RESET_POLICY.accountRequestLimit,

    windowMs: PASSWORD_RESET_POLICY.accountRequestWindowMs,
  },

  RESET_IP: {
    name: 'reset-password-ip',

    limit: 10,

    windowMs: 15 * 60_000,
  },
} as const satisfies Record<string, RateLimitPolicy>;
