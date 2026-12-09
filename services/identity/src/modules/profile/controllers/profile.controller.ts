import { Body, Controller, Get, Header, Inject, Patch } from '@nestjs/common';

import { CurrentUser } from '../../authentication/decorators/current-user.decorator.js';

import { Permissions } from '../../authorization/decorators/permissions.decorator.js';

import { IDENTITY_PERMISSION } from '../../authorization/constants/permission.constants.js';

import type { AuthenticatedPrincipal } from '../../token/types/access-token.types.js';

import type { CurrentUserResponseDto } from '../dto/user-profile.dto.js';

import { UpdateSelfProfileDto } from '../dto/update-self-profile.dto.js';

import { ProfileService } from '../services/profile.service.js';

import {
  SelfProfileUpdateService,
  type SelfProfileUpdateResult,
} from '../services/self-profile-update.service.js';

@Controller('users')
export class ProfileController {
  constructor(
    @Inject(ProfileService)
    private readonly profiles: ProfileService,

    @Inject(SelfProfileUpdateService)
    private readonly profileUpdates: SelfProfileUpdateService,
  ) {}

  @Get('me')
  @Header('Cache-Control', 'no-store')
  async getCurrentUser(
    @CurrentUser()
    principal: AuthenticatedPrincipal,
  ): Promise<CurrentUserResponseDto> {
    return this.profiles.getCurrentUser(principal);
  }

  @Patch('me')
  @Permissions(IDENTITY_PERMISSION.PROFILE_UPDATE_SELF)
  @Header('Cache-Control', 'no-store')
  async updateCurrentUser(
    @CurrentUser()
    principal: AuthenticatedPrincipal,
    @Body()
    body: UpdateSelfProfileDto,
  ): Promise<SelfProfileUpdateResult> {
    return this.profileUpdates.update(principal, body);
  }
}
