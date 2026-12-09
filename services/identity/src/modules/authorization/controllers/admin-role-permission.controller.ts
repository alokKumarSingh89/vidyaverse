import { Get } from '@nestjs/common';

import {
  Body,
  Controller,
  Header,
  Headers,
  Inject,
  Param,
  ParseEnumPipe,
  Put,
  UseGuards,
  ValidationPipe,
} from '@nestjs/common';

import { RoleCode } from '../../../generated/prisma/enums.js';

import { CurrentUser } from '../../authentication/decorators/current-user.decorator.js';

import type { AuthenticatedPrincipal } from '../../token/types/access-token.types.js';

import { Roles } from '../decorators/roles.decorator.js';

import { AdminRateLimit } from '../decorators/admin-rate-limit.decorator.js';

import { AdminRateLimitGuard } from '../guards/admin-rate-limit.guard.js';

import { ADMIN_RATE_LIMIT_POLICY } from '../constants/admin-rate-limit.constants.js';

import { UpdateRolePermissionsDto } from '../dto/update-role-permissions.dto.js';

import { RolePermissionManagementService } from '../services/role-permission-management.service.js';

const validation = new ValidationPipe({
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
});

@Controller('admin/roles')
@Roles(RoleCode.SUPER_ADMIN)
@UseGuards(AdminRateLimitGuard)
export class AdminRolePermissionController {
  constructor(
    @Inject(RolePermissionManagementService)
    private readonly management: RolePermissionManagementService,
  ) {}

  @Put(':roleCode/permissions')
  @Header('Cache-Control', 'no-store')
  @Header('Pragma', 'no-cache')
  @AdminRateLimit(ADMIN_RATE_LIMIT_POLICY.STEP_UP_VERIFY)
  async update(
    @CurrentUser()
    principal: AuthenticatedPrincipal,

    @Param('roleCode', new ParseEnumPipe(RoleCode))
    roleCode: RoleCode,

    @Headers('x-step-up-authorization')
    authorization: string | undefined,

    @Body(validation)
    body: UpdateRolePermissionsDto,
  ) {
    return this.management.update({
      actorUserId: principal.userId,
      actorSessionId: principal.sessionId,
      roleCode,
      expectedPermissions: body.expectedPermissions,
      permissions: body.permissions,
      authorization: authorization ?? '',
    });
  }

  @Get('permission-management/capability')
  @Header('Cache-Control', 'no-store')
  @Header('Pragma', 'no-cache')
  @AdminRateLimit(ADMIN_RATE_LIMIT_POLICY.STEP_UP_VERIFY)
  permissionManagementCapability() {
    return {
      allowed: true,
    };
  }
}
