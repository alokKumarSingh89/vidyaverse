-- AlterEnum
ALTER TYPE "AccountLifecycleAction" ADD VALUE 'ACCOUNT_RESTORED';

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "status_before_deletion" "UserStatus";
