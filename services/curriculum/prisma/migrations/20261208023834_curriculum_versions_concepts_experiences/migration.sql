-- CreateEnum
CREATE TYPE "CurriculumStatus" AS ENUM ('DRAFT', 'IN_REVIEW', 'CHANGES_REQUESTED', 'APPROVED', 'PUBLISHED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "CurriculumUnitType" AS ENUM ('MODULE', 'UNIT', 'CHAPTER', 'SECTION', 'TOPIC', 'SUBTOPIC', 'LESSON');

-- CreateEnum
CREATE TYPE "LearningConceptType" AS ENUM ('THEORY', 'VISUAL', 'INTERACTIVE', 'SIMULATION', 'EXPERIMENT', 'PRACTICAL', 'CASE_STUDY', 'RESEARCH', 'PROJECT', 'GAME_BASED', 'STORY_BASED');

-- CreateEnum
CREATE TYPE "LearningDifficulty" AS ENUM ('BEGINNER', 'INTERMEDIATE', 'ADVANCED', 'EXPERT');

-- CreateEnum
CREATE TYPE "LearningPhase" AS ENUM ('LEARN', 'VISUALIZE', 'EXPERIMENT', 'PRACTISE', 'EVALUATE', 'MASTER');

-- CreateEnum
CREATE TYPE "LearningExperienceType" AS ENUM ('INTERACTIVE_2D', 'INTERACTIVE_3D', 'SIMULATION', 'VIRTUAL_LAB', 'MATHEMATICAL_VISUALIZATION', 'INTERACTIVE_STORY', 'EDUCATIONAL_GAME', 'ENGINEERING_ASSEMBLY', 'GUIDED_EXPERIMENT', 'AUGMENTED_REALITY', 'VIRTUAL_REALITY');

-- CreateEnum
CREATE TYPE "LearningRenderer" AS ENUM ('SVG', 'CANVAS_2D', 'THREE_JS', 'PHYSICS_3D', 'MATHEMATICS', 'WEB_XR');

-- CreateEnum
CREATE TYPE "LearningObjectiveType" AS ENUM ('KNOWLEDGE', 'UNDERSTANDING', 'APPLICATION', 'ANALYSIS', 'EVALUATION', 'CREATION');

-- CreateTable
CREATE TABLE "curricula" (
    "id" UUID NOT NULL,
    "program_course_id" UUID NOT NULL,
    "code" VARCHAR(80) NOT NULL,
    "name" VARCHAR(200) NOT NULL,
    "description" TEXT,
    "status" "CatalogStatus" NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "curricula_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "curriculum_versions" (
    "id" UUID NOT NULL,
    "curriculum_id" UUID NOT NULL,
    "version" INTEGER NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "description" TEXT,
    "status" "CurriculumStatus" NOT NULL DEFAULT 'DRAFT',
    "change_summary" TEXT,
    "default_locale" VARCHAR(35) NOT NULL DEFAULT 'en',
    "published_at" TIMESTAMPTZ(3),
    "created_by_user_id" UUID,
    "reviewed_by_user_id" UUID,
    "published_by_user_id" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "curriculum_versions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "curriculum_units" (
    "id" UUID NOT NULL,
    "curriculum_version_id" UUID NOT NULL,
    "parent_unit_id" UUID,
    "code" VARCHAR(80) NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "description" TEXT,
    "type" "CurriculumUnitType" NOT NULL,
    "sort_order" INTEGER NOT NULL,
    "estimated_minutes" INTEGER,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "curriculum_units_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "learning_concepts" (
    "id" UUID NOT NULL,
    "curriculum_version_id" UUID NOT NULL,
    "curriculum_unit_id" UUID NOT NULL,
    "code" VARCHAR(80) NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "description" TEXT,
    "type" "LearningConceptType" NOT NULL,
    "difficulty" "LearningDifficulty" NOT NULL DEFAULT 'BEGINNER',
    "sort_order" INTEGER NOT NULL,
    "estimated_minutes" INTEGER,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "learning_concepts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "learning_objectives" (
    "id" UUID NOT NULL,
    "learning_concept_id" UUID NOT NULL,
    "code" VARCHAR(80) NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "description" TEXT,
    "type" "LearningObjectiveType" NOT NULL,
    "sort_order" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "learning_objectives_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "learning_concept_prerequisites" (
    "id" UUID NOT NULL,
    "curriculum_version_id" UUID NOT NULL,
    "learning_concept_id" UUID NOT NULL,
    "prerequisite_concept_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "learning_concept_prerequisites_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "learning_experiences" (
    "id" UUID NOT NULL,
    "learning_concept_id" UUID NOT NULL,
    "code" VARCHAR(80) NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "description" TEXT,
    "type" "LearningExperienceType" NOT NULL,
    "phase" "LearningPhase" NOT NULL,
    "renderer" "LearningRenderer" NOT NULL,
    "renderer_version" VARCHAR(30) NOT NULL,
    "schema_version" INTEGER NOT NULL DEFAULT 1,
    "configuration" JSONB NOT NULL,
    "sort_order" INTEGER NOT NULL,
    "estimated_minutes" INTEGER,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "learning_experiences_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "curriculum_unit_translations" (
    "id" UUID NOT NULL,
    "curriculum_unit_id" UUID NOT NULL,
    "locale" VARCHAR(35) NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "description" TEXT,

    CONSTRAINT "curriculum_unit_translations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "learning_concept_translations" (
    "id" UUID NOT NULL,
    "learning_concept_id" UUID NOT NULL,
    "locale" VARCHAR(35) NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "description" TEXT,

    CONSTRAINT "learning_concept_translations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "learning_experience_translations" (
    "id" UUID NOT NULL,
    "learning_experience_id" UUID NOT NULL,
    "locale" VARCHAR(35) NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "description" TEXT,

    CONSTRAINT "learning_experience_translations_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "curricula_status_idx" ON "curricula"("status");

-- CreateIndex
CREATE UNIQUE INDEX "curricula_program_course_id_code_key" ON "curricula"("program_course_id", "code");

-- CreateIndex
CREATE INDEX "curriculum_versions_curriculum_id_status_idx" ON "curriculum_versions"("curriculum_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "curriculum_versions_curriculum_id_version_key" ON "curriculum_versions"("curriculum_id", "version");

-- CreateIndex
CREATE INDEX "curriculum_units_curriculum_version_id_parent_unit_id_sort__idx" ON "curriculum_units"("curriculum_version_id", "parent_unit_id", "sort_order");

-- CreateIndex
CREATE UNIQUE INDEX "curriculum_units_curriculum_version_id_code_key" ON "curriculum_units"("curriculum_version_id", "code");

-- CreateIndex
CREATE UNIQUE INDEX "curriculum_units_id_curriculum_version_id_key" ON "curriculum_units"("id", "curriculum_version_id");

-- CreateIndex
CREATE INDEX "learning_concepts_curriculum_unit_id_sort_order_idx" ON "learning_concepts"("curriculum_unit_id", "sort_order");

-- CreateIndex
CREATE UNIQUE INDEX "learning_concepts_curriculum_version_id_code_key" ON "learning_concepts"("curriculum_version_id", "code");

-- CreateIndex
CREATE UNIQUE INDEX "learning_concepts_id_curriculum_version_id_key" ON "learning_concepts"("id", "curriculum_version_id");

-- CreateIndex
CREATE INDEX "learning_objectives_learning_concept_id_sort_order_idx" ON "learning_objectives"("learning_concept_id", "sort_order");

-- CreateIndex
CREATE UNIQUE INDEX "learning_objectives_learning_concept_id_code_key" ON "learning_objectives"("learning_concept_id", "code");

-- CreateIndex
CREATE INDEX "learning_concept_prerequisites_prerequisite_concept_id_idx" ON "learning_concept_prerequisites"("prerequisite_concept_id");

-- CreateIndex
CREATE UNIQUE INDEX "learning_concept_prerequisites_learning_concept_id_prerequi_key" ON "learning_concept_prerequisites"("learning_concept_id", "prerequisite_concept_id");

-- CreateIndex
CREATE INDEX "learning_experiences_learning_concept_id_sort_order_idx" ON "learning_experiences"("learning_concept_id", "sort_order");

-- CreateIndex
CREATE INDEX "learning_experiences_type_renderer_idx" ON "learning_experiences"("type", "renderer");

-- CreateIndex
CREATE UNIQUE INDEX "learning_experiences_learning_concept_id_code_key" ON "learning_experiences"("learning_concept_id", "code");

-- CreateIndex
CREATE UNIQUE INDEX "curriculum_unit_translations_curriculum_unit_id_locale_key" ON "curriculum_unit_translations"("curriculum_unit_id", "locale");

-- CreateIndex
CREATE UNIQUE INDEX "learning_concept_translations_learning_concept_id_locale_key" ON "learning_concept_translations"("learning_concept_id", "locale");

-- CreateIndex
CREATE UNIQUE INDEX "learning_experience_translations_learning_experience_id_loc_key" ON "learning_experience_translations"("learning_experience_id", "locale");

-- AddForeignKey
ALTER TABLE "curricula" ADD CONSTRAINT "curricula_program_course_id_fkey" FOREIGN KEY ("program_course_id") REFERENCES "program_courses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "curriculum_versions" ADD CONSTRAINT "curriculum_versions_curriculum_id_fkey" FOREIGN KEY ("curriculum_id") REFERENCES "curricula"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "curriculum_units" ADD CONSTRAINT "curriculum_units_curriculum_version_id_fkey" FOREIGN KEY ("curriculum_version_id") REFERENCES "curriculum_versions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "curriculum_units" ADD CONSTRAINT "curriculum_units_parent_unit_id_curriculum_version_id_fkey" FOREIGN KEY ("parent_unit_id", "curriculum_version_id") REFERENCES "curriculum_units"("id", "curriculum_version_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "learning_concepts" ADD CONSTRAINT "learning_concepts_curriculum_unit_id_curriculum_version_id_fkey" FOREIGN KEY ("curriculum_unit_id", "curriculum_version_id") REFERENCES "curriculum_units"("id", "curriculum_version_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "learning_objectives" ADD CONSTRAINT "learning_objectives_learning_concept_id_fkey" FOREIGN KEY ("learning_concept_id") REFERENCES "learning_concepts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "learning_concept_prerequisites" ADD CONSTRAINT "learning_concept_prerequisites_learning_concept_id_curricu_fkey" FOREIGN KEY ("learning_concept_id", "curriculum_version_id") REFERENCES "learning_concepts"("id", "curriculum_version_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "learning_concept_prerequisites" ADD CONSTRAINT "learning_concept_prerequisites_prerequisite_concept_id_cur_fkey" FOREIGN KEY ("prerequisite_concept_id", "curriculum_version_id") REFERENCES "learning_concepts"("id", "curriculum_version_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "learning_experiences" ADD CONSTRAINT "learning_experiences_learning_concept_id_fkey" FOREIGN KEY ("learning_concept_id") REFERENCES "learning_concepts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "curriculum_unit_translations" ADD CONSTRAINT "curriculum_unit_translations_curriculum_unit_id_fkey" FOREIGN KEY ("curriculum_unit_id") REFERENCES "curriculum_units"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "learning_concept_translations" ADD CONSTRAINT "learning_concept_translations_learning_concept_id_fkey" FOREIGN KEY ("learning_concept_id") REFERENCES "learning_concepts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "learning_experience_translations" ADD CONSTRAINT "learning_experience_translations_learning_experience_id_fkey" FOREIGN KEY ("learning_experience_id") REFERENCES "learning_experiences"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- VidyaVerse curriculum constraints

ALTER TABLE "curriculum_versions"
ADD CONSTRAINT "curriculum_version_positive"
CHECK ("version" > 0);

ALTER TABLE "curriculum_versions"
ADD CONSTRAINT "curriculum_version_publication_consistency"
CHECK (
  (
    "status" = 'PUBLISHED'
    AND "published_at" IS NOT NULL
    AND "published_by_user_id" IS NOT NULL
  )
  OR
  (
    "status" = 'ARCHIVED'
    AND (
      ("published_at" IS NULL AND "published_by_user_id" IS NULL)
      OR
      ("published_at" IS NOT NULL AND "published_by_user_id" IS NOT NULL)
    )
  )
  OR
  (
    "status" NOT IN ('PUBLISHED', 'ARCHIVED')
    AND "published_at" IS NULL
    AND "published_by_user_id" IS NULL
  )
);

CREATE UNIQUE INDEX "curriculum_single_published_version"
ON "curriculum_versions" ("curriculum_id")
WHERE "status" = 'PUBLISHED';

ALTER TABLE "curriculum_units"
ADD CONSTRAINT "curriculum_unit_no_self_parent"
CHECK (
  "parent_unit_id" IS NULL
  OR "parent_unit_id" <> "id"
);

ALTER TABLE "learning_concept_prerequisites"
ADD CONSTRAINT "learning_concept_no_self_prerequisite"
CHECK (
  "learning_concept_id" <> "prerequisite_concept_id"
);

ALTER TABLE "learning_experiences"
ADD CONSTRAINT "learning_experience_schema_version_positive"
CHECK ("schema_version" > 0);

ALTER TABLE "learning_experiences"
ADD CONSTRAINT "learning_experience_configuration_object"
CHECK (jsonb_typeof("configuration") = 'object');

ALTER TABLE "curriculum_units"
ADD CONSTRAINT "curriculum_units_sort_order_positive"
CHECK ("sort_order" > 0);

ALTER TABLE "curriculum_units"
ADD CONSTRAINT "curriculum_units_estimated_minutes_positive"
CHECK (
  "estimated_minutes" IS NULL
  OR "estimated_minutes" > 0
);

ALTER TABLE "learning_concepts"
ADD CONSTRAINT "learning_concepts_sort_order_positive"
CHECK ("sort_order" > 0);

ALTER TABLE "learning_concepts"
ADD CONSTRAINT "learning_concepts_estimated_minutes_positive"
CHECK (
  "estimated_minutes" IS NULL
  OR "estimated_minutes" > 0
);

ALTER TABLE "learning_experiences"
ADD CONSTRAINT "learning_experiences_sort_order_positive"
CHECK ("sort_order" > 0);

ALTER TABLE "learning_experiences"
ADD CONSTRAINT "learning_experiences_estimated_minutes_positive"
CHECK (
  "estimated_minutes" IS NULL
  OR "estimated_minutes" > 0
);

ALTER TABLE "learning_objectives"
ADD CONSTRAINT "learning_objective_sort_order_positive"
CHECK ("sort_order" > 0);

ALTER TABLE "curriculum_unit_translations"
ADD CONSTRAINT "curriculum_unit_translations_locale_nonempty"
CHECK (length(btrim("locale")) > 0);

ALTER TABLE "learning_concept_translations"
ADD CONSTRAINT "learning_concept_translations_locale_nonempty"
CHECK (length(btrim("locale")) > 0);

ALTER TABLE "learning_experience_translations"
ADD CONSTRAINT "learning_experience_translations_locale_nonempty"
CHECK (length(btrim("locale")) > 0);
