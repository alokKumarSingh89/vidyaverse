import { Module } from '@nestjs/common';

import { DatabaseModule } from '../database/database.module.js';

import { SessionModule } from './session.module.js';

import { LogoutController } from './controllers/logout.controller.js';

import { SessionManagementController } from './controllers/session-management.controller.js';

import { SessionManagementService } from './services/session-management.service.js';

@Module({
  imports: [DatabaseModule, SessionModule],

  controllers: [LogoutController, SessionManagementController],

  providers: [SessionManagementService],

  exports: [SessionManagementService],
})
export class SessionManagementModule {}
