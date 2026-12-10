import { Module } from '@nestjs/common';

import { DatabaseModule } from '../database/database.module.js';
import { AuthorizationModule } from '../authorization/authorization.module.js';
import { RateLimitModule } from '../rate-limit/rate-limit.module.js';

import { AdminUserDeletionRepository } from '../user-administration/repositories/admin-user-deletion.repository.js';
import { AdminUserRestorationRepository } from '../user-administration/repositories/admin-user-restoration.repository.js';

import { GuardianAuthorizationService } from './services/guardian-authorization.service.js';
import { ChildProfileCreationService } from './services/child-profile-creation.service.js';
import { ChildProfileManagementService } from './services/child-profile-management.service.js';
import { ChildProfileLifecycleService } from './services/child-profile-lifecycle.service.js';

import { GuardianChildrenController } from './controllers/guardian-children.controller.js';
import { GuardianChildManagementController } from './controllers/guardian-child-management.controller.js';
import { GuardianChildLifecycleController } from './controllers/guardian-child-lifecycle.controller.js';

import { GuardianConsentService } from './services/guardian-consent.service.js';

@Module({
  imports: [DatabaseModule, AuthorizationModule, RateLimitModule],
  controllers: [
    GuardianChildrenController,
    GuardianChildManagementController,
    GuardianChildLifecycleController,
  ],
  providers: [
    GuardianConsentService,
    GuardianAuthorizationService,
    ChildProfileCreationService,
    ChildProfileManagementService,
    ChildProfileLifecycleService,
    AdminUserDeletionRepository,
    AdminUserRestorationRepository,
  ],
  exports: [GuardianAuthorizationService],
})
export class GuardianModule {}
