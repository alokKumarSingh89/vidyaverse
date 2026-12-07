export interface SuperAdminCliArguments {
  readonly userId: string;
}

export function parseSuperAdminArguments(
  args: readonly string[],
): SuperAdminCliArguments {
  if (args.length !== 3 || args[0] !== '--user-id' || args[2] !== '--confirm') {
    throw new Error('Usage: --user-id <UUID> --confirm');
  }

  const userId = args[1];

  if (
    !userId ||
    userId.length !== 36 ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      userId,
    )
  ) {
    throw new Error('Invalid user identifier');
  }

  return {
    userId: userId.toLowerCase(),
  };
}

export function assertSafeProvisioningEnvironment(
  environment: NodeJS.ProcessEnv,
): void {
  if (environment.NODE_ENV !== 'development') {
    throw new Error('CLI provisioning is restricted to development');
  }

  if (environment.ALLOW_SUPER_ADMIN_PROVISIONING !== 'true') {
    throw new Error('Explicit provisioning permission is required');
  }

  if (!environment.DATABASE_URL) {
    throw new Error('DATABASE_URL is required');
  }

  let databaseUrl: URL;

  try {
    databaseUrl = new URL(environment.DATABASE_URL);
  } catch {
    throw new Error('Invalid database configuration');
  }

  if (
    !['postgres:', 'postgresql:'].includes(databaseUrl.protocol) ||
    !['localhost', '127.0.0.1', '[::1]'].includes(databaseUrl.hostname) ||
    databaseUrl.pathname !== '/identity_db'
  ) {
    throw new Error(
      'Provisioning requires the local development identity database',
    );
  }
}
