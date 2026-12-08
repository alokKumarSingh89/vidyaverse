import {
  CreateRolePermissionChallengeDto,
} from '../dto/create-role-permission-challenge.dto.js';

import {
  createRolePermissionDigest,
} from '../../authorization/utils/role-permission-digest.util.js';

import { ForbiddenException } from '@nestjs/common';

import {
  Body,
  Controller,
  Header,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
  ValidationPipe,
} from '@nestjs/common';

import { RoleCode, StepUpOperation } from '../../../generated/prisma/enums.js';

import { CurrentUser } from '../../authentication/decorators/current-user.decorator.js';

import type { AuthenticatedPrincipal } from '../../token/types/access-token.types.js';

import { Roles } from '../../authorization/decorators/roles.decorator.js';

import { AdminRateLimit } from '../../authorization/decorators/admin-rate-limit.decorator.js';

import { AdminRateLimitGuard } from '../../authorization/guards/admin-rate-limit.guard.js';

import { ADMIN_RATE_LIMIT_POLICY } from '../../authorization/constants/admin-rate-limit.constants.js';

import { CreateStepUpChallengeDto } from '../dto/create-step-up-challenge.dto.js';

import { VerifyStepUpChallengeDto } from '../dto/verify-step-up-challenge.dto.js';

import { StepUpChallengeService } from '../services/step-up-challenge.service.js';

import { StepUpVerificationService } from '../services/step-up-verification.service.js';

const validation = new ValidationPipe({
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
});

@Controller('admin/step-up')
@Roles(RoleCode.ADMIN, RoleCode.SUPER_ADMIN)
@UseGuards(AdminRateLimitGuard)
export class AdminStepUpController {
  constructor(
    @Inject(StepUpChallengeService)
    private readonly challenges: StepUpChallengeService,

    @Inject(StepUpVerificationService)
    private readonly verification: StepUpVerificationService,
  ) {}

  @Post('challenges')
  @HttpCode(HttpStatus.CREATED)
  @Header('Cache-Control', 'no-store')
  @Header('Pragma', 'no-cache')
  @AdminRateLimit(ADMIN_RATE_LIMIT_POLICY.STEP_UP_CREATE)
  async create(
    @CurrentUser()
    principal: AuthenticatedPrincipal,

    @Body(validation)
    body: CreateStepUpChallengeDto,
  ) {
    return this.challenges.create({
      actor: {
        userId: principal.userId,
        sessionId: principal.sessionId,
      },

      targetUserId: body.targetUserId,

      roleCode: body.roleCode,

      operation: body.operation,

      password: body.password,
    });
  }

  @Post('challenges/:challengeId/verify')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  @Header('Pragma', 'no-cache')
  @AdminRateLimit(ADMIN_RATE_LIMIT_POLICY.STEP_UP_VERIFY)
  async verify(
    @CurrentUser()
    principal: AuthenticatedPrincipal,

    @Param('challengeId', new ParseUUIDPipe())
    challengeId: string,

    @Body(validation)
    body: VerifyStepUpChallengeDto,
  ) {
    return this.verification.verify({
      actor: {
        userId: principal.userId,
        sessionId: principal.sessionId,
      },

      challengeId,

      otp: body.otp,
    });
  }

  @Post('role-permission-challenges')
  @HttpCode(HttpStatus.CREATED)
  @Header('Cache-Control', 'no-store')
  @Header('Pragma', 'no-cache')
  @AdminRateLimit(ADMIN_RATE_LIMIT_POLICY.STEP_UP_CREATE)
  async createRolePermissionChallenge(
    @CurrentUser()
    principal: AuthenticatedPrincipal,

    @Body(validation)
    body: CreateRolePermissionChallengeDto,
  ) {
    if (!principal.roles.includes(RoleCode.SUPER_ADMIN)) {
      throw new ForbiddenException(
        'Only super administrators can manage permissions',
      );
    }

    return this.challenges.create({
      actor: {
        userId: principal.userId,
        sessionId: principal.sessionId,
      },
      targetUserId: principal.userId,
      roleCode: body.roleCode,
      operation: StepUpOperation.UPDATE_ROLE_PERMISSIONS,
      password: body.password,
      requestDigest: createRolePermissionDigest(
        body.roleCode,
        body.expectedPermissions,
        body.permissions,
      ),
    });
  }
}
