import { SetMetadata } from '@nestjs/common';

import {
  ADMIN_RATE_LIMIT_METADATA,
  type AdminRateLimitPolicy,
} from '../constants/admin-rate-limit.constants.js';

export function AdminRateLimit(policy: AdminRateLimitPolicy) {
  return SetMetadata(ADMIN_RATE_LIMIT_METADATA, policy);
}
