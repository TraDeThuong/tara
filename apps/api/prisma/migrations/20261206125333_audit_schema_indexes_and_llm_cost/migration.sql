-- AlterTable
ALTER TABLE "CompatibilityAnalysis" ADD COLUMN     "estimatedCostUsd" DECIMAL(10,6);

-- AlterTable
ALTER TABLE "JobDescription" ADD COLUMN     "structuringCostUsd" DECIMAL(10,6),
ADD COLUMN     "structuringInputTokens" INTEGER,
ADD COLUMN     "structuringLatencyMs" INTEGER,
ADD COLUMN     "structuringModel" TEXT,
ADD COLUMN     "structuringOutputTokens" INTEGER,
ADD COLUMN     "structuringPromptVersion" TEXT,
ADD COLUMN     "structuringProvider" TEXT;

-- AlterTable
ALTER TABLE "TailoredCvVersion" ADD COLUMN     "estimatedCostUsd" DECIMAL(10,6);

-- CreateIndex
CREATE INDEX "Session_expiresAt_idx" ON "Session"("expiresAt");
