import { Module } from '@nestjs/common';

import { DatabaseModule } from '../database/database.module.js';

import { LoginModule } from '../auth/login.module.js';

import { AuthorizationModule } from '../authorization/authorization.module.js';

import { OutboxModule } from '../outbox/outbox.module.js';

import { RateLimitModule } from '../rate-limit/rate-limit.module.js';

import { AdminStepUpController } from './controllers/admin-step-up.controller.js';

import { StepUpRepository } from './repositories/step-up.repository.js';

import { StepUpChallengeService } from './services/step-up-challenge.service.js';

import { StepUpVerificationService } from './services/step-up-verification.service.js';

@Module({
  imports: [
    DatabaseModule,
    LoginModule,
    AuthorizationModule,
    OutboxModule,
    RateLimitModule,
  ],

  controllers: [AdminStepUpController],

  providers: [
    StepUpRepository,
    StepUpChallengeService,
    StepUpVerificationService,
  ],
})
export class StepUpModule {}
