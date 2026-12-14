-- CreateEnum
CREATE TYPE "JournalPostKind" AS ENUM ('ARTICLE', 'PRINCIPLE');

-- AlterTable
ALTER TABLE "JournalPost" ADD COLUMN     "kind" "JournalPostKind" NOT NULL DEFAULT 'ARTICLE';

-- CreateTable
CREATE TABLE "JournalPostProject" (
    "id" UUID NOT NULL,
    "journalPostId" UUID NOT NULL,
    "projectId" UUID NOT NULL,
    "note" VARCHAR(300),
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "JournalPostProject_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "JournalPostExperience" (
    "id" UUID NOT NULL,
    "journalPostId" UUID NOT NULL,
    "workExperienceId" UUID NOT NULL,
    "note" VARCHAR(300),
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "JournalPostExperience_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "JournalPostProject_journalPostId_sortOrder_idx" ON "JournalPostProject"("journalPostId", "sortOrder");

-- CreateIndex
CREATE INDEX "JournalPostProject_projectId_idx" ON "JournalPostProject"("projectId");

-- CreateIndex
CREATE UNIQUE INDEX "JournalPostProject_journalPostId_projectId_key" ON "JournalPostProject"("journalPostId", "projectId");

-- CreateIndex
CREATE INDEX "JournalPostExperience_journalPostId_sortOrder_idx" ON "JournalPostExperience"("journalPostId", "sortOrder");

-- CreateIndex
CREATE INDEX "JournalPostExperience_workExperienceId_idx" ON "JournalPostExperience"("workExperienceId");

-- CreateIndex
CREATE UNIQUE INDEX "JournalPostExperience_journalPostId_workExperienceId_key" ON "JournalPostExperience"("journalPostId", "workExperienceId");

-- CreateIndex
CREATE INDEX "JournalPost_ownerId_status_kind_featured_publishedAt_idx" ON "JournalPost"("ownerId", "status", "kind", "featured", "publishedAt");

-- AddForeignKey
ALTER TABLE "JournalPostProject" ADD CONSTRAINT "JournalPostProject_journalPostId_fkey" FOREIGN KEY ("journalPostId") REFERENCES "JournalPost"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JournalPostProject" ADD CONSTRAINT "JournalPostProject_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JournalPostExperience" ADD CONSTRAINT "JournalPostExperience_journalPostId_fkey" FOREIGN KEY ("journalPostId") REFERENCES "JournalPost"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JournalPostExperience" ADD CONSTRAINT "JournalPostExperience_workExperienceId_fkey" FOREIGN KEY ("workExperienceId") REFERENCES "WorkExperience"("id") ON DELETE CASCADE ON UPDATE CASCADE;
