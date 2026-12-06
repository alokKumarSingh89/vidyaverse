import { Module } from '@nestjs/common';

import { DatabaseModule } from '../database/database.module.js';

import { DeviceService } from './services/device.service.js';

import { SessionService } from './services/session.service.js';

import { SessionRevocationService } from './services/session-revocation.service.js';

@Module({
  imports: [DatabaseModule],

  providers: [DeviceService, SessionService, SessionRevocationService],

  exports: [DeviceService, SessionService, SessionRevocationService],
})
export class SessionModule {}
