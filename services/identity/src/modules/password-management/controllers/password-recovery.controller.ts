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

import type { Type } from '@nestjs/common';

import { Public } from '../../authentication/decorators/public.decorator.js';

import { RateLimit } from '../../rate-limit/decorators/rate-limit.decorator.js';

import { RateLimitGuard } from '../../rate-limit/guards/rate-limit.guard.js';

import { PASSWORD_RESET_RATE_LIMITS } from '../constants/password-reset-rate-limit.constants.js';

import { ForgotPasswordDto } from '../dto/forgot-password.dto.js';

import { ResetPasswordDto } from '../dto/reset-password.dto.js';

import { ForgotPasswordService } from '../services/forgot-password.service.js';

import { ResetPasswordService } from '../services/reset-password.service.js';

import type {
  ForgotPasswordResult,
  ResetPasswordResult,
} from '../types/password-reset.types.js';

function createDtoPipe(expectedType: Type<unknown>): ValidationPipe {
  return new ValidationPipe({
    expectedType,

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
  });
}

@Controller('auth')
@UseGuards(RateLimitGuard)
export class PasswordRecoveryController {
  constructor(
    @Inject(ForgotPasswordService)
    private readonly forgotPasswordService: ForgotPasswordService,

    @Inject(ResetPasswordService)
    private readonly resetPasswordService: ResetPasswordService,
  ) {}

  @Public()
  @Post('forgot-password')
  @HttpCode(HttpStatus.ACCEPTED)
  @Header('Cache-Control', 'no-store')
  @Header('Pragma', 'no-cache')
  @RateLimit(PASSWORD_RESET_RATE_LIMITS.IP)
  forgotPassword(
    @Body(createDtoPipe(ForgotPasswordDto))
    dto: ForgotPasswordDto,
  ): Promise<ForgotPasswordResult> {
    return this.forgotPasswordService.forgotPassword(dto);
  }

  @Public()
  @Post('reset-password')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  @Header('Pragma', 'no-cache')
  @RateLimit(PASSWORD_RESET_RATE_LIMITS.RESET_IP)
  resetPassword(
    @Body(createDtoPipe(ResetPasswordDto))
    dto: ResetPasswordDto,
  ): Promise<ResetPasswordResult> {
    return this.resetPasswordService.resetPassword(dto);
  }
}
