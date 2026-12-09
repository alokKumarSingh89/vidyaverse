import { Module } from '@nestjs/common';

import { AuthorizationModule } from '../authorization/authorization.module.js';

import { DatabaseModule } from '../database/database.module.js';

import { AcademicCatalogController } from './controllers/academic-catalog.controller.js';

import { AcademicCatalogQueryService } from './services/academic-catalog-query.service.js';

@Module({
  imports: [DatabaseModule, AuthorizationModule],
  controllers: [AcademicCatalogController],
  providers: [AcademicCatalogQueryService],
  exports: [AcademicCatalogQueryService],
})
export class AcademicCatalogModule {}
