import { Body, Controller, Inject, Param, Patch } from '@nestjs/common';

import { CURRICULUM_PERMISSION } from '../../authorization/constants/curriculum-permission.constants.js';

import { Authorize } from '../../authorization/decorators/authorize.decorator.js';

import { CurriculumUnitParamDto } from '../dto/curriculum-unit-param.dto.js';

import { MoveCurriculumUnitDto } from '../dto/move-curriculum-unit.dto.js';

import { CurriculumHierarchyService } from '../services/curriculum-hierarchy.service.js';

@Controller('curriculum-versions')
export class CurriculumHierarchyController {
  constructor(
    @Inject(CurriculumHierarchyService)
    private readonly hierarchy: CurriculumHierarchyService,
  ) {}

  @Patch(':versionId/units/:unitId/parent')
  @Authorize(CURRICULUM_PERMISSION.UPDATE)
  moveUnit(@Param() params: CurriculumUnitParamDto, @Body() body: MoveCurriculumUnitDto) {
    return this.hierarchy.moveUnit({
      versionId: params.versionId,
      unitId: params.unitId,
      parentUnitId: body.parentUnitId,
    });
  }
}
