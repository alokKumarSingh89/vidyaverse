import { Module } from '@nestjs/common';

import { ConfigModule } from '@nestjs/config';

import { validateEnvironment } from './config/env.validation.js';

import { DatabaseModule } from './modules/database/database.module.js';

import { SecurityAuditModule } from './modules/security-audit/security-audit.module.js';

import { RoleManagementRepository } from './modules/authorization/repositories/role-management.repository.js';

import { RoleSessionInvalidationService } from './modules/authorization/services/role-session-invalidation.service.js';

import { SuperAdminProvisioningService } from './modules/authorization/services/super-admin-provisioning.service.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,

      cache: true,

      ignoreEnvFile: process.env.NODE_ENV === 'production',

      validate: validateEnvironment,
    }),

    DatabaseModule,

    SecurityAuditModule,
  ],

  providers: [
    RoleManagementRepository,

    RoleSessionInvalidationService,

    SuperAdminProvisioningService,
  ],
})
export class SuperAdminProvisioningModule {}
