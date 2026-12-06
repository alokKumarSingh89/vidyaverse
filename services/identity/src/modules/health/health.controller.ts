import { Controller, Get, HttpStatus, Inject, Res } from '@nestjs/common';

import type { Response } from 'express';
import { HealthService } from './health.service.js';
import type { LivenessResponse } from './health.service.js';
import { ReadinessService } from './readiness.service.js';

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
  async readiness(@Res({ passthrough: true }) response: Response) {
    const result = await this.readinessService.check();

    response.status(
      result.status === 'ok' ? HttpStatus.OK : HttpStatus.SERVICE_UNAVAILABLE,
    );

    response.setHeader('Cache-Control', 'no-store');

    return result;
  }
}
