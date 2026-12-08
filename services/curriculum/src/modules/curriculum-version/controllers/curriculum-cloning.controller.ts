import { Body, Controller, Inject, Param, Post } from '@nestjs/common';

import { CURRICULUM_PERMISSION } from '../../authorization/constants/curriculum-permission.constants.js';

import { Authorize } from '../../authorization/decorators/authorize.decorator.js';

import { CurrentPrincipal } from '../../authorization/decorators/current-principal.decorator.js';

import type { AuthenticatedPrincipal } from '../../authorization/types/authenticated-principal.types.js';

import { CloneCurriculumVersionDto } from '../dto/clone-curriculum-version.dto.js';

import { CurriculumVersionParamDto } from '../dto/curriculum-version-param.dto.js';

import { CurriculumCloningService } from '../services/curriculum-cloning.service.js';

@Controller('curriculum-versions')
export class CurriculumCloningController {
  constructor(
    @Inject(CurriculumCloningService)
    private readonly cloning: CurriculumCloningService,
  ) {}

  @Post(':versionId/clone')
  @Authorize(CURRICULUM_PERMISSION.CLONE)
  clone(
    @Param() params: CurriculumVersionParamDto,
    @Body() body: CloneCurriculumVersionDto,
    @CurrentPrincipal() principal: AuthenticatedPrincipal,
  ) {
    return this.cloning.clone({
      sourceVersionId: params.versionId,
      actorUserId: principal.userId,

      ...(body.title !== undefined ? { title: body.title } : {}),

      ...(body.changeSummary !== undefined ? { changeSummary: body.changeSummary } : {}),
    });
  }
}
