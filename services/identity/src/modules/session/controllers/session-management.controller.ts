import {
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  ParseUUIDPipe,
  Query,
  ValidationPipe,
} from '@nestjs/common';

import { CurrentUser } from '../../authentication/decorators/current-user.decorator.js';

import type { AuthenticatedPrincipal } from '../../token/types/access-token.types.js';

import { ListSessionsQueryDto } from '../dto/session-management.dto.js';

import type {
  ListSessionsResponseDto,
  LogoutResponseDto,
} from '../dto/session-management.dto.js';

import { SessionManagementService } from '../services/session-management.service.js';

@Controller('sessions')
export class SessionManagementController {
  constructor(
    @Inject(SessionManagementService)
    private readonly sessions: SessionManagementService,
  ) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  listSessions(
    @CurrentUser()
    principal: AuthenticatedPrincipal,

    @Query(
      new ValidationPipe({
        expectedType: ListSessionsQueryDto,

        transform: true,

        whitelist: true,

        forbidNonWhitelisted: true,

        forbidUnknownValues: true,

        validationError: {
          target: false,

          value: false,
        },
      }),
    )
    query: ListSessionsQueryDto,
  ): Promise<ListSessionsResponseDto> {
    return this.sessions.listSessions(principal, query);
  }

  @Delete(':sessionId')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  revokeSession(
    @CurrentUser()
    principal: AuthenticatedPrincipal,

    @Param('sessionId', new ParseUUIDPipe())
    sessionId: string,
  ): Promise<LogoutResponseDto> {
    return this.sessions.revokeSession(principal, sessionId);
  }
}
