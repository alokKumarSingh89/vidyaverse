import { GuardianModule } from './modules/guardian/guardian.module.js';
import { StepUpModule } from './modules/step-up/step-up.module.js';

import { UserAdministrationModule } from './modules/user-administration/user-administration.module.js';
import { Module } from '@nestjs/common';

import { ConfigModule } from '@nestjs/config';

import { validateEnvironment } from './config/env.validation.js';

import { DatabaseModule } from './modules/database/database.module.js';

import { HealthModule } from './modules/health/health.module.js';

import { AuthModule } from './modules/auth/auth.module.js';

import { SessionModule } from './modules/session/session.module.js';

import { GlobalAuthenticationModule } from './modules/authentication/global-authentication.module.js';

import { ProfileModule } from './modules/profile/profile.module.js';

import { SessionManagementModule } from './modules/session/session-management.module.js';

import { PasswordManagementModule } from './modules/password-management/password-management.module.js';

@Module({
  imports: [
    GuardianModule,
    UserAdministrationModule,
    ConfigModule.forRoot({
      isGlobal: true,

      cache: true,

      validate: validateEnvironment,
    }),

    DatabaseModule,

    HealthModule,

    AuthModule,

    SessionModule,

    GlobalAuthenticationModule,

    ProfileModule,

    SessionManagementModule,

    PasswordManagementModule,

    StepUpModule,
  ],
})
export class AppModule {}
