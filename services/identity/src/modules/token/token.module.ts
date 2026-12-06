import { Module } from '@nestjs/common';

import { ConfigModule, ConfigService } from '@nestjs/config';

import { JwksController } from './controllers/jwks.controller.js';

import { PemSigningKeyProvider } from './providers/pem-signing-key.provider.js';

import {
  SIGNING_KEY_PROVIDER,
  type SigningKeyProvider,
} from './providers/signing-key.provider.js';

import { AccessTokenService } from './services/access-token.service.js';

import { JwksService } from './services/jwks.service.js';

import {
  ACCESS_TOKEN_OPTIONS,
  type AccessTokenOptions,
} from './types/access-token.types.js';

import { validateAccessTokenOptions } from './utils/access-token-claims.util.js';

@Module({
  imports: [ConfigModule],

  controllers: [JwksController],

  providers: [
    {
      provide: SIGNING_KEY_PROVIDER,

      inject: [ConfigService],

      useFactory: (config: ConfigService): SigningKeyProvider => {
        const environment = config.get<string>('NODE_ENV');

        if (environment !== 'development' && environment !== 'test') {
          throw new Error(
            'Signing key provider is not configured for this environment',
          );
        }

        const privateKeyPath = config.getOrThrow<string>(
          'JWT_PRIVATE_KEY_PATH',
        );

        const publicKeyPath = config.get<string>('JWT_PUBLIC_KEY_PATH');

        return new PemSigningKeyProvider({
          privateKeyPath,
          publicKeyPath,
        });
      },
    },

    {
      provide: ACCESS_TOKEN_OPTIONS,

      inject: [ConfigService],

      useFactory: (config: ConfigService): AccessTokenOptions => {
        return validateAccessTokenOptions({
          issuer: config.getOrThrow<string>('JWT_ISSUER'),

          audience: config.getOrThrow<string>('JWT_AUDIENCE'),
        });
      },
    },

    AccessTokenService,

    JwksService,
  ],

  exports: [AccessTokenService],
})
export class TokenModule {}
