import {
  Controller,
  Get,
  Header,
  Inject,
  Param,
  ParseUUIDPipe,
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

import { ADMIN_USER_RATE_LIMIT_POLICY } from '../constants/admin-user-rate-limit.constants.js';

import { AdminUserListQueryDto } from '../dto/admin-user-list-query.dto.js';

import { UserAdministrationService } from '../services/user-administration.service.js';

import { AdminUserDetailsService } from '../services/admin-user-details.service.js';

import type { AdminUserListResult } from '../types/user-administration.types.js';

import type { DeletedUserListResult } from '../types/deleted-user.types.js';

import type { AdminUserDetailsResult } from '../types/admin-user-details.types.js';

@Controller('admin/users')
@Roles(RoleCode.ADMIN, RoleCode.SUPER_ADMIN)
@UseGuards(AdminRateLimitGuard)
export class AdminUsersController {
  constructor(
    @Inject(UserAdministrationService)
    private readonly service: UserAdministrationService,

    @Inject(AdminUserDetailsService)
    private readonly detailsService: AdminUserDetailsService,
  ) {}

  @Get()
  @Permissions(IDENTITY_PERMISSION.USER_LIST)
  @AdminRateLimit(ADMIN_USER_RATE_LIMIT_POLICY.USER_LIST)
  @Header('Cache-Control', 'no-store')
  @Header('Pragma', 'no-cache')
  async listUsers(
    @CurrentUser() principal: AuthenticatedPrincipal,
    @Query() query: AdminUserListQueryDto,
  ): Promise<AdminUserListResult> {
    return this.service.listUsers({
      actor: {
        userId: principal.userId,
        sessionId: principal.sessionId,
      },
      query: {
        search: query.search,
        status: query.status,
        role: query.role,
        limit: query.limit,
        offset: query.offset,
      },
    });
  }

  @Get('deleted')
  @Permissions(IDENTITY_PERMISSION.USER_DELETED_LIST)
  @AdminRateLimit(ADMIN_USER_RATE_LIMIT_POLICY.USER_DELETED_LIST)
  @Header('Cache-Control', 'no-store')
  @Header('Pragma', 'no-cache')
  async listDeletedUsers(
    @CurrentUser() principal: AuthenticatedPrincipal,
    @Query() query: AdminUserListQueryDto,
  ): Promise<DeletedUserListResult> {
    return this.service.listDeletedUsers({
      actor: {
        userId: principal.userId,
        sessionId: principal.sessionId,
      },
      query: {
        search: query.search,
        status: query.status,
        role: query.role,
        limit: query.limit,
        offset: query.offset,
      },
    });
  }

  @Get(':userId')
  @Permissions(IDENTITY_PERMISSION.USER_READ)
  @AdminRateLimit(ADMIN_USER_RATE_LIMIT_POLICY.USER_READ)
  @Header('Cache-Control', 'no-store')
  @Header('Pragma', 'no-cache')
  async getUser(
    @CurrentUser() principal: AuthenticatedPrincipal,
    @Param('userId', ParseUUIDPipe) userId: string,
  ): Promise<AdminUserDetailsResult> {
    return this.detailsService.getUser({
      actor: {
        userId: principal.userId,
        sessionId: principal.sessionId,
      },
      targetUserId: userId,
    });
  }
}
