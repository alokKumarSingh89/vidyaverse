-- CreateEnum
CREATE TYPE "AcademicProgramType" AS ENUM ('EARLY_CHILDHOOD', 'SCHOOL', 'CERTIFICATE', 'DIPLOMA', 'BACHELOR', 'INTEGRATED_DEGREE', 'POSTGRADUATE_DIPLOMA', 'MASTER', 'PROFESSIONAL');

-- CreateEnum
CREATE TYPE "AcademicDeliveryMode" AS ENUM ('FULL_TIME', 'PART_TIME', 'DISTANCE', 'ONLINE', 'HYBRID');

-- CreateEnum
CREATE TYPE "AcademicLevelType" AS ENUM ('KINDERGARTEN', 'GRADE', 'YEAR', 'LEVEL', 'FOUNDATION');

-- CreateEnum
CREATE TYPE "AcademicTermType" AS ENUM ('ANNUAL', 'SEMESTER', 'TRIMESTER', 'QUARTER', 'MODULE', 'FLEXIBLE');

-- CreateEnum
CREATE TYPE "CourseRequirementType" AS ENUM ('CORE', 'ELECTIVE', 'OPTIONAL', 'LABORATORY', 'PROJECT', 'INTERNSHIP', 'THESIS', 'DISSERTATION');

