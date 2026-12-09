BEGIN;

SELECT pg_advisory_xact_lock(1447641921, 1);

CREATE TEMP TABLE affected_catalog_users (
    user_id UUID PRIMARY KEY
) ON COMMIT DROP;

INSERT INTO affected_catalog_users (user_id)
SELECT DISTINCT user_roles.user_id
FROM user_roles
INNER JOIN roles
    ON roles.id = user_roles.role_id
WHERE roles.code = 'SUPER_ADMIN';

UPDATE users
SET
    auth_version = auth_version + 1,
    updated_at = clock_timestamp()
WHERE id IN (
    SELECT user_id
    FROM affected_catalog_users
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
      SELECT user_id
      FROM affected_catalog_users
  );

COMMIT;
