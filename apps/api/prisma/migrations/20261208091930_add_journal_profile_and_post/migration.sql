-- AlterEnum
ALTER TYPE "MediaPurpose" ADD VALUE 'JOURNAL_COVER';

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "PortfolioEntityType" ADD VALUE 'JOURNAL_PROFILE';
ALTER TYPE "PortfolioEntityType" ADD VALUE 'JOURNAL_POST';

-- CreateTable
CREATE TABLE "JournalProfile" (
    "id" UUID NOT NULL,
    "ownerId" UUID NOT NULL,
    "headline" TEXT NOT NULL,
    "subheadline" TEXT,
    "storyMarkdown" TEXT NOT NULL,
    "valuesJson" JSONB NOT NULL DEFAULT '[]',
    "futureMarkdown" TEXT NOT NULL,
    "horizonsJson" JSONB NOT NULL DEFAULT '[]',
    "isPublished" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "JournalProfile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "JournalPost" (
    "id" UUID NOT NULL,
    "ownerId" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "excerpt" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "coverImageId" UUID,
    "readingTimeMinutes" INTEGER NOT NULL DEFAULT 1,
    "featured" BOOLEAN NOT NULL DEFAULT false,
    "status" "ContentStatus" NOT NULL DEFAULT 'DRAFT',
    "publishedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "JournalPost_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "JournalProfile_ownerId_key" ON "JournalProfile"("ownerId");

-- CreateIndex
CREATE INDEX "JournalPost_ownerId_status_featured_publishedAt_idx" ON "JournalPost"("ownerId", "status", "featured", "publishedAt");

-- CreateIndex
CREATE UNIQUE INDEX "JournalPost_ownerId_slug_key" ON "JournalPost"("ownerId", "slug");

-- AddForeignKey
ALTER TABLE "JournalProfile" ADD CONSTRAINT "JournalProfile_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JournalPost" ADD CONSTRAINT "JournalPost_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JournalPost" ADD CONSTRAINT "JournalPost_coverImageId_fkey" FOREIGN KEY ("coverImageId") REFERENCES "MediaAsset"("id") ON DELETE SET NULL ON UPDATE CASCADE;
