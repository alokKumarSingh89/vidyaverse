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

import { ChildProfileLifecycleDto } from '../dto/child-profile-lifecycle.dto.js';

import { ChildProfileLifecycleService } from '../services/child-profile-lifecycle.service.js';

@Controller('guardian/children')
@Roles(RoleCode.PARENT)
@UseGuards(AdminRateLimitGuard)
export class GuardianChildLifecycleController {
  constructor(
    @Inject(ChildProfileLifecycleService)
    private readonly lifecycle: ChildProfileLifecycleService,
  ) {}

  @Delete(':childUserId')
  @HttpCode(HttpStatus.OK)
  @Permissions(IDENTITY_PERMISSION.GUARDIAN_CHILDREN_DELETE)
  @AdminRateLimit({
    name: 'guardian-child-delete',
    limit: 5,
    windowMs: 60000,
  })
  @Header('Cache-Control', 'no-store')
  @Header('Pragma', 'no-cache')
  async delete(
    @CurrentUser() principal: AuthenticatedPrincipal,
    @Param('childUserId', ParseUUIDPipe) childUserId: string,
    @Body() dto: ChildProfileLifecycleDto,
  ) {
    return this.lifecycle.delete({
      actor: {
        userId: principal.userId,
        sessionId: principal.sessionId,
      },
      childUserId,
      reason: dto.reason,
    });
  }

  @Post(':childUserId/restore')
  @HttpCode(HttpStatus.OK)
  @Permissions(IDENTITY_PERMISSION.GUARDIAN_CHILDREN_RESTORE)
  @AdminRateLimit({
    name: 'guardian-child-restore',
    limit: 5,
    windowMs: 60000,
  })
  @Header('Cache-Control', 'no-store')
  @Header('Pragma', 'no-cache')
  async restore(
    @CurrentUser() principal: AuthenticatedPrincipal,
    @Param('childUserId', ParseUUIDPipe) childUserId: string,
    @Body() dto: ChildProfileLifecycleDto,
  ) {
    return this.lifecycle.restore({
      actor: {
        userId: principal.userId,
        sessionId: principal.sessionId,
      },
      childUserId,
      reason: dto.reason,
    });
  }
}
