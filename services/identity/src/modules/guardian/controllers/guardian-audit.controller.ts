import {
  Controller,
  Get,
  Header,
  Inject,
  Param,
  ParseUUIDPipe,
  Query,
  UseGuards,
} from '@nestjs/common';

import { RoleCode } from '../../../generated/prisma/enums.js';

import { CurrentUser } from '../../authentication/decorators/current-user.decorator.js';

import { IDENTITY_PERMISSION } from '../../authorization/constants/permission.constants.js';

import type { AuthenticatedPrincipal } from '../../token/types/access-token.types.js';

import { ListChildProfilesDto } from '../dto/list-child-profiles.dto.js';

import { GuardianHistoryService } from '../services/guardian-history.service.js';

// Existing authorization and rate-limit imports are
// copied from the guardian management controller.
import { Roles } from '../../authorization/decorators/roles.decorator.js';

import { Permissions } from '../../authorization/decorators/permissions.decorator.js';

import { AdminRateLimit } from '../../authorization/decorators/admin-rate-limit.decorator.js';

import { AdminRateLimitGuard } from '../../authorization/guards/admin-rate-limit.guard.js';

import type { GuardianAuditHistoryResult } from '../types/guardian-history.types.js';

@Controller('guardian/children')
@Roles(RoleCode.PARENT)
@UseGuards(AdminRateLimitGuard)
export class GuardianAuditController {
  constructor(
    @Inject(GuardianHistoryService)
    private readonly history: GuardianHistoryService,
  ) {}

  @Get(':childUserId/audit')
  @Permissions(IDENTITY_PERMISSION.GUARDIAN_AUDIT_READ)
  @AdminRateLimit({
    name: 'guardian-audit-history',
    limit: 60,
    windowMs: 60_000,
  })
  @Header('Cache-Control', 'no-store')
  @Header('Pragma', 'no-cache')
  listAuditEvents(
    @CurrentUser() principal: AuthenticatedPrincipal,
    @Param('childUserId', ParseUUIDPipe)
    childUserId: string,
    @Query() query: ListChildProfilesDto,
  ): Promise<GuardianAuditHistoryResult> {
    return this.history.listAuditEvents({
      actor: {
        userId: principal.userId,
        sessionId: principal.sessionId,
      },
      childUserId,
      limit: query.limit,
      offset: query.offset,
    });
  }
}
