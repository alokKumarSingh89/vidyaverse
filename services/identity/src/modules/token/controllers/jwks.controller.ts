import { Controller, Get, Headers, Inject, Res } from '@nestjs/common';

import type { Response } from 'express';

import { Public } from '../../authentication/decorators/public.decorator.js';

import { JWKS_POLICY } from '../constants/jwks.constants.js';

import { JwksService } from '../services/jwks.service.js';

function normalizeEtag(value: string): string {
  return value.trim().replace(/^W\//, '');
}

function matchesEtag(ifNoneMatch: string | undefined, etag: string): boolean {
  if (!ifNoneMatch) {
    return false;
  }

  const normalizedEtag = normalizeEtag(etag);

  return ifNoneMatch.split(',').some((candidate) => {
    const value = candidate.trim();

    return value === '*' || normalizeEtag(value) === normalizedEtag;
  });
}

@Controller()
export class JwksController {
  constructor(
    @Inject(JwksService)
    private readonly jwks: JwksService,
  ) {}

  @Public()
  @Get(JWKS_POLICY.endpoint)
  getJwks(
    @Headers('if-none-match')
    ifNoneMatch: string | undefined,

    @Res()
    response: Response,
  ): void {
    const document = this.jwks.getDocument();

    response.setHeader(
      'Cache-Control',
      `public, max-age=${JWKS_POLICY.httpCacheMaxAgeSeconds}, must-revalidate`,
    );

    response.setHeader('ETag', document.etag);

    if (matchesEtag(ifNoneMatch, document.etag)) {
      response.status(304).end();

      return;
    }

    response.status(200).type('application/jwk-set+json').json(document.body);
  }
}
