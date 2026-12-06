import { createHash } from 'node:crypto';

import { Inject, Injectable } from '@nestjs/common';

import { JWKS_POLICY } from '../constants/jwks.constants.js';

import { TOKEN_POLICY } from '../constants/token.constants.js';

import {
  SIGNING_KEY_PROVIDER,
  type SigningKeyProvider,
} from '../providers/signing-key.provider.js';

import type { JwksDocument, PublicJwks } from '../types/jwks.types.js';

import { toPublicRsaJwk } from '../utils/public-jwk.util.js';

@Injectable()
export class JwksService {
  constructor(
    @Inject(SIGNING_KEY_PROVIDER)
    private readonly signingKeys: SigningKeyProvider,
  ) {}

  getDocument(): JwksDocument {
    const verificationKeys = this.signingKeys.listVerificationKeys();

    if (
      verificationKeys.length === 0 ||
      verificationKeys.length > JWKS_POLICY.maximumPublishedKeys
    ) {
      throw new Error('Invalid published verification key count');
    }

    const publicKeys = verificationKeys.map((key) => {
      if (key.algorithm !== TOKEN_POLICY.algorithm) {
        throw new Error('Invalid verification key algorithm');
      }

      const publicJwk = toPublicRsaJwk(key.publicKey);

      if (publicJwk.kid !== key.keyId) {
        throw new Error('Verification key identifier mismatch');
      }

      return publicJwk;
    });

    const identifiers = new Set(publicKeys.map((key) => key.kid));

    if (identifiers.size !== publicKeys.length) {
      throw new Error('Duplicate verification key identifiers');
    }

    publicKeys.sort((first, second) => {
      if (first.kid < second.kid) {
        return -1;
      }

      if (first.kid > second.kid) {
        return 1;
      }

      return 0;
    });

    const body: PublicJwks = Object.freeze({
      keys: Object.freeze(publicKeys),
    });

    const digest = createHash('sha256')
      .update(JSON.stringify(body), 'utf8')
      .digest('base64url');

    return Object.freeze({
      body,

      etag: `W/"${digest}"`,
    });
  }
}
