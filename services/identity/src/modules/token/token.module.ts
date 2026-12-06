import { Module } from '@nestjs/common';

import { ConfigModule, ConfigService } from '@nestjs/config';

import { JwksController } from './controllers/jwks.controller.js';

import { PemSigningKeyProvider } from './providers/pem-signing-key.provider.js';

import { TestSigningKeyProvider } from './providers/test-signing-key.provider.js';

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

@Module({
  imports: [ConfigModule],

  controllers: [JwksController],

  providers: [
    {
      provide: SIGNING_KEY_PROVIDER,

      inject: [ConfigService],

      useFactory: (config: ConfigService): SigningKeyProvider => {
        const nodeEnv = config.getOrThrow<string>('NODE_ENV');

        if (nodeEnv === 'test' && process.env.NODE_ENV === 'test') {
          return new TestSigningKeyProvider();
        }

        if (nodeEnv !== 'development') {
          throw new Error('Production signing-key provider is not configured');
        }

        return new PemSigningKeyProvider({
          privateKeyPath: config.getOrThrow<string>('JWT_PRIVATE_KEY_PATH'),

          publicKeyPath: config.get<string>('JWT_PUBLIC_KEY_PATH'),
        });
      },
    },

    {
      provide: ACCESS_TOKEN_OPTIONS,

      inject: [ConfigService],

      useFactory: (config: ConfigService): AccessTokenOptions => ({
        issuer: config.getOrThrow<string>('JWT_ISSUER'),

        audience: config.getOrThrow<string>('JWT_AUDIENCE'),
      }),
    },

    AccessTokenService,

    JwksService,
  ],

  exports: [AccessTokenService],
})
export class TokenModule {}
