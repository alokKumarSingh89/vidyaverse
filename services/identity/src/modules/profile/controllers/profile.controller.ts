import { Controller, Get, Header, Inject } from '@nestjs/common';

import { CurrentUser } from '../../authentication/decorators/current-user.decorator.js';

import type { AuthenticatedPrincipal } from '../../token/types/access-token.types.js';

import type { CurrentUserResponseDto } from '../dto/user-profile.dto.js';

import { ProfileService } from '../services/profile.service.js';

@Controller('users')
export class ProfileController {
  constructor(
    @Inject(ProfileService)
    private readonly profiles: ProfileService,
  ) {}

  @Get('me')
  @Header('Cache-Control', 'no-store')
  async getCurrentUser(
    @CurrentUser()
    principal: AuthenticatedPrincipal,
  ): Promise<CurrentUserResponseDto> {
    return this.profiles.getCurrentUser(principal);
  }
}
