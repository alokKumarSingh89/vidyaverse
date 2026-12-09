import { EducationStageController } from './controllers/education-stage.controller.js';
import { EducationStageService } from './services/education-stage.service.js';
import { AcademicAuthorityController } from './controllers/academic-authority.controller.js';
import { AcademicAuthorityService } from './services/academic-authority.service.js';

import { EducationSystemController } from './controllers/education-system.controller.js';
import { EducationSystemService } from './services/education-system.service.js';

import { Module } from '@nestjs/common';

import { AuthorizationModule } from '../authorization/authorization.module.js';

import { DatabaseModule } from '../database/database.module.js';

import { AcademicCatalogController } from './controllers/academic-catalog.controller.js';

import { AcademicCatalogQueryService } from './services/academic-catalog-query.service.js';

@Module({
  imports: [DatabaseModule, AuthorizationModule],
  controllers: [
    AcademicCatalogController,
    EducationSystemController,
    EducationStageController,
    AcademicAuthorityController,
  ],
  providers: [
    AcademicCatalogQueryService,
    EducationSystemService,
    EducationStageService,
    AcademicAuthorityService,
  ],
  exports: [AcademicCatalogQueryService],
})
export class AcademicCatalogModule {}
