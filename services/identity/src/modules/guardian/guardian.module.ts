import { Module } from '@nestjs/common';

import { DatabaseModule } from '../database/database.module.js';
import { AuthorizationModule } from '../authorization/authorization.module.js';
import { RateLimitModule } from '../rate-limit/rate-limit.module.js';

import { GuardianAuthorizationService } from './services/guardian-authorization.service.js';
import { ChildProfileCreationService } from './services/child-profile-creation.service.js';

import { GuardianChildrenController } from './controllers/guardian-children.controller.js';

import { ChildProfileManagementService } from './services/child-profile-management.service.js';

import { GuardianChildManagementController } from './controllers/guardian-child-management.controller.js';

@Module({
  imports: [DatabaseModule, AuthorizationModule, RateLimitModule],
  controllers: [GuardianChildrenController, GuardianChildManagementController],
  providers: [
    GuardianAuthorizationService,
    ChildProfileCreationService,
    ChildProfileManagementService,
  ],
  exports: [GuardianAuthorizationService],
})
export class GuardianModule {}
