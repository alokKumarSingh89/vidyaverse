import { Controller, Get, Header, Inject } from '@nestjs/common';

import { HealthService, type LivenessResponse } from '../services/health.service.js';

import { ReadinessService, type ReadinessResponse } from '../services/readiness.service.js';

@Controller('health')
export class HealthController {
  constructor(
    @Inject(HealthService)
    private readonly health: HealthService,

    @Inject(ReadinessService)
    private readonly readinessService: ReadinessService,
  ) {}

  @Get('live')
  @Header('Cache-Control', 'no-store')
  liveness(): LivenessResponse {
    return this.health.liveness();
  }

  @Get('ready')
  @Header('Cache-Control', 'no-store')
  readiness(): Promise<ReadinessResponse> {
    return this.readinessService.readiness();
  }
}
