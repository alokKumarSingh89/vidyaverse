import { spawnSync } from 'node:child_process';

import { config } from 'dotenv';

const COMMANDS = {
  migrate: ['migrate', 'deploy'],
  status: ['migrate', 'status'],
  seed: ['db', 'seed'],
} as const;

type DatabaseCommand = keyof typeof COMMANDS;

function isDatabaseCommand(value: string): value is DatabaseCommand {
  return Object.hasOwn(COMMANDS, value);
}

function main(): void {
  const result = config({
    path: '.env.test',
    override: true,
  });

  if (result.error) {
    throw new Error('Unable to load .env.test');
  }

  if (process.env.NODE_ENV !== 'test') {
    throw new Error('Database operation requires NODE_ENV=test');
  }

  const databaseUrl = result.parsed?.DATABASE_URL;

  if (!databaseUrl) {
    throw new Error('DATABASE_URL is required in .env.test');
  }

  const url = new URL(databaseUrl);

  if (
    !['postgresql:', 'postgres:'].includes(url.protocol) ||
    !['localhost', '127.0.0.1'].includes(url.hostname) ||
    url.pathname !== '/identity_test_db'
  ) {
    throw new Error(
      'Database operation is restricted to local identity_test_db',
    );
  }

  const command = process.argv[2] ?? 'migrate';

  if (!isDatabaseCommand(command)) {
    throw new Error(
      'Unsupported database command. Use migrate, status or seed.',
    );
  }

  console.log(`Running ${command} on identity_test_db...`);

  const execution = spawnSync(
    'pnpm',
    ['exec', 'prisma', ...COMMANDS[command]],
    {
      stdio: 'inherit',
      env: {
        ...process.env,
        NODE_ENV: 'test',
        DATABASE_URL: databaseUrl,
      },
    },
  );

  if (execution.error) {
    throw execution.error;
  }

  if (execution.status !== 0) {
    process.exitCode = execution.status ?? 1;

    return;
  }

  console.log(`Test database ${command} completed successfully`);
}

main();
