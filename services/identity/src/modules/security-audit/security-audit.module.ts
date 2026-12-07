import { Module } from '@nestjs/common';

import { SecurityAuditService } from './services/security-audit.service.js';

@Module({
  providers: [SecurityAuditService],

  exports: [SecurityAuditService],
})
export class SecurityAuditModule {}
