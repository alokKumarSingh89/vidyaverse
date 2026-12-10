-- CreateEnum
CREATE TYPE "AccountDeletionSource" AS ENUM ('ADMINISTRATION', 'GUARDIAN');

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "deletion_source" "AccountDeletionSource";

-- A non-deleted account cannot retain deletion provenance.
ALTER TABLE "users"
ADD CONSTRAINT "users_deletion_source_requires_deletion"
CHECK (
    "deletion_source" IS NULL
    OR "deleted_at" IS NOT NULL
);
