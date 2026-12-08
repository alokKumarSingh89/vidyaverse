import { config } from 'dotenv';
import { execFileSync } from 'node:child_process';

config({
  path: '.env.test',
  override: true,
});

function main(): void {
  const databaseUrl = process.env.DATABASE_URL;

  if (process.env.NODE_ENV !== 'test' || !databaseUrl) {
    throw new Error('Test database environment required');
  }

  const url = new URL(databaseUrl);

  if (
    !['postgres:', 'postgresql:'].includes(url.protocol) ||
    !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) ||
    url.pathname !== '/curriculum_test_db' ||
    url.hash
  ) {
    throw new Error('Unsafe test database configuration');
  }

  for (const [key, value] of url.searchParams) {
    if (key !== 'schema' || value !== 'public') {
      throw new Error(`Unsupported database query parameter: ${key}`);
    }
  }

  if (url.searchParams.getAll('schema').length > 1) {
    throw new Error('Duplicate database schema parameter');
  }

  console.log('Test database configuration verified');
  console.log(`Database: ${url.pathname.slice(1)}`);
  console.log(`Host: ${url.hostname}`);
  console.log(`Port: ${url.port || '5432'}`);

  execFileSync('pnpm', ['exec', 'prisma', 'db', 'seed'], {
    stdio: 'inherit',
    env: {
      ...process.env,
      NODE_ENV: 'test',
      DATABASE_URL: databaseUrl,
    },
  });

  console.log('Test database seeded successfully');
}

try {
  main();
} catch {
  console.error('Test database seeding failed');
  process.exitCode = 1;
}
