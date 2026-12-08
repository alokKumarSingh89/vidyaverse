export const PERMISSION = Object.freeze({
  READ: 'curriculum.read',
  CLONE: 'curriculum.clone',
  UPDATE: 'curriculum.update',
  SUBMIT_FOR_REVIEW: 'curriculum.review.submit',
  APPROVE: 'curriculum.approve',
  REQUEST_CHANGES: 'curriculum.changes.request',
  REOPEN_DRAFT: 'curriculum.draft.reopen',
  PUBLISH: 'curriculum.publish',
  ARCHIVE: 'curriculum.archive',
  AUDIT_READ: 'curriculum.audit.read',
});

export async function snapshotPermissions(database, roleId) {
  const result = await database.query(
    `SELECT permission_id, assigned_at
     FROM role_permissions
     WHERE role_id = $1`,
    [roleId],
  );

  return result.rows;
}

export async function setPermissions(database, roleId, codes) {
  const client = await database.connect();

  try {
    await client.query('BEGIN');

    const uniqueCodes = [...new Set(codes)];

    const permissions = await client.query(
      `SELECT id, code
       FROM permissions
       WHERE code = ANY($1::text[])`,
      [uniqueCodes],
    );

    if (permissions.rowCount !== uniqueCodes.length) {
      throw new Error('Required permission catalog is missing');
    }

    await client.query(
      'DELETE FROM role_permissions WHERE role_id = $1',
      [roleId],
    );

    for (const permission of permissions.rows) {
      await client.query(
        `INSERT INTO role_permissions
          (role_id, permission_id, assigned_at)
         VALUES ($1, $2, NOW())`,
        [roleId, permission.id],
      );
    }

    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

export async function restorePermissions(database, roleId, snapshot) {
  const client = await database.connect();

  try {
    await client.query('BEGIN');

    await client.query(
      'DELETE FROM role_permissions WHERE role_id = $1',
      [roleId],
    );

    for (const permission of snapshot) {
      await client.query(
        `INSERT INTO role_permissions
          (role_id, permission_id, assigned_at)
         VALUES ($1, $2, $3)`,
        [roleId, permission.permission_id, permission.assigned_at],
      );
    }

    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}
