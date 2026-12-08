import {
  Controller,
  Get,
  Header,
  Inject,
  Query,
  UseGuards,
} from '@nestjs/common';

import { RoleCode } from '../../../generated/prisma/enums.js';

import { CurrentUser } from '../../authentication/decorators/current-user.decorator.js';

import type { AuthenticatedPrincipal } from '../../token/types/access-token.types.js';

import { Roles } from '../../authorization/decorators/roles.decorator.js';

import { Permissions } from '../../authorization/decorators/permissions.decorator.js';

import { AdminRateLimit } from '../../authorization/decorators/admin-rate-limit.decorator.js';

import { AdminRateLimitGuard } from '../../authorization/guards/admin-rate-limit.guard.js';

import { IDENTITY_PERMISSION } from '../../authorization/constants/permission.constants.js';

import { ACCOUNT_LIFECYCLE_AUDIT_POLICY } from '../constants/account-lifecycle-audit.constants.js';

import { AccountLifecycleAuditQueryDto } from '../dto/account-lifecycle-audit-query.dto.js';

import { AccountLifecycleAuditReadService } from '../services/account-lifecycle-audit-read.service.js';

import type { AccountLifecycleAuditPage } from '../types/account-lifecycle-audit-read.types.js';

@Controller('admin/account-lifecycle-audit')
@Roles(RoleCode.SUPER_ADMIN)
@UseGuards(AdminRateLimitGuard)
export class AdminAccountLifecycleAuditController {
  constructor(
    @Inject(AccountLifecycleAuditReadService)
    private readonly service: AccountLifecycleAuditReadService,
  ) {}

  @Get()
  @Permissions(IDENTITY_PERMISSION.AUDIT_READ)
  @AdminRateLimit(ACCOUNT_LIFECYCLE_AUDIT_POLICY.rateLimit)
  @Header('Cache-Control', 'no-store')
  @Header('Pragma', 'no-cache')
  async list(
    @CurrentUser() principal: AuthenticatedPrincipal,
    @Query() query: AccountLifecycleAuditQueryDto,
  ): Promise<AccountLifecycleAuditPage> {
    return this.service.list(
      {
        userId: principal.userId,
        sessionId: principal.sessionId,
      },
      query,
    );
  }
}
