import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  ParseUUIDPipe,
  Post,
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

import { ADMIN_SESSION_MANAGEMENT_POLICY } from '../constants/admin-session-management.constants.js';

import { AdminSessionListQueryDto } from '../dto/admin-session-list-query.dto.js';

import { RevokeAdminSessionDto } from '../dto/revoke-admin-session.dto.js';

import { AdminSessionManagementService } from '../services/admin-session-management.service.js';

import type {
  AdminSessionListResult,
  AdminSessionRevocationResult,
} from '../types/admin-session-management.types.js';

@Controller('admin/users/:userId/sessions')
@Roles(RoleCode.ADMIN, RoleCode.SUPER_ADMIN)
@UseGuards(AdminRateLimitGuard)
export class AdminUserSessionsController {
  constructor(
    @Inject(AdminSessionManagementService)
    private readonly service: AdminSessionManagementService,
  ) {}

  @Get()
  @Permissions(IDENTITY_PERMISSION.SESSION_READ)
  @AdminRateLimit(ADMIN_SESSION_MANAGEMENT_POLICY.rateLimit.LIST)
  @Header('Cache-Control', 'no-store')
  @Header('Pragma', 'no-cache')
  async listSessions(
    @CurrentUser() principal: AuthenticatedPrincipal,
    @Param('userId', ParseUUIDPipe) userId: string,
    @Query() query: AdminSessionListQueryDto,
  ): Promise<AdminSessionListResult> {
    return this.service.listSessions({
      actor: {
        userId: principal.userId,
        sessionId: principal.sessionId,
      },
      targetUserId: userId,
      limit: query.limit,
      offset: query.offset,
    });
  }

  @Delete(':sessionId')
  @HttpCode(HttpStatus.OK)
  @Permissions(IDENTITY_PERMISSION.SESSION_REVOKE)
  @AdminRateLimit(ADMIN_SESSION_MANAGEMENT_POLICY.rateLimit.REVOKE)
  @Header('Cache-Control', 'no-store')
  @Header('Pragma', 'no-cache')
  async revokeSession(
    @CurrentUser() principal: AuthenticatedPrincipal,
    @Param('userId', ParseUUIDPipe) userId: string,
    @Param('sessionId', ParseUUIDPipe) sessionId: string,
    @Body() body: RevokeAdminSessionDto,
  ): Promise<AdminSessionRevocationResult> {
    return this.service.revoke({
      actor: {
        userId: principal.userId,
        sessionId: principal.sessionId,
      },
      targetUserId: userId,
      sessionId,
      reason: body.reason,
    });
  }

  @Post('revoke-all')
  @HttpCode(HttpStatus.OK)
  @Permissions(IDENTITY_PERMISSION.SESSION_REVOKE)
  @AdminRateLimit(ADMIN_SESSION_MANAGEMENT_POLICY.rateLimit.REVOKE_ALL)
  @Header('Cache-Control', 'no-store')
  @Header('Pragma', 'no-cache')
  async revokeAllSessions(
    @CurrentUser() principal: AuthenticatedPrincipal,
    @Param('userId', ParseUUIDPipe) userId: string,
    @Body() body: RevokeAdminSessionDto,
  ): Promise<AdminSessionRevocationResult> {
    return this.service.revoke({
      actor: {
        userId: principal.userId,
        sessionId: principal.sessionId,
      },
      targetUserId: userId,
      reason: body.reason,
    });
  }
}
