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

import { Public } from '../../authentication/decorators/public.decorator.js';

import { RateLimit } from '../../rate-limit/decorators/rate-limit.decorator.js';

import { RateLimitGuard } from '../../rate-limit/guards/rate-limit.guard.js';

import { PASSWORD_RESET_RATE_LIMITS } from '../constants/password-reset-rate-limit.constants.js';

import { ForgotPasswordDto } from '../dto/forgot-password.dto.js';

import { ForgotPasswordService } from '../services/forgot-password.service.js';

import type { ForgotPasswordResult } from '../types/password-reset.types.js';

@Controller('auth')
@UseGuards(RateLimitGuard)
export class PasswordRecoveryController {
  constructor(
    @Inject(ForgotPasswordService)
    private readonly forgotPasswordService: ForgotPasswordService,
  ) {}

  @Public()
  @Post('forgot-password')
  @HttpCode(HttpStatus.ACCEPTED)
  @Header('Cache-Control', 'no-store')
  @Header('Pragma', 'no-cache')
  @RateLimit(PASSWORD_RESET_RATE_LIMITS.IP)
  forgotPassword(
    @Body(
      new ValidationPipe({
        expectedType: ForgotPasswordDto,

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
    dto: ForgotPasswordDto,
  ): Promise<ForgotPasswordResult> {
    return this.forgotPasswordService.forgotPassword(dto);
  }
}
