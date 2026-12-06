import { Inject, Injectable } from '@nestjs/common';
import { performance } from 'node:perf_hooks';

import { PrismaService } from '../database/prisma.service.js';
import { RedisHealthIndicator } from './indicators/redis-health.indicator.js';

import type {
  DependencyHealth,
  ReadinessResponse,
} from './types/readiness.types.js';

@Injectable()
export class ReadinessService {
  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaService,

    @Inject(RedisHealthIndicator)
    private readonly redisHealth: RedisHealthIndicator,
  ) {}

  async check(): Promise<ReadinessResponse> {
    const [database, redis] = await Promise.all([
      this.checkDatabase(),
      this.redisHealth.check(),
    ]);

    const isReady = database.status === 'up' && redis.status === 'up';

    return {
      status: isReady ? 'ok' : 'error',
      service: 'identity',
      timestamp: new Date().toISOString(),
      checks: {
        database,
        redis,
      },
    };
  }

  private async checkDatabase(): Promise<DependencyHealth> {
    const startedAt = performance.now();

    try {
      await this.prisma.checkConnection();

      return {
        status: 'up',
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
