import { Module } from '@nestjs/common';

import { DatabaseModule } from '../database/database.module.js';

import { SessionModule } from '../session/session.module.js';

import { RefreshTokenRepository } from './repositories/refresh-token.repository.js';

import { RefreshTokenGeneratorService } from './services/refresh-token-generator.service.js';

import { RefreshTokenIssuanceService } from './services/refresh-token-issuance.service.js';

import { RefreshTokenRotationService } from './services/refresh-token-rotation.service.js';

import { RefreshTokenMaintenanceService } from './services/refresh-token-maintenance.service.js';

@Module({
  imports: [DatabaseModule, SessionModule],

  providers: [
    RefreshTokenRepository,

    RefreshTokenGeneratorService,

    RefreshTokenIssuanceService,

    RefreshTokenRotationService,

    RefreshTokenMaintenanceService,
  ],

  exports: [
    RefreshTokenIssuanceService,

    RefreshTokenRotationService,

    RefreshTokenMaintenanceService,
  ],
})
export class RefreshTokenModule {}
