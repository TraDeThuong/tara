-- CreateEnum
CREATE TYPE "ProjectContext" AS ENUM ('PERSONAL', 'ACADEMIC', 'WORK', 'FREELANCE');

-- AlterTable
ALTER TABLE "Project" ADD COLUMN     "context" "ProjectContext" NOT NULL DEFAULT 'PERSONAL',
ADD COLUMN     "contributions" TEXT[],
ADD COLUMN     "demoAccessNote" TEXT,
ADD COLUMN     "endDate" TIMESTAMP(3),
ADD COLUMN     "isCurrent" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "organization" TEXT,
ADD COLUMN     "startDate" TIMESTAMP(3),
ADD COLUMN     "teamSize" INTEGER;
