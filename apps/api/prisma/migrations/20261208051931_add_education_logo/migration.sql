-- AlterEnum
ALTER TYPE "MediaPurpose" ADD VALUE 'EDUCATION_LOGO';

-- AlterTable
ALTER TABLE "Education" ADD COLUMN     "logoId" UUID;

-- AddForeignKey
ALTER TABLE "Education" ADD CONSTRAINT "Education_logoId_fkey" FOREIGN KEY ("logoId") REFERENCES "MediaAsset"("id") ON DELETE SET NULL ON UPDATE CASCADE;
