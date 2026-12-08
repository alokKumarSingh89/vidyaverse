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

import { ReactivateAccountDto } from '../dto/reactivate-account.dto.js';

import { AccountReactivationService } from '../services/account-reactivation.service.js';

import type { ReactivateAccountResult } from '../types/account-reactivation.types.js';

@Controller('admin/users')
@Roles(RoleCode.ADMIN, RoleCode.SUPER_ADMIN)
@UseGuards(AdminRateLimitGuard)
export class AdminAccountReactivationController {
  constructor(
    @Inject(AccountReactivationService)
    private readonly service: AccountReactivationService,
  ) {}

  @Post(':userId/reactivate')
  @HttpCode(HttpStatus.OK)
  @Permissions(IDENTITY_PERMISSION.USER_REACTIVATE)
  @AdminRateLimit(ADMIN_USER_RATE_LIMIT_POLICY.USER_REACTIVATE)
  @Header('Cache-Control', 'no-store')
  @Header('Pragma', 'no-cache')
  async reactivate(
    @CurrentUser() principal: AuthenticatedPrincipal,
    @Param('userId', ParseUUIDPipe) userId: string,
    @Body() body: ReactivateAccountDto,
  ): Promise<ReactivateAccountResult> {
    return this.service.reactivate({
      actor: {
        userId: principal.userId,
        sessionId: principal.sessionId,
      },
      targetUserId: userId,
      reason: body.reason,
    });
  }
}
