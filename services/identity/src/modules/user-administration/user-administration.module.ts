import { Module } from '@nestjs/common';

import { DatabaseModule } from '../database/database.module.js';
import { AuthorizationModule } from '../authorization/authorization.module.js';
import { RateLimitModule } from '../rate-limit/rate-limit.module.js';

import { UserAdministrationRepository } from './repositories/user-administration.repository.js';
import { AdminUserActivityRepository } from './repositories/admin-user-activity.repository.js';
import { AccountLifecycleRepository } from './repositories/account-lifecycle.repository.js';
import { AccountReactivationRepository } from './repositories/account-reactivation.repository.js';
import { AdminSessionManagementRepository } from './repositories/admin-session-management.repository.js';
import { AccountLifecycleAuditReadRepository } from './repositories/account-lifecycle-audit-read.repository.js';

import { AdminActorAuthorizationService } from './services/admin-actor-authorization.service.js';
import { UserAdministrationService } from './services/user-administration.service.js';
import { AdminUserDetailsService } from './services/admin-user-details.service.js';
import { AccountLifecycleAuditService } from './services/account-lifecycle-audit.service.js';
import { AccountLifecycleService } from './services/account-lifecycle.service.js';
import { AccountReactivationService } from './services/account-reactivation.service.js';
import { AdminSessionManagementService } from './services/admin-session-management.service.js';
import { AccountLifecycleAuditReadService } from './services/account-lifecycle-audit-read.service.js';

import { AdminUsersController } from './controllers/admin-users.controller.js';
import { AdminAccountLifecycleController } from './controllers/admin-account-lifecycle.controller.js';
import { AdminAccountReactivationController } from './controllers/admin-account-reactivation.controller.js';
import { AdminUserSessionsController } from './controllers/admin-user-sessions.controller.js';
import { AdminAccountLifecycleAuditController } from './controllers/admin-account-lifecycle-audit.controller.js';

import { AuthModule } from '../auth/auth.module.js';
import { OutboxModule } from '../outbox/outbox.module.js';

import { AdminUserInvitationService } from './services/admin-user-invitation.service.js';
import { AdminUserInvitationController } from './controllers/admin-user-invitation.controller.js';

import { AdminUserUpdateService } from './services/admin-user-update.service.js';
import { AdminUserUpdateController } from './controllers/admin-user-update.controller.js';

import { AdminUserDeletionService } from './services/admin-user-deletion.service.js';
import { AdminUserDeletionRepository } from './repositories/admin-user-deletion.repository.js';
import { AdminUserDeletionController } from './controllers/admin-user-deletion.controller.js';

import { AdminUserRestorationRepository } from './repositories/admin-user-restoration.repository.js';
import { AdminUserRestorationService } from './services/admin-user-restoration.service.js';
import { AdminUserRestorationController } from './controllers/admin-user-restoration.controller.js';

@Module({
  imports: [
    DatabaseModule,
    AuthorizationModule,
    RateLimitModule,
    AuthModule,
    OutboxModule,
  ],

  controllers: [
    AdminUserRestorationController,
    AdminUserDeletionController,
    AdminUserUpdateController,
    AdminUserInvitationController,
    AdminUsersController,
    AdminAccountLifecycleController,
    AdminAccountReactivationController,
    AdminUserSessionsController,
    AdminAccountLifecycleAuditController,
  ],

  providers: [
    AdminUserRestorationRepository,
    AdminUserRestorationService,
    AdminUserDeletionRepository,
    AdminUserDeletionService,
    AdminUserUpdateService,
    AdminUserInvitationService,
    UserAdministrationRepository,
    AdminUserActivityRepository,
    AccountLifecycleRepository,
    AccountReactivationRepository,
    AdminSessionManagementRepository,
    AccountLifecycleAuditReadRepository,
    AdminActorAuthorizationService,
    UserAdministrationService,
    AdminUserDetailsService,
    AccountLifecycleAuditService,
    AccountLifecycleService,
    AccountReactivationService,
    AdminSessionManagementService,
    AccountLifecycleAuditReadService,
  ],

  exports: [
    UserAdministrationRepository,
    UserAdministrationService,
    AdminUserDetailsService,
    AccountLifecycleService,
    AccountReactivationService,
    AdminSessionManagementService,
    AccountLifecycleAuditReadService,
  ],
})
export class UserAdministrationModule {}
