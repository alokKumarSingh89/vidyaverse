import { EducationSystemController } from './controllers/education-system.controller.js';
import { EducationSystemService } from './services/education-system.service.js';

import { Module } from '@nestjs/common';

import { AuthorizationModule } from '../authorization/authorization.module.js';

import { DatabaseModule } from '../database/database.module.js';

import { AcademicCatalogController } from './controllers/academic-catalog.controller.js';

import { AcademicCatalogQueryService } from './services/academic-catalog-query.service.js';

@Module({
  imports: [DatabaseModule, AuthorizationModule],
  controllers: [AcademicCatalogController, EducationSystemController],
  providers: [AcademicCatalogQueryService, EducationSystemService],
  exports: [AcademicCatalogQueryService],
})
export class AcademicCatalogModule {}
