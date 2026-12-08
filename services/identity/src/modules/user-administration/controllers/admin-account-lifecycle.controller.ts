import {
  Body,
  Controller,
  Header,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  ParseUUIDPipe,
  Post,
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

import { ADMIN_USER_RATE_LIMIT_POLICY } from '../constants/admin-user-rate-limit.constants.js';

import { SuspendAccountDto } from '../dto/suspend-account.dto.js';

import { AccountLifecycleService } from '../services/account-lifecycle.service.js';

import type { AccountLifecycleResult } from '../types/account-lifecycle.types.js';

@Controller('admin/users')
@Roles(RoleCode.ADMIN, RoleCode.SUPER_ADMIN)
@UseGuards(AdminRateLimitGuard)
export class AdminAccountLifecycleController {
  constructor(
    @Inject(AccountLifecycleService)
    private readonly service: AccountLifecycleService,
  ) {}

  @Post(':userId/suspend')
  @HttpCode(HttpStatus.OK)
  @Permissions(IDENTITY_PERMISSION.USER_SUSPEND)
  @AdminRateLimit(ADMIN_USER_RATE_LIMIT_POLICY.USER_SUSPEND)
  @Header('Cache-Control', 'no-store')
  @Header('Pragma', 'no-cache')
  async suspend(
    @CurrentUser() principal: AuthenticatedPrincipal,
    @Param('userId', ParseUUIDPipe) userId: string,
    @Body() body: SuspendAccountDto,
  ): Promise<AccountLifecycleResult> {
    return this.service.suspend({
      actor: {
        userId: principal.userId,
        sessionId: principal.sessionId,
      },
      targetUserId: userId,
      reason: body.reason,
    });
  }
}
