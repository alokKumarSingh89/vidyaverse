import { Module } from '@nestjs/common';

import { DatabaseModule } from '../database/database.module.js';

import { AuthorizationModule } from '../authorization/authorization.module.js';

import { RateLimitModule } from '../rate-limit/rate-limit.module.js';

import { UserAdministrationRepository } from './repositories/user-administration.repository.js';

import { AdminUserActivityRepository } from './repositories/admin-user-activity.repository.js';

import { AdminActorAuthorizationService } from './services/admin-actor-authorization.service.js';

import { UserAdministrationService } from './services/user-administration.service.js';

import { AdminUserDetailsService } from './services/admin-user-details.service.js';

import { AdminUsersController } from './controllers/admin-users.controller.js';

@Module({
  imports: [DatabaseModule, AuthorizationModule, RateLimitModule],

  controllers: [AdminUsersController],

  providers: [
    UserAdministrationRepository,
    AdminUserActivityRepository,
    AdminActorAuthorizationService,
    UserAdministrationService,
    AdminUserDetailsService,
  ],

  exports: [
    UserAdministrationRepository,
    UserAdministrationService,
    AdminUserDetailsService,
  ],
})
export class UserAdministrationModule {}
