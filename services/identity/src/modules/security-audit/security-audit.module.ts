import { Module } from '@nestjs/common';

import { DatabaseModule } from '../database/database.module.js';

import { SecurityAuditService } from './services/security-audit.service.js';

import { SecurityAuditReadService } from './services/security-audit-read.service.js';

@Module({
  imports: [DatabaseModule],

  providers: [SecurityAuditService, SecurityAuditReadService],

  exports: [SecurityAuditService, SecurityAuditReadService],
})
export class SecurityAuditModule {}
