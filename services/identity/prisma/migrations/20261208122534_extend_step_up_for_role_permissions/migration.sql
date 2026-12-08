-- AlterEnum
ALTER TYPE "StepUpOperation" ADD VALUE 'UPDATE_ROLE_PERMISSIONS';

-- AlterTable
ALTER TABLE "step_up_challenges" ADD COLUMN     "requestDigest" VARCHAR(64);
