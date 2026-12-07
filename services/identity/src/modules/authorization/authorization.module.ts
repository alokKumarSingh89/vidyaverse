import { Module } from '@nestjs/common';

import { DatabaseModule } from '../database/database.module.js';

import { SecurityAuditModule } from '../security-audit/security-audit.module.js';

import { AuthorizationController } from './controllers/authorization.controller.js';

import { AdminAuthorizationController } from './controllers/admin-authorization.controller.js';

import { AuthorizationService } from './services/authorization.service.js';

import { AuthorizationCatalogService } from './services/authorization-catalog.service.js';

import { AuthorizationGuard } from './guards/authorization.guard.js';

@Module({
  imports: [DatabaseModule, SecurityAuditModule],

  controllers: [AuthorizationController, AdminAuthorizationController],

  providers: [
    AuthorizationService,

    AuthorizationCatalogService,

    AuthorizationGuard,
  ],

  exports: [
    AuthorizationService,

    AuthorizationCatalogService,

    AuthorizationGuard,
  ],
})
export class AuthorizationModule {}
