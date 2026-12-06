import { Inject, Injectable } from '@nestjs/common';
import { performance } from 'node:perf_hooks';

import { RedisService } from '../../redis/redis.service.js';

export interface RedisHealthResult {
  status: 'up' | 'down';
  latencyMs: number;
}

@Injectable()
export class RedisHealthIndicator {
  constructor(
    @Inject(RedisService)
    private readonly redis: RedisService,
  ) {}

  async check(): Promise<RedisHealthResult> {
    const startedAt = performance.now();

    try {
      const available = await this.redis.ping();

      return {
        status: available ? 'up' : 'down',
        latencyMs: this.getLatency(startedAt),
      };
    } catch {
      return {
        status: 'down',
        latencyMs: this.getLatency(startedAt),
      };
    }
  }

  private getLatency(startedAt: number): number {
    return Math.round(performance.now() - startedAt);
  }
}
