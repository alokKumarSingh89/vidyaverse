import { createRequire } from 'node:module';
import { resolve } from 'node:path';

const require = createRequire(
  resolve('services/curriculum/package.json'),
);

const { Pool } = require('pg');

export function createCurriculumDatabase(databaseUrl) {
  return new Pool({
    connectionString: databaseUrl,
    max: 3,
    connectionTimeoutMillis: 5000,
    statement_timeout: 5000,
  });
}

export async function findPublishedVersion(database) {
  const result = await database.query(
    `SELECT id, curriculum_id
     FROM curriculum_versions
     WHERE status = 'PUBLISHED'
     ORDER BY id
     LIMIT 1`,
  );

  if (result.rowCount !== 1) {
    throw new Error('Published Curriculum test fixture is required');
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
