-- CreateEnum
CREATE TYPE "RefreshTokenFamilyStatus" AS ENUM ('ACTIVE', 'REVOKED', 'COMPROMISED', 'EXPIRED');

-- CreateEnum
CREATE TYPE "RefreshTokenRevocationReason" AS ENUM ('USER_LOGOUT', 'USER_LOGOUT_ALL', 'DEVICE_REMOVED', 'PASSWORD_CHANGED', 'ACCOUNT_SUSPENDED', 'TOKEN_REUSE', 'ADMIN_REVOKED', 'SECURITY_POLICY');

-- CreateTable
CREATE TABLE "refresh_token_families" (
    "id" UUID NOT NULL,
    "session_id" UUID NOT NULL,
    "status" "RefreshTokenFamilyStatus" NOT NULL DEFAULT 'ACTIVE',
    "expires_at" TIMESTAMPTZ(3) NOT NULL,
    "revoked_at" TIMESTAMPTZ(3),
    "compromised_at" TIMESTAMPTZ(3),
    "revocation_reason" "RefreshTokenRevocationReason",
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "refresh_token_families_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "refresh_tokens" (
    "id" UUID NOT NULL,
    "family_id" UUID NOT NULL,
    "token_hash" VARCHAR(64) NOT NULL,
    "generation" INTEGER NOT NULL DEFAULT 0,
    "issued_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expires_at" TIMESTAMPTZ(3) NOT NULL,
    "consumed_at" TIMESTAMPTZ(3),
    "revoked_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "refresh_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "refresh_token_families_session_id_key" ON "refresh_token_families"("session_id");

-- CreateIndex
CREATE INDEX "refresh_token_families_status_expires_at_idx" ON "refresh_token_families"("status", "expires_at");

-- CreateIndex
CREATE UNIQUE INDEX "refresh_tokens_token_hash_key" ON "refresh_tokens"("token_hash");

-- CreateIndex
CREATE INDEX "refresh_tokens_expires_at_idx" ON "refresh_tokens"("expires_at");

-- CreateIndex
CREATE UNIQUE INDEX "refresh_tokens_family_id_generation_key" ON "refresh_tokens"("family_id", "generation");

-- AddForeignKey
ALTER TABLE "refresh_token_families" ADD CONSTRAINT "refresh_token_families_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "refresh_tokens" ADD CONSTRAINT "refresh_tokens_family_id_fkey" FOREIGN KEY ("family_id") REFERENCES "refresh_token_families"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Refresh token family expiration must follow creation.

ALTER TABLE "refresh_token_families"
ADD CONSTRAINT "refresh_token_families_expiration_check"
CHECK (
    "expires_at" > "created_at"
);

-- Enforce consistent family lifecycle state.

ALTER TABLE "refresh_token_families"
ADD CONSTRAINT "refresh_token_families_status_check"
CHECK (
    (
        "status" IN ('ACTIVE', 'EXPIRED')
        AND "revoked_at" IS NULL
        AND "compromised_at" IS NULL
        AND "revocation_reason" IS NULL
    )
    OR
    (
        "status" = 'REVOKED'
        AND "revoked_at" IS NOT NULL
        AND "compromised_at" IS NULL
        AND "revocation_reason" IS NOT NULL
        AND "revocation_reason" <> 'TOKEN_REUSE'
    )
    OR
    (
        "status" = 'COMPROMISED'
        AND "revoked_at" IS NOT NULL
        AND "compromised_at" IS NOT NULL
        AND "revocation_reason" IS NOT NULL
        AND "revocation_reason" = 'TOKEN_REUSE'
    )
);

-- Enforce SHA-256 hexadecimal representation.

ALTER TABLE "refresh_tokens"
ADD CONSTRAINT "refresh_tokens_hash_format_check"
CHECK (
    "token_hash" ~ '^[0-9a-f]{64}$'
);

-- Enforce valid token generation.

ALTER TABLE "refresh_tokens"
ADD CONSTRAINT "refresh_tokens_generation_check"
CHECK (
    "generation" >= 0
);

-- Enforce valid token expiration.

ALTER TABLE "refresh_tokens"
ADD CONSTRAINT "refresh_tokens_expiration_check"
CHECK (
    "expires_at" > "issued_at"
);

-- Prevent invalid consumption timestamps.

ALTER TABLE "refresh_tokens"
ADD CONSTRAINT "refresh_tokens_consumed_at_check"
CHECK (
    "consumed_at" IS NULL
    OR "consumed_at" >= "issued_at"
);

-- Prevent invalid revocation timestamps.

ALTER TABLE "refresh_tokens"
ADD CONSTRAINT "refresh_tokens_revoked_at_check"
CHECK (
    "revoked_at" IS NULL
    OR "revoked_at" >= "issued_at"
);

-- Only one unconsumed, unrevoked token per family.

CREATE UNIQUE INDEX "refresh_tokens_one_current_token_per_family"
ON "refresh_tokens" ("family_id")
WHERE
    "consumed_at" IS NULL
    AND "revoked_at" IS NULL;