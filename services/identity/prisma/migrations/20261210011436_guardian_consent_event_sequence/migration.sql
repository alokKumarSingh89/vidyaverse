/*
  Warnings:

  - A unique constraint covering the columns `[event_sequence]` on the table `guardian_consent_records` will be added. If there are existing duplicate values, this will fail.

*/
-- DropIndex
DROP INDEX "guardian_consent_records_relationship_id_policy_version_id__idx";

-- AlterTable
ALTER TABLE "guardian_consent_records" ADD COLUMN     "event_sequence" BIGSERIAL NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "guardian_consent_records_event_sequence_key" ON "guardian_consent_records"("event_sequence");

-- CreateIndex
CREATE INDEX "guardian_consent_records_relationship_id_policy_version_id__idx" ON "guardian_consent_records"("relationship_id", "policy_version_id", "event_sequence");
