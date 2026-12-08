import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';

import { loadTestEnvironment } from '../helpers/environment.mjs';
import { startService, stopService } from '../helpers/process.mjs';
import { request, expectStatus } from '../helpers/http.mjs';

import {
  createIdentityDatabase,
  createIdentityFixture,
  login,
  removeFixture,
} from '../helpers/identity-fixture.mjs';

import {
  PERMISSION,
  snapshotPermissions,
  setPermissions,
  restorePermissions,
} from '../helpers/permissions.mjs';

const identity = loadTestEnvironment('identity');
const curriculum = loadTestEnvironment('curriculum');

const database = createIdentityDatabase(identity.databaseUrl);

let identityProcess;
let curriculumProcess;
let fixture;
let originalPermissions;
let authenticated;

const readPath = '/api/v1/curricula';

async function readCurricula(token) {
  return request(curriculum.baseUrl, readPath, { token });
}

before(
  async () => {
    assert.equal(identity.env.JWT_ISSUER, curriculum.env.JWT_ISSUER, 'JWT issuers must match');

    assert.equal(
      identity.env.JWT_AUDIENCE,
      curriculum.env.JWT_AUDIENCE,
      'JWT audiences must match',
    );

    identityProcess = await startService(identity, '/.well-known/jwks.json');

    curriculumProcess = await startService(curriculum, '/api/v1/health/live');

    fixture = await createIdentityFixture(database);

    originalPermissions = await snapshotPermissions(database, fixture.roleId);

    await setPermissions(database, fixture.roleId, [PERMISSION.READ]);

    authenticated = await login(identity.baseUrl, fixture);
  },
  { timeout: 90000 },
);

after(async () => {
  const errors = [];

  const cleanup = async (operation) => {
    try {
      await operation();
    } catch (error) {
      errors.push(error);
    }
  };

  await cleanup(() => stopService(curriculumProcess));
  await cleanup(() => stopService(identityProcess));

  if (fixture && originalPermissions) {
    await cleanup(() => restorePermissions(database, fixture.roleId, originalPermissions));
  }

  if (fixture) {
    await cleanup(() => removeFixture(database, fixture));
  }

  await cleanup(() => database.end());

  if (errors.length) {
    throw new AggregateError(errors, 'Cross-service cleanup failed');
  }
});

test('Identity exposes a public JWKS document', async () => {
  const result = expectStatus(await request(identity.baseUrl, '/.well-known/jwks.json'), 200);

  assert.ok(Array.isArray(result.keys));
  assert.ok(result.keys.length > 0);

  for (const key of result.keys) {
    assert.equal(key.kty, 'RSA');
    assert.equal(typeof key.kid, 'string');

    for (const field of ['d', 'p', 'q', 'dp', 'dq', 'qi', 'oth']) {
      assert.equal(Object.hasOwn(key, field), false);
    }
  }
});

test('real Identity access token authorizes Curriculum read', async () => {
  expectStatus(await readCurricula(authenticated.accessToken), 200);
});

test('missing token returns 401', async () => {
  expectStatus(await readCurricula(), 401);
});

test('malformed token returns 401', async () => {
  expectStatus(await readCurricula('invalid-token'), 401);
});

test('modified JWT signature returns 401', async () => {
  const [header, payload, signature] = authenticated.accessToken.split('.');

  const replacement = signature[0] === 'A' ? 'B' : 'A';

  const modified = `${header}.${payload}.${replacement}${signature.slice(1)}`;

  expectStatus(await readCurricula(modified), 401);
});

test('modified JWT payload returns 401', async () => {
  const [header, payload, signature] = authenticated.accessToken.split('.');

  const claims = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));

  claims.aud = 'untrusted-audience';

  const modifiedPayload = Buffer.from(JSON.stringify(claims)).toString('base64url');

  expectStatus(await readCurricula(`${header}.${modifiedPayload}.${signature}`), 401);
});

test('live authentication context matches authenticated user', async () => {
  const context = expectStatus(
    await request(identity.baseUrl, '/api/v1/users/me/authentication-context', {
      token: authenticated.accessToken,
    }),
    200,
  );

  assert.equal(context.userId, fixture.userId);
  assert.equal(context.sessionId, authenticated.sessionId);
  assert.ok(context.permissions.includes(PERMISSION.READ));
});

test('permission removal invalidates existing token authorization', async () => {
  try {
    await setPermissions(database, fixture.roleId, []);

    expectStatus(await readCurricula(authenticated.accessToken), 403);
  } finally {
    await setPermissions(database, fixture.roleId, [PERMISSION.READ]);
  }
});

test('restored permission works without issuing a new token', async () => {
  expectStatus(await readCurricula(authenticated.accessToken), 200);
});

test('logout revokes access across services', async () => {
  const session = await login(identity.baseUrl, fixture);

  expectStatus(await readCurricula(session.accessToken), 200);

  expectStatus(
    await request(identity.baseUrl, '/api/v1/auth/logout', {
      method: 'POST',
      token: session.accessToken,
    }),
    200,
  );

  expectStatus(await readCurricula(session.accessToken), 401);

  const result = await database.query('SELECT status FROM sessions WHERE id = $1', [
    session.sessionId,
  ]);

  assert.equal(result.rows[0].status, 'REVOKED');
});

