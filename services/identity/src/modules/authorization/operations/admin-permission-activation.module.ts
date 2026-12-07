import { Module } from '@nestjs/common';

import { ConfigModule } from '@nestjs/config';

import { DatabaseModule } from '../../database/database.module.js';
import { AdminPermissionActivationService } from './admin-permission-activation.service.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,

      cache: true,

      ignoreEnvFile: true,
    }),

    DatabaseModule,
  ],

  providers: [AdminPermissionActivationService],

  exports: [AdminPermissionActivationService],
})
export class AdminPermissionActivationModule {}
