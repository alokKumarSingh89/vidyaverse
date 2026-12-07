import {
  Controller,
  Get,
  Header,
  Inject,
  Param,
  ParseEnumPipe,
} from '@nestjs/common';

import { RoleCode } from '../../../generated/prisma/enums.js';

import { IDENTITY_ROLE } from '../constants/role.constants.js';

import { IDENTITY_PERMISSION } from '../constants/permission.constants.js';

import { Roles } from '../decorators/roles.decorator.js';

import { Permissions } from '../decorators/permissions.decorator.js';

import { AuthorizationCatalogService } from '../services/authorization-catalog.service.js';

import type {
  PermissionCatalogResponseDto,
  RoleCatalogItemDto,
  RoleCatalogResponseDto,
} from '../dto/authorization-catalog.dto.js';

@Controller('admin')
@Roles(IDENTITY_ROLE.ADMIN, IDENTITY_ROLE.SUPER_ADMIN)
export class AdminAuthorizationController {
  constructor(
    @Inject(AuthorizationCatalogService)
    private readonly catalog: AuthorizationCatalogService,
  ) {}

  @Get('roles')
  @Permissions(IDENTITY_PERMISSION.ROLE_READ)
  @Header('Cache-Control', 'no-store')
  @Header('Pragma', 'no-cache')
  async listRoles(): Promise<RoleCatalogResponseDto> {
    return this.catalog.listRoles();
  }

  @Get('roles/:code')
  @Permissions(IDENTITY_PERMISSION.ROLE_READ)
  @Header('Cache-Control', 'no-store')
  @Header('Pragma', 'no-cache')
  async getRole(
    @Param('code', new ParseEnumPipe(RoleCode))
    code: string,
  ): Promise<RoleCatalogItemDto> {
    return this.catalog.getRole(code as RoleCode);
  }

  @Get('permissions')
  @Permissions(IDENTITY_PERMISSION.PERMISSION_READ)
  @Header('Cache-Control', 'no-store')
  @Header('Pragma', 'no-cache')
  async listPermissions(): Promise<PermissionCatalogResponseDto> {
    return this.catalog.listPermissions();
  }
}
