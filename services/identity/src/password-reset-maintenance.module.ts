import { Module } from '@nestjs/common';

import { ConfigModule } from '@nestjs/config';

import { DatabaseModule } from './modules/database/database.module.js';

import { PasswordResetMaintenanceService } from './modules/password-management/services/password-reset-maintenance.service.js';

import { validateEnvironment } from './config/env.validation.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,

      cache: true,

      ignoreEnvFile: process.env.NODE_ENV === 'production',

      validate: validateEnvironment,
    }),

    DatabaseModule,
  ],

  providers: [PasswordResetMaintenanceService],
})
export class PasswordResetMaintenanceModule {}
