import { Module } from '@nestjs/common';

import { ConfigModule } from '@nestjs/config';

import { SuperAdminProvisioningModule } from '../modules/authorization/super-admin-provisioning.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,

      cache: true,

      ignoreEnvFile: true,
    }),

    SuperAdminProvisioningModule,
  ],
})
export class SuperAdminCliModule {}
