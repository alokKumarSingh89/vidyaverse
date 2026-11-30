import { Inject, Injectable } from '@nestjs/common';

import { PrismaService } from '../database/prisma.service.js';

export interface ReadinessResponse {
  status: 'ok' | 'unavailable';

  service: 'identity';

  timestamp: string;

  checks: {
    database: {
      status: 'up' | 'down';
      latencyMs: number;
    };
  };
}

@Injectable()
export class ReadinessService {
  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaService,
  ) {}

  async getReadiness(): Promise<ReadinessResponse> {
    const startedAt = performance.now();

    let databaseStatus: 'up' | 'down';

    try {
      await this.prisma.checkConnection();

      databaseStatus = 'up';
    } catch {
      databaseStatus = 'down';
    }

    return {
      status: databaseStatus === 'up' ? 'ok' : 'unavailable',

      service: 'identity',

      timestamp: new Date().toISOString(),

      checks: {
        database: {
          status: databaseStatus,

          latencyMs: Math.round(performance.now() - startedAt),
        },
      },
    };
  }
}
