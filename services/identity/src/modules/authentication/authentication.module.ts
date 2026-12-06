import { Module } from '@nestjs/common';

import { PassportModule } from '@nestjs/passport';

import { SessionModule } from '../session/session.module.js';

import { TokenModule } from '../token/token.module.js';

import { ACCESS_TOKEN_STRATEGY } from './constants/authentication.constants.js';

import { AccessTokenGuard } from './guards/access-token.guard.js';

import { AuthenticationService } from './services/authentication.service.js';

import { AccessTokenStrategy } from './strategies/access-token.strategy.js';

@Module({
  imports: [
    PassportModule.register({
      defaultStrategy: ACCESS_TOKEN_STRATEGY,

      session: false,
    }),

    TokenModule,

    SessionModule,
  ],

  providers: [AuthenticationService, AccessTokenStrategy, AccessTokenGuard],

  exports: [AuthenticationService, AccessTokenGuard],
})
export class AuthenticationModule {}
