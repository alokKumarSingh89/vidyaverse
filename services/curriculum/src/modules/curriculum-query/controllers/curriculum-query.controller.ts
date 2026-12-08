import { Controller, Get, Header, Inject, Param, Query } from '@nestjs/common';

import { CURRICULUM_PERMISSION } from '../../authorization/constants/curriculum-permission.constants.js';

import { Authorize } from '../../authorization/decorators/authorize.decorator.js';

import { CurriculumVersionParamDto } from '../../curriculum-version/dto/curriculum-version-param.dto.js';

import { LearningConceptParamDto } from '../../curriculum-version/dto/learning-concept-param.dto.js';

import {
  ConceptListQueryDto,
  CurriculumIdParamDto,
  CurriculumListQueryDto,
  CurriculumVersionListQueryDto,
} from '../dto/curriculum-query.dto.js';

import { PaginationQueryDto } from '../dto/pagination-query.dto.js';

import { CurriculumQueryService } from '../services/curriculum-query.service.js';

import { PublicationAuditQueryService } from '../services/publication-audit-query.service.js';

@Controller()
export class CurriculumQueryController {
  constructor(
    @Inject(CurriculumQueryService)
    private readonly curriculum: CurriculumQueryService,

    @Inject(PublicationAuditQueryService)
    private readonly audit: PublicationAuditQueryService,
  ) {}

  @Get('curricula')
  @Header('Cache-Control', 'no-store')
  @Authorize(CURRICULUM_PERMISSION.READ)
  listCurricula(@Query() query: CurriculumListQueryDto) {
    return this.curriculum.listCurricula(query);
  }

  @Get('curricula/:curriculumId/versions')
  @Header('Cache-Control', 'no-store')
  @Authorize(CURRICULUM_PERMISSION.READ)
  listVersions(
    @Param() params: CurriculumIdParamDto,
    @Query() query: CurriculumVersionListQueryDto,
  ) {
    return this.curriculum.listVersions(params.curriculumId, query);
  }

  @Get('curriculum-versions/:versionId')
  @Header('Cache-Control', 'no-store')
  @Authorize(CURRICULUM_PERMISSION.READ)
  getVersion(@Param() params: CurriculumVersionParamDto) {
    return this.curriculum.getVersion(params.versionId);
  }

  @Get('curriculum-versions/:versionId/units')
  @Header('Cache-Control', 'no-store')
  @Authorize(CURRICULUM_PERMISSION.READ)
  listUnits(@Param() params: CurriculumVersionParamDto, @Query() query: PaginationQueryDto) {
    return this.curriculum.listUnits(params.versionId, query);
  }

  @Get('curriculum-versions/:versionId/concepts')
  @Header('Cache-Control', 'no-store')
  @Authorize(CURRICULUM_PERMISSION.READ)
  listConcepts(@Param() params: CurriculumVersionParamDto, @Query() query: ConceptListQueryDto) {
    return this.curriculum.listConcepts(params.versionId, query);
  }

  @Get('curriculum-versions/:versionId/concepts/:conceptId')
  @Header('Cache-Control', 'no-store')
  @Authorize(CURRICULUM_PERMISSION.READ)
  getConcept(@Param() params: LearningConceptParamDto) {
    return this.curriculum.getConcept(params.versionId, params.conceptId);
  }

  @Get('curriculum-versions/:versionId/publication/audit')
  @Header('Cache-Control', 'no-store')
  @Authorize(CURRICULUM_PERMISSION.AUDIT_READ)
  listPublicationAudit(
    @Param() params: CurriculumVersionParamDto,
    @Query() query: PaginationQueryDto,
  ) {
    return this.audit.list(params.versionId, query);
  }
}