test('suspended account cannot use an existing access token', async () => {
  const session = await login(identity.baseUrl, fixture);

  try {
    await database.query(
      `UPDATE users
       SET status = 'SUSPENDED',
           auth_version = auth_version + 1,
           updated_at = NOW()
       WHERE id = $1`,
      [fixture.userId],
    );

    expectStatus(await readCurricula(session.accessToken), 401);
  } finally {
    await database.query(
      `UPDATE users
       SET status = 'ACTIVE',
           auth_version = auth_version + 1,
           updated_at = NOW()
       WHERE id = $1`,
      [fixture.userId],
    );
  }
});

test('reactivation does not restore a revoked session', async () => {
  const session = await login(identity.baseUrl, fixture);

  expectStatus(
    await request(identity.baseUrl, '/api/v1/auth/logout', {
      method: 'POST',
      token: session.accessToken,
    }),
    200,
  );

  try {
    await database.query(
      `UPDATE users
       SET status = 'SUSPENDED',
           auth_version = auth_version + 1,
           updated_at = NOW()
       WHERE id = $1`,
      [fixture.userId],
    );

    expectStatus(await readCurricula(session.accessToken), 401);
  } finally {
    await database.query(
      `UPDATE users
       SET status = 'ACTIVE',
           auth_version = auth_version + 1,
           updated_at = NOW()
       WHERE id = $1`,
      [fixture.userId],
    );
  }

  expectStatus(await readCurricula(session.accessToken), 401);
});

test('reactivated user can establish a fresh session', async () => {
  authenticated = await login(identity.baseUrl, fixture);

  expectStatus(await readCurricula(authenticated.accessToken), 200);
});

test('READ permission does not authorize cloning or publication', async () => {
  const { createCurriculumDatabase, findCurriculumVersion, countVersions } =
    await import('../helpers/curriculum-fixture.mjs');

  const curriculumDatabase = createCurriculumDatabase(curriculum.databaseUrl);

  try {
    const version = await findCurriculumVersion(curriculumDatabase);

    const before = await countVersions(curriculumDatabase, version.curriculum_id);

    const auditBefore = await curriculumDatabase.query(
      `SELECT COUNT(*)::integer AS count
       FROM curriculum_publication_audit_events
       WHERE curriculum_version_id = $1`,
      [version.id],
    );

    const path = `/api/v1/curriculum-versions/${version.id}`;

    expectStatus(
      await request(curriculum.baseUrl, `${path}/clone`, {
        method: 'POST',
        token: authenticated.accessToken,
        body: { title: 'Unauthorized clone' },
      }),
      403,
    );

    expectStatus(
      await request(curriculum.baseUrl, `${path}/publication/archive`, {
        method: 'POST',
        token: authenticated.accessToken,
        body: {},
      }),
      403,
    );

    expectStatus(
      await request(curriculum.baseUrl, `${path}/publication/audit`, {
        token: authenticated.accessToken,
      }),
      403,
    );

    const after = await countVersions(curriculumDatabase, version.curriculum_id);

    assert.equal(after, before);

    const persisted = await curriculumDatabase.query(
      'SELECT status FROM curriculum_versions WHERE id = $1',
      [version.id],
    );

    assert.equal(persisted.rows[0].status, version.status);

    const auditAfter = await curriculumDatabase.query(
      `SELECT COUNT(*)::integer AS count
       FROM curriculum_publication_audit_events
       WHERE curriculum_version_id = $1`,
      [version.id],
    );

    assert.equal(auditAfter.rows[0].count, auditBefore.rows[0].count);
  } finally {
    await curriculumDatabase.end();
  }
});

test('audit permission can be granted to an existing session', async () => {
  const { createCurriculumDatabase, findCurriculumVersion } =
    await import('../helpers/curriculum-fixture.mjs');

  const curriculumDatabase = createCurriculumDatabase(curriculum.databaseUrl);

  try {
    const version = await findCurriculumVersion(curriculumDatabase);

    await setPermissions(database, fixture.roleId, [PERMISSION.READ, PERMISSION.AUDIT_READ]);

    expectStatus(
      await request(
        curriculum.baseUrl,
        `/api/v1/curriculum-versions/${version.id}/publication/audit`,
        { token: authenticated.accessToken },
      ),
      200,
    );
  } finally {
    try {
      await setPermissions(database, fixture.roleId, [PERMISSION.READ]);
    } finally {
      await curriculumDatabase.end();
    }
  }
});

test('Curriculum fails closed when Identity becomes unavailable', async () => {
  expectStatus(await readCurricula(authenticated.accessToken), 200);

  await stopService(identityProcess);
  identityProcess = undefined;

  expectStatus(await readCurricula(authenticated.accessToken), 503);
});

test('missing credentials remain unauthorized during Identity outage', async () => {
  expectStatus(await readCurricula(), 401);
});

test('malformed credentials remain unauthorized during Identity outage', async () => {
  expectStatus(await readCurricula('malformed-token'), 401);
});
