import { decodeProtectedHeader, type ProtectedHeaderParameters } from 'jose';

import { InvalidAccessTokenError } from '../errors/invalid-access-token.error.js';

export function decodeAccessTokenHeader(
  token: string,
): ProtectedHeaderParameters {
  try {
    return decodeProtectedHeader(token);
  } catch {
    throw new InvalidAccessTokenError();
  }
}
