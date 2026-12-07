import { Module } from '@nestjs/common';

import { DatabaseModule } from '../database/database.module.js';

import { AuthorizationController } from './controllers/authorization.controller.js';

import { AuthorizationService } from './services/authorization.service.js';

import { AuthorizationGuard } from './guards/authorization.guard.js';

@Module({
  imports: [DatabaseModule],

  controllers: [AuthorizationController],

  providers: [AuthorizationService, AuthorizationGuard],

  exports: [AuthorizationService, AuthorizationGuard],
})
export class AuthorizationModule {}
