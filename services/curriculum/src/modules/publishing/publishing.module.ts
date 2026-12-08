import { Module } from '@nestjs/common';

import { CurriculumVersionModule } from '../curriculum-version/curriculum-version.module.js';

import { PublicationValidationService } from './services/publication-validation.service.js';

import { CurriculumPublishingService } from './services/curriculum-publishing.service.js';

@Module({
  imports: [CurriculumVersionModule],

  providers: [PublicationValidationService, CurriculumPublishingService],

  exports: [PublicationValidationService, CurriculumPublishingService],
})
export class PublishingModule {}
