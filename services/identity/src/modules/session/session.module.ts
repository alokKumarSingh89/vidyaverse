import { Module } from '@nestjs/common';

import { DatabaseModule } from '../database/database.module.js';

import { DeviceService } from './services/device.service.js';

import { SessionService } from './services/session.service.js';

import { SessionRevocationService } from './services/session-revocation.service.js';

import { SessionRenewalService } from './services/session-renewal.service.js';

import { SessionExpirationService } from './services/session-expiration.service.js';

@Module({
  imports: [DatabaseModule],

  providers: [
    DeviceService,
    SessionService,
    SessionRevocationService,
    SessionRenewalService,
    SessionExpirationService,
  ],

  exports: [
    DeviceService,
    SessionService,
    SessionRevocationService,
    SessionRenewalService,
    SessionExpirationService,
  ],
})
export class SessionModule {}
