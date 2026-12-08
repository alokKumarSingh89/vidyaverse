import { CurriculumPublicationController } from './controllers/curriculum-publication.controller.js';
import { EmptyPublicationBodyPipe } from './pipes/empty-publication-body.pipe.js';
import { AuthorizationModule } from '../authorization/authorization.module.js';

import { Module } from '@nestjs/common';

import { CurriculumVersionModule } from '../curriculum-version/curriculum-version.module.js';

import { PublicationValidationService } from './services/publication-validation.service.js';

import { CurriculumPublishingService } from './services/curriculum-publishing.service.js';

import { PublicationAuditRepository } from './repositories/publication-audit.repository.js';

import { PublicationAuditService } from './services/publication-audit.service.js';

@Module({
  controllers: [CurriculumPublicationController],
  imports: [AuthorizationModule, CurriculumVersionModule],

  providers: [
    EmptyPublicationBodyPipe,
    PublicationValidationService,
    CurriculumPublishingService,
    PublicationAuditRepository,
    PublicationAuditService,
  ],

  exports: [PublicationValidationService, CurriculumPublishingService],
})
export class PublishingModule {}
