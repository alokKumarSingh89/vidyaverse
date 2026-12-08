import { Module } from '@nestjs/common';

import { DatabaseModule } from '../database/database.module.js';

import { SessionModule } from '../session/session.module.js';

import { TokenModule } from '../token/token.module.js';

import { RefreshTokenModule } from '../refresh-token/refresh-token.module.js';

import { PasswordModule } from './password.module.js';

import { dummyPasswordHashProvider } from './providers/dummy-password-hash.provider.js';

import { CredentialVerificationService } from './services/credential-verification.service.js';

import { LoginService } from './services/login.service.js';

import { RefreshService } from './services/refresh.service.js';

@Module({
  imports: [
    DatabaseModule,
    SessionModule,
    TokenModule,
    RefreshTokenModule,
    PasswordModule,
  ],

  providers: [
    dummyPasswordHashProvider,
    CredentialVerificationService,
    LoginService,
    RefreshService,
  ],

  exports: [LoginService, RefreshService, CredentialVerificationService],
})
export class LoginModule {}
