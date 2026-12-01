import { Module } from '@nestjs/common';

import { DatabaseModule } from '../database/database.module.js';

import { AuthController } from './auth.controller.js';

import { PasswordService } from './services/password.service.js';

import { RegistrationService } from './services/registration.service.js';

@Module({
  imports: [DatabaseModule],

  controllers: [AuthController],

  providers: [PasswordService, RegistrationService],

  exports: [PasswordService],
})
export class AuthModule {}
