-- CreateEnum
CREATE TYPE "PortfolioAssessmentStatus" AS ENUM ('QUEUED', 'RUNNING', 'READY', 'FAILED');

-- CreateTable
CREATE TABLE "PortfolioAssessment" (
    "id" UUID NOT NULL,
    "ownerId" UUID NOT NULL,
    "publishedSnapshotHash" TEXT NOT NULL,
    "schemaVersion" TEXT NOT NULL,
    "promptVersion" TEXT NOT NULL,
    "status" "PortfolioAssessmentStatus" NOT NULL DEFAULT 'QUEUED',
    "triggerSource" TEXT NOT NULL,
    "overallScore" INTEGER NOT NULL,
    "completenessScore" INTEGER NOT NULL,
    "aiReadinessScore" INTEGER,
    "deterministicMetricsJson" JSONB NOT NULL,
    "aiReportJson" JSONB,
    "errorCode" TEXT,
    "errorMessage" TEXT,
    "provider" TEXT,
    "model" TEXT,
    "inputTokens" INTEGER,
    "outputTokens" INTEGER,
    "latencyMs" INTEGER,
    "estimatedCostUsd" DECIMAL(10,6),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PortfolioAssessment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PortfolioAssessment_ownerId_createdAt_idx" ON "PortfolioAssessment"("ownerId", "createdAt");

-- CreateIndex
CREATE INDEX "PortfolioAssessment_ownerId_status_createdAt_idx" ON "PortfolioAssessment"("ownerId", "status", "createdAt");

-- CreateIndex
CREATE INDEX "PortfolioAssessment_ownerId_publishedSnapshotHash_status_idx" ON "PortfolioAssessment"("ownerId", "publishedSnapshotHash", "status");

-- AddForeignKey
ALTER TABLE "PortfolioAssessment" ADD CONSTRAINT "PortfolioAssessment_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
