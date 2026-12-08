import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { before, after, test } from 'node:test';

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

import { createCurriculumDatabase } from '../helpers/curriculum-fixture.mjs';

import { createMutationFixture, getVersion, getAuditEvents } from '../helpers/mutation-fixture.mjs';

import { startIdentityProxy } from '../helpers/identity-proxy.mjs';

const identity = loadTestEnvironment('identity');
const curriculum = loadTestEnvironment('curriculum');

const identityDatabase = createIdentityDatabase(identity.databaseUrl);

const curriculumDatabase = createCurriculumDatabase(curriculum.databaseUrl);

let identityProcess;
let curriculumProcess;
let proxy;
let fixture;
let curriculumFixture;
let originalPermissions;
let authenticated;
let clonedVersionId;

const permissions = [
  PERMISSION.READ,
  PERMISSION.CLONE,
  PERMISSION.SUBMIT_FOR_REVIEW,
  PERMISSION.APPROVE,
  PERMISSION.PUBLISH,
  PERMISSION.ARCHIVE,
  PERMISSION.AUDIT_READ,
];

function versionPath(versionId) {
  return `/api/v1/curriculum-versions/${versionId}`;
}

async function grant(codes) {
  await setPermissions(identityDatabase, fixture.roleId, codes);
}

async function readCurricula() {
  return request(curriculum.baseUrl, '/api/v1/curricula', {
    token: authenticated.accessToken,
  });
}

async function transition(versionId, action, { body = {}, headers = {} } = {}) {
  return request(curriculum.baseUrl, `${versionPath(versionId)}/publication/${action}`, {
    method: 'POST',
    token: authenticated.accessToken,
    body,
    headers,
  });
}

async function clone(body, headers = {}) {
  return request(curriculum.baseUrl, `${versionPath(curriculumFixture.versionId)}/clone`, {
    method: 'POST',
    token: authenticated.accessToken,
    body,
    headers,
  });
}

function requireClone() {
  assert.ok(clonedVersionId, 'Authorized cloning must complete first');

  return clonedVersionId;
}

before(
  async () => {
    curriculumFixture = await createMutationFixture(curriculum);

    identityProcess = await startService(identity, '/.well-known/jwks.json');

    proxy = await startIdentityProxy(identity.baseUrl);

    curriculum.env.IDENTITY_BASE_URL = proxy.baseUrl;

    curriculumProcess = await startService(curriculum, '/api/v1/health/live');

    fixture = await createIdentityFixture(identityDatabase);

    originalPermissions = await snapshotPermissions(identityDatabase, fixture.roleId);

    await grant(permissions);

    authenticated = await login(identity.baseUrl, fixture);
  },
  { timeout: 120000 },
);

after(async () => {
  const errors = [];

  async function cleanup(operation) {
    try {
      await operation();
    } catch (error) {
      errors.push(error);
    }
  }

  await cleanup(() => stopService(curriculumProcess));
  await cleanup(() => proxy?.close());
  await cleanup(() => stopService(identityProcess));

  if (fixture && originalPermissions) {
    await cleanup(() => restorePermissions(identityDatabase, fixture.roleId, originalPermissions));
  }

  if (fixture) {
    await cleanup(() => removeFixture(identityDatabase, fixture));
  }

  await cleanup(() => identityDatabase.end());
  await cleanup(() => curriculumDatabase.end());

  if (errors.length) {
    throw new AggregateError(errors, 'Mutation security cleanup failed');
  }
});

test('isolated source curriculum is published', async () => {
  const version = await getVersion(curriculumDatabase, curriculumFixture.versionId);

  assert.equal(version.status, 'PUBLISHED');

  assert.equal(version.curriculum_id, curriculumFixture.curriculumId);
});

test('authorized cloning creates a new draft', async () => {
  const result = expectStatus(
    await clone({
      title: 'Cross-service Geometry V2',
      changeSummary: 'Mutation security validation',
    }),
    201,
  );

  assert.equal(typeof result.versionId, 'string');

  clonedVersionId = result.versionId;

  assert.notEqual(clonedVersionId, curriculumFixture.versionId);

  const version = await getVersion(curriculumDatabase, clonedVersionId);

  assert.equal(version.status, 'DRAFT');

  assert.equal(version.curriculum_id, curriculumFixture.curriculumId);

  assert.equal(version.created_by_user_id, fixture.userId);
});

test('clone preserves published source version', async () => {
  requireClone();

  const source = await getVersion(curriculumDatabase, curriculumFixture.versionId);

  assert.equal(source.status, 'PUBLISHED');
});

test('clone contains learning units and concepts', async () => {
  const versionId = requireClone();

  const units = await curriculumDatabase.query(
    `SELECT COUNT(*)::integer AS count
     FROM curriculum_units
     WHERE curriculum_version_id = $1`,
    [versionId],
  );

  const concepts = await curriculumDatabase.query(
    `SELECT COUNT(*)::integer AS count
     FROM learning_concepts
     WHERE curriculum_version_id = $1`,
    [versionId],
  );

  assert.ok(units.rows[0].count > 0);
  assert.ok(concepts.rows[0].count > 0);
});

test('review submission requires its own permission', async () => {
  const versionId = requireClone();

  try {
    await grant([PERMISSION.READ]);

    expectStatus(await transition(versionId, 'submit-for-review'), 403);

    const version = await getVersion(curriculumDatabase, versionId);

    assert.equal(version.status, 'DRAFT');
  } finally {
    await grant(permissions);
  }
});

