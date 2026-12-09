import { Controller, Get, Header, Inject, Query } from '@nestjs/common';

import { CURRICULUM_PERMISSION } from '../../authorization/constants/curriculum-permission.constants.js';

import { Authorize } from '../../authorization/decorators/authorize.decorator.js';

import { ProgramCourseQueryDto } from '../dto/program-course-query.dto.js';

import { AcademicCatalogQueryService } from '../services/academic-catalog-query.service.js';

@Controller('academic-catalog')
export class AcademicCatalogController {
  constructor(
    @Inject(AcademicCatalogQueryService)
    private readonly catalog: AcademicCatalogQueryService,
  ) {}

  @Get('program-courses')
  @Header('Cache-Control', 'no-store')
  @Authorize(CURRICULUM_PERMISSION.READ)
  listProgramCourses(@Query() query: ProgramCourseQueryDto) {
    return this.catalog.listProgramCourses(query);
  }
}
