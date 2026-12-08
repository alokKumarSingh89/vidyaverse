import { Inject, Injectable } from '@nestjs/common';

import type { AuthenticatedPrincipal } from '../../authorization/types/authenticated-principal.types.js';

import { AccessTokenVerificationService } from './access-token-verification.service.js';

import { IdentityClientService } from './identity-client.service.js';

@Injectable()
export class AuthenticationService {
  constructor(
    @Inject(AccessTokenVerificationService)
    private readonly accessTokens: AccessTokenVerificationService,

    @Inject(IdentityClientService)
    private readonly identity: IdentityClientService,
  ) {}

  async authenticate(token: string): Promise<AuthenticatedPrincipal> {
    const verifiedToken = await this.accessTokens.verify(token);

    return this.identity.resolveAuthenticationContext(token, verifiedToken);
  }
}
