-- CreateTable
CREATE TABLE "ProfileAiDigest" (
    "id" UUID NOT NULL,
    "ownerId" UUID NOT NULL,
    "profileSnapshotHash" TEXT NOT NULL,
    "digestSchemaVersion" TEXT NOT NULL,
    "promptVersion" TEXT NOT NULL,
    "digestJson" JSONB NOT NULL,
    "compactPromptText" TEXT NOT NULL,
    "estimatedTokens" INTEGER NOT NULL,
    "provider" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "inputTokens" INTEGER NOT NULL,
    "outputTokens" INTEGER NOT NULL,
    "latencyMs" INTEGER NOT NULL,
    "estimatedCostUsd" DECIMAL(10,6),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ProfileAiDigest_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ProfileAiDigest_ownerId_key" ON "ProfileAiDigest"("ownerId");

-- AddForeignKey
ALTER TABLE "ProfileAiDigest" ADD CONSTRAINT "ProfileAiDigest_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
