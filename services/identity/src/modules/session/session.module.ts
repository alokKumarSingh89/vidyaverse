import { Module } from '@nestjs/common';

import { DatabaseModule } from '../database/database.module.js';

import { DeviceService } from './services/device.service.js';

@Module({
  imports: [DatabaseModule],

  providers: [DeviceService],

  exports: [DeviceService],
})
export class SessionModule {}
