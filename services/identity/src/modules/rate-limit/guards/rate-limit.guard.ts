import {
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import type { CanActivate, ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request, Response } from 'express';
import { RATE_LIMIT_METADATA_KEY } from '../constants/rate-limit.constants.js';
import { RateLimitService } from '../services/rate-limit.service.js';
import type { RateLimitPolicy } from '../types/rate-limit.types.js';

@Injectable()
export class RateLimitGuard implements CanActivate {
  constructor(
    @Inject(Reflector)
    private readonly reflector: Reflector,

    @Inject(RateLimitService)
    private readonly rateLimiter: RateLimitService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const policy = this.reflector.getAllAndOverride<RateLimitPolicy>(
      RATE_LIMIT_METADATA_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!policy) {
      return true;
    }

    const http = context.switchToHttp();

    const request = http.getRequest<Request>();

    const response = http.getResponse<Response>();

    const ip = request.ip ?? request.socket.remoteAddress;

    if (!ip) {
      throw new ServiceUnavailableException(
        'Unable to process authentication request',
      );
    }

    const identifier = ip.startsWith('::ffff:') ? ip.slice(7) : ip;

    const result = await this.rateLimiter.consume(policy, identifier);

    response.setHeader('X-RateLimit-Limit', String(result.limit));

    response.setHeader('X-RateLimit-Remaining', String(result.remaining));

    response.setHeader(
      'X-RateLimit-Reset-After',
      String(result.resetAfterSeconds),
    );

    if (!result.allowed) {
      response.setHeader('Retry-After', String(result.retryAfterSeconds));

      throw new HttpException(
        {
          statusCode: HttpStatus.TOO_MANY_REQUESTS,
          message: 'Too many requests. Please try again later.',
          retryAfterSeconds: result.retryAfterSeconds,
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    return true;
  }
}
