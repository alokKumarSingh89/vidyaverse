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

import { CreateChildProfileDto } from '../dto/create-child-profile.dto.js';

import { ChildProfileCreationService } from '../services/child-profile-creation.service.js';

import type { ChildProfileCreationResult } from '../types/child-profile.types.js';

@Controller('guardian/children')
@Roles(RoleCode.PARENT)
@UseGuards(AdminRateLimitGuard)
export class GuardianChildrenController {
  constructor(
    @Inject(ChildProfileCreationService)
    private readonly creationService: ChildProfileCreationService,
  ) {}

  @Post()
  @Permissions(IDENTITY_PERMISSION.GUARDIAN_CHILDREN_CREATE)
  @AdminRateLimit({
    name: 'guardian-child-create',
    limit: 5,
    windowMs: 60_000,
  })
  @Header('Cache-Control', 'no-store')
  @Header('Pragma', 'no-cache')
  async create(
    @CurrentUser() principal: AuthenticatedPrincipal,
    @Body() dto: CreateChildProfileDto,
  ): Promise<ChildProfileCreationResult> {
    return this.creationService.create({
      actor: {
        userId: principal.userId,
        sessionId: principal.sessionId,
      },
      displayName: dto.displayName,
    });
  }
}
