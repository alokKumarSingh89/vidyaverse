import { vi } from 'vitest';

import type { RateLimitResult } from '../../src/modules/rate-limit/types/rate-limit.types.js';

export function createRateLimitMock() {
  return {
    consume: vi.fn(async (): Promise<RateLimitResult> => ({
      allowed: true,
      limit: 100,
      remaining: 99,
      retryAfterSeconds: 0,
      resetAfterSeconds: 60,
    })),
  };
}
