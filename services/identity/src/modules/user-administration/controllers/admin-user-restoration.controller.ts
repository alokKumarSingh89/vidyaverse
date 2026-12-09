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

import { RestoreAdminUserDto } from '../dto/restore-admin-user.dto.js';

import { AdminUserRestorationService } from '../services/admin-user-restoration.service.js';

import type { AdminUserRestorationResult } from '../types/admin-user-restoration.types.js';

@Controller('admin/users')
@Roles(RoleCode.ADMIN, RoleCode.SUPER_ADMIN)
@UseGuards(AdminRateLimitGuard)
export class AdminUserRestorationController {
  constructor(
    @Inject(AdminUserRestorationService)
    private readonly service: AdminUserRestorationService,
  ) {}

  @Post(':userId/restore')
  @HttpCode(HttpStatus.OK)
  @Permissions(IDENTITY_PERMISSION.USER_RESTORE)
  @AdminRateLimit({
    name: 'admin-user-restore',
    limit: 5,
    windowMs: 60_000,
  })
  @Header('Cache-Control', 'no-store')
  @Header('Pragma', 'no-cache')
  async restore(
    @CurrentUser() principal: AuthenticatedPrincipal,
    @Param('userId', ParseUUIDPipe) userId: string,
    @Body() body: RestoreAdminUserDto,
  ): Promise<AdminUserRestorationResult> {
    return this.service.restore({
      actor: {
        userId: principal.userId,
        sessionId: principal.sessionId,
      },
      targetUserId: userId,
      reason: body.reason,
    });
  }
}
