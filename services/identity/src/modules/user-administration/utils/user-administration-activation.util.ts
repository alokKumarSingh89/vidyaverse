import type { UserAdministrationActivationOperation } from '../constants/user-administration-activation.constants.js';

import { USER_ADMINISTRATION_ACTIVATION_ERROR } from '../constants/user-administration-activation.constants.js';

export function assertActivationEnvironment(
  environment: string | undefined,
  databaseUrl: string | undefined,
): void {
  if (environment !== 'development' || !databaseUrl) {
    throw new Error(
      USER_ADMINISTRATION_ACTIVATION_ERROR.ENVIRONMENT_NOT_ALLOWED,
    );
  }

  let url: URL;

  try {
    url = new URL(databaseUrl);
  } catch {
    throw new Error(
      USER_ADMINISTRATION_ACTIVATION_ERROR.ENVIRONMENT_NOT_ALLOWED,
    );
  }

  const allowedSearch = url.search === '' || url.search === '?schema=public';

  if (
    !['postgres:', 'postgresql:'].includes(url.protocol) ||
    !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) ||
    url.pathname !== '/identity_db' ||
    !allowedSearch ||
    url.hash !== ''
  ) {
    throw new Error(
      USER_ADMINISTRATION_ACTIVATION_ERROR.ENVIRONMENT_NOT_ALLOWED,
    );
  }
}

export function parseActivationArguments(
  args: readonly string[],
): UserAdministrationActivationOperation {
  const operation = args[0];

  if (operation === 'status' && args.length === 1) {
    return operation;
  }

  if (
    (operation === 'enable' || operation === 'disable') &&
    args.length === 2 &&
    args[1] === '--confirm-user-administration'
  ) {
    return operation;
  }

  throw new Error(USER_ADMINISTRATION_ACTIVATION_ERROR.INVALID_OPERATION);
}
