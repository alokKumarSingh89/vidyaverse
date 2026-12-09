import { Module } from '@nestjs/common';

import { DatabaseModule } from '../database/database.module.js';
import { AuthorizationModule } from '../authorization/authorization.module.js';
import { RateLimitModule } from '../rate-limit/rate-limit.module.js';

import { GuardianAuthorizationService } from './services/guardian-authorization.service.js';
import { ChildProfileCreationService } from './services/child-profile-creation.service.js';

import { GuardianChildrenController } from './controllers/guardian-children.controller.js';

@Module({
  imports: [DatabaseModule, AuthorizationModule, RateLimitModule],
  controllers: [GuardianChildrenController],
  providers: [GuardianAuthorizationService, ChildProfileCreationService],
  exports: [GuardianAuthorizationService],
})
export class GuardianModule {}
