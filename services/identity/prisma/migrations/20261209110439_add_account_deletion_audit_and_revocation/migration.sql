-- AlterEnum
ALTER TYPE "AccountLifecycleAction" ADD VALUE 'ACCOUNT_DELETED';

-- AlterEnum
ALTER TYPE "RefreshTokenRevocationReason" ADD VALUE 'ACCOUNT_DELETED';

-- AlterEnum
ALTER TYPE "SessionRevocationReason" ADD VALUE 'ACCOUNT_DELETED';
