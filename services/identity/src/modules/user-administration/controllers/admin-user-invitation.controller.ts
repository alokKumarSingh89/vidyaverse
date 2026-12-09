import {
  Body,
  Controller,
  Header,
  Inject,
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

import { CreateAdminUserDto } from '../dto/create-admin-user.dto.js';

import {
  AdminUserInvitationService,
  type AdminUserInvitationResult,
} from '../services/admin-user-invitation.service.js';

@Controller('admin/users')
@Roles(RoleCode.ADMIN, RoleCode.SUPER_ADMIN)
@UseGuards(AdminRateLimitGuard)
export class AdminUserInvitationController {
  constructor(
    @Inject(AdminUserInvitationService)
    private readonly invitations: AdminUserInvitationService,
  ) {}

  @Post()
  @Permissions(IDENTITY_PERMISSION.USER_CREATE)
  @AdminRateLimit({
    name: 'admin-user-create',
    limit: 10,
    windowMs: 60_000,
  })
  @Header('Cache-Control', 'no-store')
  @Header('Pragma', 'no-cache')
  async invite(
    @CurrentUser() principal: AuthenticatedPrincipal,
    @Body() dto: CreateAdminUserDto,
  ): Promise<AdminUserInvitationResult> {
    return this.invitations.invite(
      {
        userId: principal.userId,
        sessionId: principal.sessionId,
      },
      dto,
    );
  }
}
