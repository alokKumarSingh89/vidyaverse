-- CreateEnum
CREATE TYPE "CurriculumPublicationAuditAction" AS ENUM ('SUBMITTED_FOR_REVIEW', 'APPROVED', 'CHANGES_REQUESTED', 'REOPENED', 'PUBLISHED', 'ARCHIVED', 'SUPERSEDED');

-- CreateTable
CREATE TABLE "curriculum_publication_audit_events" (
    "id" UUID NOT NULL,
    "curriculum_id" UUID NOT NULL,
    "curriculum_version_id" UUID NOT NULL,
    "actor_user_id" UUID NOT NULL,
    "action" "CurriculumPublicationAuditAction" NOT NULL,
    "previous_status" "CurriculumStatus" NOT NULL,
    "resulting_status" "CurriculumStatus" NOT NULL,
    "replacement_version_id" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "curriculum_publication_audit_events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "curriculum_publication_audit_events_curriculum_id_created_a_idx" ON "curriculum_publication_audit_events"("curriculum_id", "created_at");

-- CreateIndex
CREATE INDEX "curriculum_publication_audit_events_curriculum_version_id_c_idx" ON "curriculum_publication_audit_events"("curriculum_version_id", "created_at");

-- CreateIndex
CREATE INDEX "curriculum_publication_audit_events_actor_user_id_created_a_idx" ON "curriculum_publication_audit_events"("actor_user_id", "created_at");

-- CreateIndex
CREATE INDEX "curriculum_publication_audit_events_action_created_at_idx" ON "curriculum_publication_audit_events"("action", "created_at");


-- Publication audit lifecycle consistency.

ALTER TABLE curriculum_publication_audit_events
ADD CONSTRAINT publication_audit_transition_valid
CHECK (
  (
    action = 'SUBMITTED_FOR_REVIEW'
    AND previous_status = 'DRAFT'
    AND resulting_status = 'IN_REVIEW'
  )
  OR
  (
    action = 'APPROVED'
    AND previous_status = 'IN_REVIEW'
    AND resulting_status = 'APPROVED'
  )
  OR
  (
    action = 'CHANGES_REQUESTED'
    AND previous_status IN ('IN_REVIEW', 'APPROVED')
    AND resulting_status = 'CHANGES_REQUESTED'
  )
  OR
  (
    action = 'REOPENED'
    AND previous_status = 'CHANGES_REQUESTED'
    AND resulting_status = 'DRAFT'
  )
  OR
  (
    action = 'PUBLISHED'
    AND previous_status = 'APPROVED'
    AND resulting_status = 'PUBLISHED'
  )
  OR
  (
    action = 'ARCHIVED'
    AND previous_status IN (
      'DRAFT',
      'CHANGES_REQUESTED',
      'PUBLISHED'
    )
    AND resulting_status = 'ARCHIVED'
  )
  OR
  (
    action = 'SUPERSEDED'
    AND previous_status = 'PUBLISHED'
    AND resulting_status = 'ARCHIVED'
  )
);

ALTER TABLE curriculum_publication_audit_events
ADD CONSTRAINT publication_audit_replacement_valid
CHECK (
  (
    action = 'SUPERSEDED'
    AND replacement_version_id IS NOT NULL
    AND replacement_version_id <> curriculum_version_id
  )
  OR
  (
    action <> 'SUPERSEDED'
    AND replacement_version_id IS NULL
  )
);

CREATE OR REPLACE FUNCTION vv_reject_publication_audit_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'Publication audit events are append-only'
    USING ERRCODE = '23514';
END;
$$;

CREATE TRIGGER protect_publication_audit_events
BEFORE UPDATE OR DELETE
ON curriculum_publication_audit_events
FOR EACH ROW
EXECUTE FUNCTION vv_reject_publication_audit_mutation();

CREATE TRIGGER protect_publication_audit_truncate
BEFORE TRUNCATE
ON curriculum_publication_audit_events
FOR EACH STATEMENT
EXECUTE FUNCTION vv_reject_publication_audit_mutation();
