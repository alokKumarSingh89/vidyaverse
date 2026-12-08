import { Body, Controller, Inject, Param, Post } from '@nestjs/common';

import { CURRICULUM_PERMISSION } from '../../authorization/constants/curriculum-permission.constants.js';

import { Authorize } from '../../authorization/decorators/authorize.decorator.js';

import { AddConceptPrerequisiteDto } from '../dto/add-concept-prerequisite.dto.js';

import { LearningConceptParamDto } from '../dto/learning-concept-param.dto.js';

import { ConceptPrerequisiteService } from '../services/concept-prerequisite.service.js';

@Controller('curriculum-versions')
export class ConceptPrerequisiteController {
  constructor(
    @Inject(ConceptPrerequisiteService)
    private readonly prerequisites: ConceptPrerequisiteService,
  ) {}

  @Post(':versionId/concepts/:conceptId/prerequisites')
  @Authorize(CURRICULUM_PERMISSION.UPDATE)
  addPrerequisite(
    @Param() params: LearningConceptParamDto,
    @Body() body: AddConceptPrerequisiteDto,
  ) {
    return this.prerequisites.add({
      versionId: params.versionId,
      conceptId: params.conceptId,
      prerequisiteConceptId: body.prerequisiteConceptId,
    });
  }
}
