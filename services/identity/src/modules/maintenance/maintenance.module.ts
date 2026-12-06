import { Module } from '@nestjs/common';

import { ConfigModule } from '@nestjs/config';

import { SessionModule } from '../session/session.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      cache: true,
      ignoreEnvFile: process.env.NODE_ENV === 'production',
    }),

    SessionModule,
  ],
})
export class MaintenanceModule {}
