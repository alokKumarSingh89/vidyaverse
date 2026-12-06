ALTER TABLE "users"
ADD CONSTRAINT "users_email_normalized_check"
CHECK (
    "email" IS NULL
    OR (
        "email" = LOWER(BTRIM("email"))
        AND LENGTH("email") > 0
    )
);