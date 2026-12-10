import {
  Body,
  Controller,
  Get,
  Header,
  Inject,
  Param,
  ParseUUIDPipe,
  Patch,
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

import { ListChildProfilesDto } from '../dto/list-child-profiles.dto.js';

import { UpdateChildProfileDto } from '../dto/update-child-profile.dto.js';

import { ChildProfileManagementService } from '../services/child-profile-management.service.js';

import type {
  ChildProfileSummary,
  ChildProfileListResult,
  DeletedChildProfileListResult,
  ChildProfileUpdateResult,
} from '../types/child-profile-management.types.js';

@Controller('guardian/children')
@Roles(RoleCode.PARENT)
@UseGuards(AdminRateLimitGuard)
export class GuardianChildManagementController {
  constructor(
    @Inject(ChildProfileManagementService)
    private readonly management: ChildProfileManagementService,
  ) {}

  @Get()
  @Permissions(IDENTITY_PERMISSION.GUARDIAN_CHILDREN_READ)
  @AdminRateLimit({
    name: 'guardian-child-list',
    limit: 60,
    windowMs: 60_000,
  })
  @Header('Cache-Control', 'no-store')
  @Header('Pragma', 'no-cache')
  async list(
    @CurrentUser() principal: AuthenticatedPrincipal,
    @Query() query: ListChildProfilesDto,
  ): Promise<ChildProfileListResult> {
    return this.management.list({
      actor: {
        userId: principal.userId,
        sessionId: principal.sessionId,
      },
      limit: query.limit,
      offset: query.offset,
    });
  }

  @Get('deleted')
  @Permissions(IDENTITY_PERMISSION.GUARDIAN_CHILDREN_DELETED_LIST)
  @AdminRateLimit({
    name: 'guardian-child-deleted-list',
    limit: 60,
    windowMs: 60_000,
  })
  @Header('Cache-Control', 'no-store')
  @Header('Pragma', 'no-cache')
  async listDeleted(
    @CurrentUser() principal: AuthenticatedPrincipal,
    @Query() query: ListChildProfilesDto,
  ): Promise<DeletedChildProfileListResult> {
    return this.management.listDeleted({
      actor: {
        userId: principal.userId,
        sessionId: principal.sessionId,
      },
      limit: query.limit,
      offset: query.offset,
    });
  }

  @Get(':childUserId')
  @Permissions(IDENTITY_PERMISSION.GUARDIAN_CHILDREN_READ)
  @AdminRateLimit({
    name: 'guardian-child-details',
    limit: 60,
    windowMs: 60_000,
  })
  @Header('Cache-Control', 'no-store')
  @Header('Pragma', 'no-cache')
  async get(
    @CurrentUser() principal: AuthenticatedPrincipal,
    @Param('childUserId', ParseUUIDPipe)
    childUserId: string,
  ): Promise<ChildProfileSummary> {
    return this.management.get({
      actor: {
        userId: principal.userId,
        sessionId: principal.sessionId,
      },
      childUserId,
    });
  }

  @Patch(':childUserId')
  @Permissions(IDENTITY_PERMISSION.GUARDIAN_CHILDREN_UPDATE)
  @AdminRateLimit({
    name: 'guardian-child-update',
    limit: 20,
    windowMs: 60_000,
  })
  @Header('Cache-Control', 'no-store')
  @Header('Pragma', 'no-cache')
  async update(
    @CurrentUser() principal: AuthenticatedPrincipal,
    @Param('childUserId', ParseUUIDPipe)
    childUserId: string,
    @Body() dto: UpdateChildProfileDto,
  ): Promise<ChildProfileUpdateResult> {
    return this.management.update({
      actor: {
        userId: principal.userId,
        sessionId: principal.sessionId,
      },
      childUserId,
      displayName: dto.displayName,
    });
  }
}