test('publication body rejects forged actor identity', async () => {
  const versionId = requireClone();

  const before = await getAuditEvents(curriculumDatabase, versionId);

  expectStatus(
    await transition(versionId, 'submit-for-review', {
      body: {
        actorUserId: randomUUID(),
      },
    }),
    400,
  );

  const after = await getAuditEvents(curriculumDatabase, versionId);

  assert.deepEqual(after, before);
});

test('authorized review submission ignores forged actor header', async () => {
  const versionId = requireClone();

  const forgedActor = randomUUID();

  expectStatus(
    await transition(versionId, 'submit-for-review', {
      headers: {
        'X-Actor-User-Id': forgedActor,
      },
    }),
    200,
  );

  const version = await getVersion(curriculumDatabase, versionId);

  assert.equal(version.status, 'IN_REVIEW');

  const events = await getAuditEvents(curriculumDatabase, versionId);

  const event = events.find((item) => item.resulting_status === 'IN_REVIEW');

  assert.ok(event);
  assert.equal(event.actor_user_id, fixture.userId);
  assert.notEqual(event.actor_user_id, forgedActor);
  assert.equal(event.previous_status, 'DRAFT');
});

test('approval permission removal takes effect immediately', async () => {
  const versionId = requireClone();

  try {
    await grant(permissions.filter((permission) => permission !== PERMISSION.APPROVE));

    expectStatus(await transition(versionId, 'approve'), 403);

    const version = await getVersion(curriculumDatabase, versionId);

    assert.equal(version.status, 'IN_REVIEW');
  } finally {
    await grant(permissions);
  }
});

test('authorized approval persists reviewer identity', async () => {
  const versionId = requireClone();

  expectStatus(await transition(versionId, 'approve'), 200);

  const version = await getVersion(curriculumDatabase, versionId);

  assert.equal(version.status, 'APPROVED');

  assert.equal(version.reviewed_by_user_id, fixture.userId);
});

test('authorized publication persists publisher identity', async () => {
  const versionId = requireClone();

  expectStatus(await transition(versionId, 'publish'), 200);

  const version = await getVersion(curriculumDatabase, versionId);

  assert.equal(version.status, 'PUBLISHED');

  assert.equal(version.published_by_user_id, fixture.userId);

  assert.ok(version.published_at instanceof Date);
});

test('publication archives the superseded version', async () => {
  requireClone();

  const source = await getVersion(curriculumDatabase, curriculumFixture.versionId);

  assert.equal(source.status, 'ARCHIVED');
});

test('only one published version remains', async () => {
  requireClone();

  const result = await curriculumDatabase.query(
    `SELECT id
     FROM curriculum_versions
     WHERE curriculum_id = $1
       AND status = 'PUBLISHED'`,
    [curriculumFixture.curriculumId],
  );

  assert.equal(result.rowCount, 1);

  assert.equal(result.rows[0].id, clonedVersionId);
});

test('publication and supersession share operation identifier', async () => {
  const versionId = requireClone();

  const events = await getAuditEvents(curriculumDatabase, versionId);

  const published = events.find(
    (event) => event.previous_status === 'APPROVED' && event.resulting_status === 'PUBLISHED',
  );

  assert.ok(published);

  const previousEvents = await getAuditEvents(curriculumDatabase, curriculumFixture.versionId);

  const superseded = previousEvents.find(
    (event) => event.previous_status === 'PUBLISHED' && event.resulting_status === 'ARCHIVED',
  );

  assert.ok(superseded);

  assert.equal(published.operation_id, superseded.operation_id);

  assert.equal(superseded.replacement_version_id, versionId);

  assert.equal(published.actor_user_id, fixture.userId);

  assert.equal(superseded.actor_user_id, fixture.userId);
});

test('authorized audit API exposes persisted transitions', async () => {
  const versionId = requireClone();

  const result = expectStatus(
    await request(curriculum.baseUrl, `${versionPath(versionId)}/publication/audit`, {
      token: authenticated.accessToken,
    }),
    200,
  );

  assert.ok(Array.isArray(result.items));

  for (const status of ['IN_REVIEW', 'APPROVED', 'PUBLISHED']) {
    assert.ok(
      result.items.some(
        (event) => event.resultingStatus === status && event.actorUserId === fixture.userId,
      ),
    );
  }
});

test(
  'Identity context timeout fails closed',
  async () => {
    expectStatus(await readCurricula(), 200);

    try {
      proxy.setMode('timeout');

      expectStatus(await readCurricula(), 503);
    } finally {
      proxy.setMode('normal');
    }
  },
  { timeout: 20000 },
);

test('authorization recovers after Identity timeout', async () => {
  expectStatus(await readCurricula(), 200);
});

test('authorized archive persists final lifecycle state', async () => {
  const versionId = requireClone();

  expectStatus(await transition(versionId, 'archive'), 200);

  const version = await getVersion(curriculumDatabase, versionId);

  assert.equal(version.status, 'ARCHIVED');

  const events = await getAuditEvents(curriculumDatabase, versionId);

  assert.ok(
    events.some(
      (event) =>
        event.previous_status === 'PUBLISHED' &&
        event.resulting_status === 'ARCHIVED' &&
        event.actor_user_id === fixture.userId,
    ),
  );
});
