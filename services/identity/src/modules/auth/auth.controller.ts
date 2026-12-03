import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Inject,
  NotFoundException,
  Post,
  ValidationPipe,
} from '@nestjs/common';

import { ConfigService } from '@nestjs/config';

import { RegisterDto } from './dto/register.dto.js';

import type { RegistrationResponseDto } from './dto/registration-response.dto.js';

import { VerifyEmailDto } from './dto/verify-email.dto.js';

import { RegistrationService } from './services/registration.service.js';

import { EmailVerificationService } from './services/email-verification.service.js';

import type { EmailVerificationResponse } from './services/email-verification.service.js';

@Controller('auth')
export class AuthController {
  constructor(
    @Inject(RegistrationService)
    private readonly registration: RegistrationService,

    @Inject(EmailVerificationService)
    private readonly verification: EmailVerificationService,

    @Inject(ConfigService)
    private readonly config: ConfigService,
  ) {}

  private assertEnabled(): void {
    if (!this.config.getOrThrow<boolean>('REGISTRATION_ENABLED')) {
      throw new NotFoundException();
    }
  }

  @Post('register')
  @HttpCode(HttpStatus.ACCEPTED)
  register(
    @Body(
      new ValidationPipe({
        expectedType: RegisterDto,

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
    dto: RegisterDto,
  ): Promise<RegistrationResponseDto> {
    this.assertEnabled();

    return this.registration.register(dto);
  }

  @Post('verify-email')
  @HttpCode(HttpStatus.OK)
  verifyEmail(
    @Body(
      new ValidationPipe({
        expectedType: VerifyEmailDto,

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
    dto: VerifyEmailDto,
  ): Promise<EmailVerificationResponse> {
    this.assertEnabled();

    return this.verification.verify(dto.token);
  }
}
