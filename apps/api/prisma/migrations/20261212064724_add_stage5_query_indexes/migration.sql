-- CreateIndex
CREATE INDEX "CompatibilityAnalysis_ownerId_createdAt_idx" ON "CompatibilityAnalysis"("ownerId", "createdAt");

-- CreateIndex
CREATE INDEX "ContactMessage_ownerId_createdAt_idx" ON "ContactMessage"("ownerId", "createdAt");

-- CreateIndex
CREATE INDEX "JournalPost_ownerId_updatedAt_createdAt_idx" ON "JournalPost"("ownerId", "updatedAt", "createdAt");
