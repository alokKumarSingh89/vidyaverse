import {
  Body,
  Controller,
  Delete,
  Header,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  ParseUUIDPipe,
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

import { DeleteAdminUserDto } from '../dto/delete-admin-user.dto.js';

import {
  AdminUserDeletionService,
  type AdminUserDeletionResult,
} from '../services/admin-user-deletion.service.js';

@Controller('admin/users')
@Roles(RoleCode.ADMIN, RoleCode.SUPER_ADMIN)
@UseGuards(AdminRateLimitGuard)
export class AdminUserDeletionController {
  constructor(
    @Inject(AdminUserDeletionService)
    private readonly service: AdminUserDeletionService,
  ) {}

  @Delete(':userId')
  @HttpCode(HttpStatus.OK)
  @Permissions(IDENTITY_PERMISSION.USER_DELETE)
  @AdminRateLimit({
    name: 'admin-user-delete',
    limit: 5,
    windowMs: 60_000,
  })
  @Header('Cache-Control', 'no-store')
  @Header('Pragma', 'no-cache')
  async delete(
    @CurrentUser() principal: AuthenticatedPrincipal,
    @Param('userId', ParseUUIDPipe) userId: string,
    @Body() body: DeleteAdminUserDto,
  ): Promise<AdminUserDeletionResult> {
    return this.service.delete({
      actor: {
        userId: principal.userId,
        sessionId: principal.sessionId,
      },
      targetUserId: userId,
      reason: body.reason,
    });
  }
}
