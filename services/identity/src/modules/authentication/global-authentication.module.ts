import { Module } from '@nestjs/common';

import { APP_GUARD } from '@nestjs/core';

import { AuthenticationModule } from './authentication.module.js';

import { AuthorizationModule } from '../authorization/authorization.module.js';

import { AccessTokenGuard } from './guards/access-token.guard.js';

import { AuthorizationGuard } from '../authorization/guards/authorization.guard.js';

@Module({
  imports: [AuthenticationModule, AuthorizationModule],

  providers: [
    {
      provide: APP_GUARD,

      useExisting: AccessTokenGuard,
    },

    {
      provide: APP_GUARD,

      useExisting: AuthorizationGuard,
    },
  ],

  exports: [AuthenticationModule, AuthorizationModule],
})
export class GlobalAuthenticationModule {}
