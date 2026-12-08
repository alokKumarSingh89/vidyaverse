import { createRequire } from 'node:module';
import { resolve } from 'node:path';

const require = createRequire(resolve('services/curriculum/package.json'));

const { Pool } = require('pg');

export function createCurriculumDatabase(databaseUrl) {
  return new Pool({
    connectionString: databaseUrl,
    max: 3,
    connectionTimeoutMillis: 5000,
    statement_timeout: 5000,
  });
}

export async function findCurriculumVersion(database) {
  const result = await database.query(
    `SELECT id, curriculum_id, status
     FROM curriculum_versions
     ORDER BY
       CASE WHEN status = 'PUBLISHED' THEN 0 ELSE 1 END,
       id
     LIMIT 1`,
  );

  if (result.rowCount !== 1) {
    throw new Error('Curriculum test version is missing. Run the Curriculum test seed.');
  }

  return result.rows[0];
}

export async function countVersions(database, curriculumId) {
  const result = await database.query(
    `SELECT COUNT(*)::integer AS count
     FROM curriculum_versions
     WHERE curriculum_id = $1`,
    [curriculumId],
  );

  return result.rows[0].count;
}

export async function countPublicationAuditEvents(database, versionId) {
  const result = await database.query(
    `SELECT COUNT(*)::integer AS count
     FROM curriculum_publication_audit_events
     WHERE curriculum_version_id = $1`,
    [versionId],
  );

  return result.rows[0].count;
}
