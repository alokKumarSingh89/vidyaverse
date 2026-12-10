import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';

import { RoleCode } from '../../../generated/prisma/enums.js';

import { CurrentUser } from '../../authentication/decorators/current-user.decorator.js';

import { IDENTITY_PERMISSION } from '../../authorization/constants/permission.constants.js';

import type { AuthenticatedPrincipal } from '../../token/types/access-token.types.js';

import { GuardianConsentMutationDto } from '../dto/guardian-consent-mutation.dto.js';

import { ListChildProfilesDto } from '../dto/list-child-profiles.dto.js';

import { GuardianConsentService } from '../services/guardian-consent.service.js';

import { GuardianHistoryService } from '../services/guardian-history.service.js';

import type { GuardianConsentMutationResult } from '../types/guardian-consent.types.js';

import type { GuardianConsentHistoryResult } from '../types/guardian-history.types.js';

// Existing authorization and rate-limit imports are
// copied from the guardian management controller.
import { Roles } from '../../authorization/decorators/roles.decorator.js';

import { Permissions } from '../../authorization/decorators/permissions.decorator.js';

import { AdminRateLimit } from '../../authorization/decorators/admin-rate-limit.decorator.js';

import { AdminRateLimitGuard } from '../../authorization/guards/admin-rate-limit.guard.js';

@Controller('guardian/children')
@Roles(RoleCode.PARENT)
@UseGuards(AdminRateLimitGuard)
export class GuardianConsentController {
  constructor(
    @Inject(GuardianHistoryService)
    private readonly history: GuardianHistoryService,

    @Inject(GuardianConsentService)
    private readonly consent: GuardianConsentService,
  ) {}

  @Get(':childUserId/consents')
  @Permissions(IDENTITY_PERMISSION.GUARDIAN_CONSENT_READ)
  @AdminRateLimit({
    name: 'guardian-consent-history',
    limit: 60,
    windowMs: 60_000,
  })
  @Header('Cache-Control', 'no-store')
  @Header('Pragma', 'no-cache')
  listConsents(
    @CurrentUser() principal: AuthenticatedPrincipal,
    @Param('childUserId', ParseUUIDPipe)
    childUserId: string,
    @Query() query: ListChildProfilesDto,
  ): Promise<GuardianConsentHistoryResult> {
    return this.history.listConsents({
      actor: {
        userId: principal.userId,
        sessionId: principal.sessionId,
      },
      childUserId,
      limit: query.limit,
      offset: query.offset,
    });
  }

  @Post(':childUserId/consents/withdrawals')
  @HttpCode(HttpStatus.OK)
  @Permissions(IDENTITY_PERMISSION.GUARDIAN_CONSENT_WITHDRAW)
  @AdminRateLimit({
    name: 'guardian-consent-withdrawal',
    limit: 5,
    windowMs: 60_000,
  })
  @Header('Cache-Control', 'no-store')
  @Header('Pragma', 'no-cache')
  withdraw(
    @CurrentUser() principal: AuthenticatedPrincipal,
    @Param('childUserId', ParseUUIDPipe)
    childUserId: string,
    @Body() dto: GuardianConsentMutationDto,
  ): Promise<GuardianConsentMutationResult> {
    return this.consent.withdraw({
      actor: {
        userId: principal.userId,
        sessionId: principal.sessionId,
      },
      childUserId,
      policyVersionId: dto.policyVersionId,
    });
  }
}
