import { Controller, Get } from '@nestjs/common';

import { HealthService } from './health.service.js';
import type { LivenessResponse } from './health.service.js';

@Controller('health')
export class HealthController {
  constructor(private readonly healthService: HealthService) {}

  @Get('live')
  getLiveness(): LivenessResponse {
    return this.healthService.getLiveness();
  }
}
