import { Module } from '@nestjs/common';

import { ConfigModule, ConfigService } from '@nestjs/config';

import { IDENTITY_AUTHENTICATION_OPTIONS } from './types/access-token.types.js';

import { readAuthenticationOptions } from './utils/authentication-options.util.js';

import { AccessTokenVerificationService } from './services/access-token-verification.service.js';

import { IdentityClientService } from './services/identity-client.service.js';

import { AuthenticationService } from './services/authentication.service.js';

import { CurriculumAuthenticationGuard } from './guards/curriculum-authentication.guard.js';

@Module({
  imports: [ConfigModule],

  providers: [
    {
      provide: IDENTITY_AUTHENTICATION_OPTIONS,

      inject: [ConfigService],

      useFactory: readAuthenticationOptions,
    },

    AccessTokenVerificationService,

    IdentityClientService,

    AuthenticationService,

    CurriculumAuthenticationGuard,
  ],

  exports: [AuthenticationService, CurriculumAuthenticationGuard],
})
export class AuthenticationModule {}
