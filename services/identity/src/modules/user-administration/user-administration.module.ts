import { Module } from '@nestjs/common';

import { DatabaseModule } from '../database/database.module.js';
import { AuthorizationModule } from '../authorization/authorization.module.js';
import { RateLimitModule } from '../rate-limit/rate-limit.module.js';

import { UserAdministrationRepository } from './repositories/user-administration.repository.js';
import { AdminUserActivityRepository } from './repositories/admin-user-activity.repository.js';
import { AccountLifecycleRepository } from './repositories/account-lifecycle.repository.js';
import { AccountReactivationRepository } from './repositories/account-reactivation.repository.js';
import { AdminSessionManagementRepository } from './repositories/admin-session-management.repository.js';

import { AdminActorAuthorizationService } from './services/admin-actor-authorization.service.js';
import { UserAdministrationService } from './services/user-administration.service.js';
import { AdminUserDetailsService } from './services/admin-user-details.service.js';
import { AccountLifecycleAuditService } from './services/account-lifecycle-audit.service.js';
import { AccountLifecycleService } from './services/account-lifecycle.service.js';
import { AccountReactivationService } from './services/account-reactivation.service.js';
import { AdminSessionManagementService } from './services/admin-session-management.service.js';

import { AdminUsersController } from './controllers/admin-users.controller.js';
import { AdminAccountLifecycleController } from './controllers/admin-account-lifecycle.controller.js';
import { AdminAccountReactivationController } from './controllers/admin-account-reactivation.controller.js';
import { AdminUserSessionsController } from './controllers/admin-user-sessions.controller.js';

@Module({
  imports: [DatabaseModule, AuthorizationModule, RateLimitModule],

  controllers: [
    AdminUsersController,
    AdminAccountLifecycleController,
    AdminAccountReactivationController,
    AdminUserSessionsController,
  ],

  providers: [
    UserAdministrationRepository,
    AdminUserActivityRepository,
    AccountLifecycleRepository,
    AccountReactivationRepository,
    AdminSessionManagementRepository,
    AdminActorAuthorizationService,
    UserAdministrationService,
    AdminUserDetailsService,
    AccountLifecycleAuditService,
    AccountLifecycleService,
    AccountReactivationService,
    AdminSessionManagementService,
  ],

  exports: [
    UserAdministrationRepository,
    UserAdministrationService,
    AdminUserDetailsService,
    AccountLifecycleService,
    AccountReactivationService,
    AdminSessionManagementService,
  ],
})
export class UserAdministrationModule {}
