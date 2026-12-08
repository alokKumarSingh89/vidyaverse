-- DropForeignKey
ALTER TABLE "academic_authorities" DROP CONSTRAINT "academic_authorities_education_system_id_fkey";

-- AddForeignKey
ALTER TABLE "academic_authorities" ADD CONSTRAINT "academic_authorities_education_system_id_fkey" FOREIGN KEY ("education_system_id") REFERENCES "education_systems"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
