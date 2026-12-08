import { Module } from '@nestjs/common';

import { DatabaseModule } from '../database/database.module.js';

import { HealthController } from './controllers/health.controller.js';

import { HealthService } from './services/health.service.js';

import { ReadinessService } from './services/readiness.service.js';

@Module({
  imports: [DatabaseModule],

  controllers: [HealthController],

  providers: [HealthService, ReadinessService],

  exports: [HealthService, ReadinessService],
})
export class HealthModule {}
