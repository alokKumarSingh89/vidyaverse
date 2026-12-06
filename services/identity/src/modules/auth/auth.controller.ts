import {
  Body,
  Controller,
  Header,
  HttpCode,
  HttpStatus,
  Inject,
  NotFoundException,
  Post,
  UseGuards,
  ValidationPipe,
} from '@nestjs/common';

import type { Type } from '@nestjs/common';

import { ConfigService } from '@nestjs/config';

import { Public } from '../authentication/decorators/public.decorator.js';

import { RATE_LIMIT_POLICIES } from '../rate-limit/constants/rate-limit.constants.js';

import { RateLimit } from '../rate-limit/decorators/rate-limit.decorator.js';

import { RateLimitGuard } from '../rate-limit/guards/rate-limit.guard.js';

import { RegisterDto } from './dto/register.dto.js';

import { VerifyEmailDto } from './dto/verify-email.dto.js';

import { ResendVerificationDto } from './dto/resend-verification.dto.js';

import { LoginDto } from './dto/login.dto.js';

import { RefreshDto } from './dto/refresh.dto.js';

import { RegistrationService } from './services/registration.service.js';

import { EmailVerificationService } from './services/email-verification.service.js';

import { ResendVerificationService } from './services/resend-verification.service.js';

import { LoginService } from './services/login.service.js';

import { RefreshService } from './services/refresh.service.js';

import type { RegistrationResponseDto } from './dto/registration-response.dto.js';

import type { EmailVerificationResponse } from './services/email-verification.service.js';

import type { ResendVerificationResponse } from './constants/email-verification.constants.js';

import type { LoginResult } from './types/login.types.js';

import type { RefreshResult } from './types/refresh.types.js';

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
export class AuthController {
  constructor(
    @Inject(RegistrationService)
    private readonly registration: RegistrationService,

    @Inject(EmailVerificationService)
    private readonly verification: EmailVerificationService,

    @Inject(ResendVerificationService)
    private readonly resendService: ResendVerificationService,

    @Inject(ConfigService)
    private readonly config: ConfigService,

    @Inject(LoginService)
    private readonly loginService: LoginService,

    @Inject(RefreshService)
    private readonly refreshService: RefreshService,
  ) {}

  private assertEnabled(): void {
    if (!this.config.getOrThrow<boolean>('REGISTRATION_ENABLED')) {
      throw new NotFoundException();
    }
  }

  @Public()
  @Post('register')
  @HttpCode(HttpStatus.ACCEPTED)
  @RateLimit(RATE_LIMIT_POLICIES.REGISTRATION)
  register(
    @Body(createDtoPipe(RegisterDto))
    dto: RegisterDto,
  ): Promise<RegistrationResponseDto> {
    this.assertEnabled();

    return this.registration.register(dto);
  }

  @Public()
  @Post('verify-email')
  @HttpCode(HttpStatus.OK)
  @RateLimit(RATE_LIMIT_POLICIES.VERIFY_EMAIL)
  verifyEmail(
    @Body(createDtoPipe(VerifyEmailDto))
    dto: VerifyEmailDto,
  ): Promise<EmailVerificationResponse> {
    this.assertEnabled();

    return this.verification.verify(dto);
  }

  @Public()
  @Post('resend-verification')
  @HttpCode(HttpStatus.ACCEPTED)
  @RateLimit(RATE_LIMIT_POLICIES.RESEND_VERIFICATION)
  resendVerification(
    @Body(createDtoPipe(ResendVerificationDto))
    dto: ResendVerificationDto,
  ): Promise<ResendVerificationResponse> {
    this.assertEnabled();

    return this.resendService.resend(dto);
  }

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  @Header('Pragma', 'no-cache')
  @RateLimit(RATE_LIMIT_POLICIES.LOGIN)
  login(
    @Body(createDtoPipe(LoginDto))
    dto: LoginDto,
  ): Promise<LoginResult> {
    return this.loginService.login(dto);
  }

  @Public()
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  @Header('Pragma', 'no-cache')
  @RateLimit(RATE_LIMIT_POLICIES.REFRESH_TOKEN)
  refresh(
    @Body(createDtoPipe(RefreshDto))
    dto: RefreshDto,
  ): Promise<RefreshResult> {
    return this.refreshService.refresh(dto);
  }
}
