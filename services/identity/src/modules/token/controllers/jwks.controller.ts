import { Controller, Get, Headers, Inject, Res } from '@nestjs/common';

import type { Response } from 'express';

import { JWKS_POLICY } from '../constants/jwks.constants.js';

import { JwksService } from '../services/jwks.service.js';

function normalizeEtag(value: string): string {
  return value.trim().replace(/^W\//, '');
}

function matchesEtag(header: string | undefined, etag: string): boolean {
  if (!header) {
    return false;
  }

  return header.split(',').some((candidate) => {
    const normalized = candidate.trim();

    return (
      normalized === '*' || normalizeEtag(normalized) === normalizeEtag(etag)
    );
  });
}

@Controller()
export class JwksController {
  constructor(
    @Inject(JwksService)
    private readonly jwksService: JwksService,
  ) {}

  @Get(JWKS_POLICY.endpoint)
  getJwks(
    @Headers('if-none-match')
    ifNoneMatch: string | undefined,

    @Res()
    response: Response,
  ): void {
    const document = this.jwksService.getDocument();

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
