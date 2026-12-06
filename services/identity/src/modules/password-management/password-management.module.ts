import { Module } from '@nestjs/common';

import { DatabaseModule } from '../database/database.module.js';

import { PasswordModule } from '../auth/password.module.js';

import { RateLimitModule } from '../rate-limit/rate-limit.module.js';

import { PasswordManagementController } from './controllers/password-management.controller.js';

import { ChangePasswordService } from './services/change-password.service.js';

@Module({
  imports: [DatabaseModule, PasswordModule, RateLimitModule],

  controllers: [PasswordManagementController],

  providers: [ChangePasswordService],

  exports: [ChangePasswordService],
})
export class PasswordManagementModule {}
