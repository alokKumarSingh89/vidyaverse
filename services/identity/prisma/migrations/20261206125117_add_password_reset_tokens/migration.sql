-- CreateTable
CREATE TABLE "password_reset_tokens" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "token_hash" VARCHAR(64) NOT NULL,
    "password_changed_at" TIMESTAMPTZ(3) NOT NULL,
    "expires_at" TIMESTAMPTZ(3) NOT NULL,
    "consumed_at" TIMESTAMPTZ(3),
    "revoked_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "password_reset_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "password_reset_tokens_token_hash_key" ON "password_reset_tokens"("token_hash");

-- CreateIndex
CREATE INDEX "password_reset_tokens_user_id_expires_at_idx" ON "password_reset_tokens"("user_id", "expires_at");

-- CreateIndex
CREATE INDEX "password_reset_tokens_expires_at_idx" ON "password_reset_tokens"("expires_at");

-- AddForeignKey
ALTER TABLE "password_reset_tokens" ADD CONSTRAINT "password_reset_tokens_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;


ALTER TABLE "password_reset_tokens"
ADD CONSTRAINT "password_reset_tokens_hash_format_check"
CHECK (
  "token_hash" ~ '^[a-f0-9]{64}$'
);

ALTER TABLE "password_reset_tokens"
ADD CONSTRAINT "password_reset_tokens_expiration_check"
CHECK (
  "expires_at" > "created_at"
);

ALTER TABLE "password_reset_tokens"
ADD CONSTRAINT "password_reset_tokens_consumed_at_check"
CHECK (
  "consumed_at" IS NULL
  OR "consumed_at" >= "created_at"
);

ALTER TABLE "password_reset_tokens"
ADD CONSTRAINT "password_reset_tokens_revoked_at_check"
CHECK (
  "revoked_at" IS NULL
  OR "revoked_at" >= "created_at"
);

ALTER TABLE "password_reset_tokens"
ADD CONSTRAINT "password_reset_tokens_terminal_state_check"
CHECK (
  "consumed_at" IS NULL
  OR "revoked_at" IS NULL
);

CREATE UNIQUE INDEX
  "password_reset_tokens_one_current_token_per_user"
ON "password_reset_tokens" ("user_id")
WHERE
  "consumed_at" IS NULL
  AND "revoked_at" IS NULL;