import { Module } from '@nestjs/common';

import { DatabaseModule } from '../database/database.module.js';

import { SessionModule } from '../session/session.module.js';

import { ProfileController } from './controllers/profile.controller.js';

import { ProfileService } from './services/profile.service.js';

@Module({
  imports: [DatabaseModule, SessionModule],

  controllers: [ProfileController],

  providers: [ProfileService],

  exports: [ProfileService],
})
export class ProfileModule {}
