import { Module } from '@nestjs/common';

import { DatabaseModule } from '../database/database.module.js';

import { DeviceService } from './services/device.service.js';

import { SessionService } from './services/session.service.js';

@Module({
  imports: [DatabaseModule],

  providers: [DeviceService, SessionService],

  exports: [DeviceService, SessionService],
})
export class SessionModule {}
