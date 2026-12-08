import { Controller, Get, Header, Inject } from '@nestjs/common';

import { HealthService, type LivenessResponse } from '../services/health.service.js';

@Controller('health')
export class HealthController {
  constructor(
    @Inject(HealthService)
    private readonly health: HealthService,
  ) {}

  @Get('live')
  @Header('Cache-Control', 'no-store')
  liveness(): LivenessResponse {
    return this.health.liveness();
  }
}
