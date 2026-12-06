import { Module } from '@nestjs/common';

import { DatabaseModule } from '../database/database.module.js';

import { SessionModule } from '../session/session.module.js';

import { RefreshTokenGeneratorService } from './services/refresh-token-generator.service.js';

@Module({
  imports: [DatabaseModule, SessionModule],

  providers: [RefreshTokenGeneratorService],

  exports: [RefreshTokenGeneratorService],
})
export class RefreshTokenModule {}
