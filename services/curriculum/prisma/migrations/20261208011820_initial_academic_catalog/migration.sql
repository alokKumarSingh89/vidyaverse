-- CreateEnum
CREATE TYPE "AcademicAuthorityType" AS ENUM ('SCHOOL_BOARD', 'UNIVERSITY', 'INSTITUTION', 'GOVERNMENT', 'INDEPENDENT');

-- CreateEnum
CREATE TYPE "CatalogStatus" AS ENUM ('ACTIVE', 'INACTIVE', 'ARCHIVED');

-- CreateTable
CREATE TABLE "education_systems" (
    "id" UUID NOT NULL,
    "code" VARCHAR(50) NOT NULL,
    "name" VARCHAR(200) NOT NULL,
    "country_code" VARCHAR(2),
    "description" TEXT,
    "status" "CatalogStatus" NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "education_systems_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "academic_authorities" (
    "id" UUID NOT NULL,
    "education_system_id" UUID NOT NULL,
    "code" VARCHAR(50) NOT NULL,
    "name" VARCHAR(200) NOT NULL,
    "short_name" VARCHAR(50),
    "type" "AcademicAuthorityType" NOT NULL,
    "description" TEXT,
    "website" VARCHAR(500),
    "status" "CatalogStatus" NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "academic_authorities_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "education_stages" (
    "id" UUID NOT NULL,
    "code" VARCHAR(50) NOT NULL,
    "name" VARCHAR(200) NOT NULL,
    "description" TEXT,
    "sort_order" INTEGER NOT NULL,
    "status" "CatalogStatus" NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "education_stages_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "education_systems_code_key" ON "education_systems"("code");

-- CreateIndex
CREATE INDEX "education_systems_country_code_status_idx" ON "education_systems"("country_code", "status");

-- CreateIndex
CREATE INDEX "academic_authorities_education_system_id_status_idx" ON "academic_authorities"("education_system_id", "status");

-- CreateIndex
CREATE INDEX "academic_authorities_type_status_idx" ON "academic_authorities"("type", "status");

-- CreateIndex
CREATE UNIQUE INDEX "academic_authorities_education_system_id_code_key" ON "academic_authorities"("education_system_id", "code");

-- CreateIndex
CREATE UNIQUE INDEX "education_stages_code_key" ON "education_stages"("code");

-- CreateIndex
CREATE INDEX "education_stages_status_sort_order_idx" ON "education_stages"("status", "sort_order");

-- AddForeignKey
ALTER TABLE "academic_authorities" ADD CONSTRAINT "academic_authorities_education_system_id_fkey" FOREIGN KEY ("education_system_id") REFERENCES "education_systems"("id") ON DELETE CASCADE ON UPDATE CASCADE;
