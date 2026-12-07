import {
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';

import { Reflector } from '@nestjs/core';

import type { AuthenticatedPrincipal } from '../../token/types/access-token.types.js';

import { RateLimitService } from '../../rate-limit/services/rate-limit.service.js';

import {
  ADMIN_RATE_LIMIT_METADATA,
  type AdminRateLimitPolicy,
} from '../constants/admin-rate-limit.constants.js';

interface AdminRateLimitRequest {
  user?: AuthenticatedPrincipal;
}

interface AdminRateLimitResponse {
  setHeader(name: string, value: string | number): void;
}

@Injectable()
export class AdminRateLimitGuard implements CanActivate {
  constructor(
    @Inject(Reflector)
    private readonly reflector: Reflector,

    @Inject(RateLimitService)
    private readonly rateLimiter: RateLimitService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const policy = this.reflector.getAllAndOverride<AdminRateLimitPolicy>(
      ADMIN_RATE_LIMIT_METADATA,
      [context.getHandler(), context.getClass()],
    );

    if (policy === undefined) {
      throw new ServiceUnavailableException(
        'Administrative rate limit policy unavailable',
      );
    }

    const request = context.switchToHttp().getRequest<AdminRateLimitRequest>();

    const response = context
      .switchToHttp()
      .getResponse<AdminRateLimitResponse>();

    const userId = request.user?.userId;

    if (!userId) {
      throw new UnauthorizedException('Authentication required');
    }

    let result: Awaited<ReturnType<RateLimitService['consume']>>;

    try {
      result = await this.rateLimiter.consume(
        policy,
        `admin-user:${userId.toLowerCase()}`,
      );
    } catch {
      throw new ServiceUnavailableException(
        'Administrative rate limiting temporarily unavailable',
      );
    }

    response.setHeader('Cache-Control', 'no-store');

    response.setHeader('X-RateLimit-Limit', result.limit);

    response.setHeader('X-RateLimit-Remaining', result.remaining);

    response.setHeader('X-RateLimit-Reset-After', result.resetAfterSeconds);

    if (!result.allowed) {
      response.setHeader('Retry-After', Math.max(1, result.retryAfterSeconds));

      throw new HttpException(
        'Too many administrative requests',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    return true;
  }
}
