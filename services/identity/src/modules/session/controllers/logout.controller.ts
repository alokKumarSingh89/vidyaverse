import {
  Controller,
  Header,
  HttpCode,
  HttpStatus,
  Inject,
  Post,
} from '@nestjs/common';

import { CurrentUser } from '../../authentication/decorators/current-user.decorator.js';

import type { AuthenticatedPrincipal } from '../../token/types/access-token.types.js';

import type { LogoutResponseDto } from '../dto/session-management.dto.js';

import { SessionManagementService } from '../services/session-management.service.js';

@Controller('auth')
export class LogoutController {
  constructor(
    @Inject(SessionManagementService)
    private readonly sessions: SessionManagementService,
  ) {}

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  logout(
    @CurrentUser()
    principal: AuthenticatedPrincipal,
  ): Promise<LogoutResponseDto> {
    return this.sessions.logout(principal);
  }

  @Post('logout-all')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  logoutAll(
    @CurrentUser()
    principal: AuthenticatedPrincipal,
  ): Promise<LogoutResponseDto> {
    return this.sessions.logoutAll(principal);
  }
}
