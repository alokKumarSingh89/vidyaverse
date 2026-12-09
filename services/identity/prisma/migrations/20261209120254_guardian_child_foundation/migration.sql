-- CreateEnum
CREATE TYPE "GuardianChildRelationshipStatus" AS ENUM ('ACTIVE', 'ENDED');

-- CreateTable
CREATE TABLE "child_profiles" (
    "user_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "child_profiles_pkey" PRIMARY KEY ("user_id")
);

-- CreateTable
CREATE TABLE "guardian_child_relationships" (
    "id" UUID NOT NULL,
    "guardian_user_id" UUID NOT NULL,
    "child_user_id" UUID NOT NULL,
    "status" "GuardianChildRelationshipStatus" NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,
    "ended_at" TIMESTAMPTZ(3),

    CONSTRAINT "guardian_child_relationships_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "guardian_child_relationships_guardian_user_id_status_idx" ON "guardian_child_relationships"("guardian_user_id", "status");

-- CreateIndex
CREATE INDEX "guardian_child_relationships_child_user_id_status_idx" ON "guardian_child_relationships"("child_user_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "guardian_child_relationships_guardian_user_id_child_user_id_key" ON "guardian_child_relationships"("guardian_user_id", "child_user_id");

-- AddForeignKey
ALTER TABLE "child_profiles" ADD CONSTRAINT "child_profiles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "guardian_child_relationships" ADD CONSTRAINT "guardian_child_relationships_guardian_user_id_fkey" FOREIGN KEY ("guardian_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "guardian_child_relationships" ADD CONSTRAINT "guardian_child_relationships_child_user_id_fkey" FOREIGN KEY ("child_user_id") REFERENCES "child_profiles"("user_id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- A guardian cannot be their own child.
ALTER TABLE "guardian_child_relationships"
ADD CONSTRAINT "guardian_child_no_self_relationship"
CHECK ("guardian_user_id" <> "child_user_id");

-- Relationship status and termination metadata must agree.
ALTER TABLE "guardian_child_relationships"
ADD CONSTRAINT "guardian_child_valid_lifecycle"
CHECK (
  (
    "status" = 'ACTIVE'
    AND "ended_at" IS NULL
  )
  OR
  (
    "status" = 'ENDED'
    AND "ended_at" IS NOT NULL
    AND "ended_at" >= "created_at"
  )
);
