import { Module } from '@nestjs/common';

import { DatabaseModule } from '../database/database.module.js';

import { SecurityAuditModule } from '../security-audit/security-audit.module.js';

import { AuthorizationController } from './controllers/authorization.controller.js';

import { AdminAuthorizationController } from './controllers/admin-authorization.controller.js';

import { AuthorizationService } from './services/authorization.service.js';

import { AuthorizationCatalogService } from './services/authorization-catalog.service.js';

import { RoleManagementService } from './services/role-management.service.js';

import { RoleSessionInvalidationService } from './services/role-session-invalidation.service.js';

import { RoleManagementRepository } from './repositories/role-management.repository.js';

import { AuthorizationGuard } from './guards/authorization.guard.js';

@Module({
  imports: [DatabaseModule, SecurityAuditModule],

  controllers: [AuthorizationController, AdminAuthorizationController],

  providers: [
    AuthorizationService,

    AuthorizationCatalogService,

    AuthorizationGuard,

    RoleManagementRepository,

    RoleManagementService,

    RoleSessionInvalidationService,
  ],

  exports: [
    AuthorizationService,

    AuthorizationCatalogService,

    AuthorizationGuard,

    RoleManagementService,
  ],
})
export class AuthorizationModule {}