-- CreateTable
CREATE TABLE "academic_programs" (
    "id" UUID NOT NULL,
    "academic_authority_id" UUID NOT NULL,
    "education_stage_id" UUID NOT NULL,
    "code" VARCHAR(50) NOT NULL,
    "name" VARCHAR(200) NOT NULL,
    "description" TEXT,
    "type" "AcademicProgramType" NOT NULL,
    "delivery_mode" "AcademicDeliveryMode" NOT NULL DEFAULT 'FULL_TIME',
    "duration_months" INTEGER,
    "status" "CatalogStatus" NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "academic_programs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "academic_specializations" (
    "id" UUID NOT NULL,
    "academic_program_id" UUID NOT NULL,
    "code" VARCHAR(50) NOT NULL,
    "name" VARCHAR(200) NOT NULL,
    "description" TEXT,
    "status" "CatalogStatus" NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "academic_specializations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "academic_levels" (
    "id" UUID NOT NULL,
    "academic_program_id" UUID NOT NULL,
    "code" VARCHAR(50) NOT NULL,
    "name" VARCHAR(200) NOT NULL,
    "type" "AcademicLevelType" NOT NULL,
    "sort_order" INTEGER NOT NULL,
    "status" "CatalogStatus" NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "academic_levels_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "academic_terms" (
    "id" UUID NOT NULL,
    "academic_level_id" UUID NOT NULL,
    "academic_program_id" UUID NOT NULL,
    "code" VARCHAR(50) NOT NULL,
    "name" VARCHAR(200) NOT NULL,
    "type" "AcademicTermType" NOT NULL,
    "sort_order" INTEGER NOT NULL,
    "status" "CatalogStatus" NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "academic_terms_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "subjects" (
    "id" UUID NOT NULL,
    "academic_authority_id" UUID NOT NULL,
    "code" VARCHAR(50) NOT NULL,
    "name" VARCHAR(200) NOT NULL,
    "description" TEXT,
    "status" "CatalogStatus" NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "subjects_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "program_courses" (
    "id" UUID NOT NULL,
    "academic_program_id" UUID NOT NULL,
    "academic_term_id" UUID NOT NULL,
    "academic_specialization_id" UUID,
    "subject_id" UUID NOT NULL,
    "code" VARCHAR(50) NOT NULL,
    "requirement_type" "CourseRequirementType" NOT NULL DEFAULT 'CORE',
    "credits" DECIMAL(6,2),
    "theory_hours" INTEGER,
    "practical_hours" INTEGER,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "status" "CatalogStatus" NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "program_courses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "academic_program_translations" (
    "id" UUID NOT NULL,
    "academic_program_id" UUID NOT NULL,
    "locale" VARCHAR(35) NOT NULL,
    "name" VARCHAR(200) NOT NULL,
    "description" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "academic_program_translations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "academic_level_translations" (
    "id" UUID NOT NULL,
    "academic_level_id" UUID NOT NULL,
    "locale" VARCHAR(35) NOT NULL,
    "name" VARCHAR(200) NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "academic_level_translations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "subject_translations" (
    "id" UUID NOT NULL,
    "subject_id" UUID NOT NULL,
    "locale" VARCHAR(35) NOT NULL,
    "name" VARCHAR(200) NOT NULL,
    "description" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "subject_translations_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "academic_programs_education_stage_id_status_idx" ON "academic_programs"("education_stage_id", "status");

-- CreateIndex
CREATE INDEX "academic_programs_type_status_idx" ON "academic_programs"("type", "status");

-- CreateIndex
CREATE UNIQUE INDEX "academic_programs_academic_authority_id_code_key" ON "academic_programs"("academic_authority_id", "code");

-- CreateIndex
CREATE UNIQUE INDEX "academic_specializations_academic_program_id_code_key" ON "academic_specializations"("academic_program_id", "code");

-- CreateIndex
CREATE UNIQUE INDEX "academic_specializations_id_academic_program_id_key" ON "academic_specializations"("id", "academic_program_id");

-- CreateIndex
CREATE UNIQUE INDEX "academic_levels_academic_program_id_code_key" ON "academic_levels"("academic_program_id", "code");

-- CreateIndex
CREATE UNIQUE INDEX "academic_levels_academic_program_id_sort_order_key" ON "academic_levels"("academic_program_id", "sort_order");

-- CreateIndex
CREATE UNIQUE INDEX "academic_levels_id_academic_program_id_key" ON "academic_levels"("id", "academic_program_id");

-- CreateIndex
CREATE UNIQUE INDEX "academic_terms_academic_level_id_code_key" ON "academic_terms"("academic_level_id", "code");

-- CreateIndex
CREATE UNIQUE INDEX "academic_terms_academic_level_id_sort_order_key" ON "academic_terms"("academic_level_id", "sort_order");

-- CreateIndex
CREATE UNIQUE INDEX "academic_terms_id_academic_program_id_key" ON "academic_terms"("id", "academic_program_id");

-- CreateIndex
CREATE INDEX "subjects_status_name_idx" ON "subjects"("status", "name");

-- CreateIndex
CREATE UNIQUE INDEX "subjects_academic_authority_id_code_key" ON "subjects"("academic_authority_id", "code");

-- CreateIndex
CREATE INDEX "program_courses_academic_program_id_status_idx" ON "program_courses"("academic_program_id", "status");

-- CreateIndex
CREATE INDEX "program_courses_subject_id_idx" ON "program_courses"("subject_id");

-- CreateIndex
CREATE INDEX "program_courses_academic_specialization_id_idx" ON "program_courses"("academic_specialization_id");

-- CreateIndex
CREATE UNIQUE INDEX "program_courses_academic_term_id_code_key" ON "program_courses"("academic_term_id", "code");

-- CreateIndex
CREATE UNIQUE INDEX "academic_program_translations_academic_program_id_locale_key" ON "academic_program_translations"("academic_program_id", "locale");

-- CreateIndex
CREATE UNIQUE INDEX "academic_level_translations_academic_level_id_locale_key" ON "academic_level_translations"("academic_level_id", "locale");

-- CreateIndex
CREATE UNIQUE INDEX "subject_translations_subject_id_locale_key" ON "subject_translations"("subject_id", "locale");

-- AddForeignKey
ALTER TABLE "academic_programs" ADD CONSTRAINT "academic_programs_academic_authority_id_fkey" FOREIGN KEY ("academic_authority_id") REFERENCES "academic_authorities"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "academic_programs" ADD CONSTRAINT "academic_programs_education_stage_id_fkey" FOREIGN KEY ("education_stage_id") REFERENCES "education_stages"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "academic_specializations" ADD CONSTRAINT "academic_specializations_academic_program_id_fkey" FOREIGN KEY ("academic_program_id") REFERENCES "academic_programs"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "academic_levels" ADD CONSTRAINT "academic_levels_academic_program_id_fkey" FOREIGN KEY ("academic_program_id") REFERENCES "academic_programs"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "academic_terms" ADD CONSTRAINT "academic_terms_academic_level_id_academic_program_id_fkey" FOREIGN KEY ("academic_level_id", "academic_program_id") REFERENCES "academic_levels"("id", "academic_program_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "subjects" ADD CONSTRAINT "subjects_academic_authority_id_fkey" FOREIGN KEY ("academic_authority_id") REFERENCES "academic_authorities"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "program_courses" ADD CONSTRAINT "program_courses_academic_term_id_academic_program_id_fkey" FOREIGN KEY ("academic_term_id", "academic_program_id") REFERENCES "academic_terms"("id", "academic_program_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "program_courses" ADD CONSTRAINT "program_courses_academic_specialization_id_academic_progra_fkey" FOREIGN KEY ("academic_specialization_id", "academic_program_id") REFERENCES "academic_specializations"("id", "academic_program_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "program_courses" ADD CONSTRAINT "program_courses_subject_id_fkey" FOREIGN KEY ("subject_id") REFERENCES "subjects"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "academic_program_translations" ADD CONSTRAINT "academic_program_translations_academic_program_id_fkey" FOREIGN KEY ("academic_program_id") REFERENCES "academic_programs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "academic_level_translations" ADD CONSTRAINT "academic_level_translations_academic_level_id_fkey" FOREIGN KEY ("academic_level_id") REFERENCES "academic_levels"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "subject_translations" ADD CONSTRAINT "subject_translations_subject_id_fkey" FOREIGN KEY ("subject_id") REFERENCES "subjects"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- VidyaVerse academic domain constraints

ALTER TABLE "academic_programs"
ADD CONSTRAINT "academic_program_duration_positive"
CHECK (
  "duration_months" IS NULL
  OR "duration_months" > 0
);

ALTER TABLE "academic_levels"
ADD CONSTRAINT "academic_level_sort_order_positive"
CHECK ("sort_order" > 0);

ALTER TABLE "academic_terms"
ADD CONSTRAINT "academic_term_sort_order_positive"
CHECK ("sort_order" > 0);

ALTER TABLE "program_courses"
ADD CONSTRAINT "program_course_credits_nonnegative"
CHECK ("credits" IS NULL OR "credits" >= 0);

ALTER TABLE "program_courses"
ADD CONSTRAINT "program_course_theory_hours_nonnegative"
CHECK ("theory_hours" IS NULL OR "theory_hours" >= 0);

ALTER TABLE "program_courses"
ADD CONSTRAINT "program_course_practical_hours_nonnegative"
CHECK ("practical_hours" IS NULL OR "practical_hours" >= 0);

ALTER TABLE "program_courses"
ADD CONSTRAINT "program_course_sort_order_nonnegative"
CHECK ("sort_order" >= 0);

ALTER TABLE "academic_program_translations"
ADD CONSTRAINT "academic_program_translation_locale_nonempty"
CHECK (length(btrim("locale")) > 0);

ALTER TABLE "academic_level_translations"
ADD CONSTRAINT "academic_level_translation_locale_nonempty"
CHECK (length(btrim("locale")) > 0);

ALTER TABLE "subject_translations"
ADD CONSTRAINT "subject_translation_locale_nonempty"
CHECK (length(btrim("locale")) > 0);
