import { Module } from '@nestjs/common';

import { ConfigModule } from '@nestjs/config';

import { DatabaseModule } from '../database/database.module.js';

import { OutboxModule } from '../outbox/outbox.module.js';

import { RateLimitModule } from '../rate-limit/rate-limit.module.js';

import { AuthController } from './auth.controller.js';

import { PasswordService } from './services/password.service.js';

import { HashConcurrencyService } from './services/hash-concurrency.service.js';

import { RegistrationService } from './services/registration.service.js';

import { VerificationTokenService } from './services/verification-token.service.js';

import { EmailVerificationService } from './services/email-verification.service.js';

import { ResendVerificationService } from './services/resend-verification.service.js';

@Module({
  imports: [ConfigModule, DatabaseModule, OutboxModule, RateLimitModule],

  controllers: [AuthController],

  providers: [
    HashConcurrencyService,

    PasswordService,

    RegistrationService,

    VerificationTokenService,

    EmailVerificationService,

    ResendVerificationService,
  ],

  exports: [PasswordService],
})
export class AuthModule {}
