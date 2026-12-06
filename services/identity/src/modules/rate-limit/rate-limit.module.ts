import { Module } from '@nestjs/common';

import { RedisModule } from '../redis/redis.module.js';

import { RateLimitGuard } from './guards/rate-limit.guard.js';

import { RateLimitService } from './services/rate-limit.service.js';

@Module({
  imports: [RedisModule],

  providers: [RateLimitService, RateLimitGuard],

  exports: [RateLimitService, RateLimitGuard],
})
export class RateLimitModule {}
