BEGIN;

ALTER TABLE "curriculum_publication_audit_events"
ADD COLUMN "operation_id" UUID NOT NULL
DEFAULT gen_random_uuid();

ALTER TABLE "curriculum_publication_audit_events"
ALTER COLUMN "operation_id" DROP DEFAULT;

CREATE INDEX
  "curriculum_publication_audit_events_operation_id_idx"
ON "curriculum_publication_audit_events" (
  "operation_id"
);

CREATE UNIQUE INDEX
  "publication_audit_operation_version_unique"
ON "curriculum_publication_audit_events" (
  "operation_id",
  "curriculum_version_id"
);

COMMIT;
