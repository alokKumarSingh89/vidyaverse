-- CreateEnum
CREATE TYPE "GuardianConsentAction" AS ENUM ('DECLARED', 'WITHDRAWN');

-- CreateEnum
CREATE TYPE "GuardianChildAuditAction" AS ENUM ('CHILD_CREATED', 'CHILD_UPDATED', 'CHILD_DELETED', 'CHILD_RESTORED', 'CONSENT_DECLARED', 'CONSENT_WITHDRAWN');

-- CreateTable
CREATE TABLE "consent_policy_versions" (
    "id" UUID NOT NULL,
    "policy_code" VARCHAR(100) NOT NULL,
    "version" VARCHAR(50) NOT NULL,
    "document_hash" VARCHAR(64) NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "consent_policy_versions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "guardian_consent_records" (
    "id" UUID NOT NULL,
    "relationship_id" UUID NOT NULL,
    "policy_version_id" UUID NOT NULL,
    "action" "GuardianConsentAction" NOT NULL,
    "actor_user_id" UUID NOT NULL,
    "actor_session_id" UUID NOT NULL,
    "recorded_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "guardian_consent_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "guardian_child_audit_events" (
    "id" UUID NOT NULL,
    "relationship_id" UUID NOT NULL,
    "actor_user_id" UUID NOT NULL,
    "actor_session_id" UUID NOT NULL,
    "action" "GuardianChildAuditAction" NOT NULL,
    "changed" BOOLEAN NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "guardian_child_audit_events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "consent_policy_versions_policy_code_version_key" ON "consent_policy_versions"("policy_code", "version");

-- CreateIndex
CREATE INDEX "guardian_consent_records_relationship_id_policy_version_id__idx" ON "guardian_consent_records"("relationship_id", "policy_version_id", "recorded_at");

-- CreateIndex
CREATE INDEX "guardian_consent_records_policy_version_id_idx" ON "guardian_consent_records"("policy_version_id");

-- CreateIndex
CREATE INDEX "guardian_child_audit_events_relationship_id_created_at_idx" ON "guardian_child_audit_events"("relationship_id", "created_at");

-- CreateIndex
CREATE INDEX "guardian_child_audit_events_actor_user_id_created_at_idx" ON "guardian_child_audit_events"("actor_user_id", "created_at");

-- AddForeignKey
ALTER TABLE "guardian_consent_records" ADD CONSTRAINT "guardian_consent_records_relationship_id_fkey" FOREIGN KEY ("relationship_id") REFERENCES "guardian_child_relationships"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "guardian_consent_records" ADD CONSTRAINT "guardian_consent_records_policy_version_id_fkey" FOREIGN KEY ("policy_version_id") REFERENCES "consent_policy_versions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "guardian_child_audit_events" ADD CONSTRAINT "guardian_child_audit_events_relationship_id_fkey" FOREIGN KEY ("relationship_id") REFERENCES "guardian_child_relationships"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Prevent empty policy identifiers.
ALTER TABLE "consent_policy_versions"
ADD CONSTRAINT "consent_policy_code_not_empty"
CHECK (length(btrim("policy_code")) > 0);

ALTER TABLE "consent_policy_versions"
ADD CONSTRAINT "consent_policy_version_not_empty"
CHECK (length(btrim("version")) > 0);

-- SHA-256 hexadecimal document digest.
ALTER TABLE "consent_policy_versions"
ADD CONSTRAINT "consent_policy_valid_document_hash"
CHECK ("document_hash" ~ '^[0-9a-f]{64}$');
