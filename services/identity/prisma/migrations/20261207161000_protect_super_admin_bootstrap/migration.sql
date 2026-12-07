CREATE TABLE super_admin_bootstrap_state (
    id SMALLINT PRIMARY KEY DEFAULT 1,
    provisioned_at TIMESTAMPTZ(3) NOT NULL
        DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT super_admin_bootstrap_singleton
        CHECK (id = 1)
);

-- Preserve existing provisioning history.
INSERT INTO super_admin_bootstrap_state (
    id,
    provisioned_at
)
SELECT
    1,
    MIN(created_at)
FROM security_audit_events
WHERE action = 'SUPER_ADMIN_PROVISIONED'
HAVING COUNT(*) > 0
ON CONFLICT (id) DO NOTHING;

-- Protect databases that already contain a SUPER_ADMIN.
INSERT INTO super_admin_bootstrap_state (id)
SELECT 1
WHERE EXISTS (
    SELECT 1
    FROM user_roles ur
    INNER JOIN roles r
        ON r.id = ur.role_id
    WHERE r.code = 'SUPER_ADMIN'
)
ON CONFLICT (id) DO NOTHING;

CREATE FUNCTION register_super_admin_bootstrap()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    IF NEW.action = 'SUPER_ADMIN_PROVISIONED' THEN
        INSERT INTO super_admin_bootstrap_state (id)
        VALUES (1);
    END IF;

    RETURN NEW;
END;
$$;

CREATE TRIGGER register_super_admin_bootstrap_trigger
BEFORE INSERT ON security_audit_events
FOR EACH ROW
EXECUTE FUNCTION register_super_admin_bootstrap();

CREATE FUNCTION protect_super_admin_bootstrap_state()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    RAISE EXCEPTION
        'SUPER_ADMIN bootstrap state cannot be modified';
END;
$$;

CREATE TRIGGER protect_super_admin_bootstrap_state_trigger
BEFORE UPDATE OR DELETE
ON super_admin_bootstrap_state
FOR EACH ROW
EXECUTE FUNCTION protect_super_admin_bootstrap_state();

CREATE TRIGGER protect_super_admin_bootstrap_truncate_trigger
BEFORE TRUNCATE
ON super_admin_bootstrap_state
FOR EACH STATEMENT
EXECUTE FUNCTION protect_super_admin_bootstrap_state();

CREATE INDEX security_audit_events_cursor_idx
ON security_audit_events (
    created_at DESC,
    id DESC
);