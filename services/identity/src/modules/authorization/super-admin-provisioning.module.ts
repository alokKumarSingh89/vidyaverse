import { Module } from '@nestjs/common';

import { DatabaseModule } from '../database/database.module.js';

import { SecurityAuditModule } from '../security-audit/security-audit.module.js';

import { SuperAdminProvisioningService } from './services/super-admin-provisioning.service.js';

@Module({
  imports: [DatabaseModule, SecurityAuditModule],

  providers: [SuperAdminProvisioningService],

  exports: [SuperAdminProvisioningService],
})
export class SuperAdminProvisioningModule {}
