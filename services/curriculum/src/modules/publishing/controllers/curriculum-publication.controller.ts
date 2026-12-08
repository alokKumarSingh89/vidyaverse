import { Body, Controller, HttpCode, HttpStatus, Inject, Param, Post } from '@nestjs/common';

import { CURRICULUM_PERMISSION } from '../../authorization/constants/curriculum-permission.constants.js';

import { Authorize } from '../../authorization/decorators/authorize.decorator.js';

import { CurrentPrincipal } from '../../authorization/decorators/current-principal.decorator.js';

import type { AuthenticatedPrincipal } from '../../authorization/types/authenticated-principal.types.js';

import { CurriculumVersionParamDto } from '../../curriculum-version/dto/curriculum-version-param.dto.js';

import { EmptyPublicationBodyPipe } from '../pipes/empty-publication-body.pipe.js';

import { CurriculumPublishingService } from '../services/curriculum-publishing.service.js';

@Controller('curriculum-versions/:versionId/publication')
export class CurriculumPublicationController {
  constructor(
    @Inject(CurriculumPublishingService)
    private readonly publishing: CurriculumPublishingService,
  ) {}

  @Post('submit-for-review')
  @HttpCode(HttpStatus.OK)
  @Authorize(CURRICULUM_PERMISSION.SUBMIT_FOR_REVIEW)
  submitForReview(
    @Param() params: CurriculumVersionParamDto,
    @CurrentPrincipal() principal: AuthenticatedPrincipal,
    @Body(EmptyPublicationBodyPipe) _body: unknown,
  ) {
    return this.publishing.submitForReview({
      versionId: params.versionId,
      actorUserId: principal.userId,
    });
  }

  @Post('approve')
  @HttpCode(HttpStatus.OK)
  @Authorize(CURRICULUM_PERMISSION.APPROVE)
  approve(
    @Param() params: CurriculumVersionParamDto,
    @CurrentPrincipal() principal: AuthenticatedPrincipal,
    @Body(EmptyPublicationBodyPipe) _body: unknown,
  ) {
    return this.publishing.approve({
      versionId: params.versionId,
      actorUserId: principal.userId,
    });
  }

  @Post('request-changes')
  @HttpCode(HttpStatus.OK)
  @Authorize(CURRICULUM_PERMISSION.REQUEST_CHANGES)
  requestChanges(
    @Param() params: CurriculumVersionParamDto,
    @CurrentPrincipal() principal: AuthenticatedPrincipal,
    @Body(EmptyPublicationBodyPipe) _body: unknown,
  ) {
    return this.publishing.requestChanges({
      versionId: params.versionId,
      actorUserId: principal.userId,
    });
  }

  @Post('reopen-draft')
  @HttpCode(HttpStatus.OK)
  @Authorize(CURRICULUM_PERMISSION.REOPEN_DRAFT)
  reopenDraft(
    @Param() params: CurriculumVersionParamDto,
    @CurrentPrincipal() principal: AuthenticatedPrincipal,
    @Body(EmptyPublicationBodyPipe) _body: unknown,
  ) {
    return this.publishing.reopenDraft({
      versionId: params.versionId,
      actorUserId: principal.userId,
    });
  }

  @Post('publish')
  @HttpCode(HttpStatus.OK)
  @Authorize(CURRICULUM_PERMISSION.PUBLISH)
  publish(
    @Param() params: CurriculumVersionParamDto,
    @CurrentPrincipal() principal: AuthenticatedPrincipal,
    @Body(EmptyPublicationBodyPipe) _body: unknown,
  ) {
    return this.publishing.publish({
      versionId: params.versionId,
      actorUserId: principal.userId,
    });
  }

  @Post('archive')
  @HttpCode(HttpStatus.OK)
  @Authorize(CURRICULUM_PERMISSION.ARCHIVE)
  archive(
    @Param() params: CurriculumVersionParamDto,
    @CurrentPrincipal() principal: AuthenticatedPrincipal,
    @Body(EmptyPublicationBodyPipe) _body: unknown,
  ) {
    return this.publishing.archive({
      versionId: params.versionId,
      actorUserId: principal.userId,
    });
  }
}
