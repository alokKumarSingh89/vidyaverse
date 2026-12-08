import { Module } from '@nestjs/common';

import { AuthorizationModule } from '../authorization/authorization.module.js';

import { DatabaseModule } from '../database/database.module.js';

import { CurriculumQueryController } from './controllers/curriculum-query.controller.js';

import { CurriculumQueryService } from './services/curriculum-query.service.js';

import { PublicationAuditQueryService } from './services/publication-audit-query.service.js';

@Module({
  imports: [DatabaseModule, AuthorizationModule],

  controllers: [CurriculumQueryController],

  providers: [CurriculumQueryService, PublicationAuditQueryService],

  exports: [CurriculumQueryService, PublicationAuditQueryService],
})
export class CurriculumQueryModule {}
