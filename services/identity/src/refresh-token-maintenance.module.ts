import { Module } from '@nestjs/common';

import { ConfigModule } from '@nestjs/config';

import { RefreshTokenModule } from './modules/refresh-token/refresh-token.module.js';

import { validateEnvironment } from './config/env.validation.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,

      cache: true,

      ignoreEnvFile: process.env.NODE_ENV === 'production',

      validate: validateEnvironment,
    }),

    RefreshTokenModule,
  ],
})
export class RefreshTokenMaintenanceModule {}
