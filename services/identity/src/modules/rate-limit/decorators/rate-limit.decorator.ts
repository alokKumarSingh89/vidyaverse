import { SetMetadata } from '@nestjs/common';

import { RATE_LIMIT_METADATA_KEY } from '../constants/rate-limit.constants.js';

import type { RateLimitPolicy } from '../types/rate-limit.types.js';

export function RateLimit(policy: RateLimitPolicy) {
  return SetMetadata(RATE_LIMIT_METADATA_KEY, policy);
}
