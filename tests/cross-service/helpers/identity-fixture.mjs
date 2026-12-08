import { randomUUID, randomBytes } from 'node:crypto';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';

import { request, expectStatus } from './http.mjs';

const require = createRequire(
  resolve('services/identity/package.json'),
);

const { Pool } = require('pg');
const argon2 = require('argon2');

export function createIdentityDatabase(databaseUrl) {
  return new Pool({
    connectionString: databaseUrl,
    max: 3,
    connectionTimeoutMillis: 5000,
    statement_timeout: 5000,
  });
}

export async function createIdentityFixture(database) {
  const userId = randomUUID();
  const email = `${userId}@example.test`;
  const password = randomBytes(24).toString('hex');
  const passwordHash = await argon2.hash(password, {
    type: argon2.argon2id,
  });

  const client = await database.connect();

  try {
    await client.query('BEGIN');

    await client.query(
      `INSERT INTO users
        (id, email, display_name, status, email_verified_at,
         created_at, updated_at)
       VALUES ($1, $2, $3, 'ACTIVE', NOW(), NOW(), NOW())`,
      [userId, email, 'Cross-service Test User'],
    );

    await client.query(
      `INSERT INTO credentials
        (id, user_id, password_hash, password_changed_at,
         created_at, updated_at)
       VALUES ($1, $2, $3, NOW(), NOW(), NOW())`,
      [randomUUID(), userId, passwordHash],
    );

    const role = await client.query(
      `SELECT id FROM roles WHERE code = 'CONTENT_MANAGER'`,
    );

    if (role.rowCount !== 1) {
      throw new Error('CONTENT_MANAGER role is missing');
    }

    const roleId = role.rows[0].id;

    await client.query(
      `INSERT INTO user_roles (user_id, role_id, assigned_at)
       VALUES ($1, $2, NOW())`,
      [userId, roleId],
    );

    await client.query('COMMIT');

    return { userId, email, password, roleId };
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

export async function login(baseUrl, fixture) {
  const response = await request(baseUrl, '/api/v1/auth/login', {
    method: 'POST',
    body: {
      email: fixture.email,
      password: fixture.password,
      clientId: randomUUID(),
      clientType: 'WEB',
    },
  });

  const result = expectStatus(response, 200);

  if (
    typeof result.accessToken !== 'string' ||
    typeof result.session?.id !== 'string'
  ) {
    throw new Error('Invalid login response');
  }

  return {
    accessToken: result.accessToken,
    sessionId: result.session.id,
  };
}

export async function removeFixture(database, fixture) {
  await database.query(
    'DELETE FROM users WHERE id = $1',
    [fixture.userId],
  );
}
