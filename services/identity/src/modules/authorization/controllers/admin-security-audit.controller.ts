import {
  Controller,
  Get,
  Header,
  Inject,
  Query,
  UseGuards,
} from '@nestjs/common';

import { RoleCode } from '../../../generated/prisma/enums.js';

import { ListSecurityAuditDto } from '../../security-audit/dto/list-security-audit.dto.js';

import { SecurityAuditReadService } from '../../security-audit/services/security-audit-read.service.js';

import type { SecurityAuditPage } from '../../security-audit/types/security-audit-read.types.js';

import { IDENTITY_PERMISSION } from '../constants/permission.constants.js';

import { ADMIN_RATE_LIMIT_POLICY } from '../constants/admin-rate-limit.constants.js';

import { Roles } from '../decorators/roles.decorator.js';

import { Permissions } from '../decorators/permissions.decorator.js';

import { AdminRateLimit } from '../decorators/admin-rate-limit.decorator.js';

import { AdminRateLimitGuard } from '../guards/admin-rate-limit.guard.js';

@Controller('admin/security-audit')
@Roles(RoleCode.SUPER_ADMIN)
@UseGuards(AdminRateLimitGuard)
export class AdminSecurityAuditController {
  constructor(
    @Inject(SecurityAuditReadService)
    private readonly securityAudit: SecurityAuditReadService,
  ) {}

  @Get()
  @Permissions(IDENTITY_PERMISSION.AUDIT_READ)
  @AdminRateLimit(ADMIN_RATE_LIMIT_POLICY.AUDIT_READ)
  @Header('Cache-Control', 'no-store')
  @Header('Pragma', 'no-cache')
  async list(@Query() query: ListSecurityAuditDto): Promise<SecurityAuditPage> {
    return this.securityAudit.list(query);
  }
}
