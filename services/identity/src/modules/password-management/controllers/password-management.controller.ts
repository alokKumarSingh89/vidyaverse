import {
  Body,
  Controller,
  Header,
  HttpCode,
  HttpStatus,
  Inject,
  Post,
  UseGuards,
  ValidationPipe,
} from '@nestjs/common';

import { CurrentUser } from '../../authentication/decorators/current-user.decorator.js';

import { RateLimit } from '../../rate-limit/decorators/rate-limit.decorator.js';

import { RateLimitGuard } from '../../rate-limit/guards/rate-limit.guard.js';

import type { AuthenticatedPrincipal } from '../../token/types/access-token.types.js';

import { ChangePasswordDto } from '../dto/change-password.dto.js';

import { ChangePasswordService } from '../services/change-password.service.js';

import type { ChangePasswordResult } from '../types/password-management.types.js';

@Controller('auth')
@UseGuards(RateLimitGuard)
export class PasswordManagementController {
  constructor(
    @Inject(ChangePasswordService)
    private readonly changePasswordService: ChangePasswordService,
  ) {}

  @Post('change-password')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  @Header('Pragma', 'no-cache')
  @RateLimit({
    name: 'change-password',

    limit: 5,

    windowMs: 15 * 60_000,
  })
  changePassword(
    @CurrentUser()
    principal: AuthenticatedPrincipal,

    @Body(
      new ValidationPipe({
        expectedType: ChangePasswordDto,

        transform: true,

        whitelist: true,

        forbidNonWhitelisted: true,

        forbidUnknownValues: true,

        transformOptions: {
          enableImplicitConversion: false,
        },

        validationError: {
          target: false,

          value: false,
        },
      }),
    )
    dto: ChangePasswordDto,
  ): Promise<ChangePasswordResult> {
    return this.changePasswordService.changePassword(
      principal,

      dto,
    );
  }
}
