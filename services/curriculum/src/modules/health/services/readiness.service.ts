import { Inject, Injectable, ServiceUnavailableException } from '@nestjs/common';

import { PrismaService } from '../../database/prisma.service.js';

export interface ReadinessResponse {
  readonly status: 'ok';
  readonly service: 'curriculum';

  readonly checks: {
    readonly database: 'up';
  };

  readonly timestamp: string;
}

@Injectable()
export class ReadinessService {
  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaService,
  ) {}

  async readiness(): Promise<ReadinessResponse> {
    try {
      await this.prisma.ping();

      return {
        status: 'ok',
        service: 'curriculum',
        checks: {
          database: 'up',
        },
        timestamp: new Date().toISOString(),
      };
    } catch {
      throw new ServiceUnavailableException({
        status: 'unavailable',
        service: 'curriculum',
        checks: {
          database: 'down',
        },
      });
    }
  }
}
