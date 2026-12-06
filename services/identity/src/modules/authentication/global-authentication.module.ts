import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';

import { AuthenticationModule } from './authentication.module.js';

import { AccessTokenGuard } from './guards/access-token.guard.js';

@Module({
  imports: [AuthenticationModule],

  providers: [
    {
      provide: APP_GUARD,
      useExisting: AccessTokenGuard,
    },
  ],

  exports: [AuthenticationModule],
})
export class GlobalAuthenticationModule {}
