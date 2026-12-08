import { Body, Controller, Inject, Param, Post } from '@nestjs/common';

import { CURRICULUM_PERMISSION } from '../../authorization/constants/curriculum-permission.constants.js';

import { Authorize } from '../../authorization/decorators/authorize.decorator.js';

import { CurrentPrincipal } from '../../authorization/decorators/current-principal.decorator.js';

import type { AuthenticatedPrincipal } from '../../authorization/types/authenticated-principal.types.js';

import {
  CreateCurriculumDto,
  CreateCurriculumVersionDto,
  CreateCurriculumUnitDto,
  CreateLearningConceptDto,
  CreateLearningObjectiveDto,
  CurriculumAuthoringParamDto,
  ConceptAuthoringParamDto,
} from '../dto/curriculum-authoring.dto.js';

import { CurriculumVersionParamDto } from '../dto/curriculum-version-param.dto.js';

import { CurriculumAuthoringService } from '../services/curriculum-authoring.service.js';

@Controller()
export class CurriculumAuthoringController {
  constructor(
    @Inject(CurriculumAuthoringService)
    private readonly authoring: CurriculumAuthoringService,
  ) {}

  @Post('curricula')
  @Authorize(CURRICULUM_PERMISSION.CREATE)
  createCurriculum(@Body() body: CreateCurriculumDto) {
    return this.authoring.createCurriculum(body);
  }

  @Post('curricula/:curriculumId/versions')
  @Authorize(CURRICULUM_PERMISSION.CREATE)
  createVersion(
    @Param() params: CurriculumAuthoringParamDto,
    @Body() body: CreateCurriculumVersionDto,
    @CurrentPrincipal()
    principal: AuthenticatedPrincipal,
  ) {
    return this.authoring.createVersion(params.curriculumId, body, principal.userId);
  }

  @Post('curriculum-versions/:versionId/units')
  @Authorize(CURRICULUM_PERMISSION.UPDATE)
  createUnit(@Param() params: CurriculumVersionParamDto, @Body() body: CreateCurriculumUnitDto) {
    return this.authoring.createUnit(params.versionId, body);
  }

  @Post('curriculum-versions/:versionId/concepts')
  @Authorize(CURRICULUM_PERMISSION.UPDATE)
  createConcept(
    @Param() params: CurriculumVersionParamDto,
    @Body() body: CreateLearningConceptDto,
  ) {
    return this.authoring.createConcept(params.versionId, body);
  }

  @Post('curriculum-versions/:versionId/concepts/:conceptId/objectives')
  @Authorize(CURRICULUM_PERMISSION.UPDATE)
  createObjective(
    @Param() params: ConceptAuthoringParamDto,
    @Body() body: CreateLearningObjectiveDto,
  ) {
    return this.authoring.createObjective(params.versionId, params.conceptId, body);
  }
}
