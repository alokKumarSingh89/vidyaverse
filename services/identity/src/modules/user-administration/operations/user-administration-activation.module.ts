import { Module } from '@nestjs/common';

import { ConfigModule } from '@nestjs/config';

import { DatabaseModule } from '../../database/database.module.js';

import { UserAdministrationActivationService } from './user-administration-activation.service.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      cache: true,
      ignoreEnvFile: true,
    }),

    DatabaseModule,
  ],

  providers: [UserAdministrationActivationService],

  exports: [UserAdministrationActivationService],
})
export class UserAdministrationActivationModule {}
