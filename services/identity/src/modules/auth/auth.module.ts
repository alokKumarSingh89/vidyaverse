import { Module } from '@nestjs/common';

import { ConfigModule } from '@nestjs/config';

import { DatabaseModule } from '../database/database.module.js';

import { OutboxModule } from '../outbox/outbox.module.js';

import { RateLimitModule } from '../rate-limit/rate-limit.module.js';

import { AuthController } from './auth.controller.js';

import { PasswordModule } from './password.module.js';

import { LoginModule } from './login.module.js';

import { RegistrationService } from './services/registration.service.js';

import { VerificationTokenService } from './services/verification-token.service.js';

import { EmailVerificationService } from './services/email-verification.service.js';

import { ResendVerificationService } from './services/resend-verification.service.js';

@Module({
  imports: [
    ConfigModule,
    DatabaseModule,
    OutboxModule,
    RateLimitModule,
    PasswordModule,
    LoginModule,
  ],

  controllers: [AuthController],

  providers: [
    RegistrationService,
    VerificationTokenService,
    EmailVerificationService,
    ResendVerificationService,
  ],

  exports: [PasswordModule, VerificationTokenService],
})
export class AuthModule {}
