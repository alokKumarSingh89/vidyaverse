import { Inject, Injectable, UnauthorizedException } from '@nestjs/common';

import { AccessTokenService } from '../../token/services/access-token.service.js';

import { RefreshTokenRotationService } from '../../refresh-token/services/refresh-token-rotation.service.js';

import { InvalidRefreshTokenError } from '../../refresh-token/errors/invalid-refresh-token.error.js';

import type { RefreshInput, RefreshResult } from '../types/refresh.types.js';

@Injectable()
export class RefreshService {
  constructor(
    @Inject(RefreshTokenRotationService)
    private readonly rotation: RefreshTokenRotationService,

    @Inject(AccessTokenService)
    private readonly accessTokens: AccessTokenService,
  ) {}

  async refresh(input: RefreshInput): Promise<RefreshResult> {
    try {
      return await this.rotation.rotateAndExecute(
        input,

        async (rotated): Promise<RefreshResult> => {
          const accessToken = await this.accessTokens.issue({
            userId: rotated.userId,

            sessionId: rotated.sessionId,
          });

          return {
            accessToken: accessToken.accessToken,

            tokenType: accessToken.tokenType,

            expiresIn: accessToken.expiresIn,

            refreshToken: rotated.refreshToken,

            refreshTokenExpiresAt: rotated.expiresAt.toISOString(),
          };
        },
      );
    } catch (error) {
      if (error instanceof InvalidRefreshTokenError) {
        throw new UnauthorizedException('Invalid or expired refresh token');
      }

      throw error;
    }
  }
}
