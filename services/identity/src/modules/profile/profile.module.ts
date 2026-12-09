import { Module } from '@nestjs/common';

import { DatabaseModule } from '../database/database.module.js';

import { SessionModule } from '../session/session.module.js';

import { AuthorizationModule } from '../authorization/authorization.module.js';

import { ProfileController } from './controllers/profile.controller.js';

import { ProfileService } from './services/profile.service.js';

import { SelfProfileUpdateService } from './services/self-profile-update.service.js';

@Module({
  imports: [DatabaseModule, SessionModule, AuthorizationModule],

  controllers: [ProfileController],

  providers: [ProfileService, SelfProfileUpdateService],

  exports: [ProfileService],
})
export class ProfileModule {}
