import {
  Controller,
  Get,
  Inject,
  ServiceUnavailableException,
} from '@nestjs/common';

import { HealthService } from './health.service.js';
import type { LivenessResponse } from './health.service.js';
import { ReadinessService } from './readiness.service.js';
import type { ReadinessResponse } from './readiness.service.js';

@Controller('health')
export class HealthController {
  constructor(
    private readonly healthService: HealthService,
    @Inject(ReadinessService)
    private readonly readinessService: ReadinessService,
  ) {}

  @Get('live')
  getLiveness(): LivenessResponse {
    return this.healthService.getLiveness();
  }

  @Get('ready')
  async getReadiness(): Promise<ReadinessResponse> {
    const readiness = await this.readinessService.getReadiness();

    if (readiness.status === 'unavailable') {
      throw new ServiceUnavailableException(readiness);
    }

    return readiness;
  }
}
