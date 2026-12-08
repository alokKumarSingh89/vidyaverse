import type { ConfigService } from '@nestjs/config';

import type { IdentityAuthenticationOptions } from '../types/access-token.types.js';

import { resolveIdentityEndpoints } from './identity-endpoint.util.js';

export function readAuthenticationOptions(
  config: ConfigService,
): Readonly<IdentityAuthenticationOptions> {
  const environment = config.getOrThrow<string>('NODE_ENV');

  const isProduction = environment === 'production';

  const options: IdentityAuthenticationOptions = {
    issuer: isProduction
      ? config.getOrThrow<string>('JWT_ISSUER')
      : config.get<string>('JWT_ISSUER', `urn:vidyaverse:identity:${environment}`),

    audience: isProduction
      ? config.getOrThrow<string>('JWT_AUDIENCE')
      : config.get<string>('JWT_AUDIENCE', 'vidyaverse-api'),

    identityBaseUrl: isProduction
      ? config.getOrThrow<string>('IDENTITY_BASE_URL')
      : config.get<string>('IDENTITY_BASE_URL', 'http://127.0.0.1:3001'),

    accessTokenTtlSeconds: 300,

    allowInsecureLoopback: !isProduction,
  };

  resolveIdentityEndpoints(options);

  return Object.freeze(options);
}
