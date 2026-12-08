BEGIN;

CREATE TEMP TABLE super_admin_permission_changes (
    role_id UUID NOT NULL,
    permission_id UUID NOT NULL
) ON COMMIT DROP;

WITH inserted_grants AS (
    INSERT INTO role_permissions (
        role_id,
        permission_id,
        assigned_at
    )
    SELECT
        roles.id,
        permissions.id,
        CURRENT_TIMESTAMP
    FROM roles
    CROSS JOIN permissions
    WHERE roles.code = 'SUPER_ADMIN'
      AND permissions.code IN (
        'identity.user.read',
        'identity.user.list',
        'identity.role.read',
        'identity.role.assign',
        'identity.role.revoke',
        'identity.permission.read',
        'identity.audit.read',
        'curriculum.read',
        'curriculum.create',
        'curriculum.update',
        'curriculum.clone',
        'curriculum.review.submit',
        'curriculum.approve',
        'curriculum.changes.request',
        'curriculum.draft.reopen',
        'curriculum.publish',
        'curriculum.archive',
        'curriculum.audit.read'
      )
    ON CONFLICT (role_id, permission_id)
    DO NOTHING
    RETURNING role_id, permission_id
)
INSERT INTO super_admin_permission_changes (
    role_id,
    permission_id
)
SELECT role_id, permission_id
FROM inserted_grants;


UPDATE users
SET
    auth_version = auth_version + 1,
    updated_at = clock_timestamp()
WHERE id IN (
    SELECT user_roles.user_id
    FROM user_roles
    INNER JOIN super_admin_permission_changes changes
        ON changes.role_id = user_roles.role_id
);

UPDATE sessions
SET
    status = 'REVOKED',
    revoked_at = clock_timestamp(),
    revocation_reason = 'SECURITY_POLICY',
    updated_at = clock_timestamp()
WHERE status = 'ACTIVE'
  AND revoked_at IS NULL
  AND user_id IN (
      SELECT user_roles.user_id
      FROM user_roles
      INNER JOIN super_admin_permission_changes changes
          ON changes.role_id = user_roles.role_id
  );

COMMIT;
