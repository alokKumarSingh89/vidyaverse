import { createHash, randomBytes } from 'node:crypto';

import { Inject, Injectable } from '@nestjs/common';

import { ConfigService } from '@nestjs/config';

export interface GeneratedVerificationToken {
  rawToken: string;
  tokenHash: string;
  expiresAt: Date;
}

@Injectable()
export class VerificationTokenService {
  constructor(
    @Inject(ConfigService)
    private readonly config: ConfigService,
  ) {}

  generate(): GeneratedVerificationToken {
    const rawToken = randomBytes(32).toString('base64url');

    const ttlMinutes = this.config.getOrThrow<number>(
      'EMAIL_VERIFICATION_TTL_MINUTES',
    );

    const expiresAt = new Date(Date.now() + ttlMinutes * 60 * 1000);

    return {
      rawToken,
      tokenHash: this.hash(rawToken),
      expiresAt,
    };
  }

  hash(token: string): string {
    return createHash('sha256').update(token, 'utf8').digest('hex');
  }
}
