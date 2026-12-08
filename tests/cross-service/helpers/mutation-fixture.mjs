import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execute = promisify(execFile);

export async function createMutationFixture(configuration) {
  const { stdout } = await execute(
    'pnpm',
    ['exec', 'tsx', 'test/cross-service/create-curriculum-fixture.ts'],
    {
      cwd: configuration.cwd,
      env: {
        ...configuration.env,
        DATABASE_URL: configuration.databaseUrl,
        NODE_ENV: 'test',
      },
      timeout: 60000,
      maxBuffer: 1024 * 1024,
    },
  );

  const fixture = JSON.parse(stdout.trim());

  if (typeof fixture.curriculumId !== 'string' || typeof fixture.versionId !== 'string') {
    throw new Error('Invalid Curriculum mutation fixture');
  }

  return fixture;
}

export async function getVersion(database, versionId) {
  const result = await database.query(
    `SELECT
       id,
       curriculum_id,
       status,
       created_by_user_id,
       reviewed_by_user_id,
       published_by_user_id,
       published_at
     FROM curriculum_versions
     WHERE id = $1`,
    [versionId],
  );

  if (result.rowCount !== 1) {
    throw new Error('Curriculum version not found');
  }

  return result.rows[0];
}

export async function getAuditEvents(database, versionId) {
  const result = await database.query(
    `SELECT
       id,
       operation_id,
       actor_user_id,
       action,
       previous_status,
       resulting_status,
       replacement_version_id
     FROM curriculum_publication_audit_events
     WHERE curriculum_version_id = $1
     ORDER BY created_at, id`,
    [versionId],
  );

  return result.rows;
}
