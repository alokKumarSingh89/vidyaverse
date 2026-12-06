import { Module } from '@nestjs/common';

import { ConfigModule, ConfigService } from '@nestjs/config';

import { PemSigningKeyProvider } from './providers/pem-signing-key.provider.js';

import {
  SIGNING_KEY_PROVIDER,
  type SigningKeyProvider,
} from './providers/signing-key.provider.js';

@Module({
  imports: [ConfigModule],

  providers: [
    {
      provide: SIGNING_KEY_PROVIDER,

      inject: [ConfigService],

      useFactory: (config: ConfigService): SigningKeyProvider => {
        const environment = config.get<string>('NODE_ENV');

        // Local PEM configuration is not
        // approved for production deployment.
        if (environment === 'production') {
          throw new Error('Production signing key provider is not configured');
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
  ],

  exports: [SIGNING_KEY_PROVIDER],
})
export class TokenModule {}
