/*
  Warnings:

  - You are about to drop the `Placeholder` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropTable
DROP TABLE "Placeholder";

-- CreateTable
CREATE TABLE "CompetitionBoard" (
    "id" TEXT NOT NULL,
    "initialBoard" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CompetitionBoard_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CompetitionRun" (
    "id" TEXT NOT NULL,
    "boardId" TEXT NOT NULL,
    "playerName" TEXT NOT NULL,
    "score" INTEGER NOT NULL,
    "wordCount" INTEGER NOT NULL,
    "elapsedMs" INTEGER NOT NULL,
    "moves" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CompetitionRun_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "CompetitionRun_boardId_score_idx" ON "CompetitionRun"("boardId", "score");

-- AddForeignKey
ALTER TABLE "CompetitionRun" ADD CONSTRAINT "CompetitionRun_boardId_fkey" FOREIGN KEY ("boardId") REFERENCES "CompetitionBoard"("id") ON DELETE CASCADE ON UPDATE CASCADE;
