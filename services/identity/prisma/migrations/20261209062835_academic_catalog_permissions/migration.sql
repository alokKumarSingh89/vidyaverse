BEGIN;

-- Serialize permission provisioning with role management.
SELECT pg_advisory_xact_lock(1447641921, 1);

CREATE TEMP TABLE new_catalog_permissions (
    code TEXT PRIMARY KEY,
    name TEXT NOT NULL
) ON COMMIT DROP;

INSERT INTO new_catalog_permissions (code, name)
VALUES
  ('curriculum.delete', 'Delete curriculum'),
  ('curriculum.education-system.read', 'View education system'),
  ('curriculum.education-system.create', 'Create education system'),
  ('curriculum.education-system.update', 'Edit education system'),
  ('curriculum.education-system.delete', 'Delete education system'),
  ('curriculum.academic-authority.read', 'View academic authority'),
  ('curriculum.academic-authority.create', 'Create academic authority'),
  ('curriculum.academic-authority.update', 'Edit academic authority'),
  ('curriculum.academic-authority.delete', 'Delete academic authority'),
  ('curriculum.education-stage.read', 'View education stage'),
  ('curriculum.education-stage.create', 'Create education stage'),
  ('curriculum.education-stage.update', 'Edit education stage'),
  ('curriculum.education-stage.delete', 'Delete education stage'),
  ('curriculum.academic-program.read', 'View academic program'),
  ('curriculum.academic-program.create', 'Create academic program'),
  ('curriculum.academic-program.update', 'Edit academic program'),
  ('curriculum.academic-program.delete', 'Delete academic program'),
  ('curriculum.academic-level.read', 'View academic level'),
  ('curriculum.academic-level.create', 'Create academic level'),
  ('curriculum.academic-level.update', 'Edit academic level'),
  ('curriculum.academic-level.delete', 'Delete academic level'),
  ('curriculum.academic-term.read', 'View academic term'),
  ('curriculum.academic-term.create', 'Create academic term'),
  ('curriculum.academic-term.update', 'Edit academic term'),
  ('curriculum.academic-term.delete', 'Delete academic term'),
  ('curriculum.academic-specialization.read', 'View academic specialization'),
  ('curriculum.academic-specialization.create', 'Create academic specialization'),
  ('curriculum.academic-specialization.update', 'Edit academic specialization'),
  ('curriculum.academic-specialization.delete', 'Delete academic specialization'),
  ('curriculum.subject.read', 'View subject'),
  ('curriculum.subject.create', 'Create subject'),
  ('curriculum.subject.update', 'Edit subject'),
  ('curriculum.subject.delete', 'Delete subject'),
  ('curriculum.program-course.read', 'View program course'),
  ('curriculum.program-course.create', 'Create program course'),
  ('curriculum.program-course.update', 'Edit program course'),
  ('curriculum.program-course.delete', 'Delete program course');

INSERT INTO permissions (
    id,
    code,
    name,
    created_at,
    updated_at
)
SELECT
    gen_random_uuid(),
    code,
    name,
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP
FROM new_catalog_permissions
ON CONFLICT (code) DO NOTHING;

INSERT INTO role_permissions (
    role_id,
    permission_id,
    assigned_at
)
SELECT
    r.id,
    p.id,
    CURRENT_TIMESTAMP
FROM roles r
CROSS JOIN permissions p
INNER JOIN new_catalog_permissions n ON n.code = p.code
WHERE r.code = 'SUPER_ADMIN'
ON CONFLICT (role_id, permission_id) DO NOTHING;

COMMIT;
