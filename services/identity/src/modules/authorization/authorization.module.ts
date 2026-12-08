import { Module } from '@nestjs/common';

import { DatabaseModule } from '../database/database.module.js';

import { SecurityAuditModule } from '../security-audit/security-audit.module.js';

import { RateLimitModule } from '../rate-limit/rate-limit.module.js';

import { AuthorizationController } from './controllers/authorization.controller.js';

import { AdminAuthorizationController } from './controllers/admin-authorization.controller.js';

import { AdminRoleManagementController } from './controllers/admin-role-management.controller.js';

import { AdminSecurityAuditController } from './controllers/admin-security-audit.controller.js';

import { AuthorizationService } from './services/authorization.service.js';

import { AuthorizationCatalogService } from './services/authorization-catalog.service.js';

import { RoleManagementService } from './services/role-management.service.js';

import { RoleSessionInvalidationService } from './services/role-session-invalidation.service.js';

import { RoleManagementRepository } from './repositories/role-management.repository.js';

import { AuthorizationGuard } from './guards/authorization.guard.js';

import { AdminRateLimitGuard } from './guards/admin-rate-limit.guard.js';

@Module({
  imports: [DatabaseModule, SecurityAuditModule, RateLimitModule],

  controllers: [
    AuthorizationController,

    AdminAuthorizationController,

    AdminRoleManagementController,

    AdminSecurityAuditController,
  ],

  providers: [
    AuthorizationService,

    AuthorizationCatalogService,

    AuthorizationGuard,

    AdminRateLimitGuard,

    RoleManagementRepository,

    RoleManagementService,

    RoleSessionInvalidationService,
  ],

  exports: [
    AuthorizationService,

    AuthorizationCatalogService,

    AuthorizationGuard,

    RoleManagementService,
    RoleManagementRepository,
    AdminRateLimitGuard,
  ],
})
export class AuthorizationModule {}
