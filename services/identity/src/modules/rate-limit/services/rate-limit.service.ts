import { createHash } from 'node:crypto';

import {
  Inject,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';

import { RedisService } from '../../redis/redis.service.js';

import { FIXED_WINDOW_SCRIPT } from '../scripts/fixed-window.script.js';

import type {
  RateLimitPolicy,
  RateLimitResult,
} from '../types/rate-limit.types.js';

@Injectable()
export class RateLimitService {
  constructor(
    @Inject(RedisService)
    private readonly redis: RedisService,
  ) {}

  async consume(
    policy: RateLimitPolicy,
    identifier: string,
  ): Promise<RateLimitResult> {
    if (
      !Number.isSafeInteger(policy.limit) ||
      policy.limit < 1 ||
      !Number.isSafeInteger(policy.windowMs) ||
      policy.windowMs < 1 ||
      !/^[a-zA-Z0-9:_-]{1,100}$/.test(policy.name) ||
      !identifier
    ) {
      throw new Error('Invalid rate limit configuration');
    }

    const identifierHash = createHash('sha256')
      .update(identifier, 'utf8')
      .digest('hex');

    const key = [
      this.redis.configuration.namespace,
      policy.name,
      identifierHash,
    ].join(':');

    try {
      const result = await this.redis.evaluate(
        FIXED_WINDOW_SCRIPT,
        [key],
        [String(policy.windowMs)],
      );

      if (!Array.isArray(result) || result.length !== 2) {
        throw new Error('Invalid Redis response');
      }

      const count: unknown = result[0];

      const ttlMs: unknown = result[1];

      if (
        typeof count !== 'number' ||
        !Number.isSafeInteger(count) ||
        count < 1 ||
        typeof ttlMs !== 'number' ||
        !Number.isFinite(ttlMs) ||
        ttlMs < 0
      ) {
        throw new Error('Invalid rate limit state');
      }

      const allowed = count <= policy.limit;

      const resetAfterSeconds = Math.max(1, Math.ceil(ttlMs / 1000));

      return {
        allowed,
        limit: policy.limit,
        remaining: Math.max(0, policy.limit - count),
        retryAfterSeconds: allowed ? 0 : resetAfterSeconds,
        resetAfterSeconds,
      };
    } catch {
      // Fail closed for authentication endpoints.
      throw new ServiceUnavailableException(
        'Authentication is temporarily unavailable',
      );
    }
  }
}
