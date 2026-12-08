import { execFileSync } from 'node:child_process';

import { config } from 'dotenv';

config({
  path: '.env.test',
  override: true,
});

const databaseUrl = process.env.DATABASE_URL;

if (process.env.NODE_ENV !== 'test' || !databaseUrl) {
  throw new Error('Test database configuration required');
}

const url = new URL(databaseUrl);

if (
  !['postgres:', 'postgresql:'].includes(url.protocol) ||
  !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) ||
  url.pathname !== '/curriculum_test_db'
) {
  throw new Error('Unsafe test database configuration');
}

execFileSync('pnpm', ['exec', 'prisma', 'migrate', 'deploy'], {
  stdio: 'inherit',
  env: process.env,
  timeout: 120000,
});
