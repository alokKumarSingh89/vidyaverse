import { AcademicTermController } from './controllers/academic-term.controller.js';
import { AcademicTermService } from './services/academic-term.service.js';
import { AcademicLevelController } from './controllers/academic-level.controller.js';
import { AcademicLevelService } from './services/academic-level.service.js';
import { AcademicProgramController } from './controllers/academic-program.controller.js';
import { AcademicProgramService } from './services/academic-program.service.js';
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
    AcademicTermController,
    AcademicLevelController,
    AcademicProgramController,
    AcademicCatalogController,
    EducationSystemController,
    EducationStageController,
    AcademicAuthorityController,
  ],
  providers: [
    AcademicTermService,
    AcademicLevelService,
    AcademicProgramService,
    AcademicCatalogQueryService,
    EducationSystemService,
    EducationStageService,
    AcademicAuthorityService,
  ],
  exports: [AcademicCatalogQueryService],
})
export class AcademicCatalogModule {}
