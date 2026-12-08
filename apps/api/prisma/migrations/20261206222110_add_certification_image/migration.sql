-- AlterEnum
ALTER TYPE "MediaPurpose" ADD VALUE 'CERTIFICATION_IMAGE';

-- AlterTable
ALTER TABLE "Certification" ADD COLUMN     "imageId" UUID;

-- AddForeignKey
ALTER TABLE "Certification" ADD CONSTRAINT "Certification_imageId_fkey" FOREIGN KEY ("imageId") REFERENCES "MediaAsset"("id") ON DELETE SET NULL ON UPDATE CASCADE;
