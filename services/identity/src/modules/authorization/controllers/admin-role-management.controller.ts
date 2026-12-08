import { STEP_UP_ERROR } from '../../step-up/constants/step-up.constants.js';

import { isStepUpAuthorization } from '../../step-up/utils/step-up-crypto.util.js';

import {
  Controller,
  Delete,
  Get,
  Header,
  Headers,
  ForbiddenException,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  ParseUUIDPipe,
  Put,
  UseGuards,
} from '@nestjs/common';

import { RoleCode } from '../../../generated/prisma/enums.js';

import { CurrentUser } from '../../authentication/decorators/current-user.decorator.js';

import type { AuthenticatedPrincipal } from '../../token/types/access-token.types.js';

import { IDENTITY_PERMISSION } from '../constants/permission.constants.js';

import { ADMIN_RATE_LIMIT_POLICY } from '../constants/admin-rate-limit.constants.js';

import { Roles } from '../decorators/roles.decorator.js';

import { Permissions } from '../decorators/permissions.decorator.js';

import { AdminRateLimit } from '../decorators/admin-rate-limit.decorator.js';

import { AdminRateLimitGuard } from '../guards/admin-rate-limit.guard.js';

import { RoleManagementService } from '../services/role-management.service.js';

import { parseRoleCode } from '../utils/parse-role-code.util.js';

import type {
  RoleMutationResult,
  UserRolesResult,
} from '../types/role-management.types.js';

@Controller('admin/users')
@Roles(RoleCode.ADMIN, RoleCode.SUPER_ADMIN)
@UseGuards(AdminRateLimitGuard)
export class AdminRoleManagementController {
  constructor(
    @Inject(RoleManagementService)
    private readonly roleManagement: RoleManagementService,
  ) {}

  @Get(':userId/roles')
  @Permissions(IDENTITY_PERMISSION.ROLE_READ)
  @AdminRateLimit(ADMIN_RATE_LIMIT_POLICY.ROLE_READ)
  @Header('Cache-Control', 'no-store')
  @Header('Pragma', 'no-cache')
  async listUserRoles(
    @CurrentUser()
    principal: AuthenticatedPrincipal,

    @Param('userId', new ParseUUIDPipe())
    userId: string,
  ): Promise<UserRolesResult> {
    return this.roleManagement.listUserRoles({
      actor: {
        userId: principal.userId,
        sessionId: principal.sessionId,
      },

      targetUserId: userId,
    });
  }

  @Put(':userId/roles/:roleCode')
  @HttpCode(HttpStatus.OK)
  @Permissions(IDENTITY_PERMISSION.ROLE_ASSIGN)
  @AdminRateLimit(ADMIN_RATE_LIMIT_POLICY.ROLE_ASSIGN)
  @Header('Cache-Control', 'no-store')
  @Header('Pragma', 'no-cache')
  async assignRole(
    @CurrentUser()
    principal: AuthenticatedPrincipal,

    @Param('userId', new ParseUUIDPipe())
    userId: string,

    @Param('roleCode')
    roleCode: string,

    @Headers('x-step-up-authorization')
    authorization: string,
  ): Promise<RoleMutationResult> {
    if (!isStepUpAuthorization(authorization)) {
      throw new ForbiddenException(STEP_UP_ERROR.INVALID_AUTHORIZATION);
    }

    return this.roleManagement.assignRole({
      authorization,
      actor: {
        userId: principal.userId,
        sessionId: principal.sessionId,
      },

      targetUserId: userId,

      roleCode: parseRoleCode(roleCode),
    });
  }

  @Delete(':userId/roles/:roleCode')
  @HttpCode(HttpStatus.OK)
  @Permissions(IDENTITY_PERMISSION.ROLE_REVOKE)
  @AdminRateLimit(ADMIN_RATE_LIMIT_POLICY.ROLE_REVOKE)
  @Header('Cache-Control', 'no-store')
  @Header('Pragma', 'no-cache')
  async revokeRole(
    @CurrentUser()
    principal: AuthenticatedPrincipal,

    @Param('userId', new ParseUUIDPipe())
    userId: string,

    @Param('roleCode')
    roleCode: string,

    @Headers('x-step-up-authorization')
    authorization: string,
  ): Promise<RoleMutationResult> {
    if (!isStepUpAuthorization(authorization)) {
      throw new ForbiddenException(STEP_UP_ERROR.INVALID_AUTHORIZATION);
    }

    return this.roleManagement.revokeRole({
      authorization,
      actor: {
        userId: principal.userId,
        sessionId: principal.sessionId,
      },

      targetUserId: userId,

      roleCode: parseRoleCode(roleCode),
    });
  }
}
