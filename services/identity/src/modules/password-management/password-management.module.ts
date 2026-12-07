import { Module } from '@nestjs/common';

import { DatabaseModule } from '../database/database.module.js';

import { PasswordModule } from '../auth/password.module.js';

import { RateLimitModule } from '../rate-limit/rate-limit.module.js';

import { OutboxModule } from '../outbox/outbox.module.js';

import { PasswordManagementController } from './controllers/password-management.controller.js';

import { PasswordRecoveryController } from './controllers/password-recovery.controller.js';

import { ChangePasswordService } from './services/change-password.service.js';

import { PasswordResetTokenService } from './services/password-reset-token.service.js';

import { ForgotPasswordService } from './services/forgot-password.service.js';

import { ResetPasswordService } from './services/reset-password.service.js';

@Module({
  imports: [DatabaseModule, PasswordModule, RateLimitModule, OutboxModule],

  controllers: [PasswordManagementController, PasswordRecoveryController],

  providers: [
    ChangePasswordService,
    PasswordResetTokenService,
    ForgotPasswordService,
    ResetPasswordService,
  ],

  exports: [
    ChangePasswordService,
    PasswordResetTokenService,
    ForgotPasswordService,
    ResetPasswordService,
  ],
})
export class PasswordManagementModule {}
