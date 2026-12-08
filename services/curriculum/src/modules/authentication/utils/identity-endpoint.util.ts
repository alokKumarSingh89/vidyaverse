import { AUTHENTICATION_POLICY } from '../constants/authentication.constants.js';

import type { IdentityAuthenticationOptions } from '../types/access-token.types.js';

export interface IdentityEndpoints {
  readonly jwks: URL;

  readonly authenticationContext: URL;
}

export function resolveIdentityEndpoints(
  options: IdentityAuthenticationOptions,
): IdentityEndpoints {
  const base = new URL(options.identityBaseUrl);

  if (base.username || base.password || base.search || base.hash || base.pathname !== '/') {
    throw new Error('Invalid Identity base URL');
  }

  const isLoopback = ['localhost', '127.0.0.1', '[::1]'].includes(base.hostname);

  const insecureAllowed =
    options.allowInsecureLoopback === true &&
    ['development', 'test'].includes(process.env.NODE_ENV ?? '') &&
    isLoopback &&
    base.protocol === 'http:';

  if (base.protocol !== 'https:' && !insecureAllowed) {
    throw new Error('Identity endpoint must use HTTPS');
  }

  if (
    typeof options.issuer !== 'string' ||
    options.issuer.trim().length === 0 ||
    options.issuer.length > 512 ||
    typeof options.audience !== 'string' ||
    options.audience.trim().length === 0 ||
    options.audience.length > 128
  ) {
    throw new Error('Invalid Identity token configuration');
  }

  if (
    !Number.isSafeInteger(options.accessTokenTtlSeconds) ||
    options.accessTokenTtlSeconds < 1 ||
    options.accessTokenTtlSeconds > 3600
  ) {
    throw new Error('Invalid access token lifetime');
  }

  return Object.freeze({
    jwks: new URL(AUTHENTICATION_POLICY.jwksPath, base),

    authenticationContext: new URL(AUTHENTICATION_POLICY.authenticationContextPath, base),
  });
}
