import { Module } from '@nestjs/common';

import { DatabaseModule } from '../database/database.module.js';

import { SessionModule } from './session.module.js';

import { LogoutController } from './controllers/logout.controller.js';

import { SessionManagementController } from './controllers/session-management.controller.js';

import { DeviceManagementController } from './controllers/device-management.controller.js';

import { SessionManagementService } from './services/session-management.service.js';

import { DeviceManagementService } from './services/device-management.service.js';

@Module({
  imports: [DatabaseModule, SessionModule],

  controllers: [
    LogoutController,
    SessionManagementController,
    DeviceManagementController,
  ],

  providers: [SessionManagementService, DeviceManagementService],

  exports: [SessionManagementService, DeviceManagementService],
})
export class SessionManagementModule {}
