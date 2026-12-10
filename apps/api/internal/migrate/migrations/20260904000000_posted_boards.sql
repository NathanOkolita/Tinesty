-- CreateEnum
CREATE TYPE "IdentityProvider" AS ENUM ('DEVELOPMENT', 'APPLE', 'GOOGLE');

-- CreateEnum
CREATE TYPE "ValidationStatus" AS ENUM ('VERIFIED', 'REJECTED');

-- CreateTable
CREATE TABLE "Player" (
    "id" TEXT NOT NULL,
    "alias" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Player_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PlayerIdentity" (
    "id" TEXT NOT NULL,
    "playerId" TEXT NOT NULL,
    "provider" "IdentityProvider" NOT NULL,
    "subjectDigest" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastUsedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "PlayerIdentity_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PostedBoard" (
    "id" TEXT NOT NULL,
    "publisherId" TEXT NOT NULL,
    "initialBoard" JSONB NOT NULL,
    "difficulty" TEXT NOT NULL,
    "rulesVersion" TEXT NOT NULL,
    "dictionaryVersion" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PostedBoard_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PostedRun" (
    "id" TEXT NOT NULL,
    "boardId" TEXT NOT NULL,
    "playerId" TEXT NOT NULL,
    "score" INTEGER NOT NULL,
    "wordCount" INTEGER NOT NULL,
    "elapsedMs" INTEGER NOT NULL,
    "moves" JSONB NOT NULL,
    "validationStatus" "ValidationStatus" NOT NULL DEFAULT 'VERIFIED',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "PostedRun_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Player_alias_key" ON "Player"("alias");
CREATE UNIQUE INDEX "PlayerIdentity_provider_subjectDigest_key" ON "PlayerIdentity"("provider", "subjectDigest");
CREATE INDEX "PlayerIdentity_playerId_idx" ON "PlayerIdentity"("playerId");
CREATE INDEX "PostedBoard_createdAt_idx" ON "PostedBoard"("createdAt");
CREATE INDEX "PostedBoard_publisherId_idx" ON "PostedBoard"("publisherId");
CREATE UNIQUE INDEX "PostedRun_boardId_playerId_key" ON "PostedRun"("boardId", "playerId");
CREATE INDEX "PostedRun_boardId_score_idx" ON "PostedRun"("boardId", "score");
CREATE INDEX "PostedRun_playerId_score_idx" ON "PostedRun"("playerId", "score");

ALTER TABLE "PlayerIdentity" ADD CONSTRAINT "PlayerIdentity_playerId_fkey" FOREIGN KEY ("playerId") REFERENCES "Player"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PostedBoard" ADD CONSTRAINT "PostedBoard_publisherId_fkey" FOREIGN KEY ("publisherId") REFERENCES "Player"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "PostedRun" ADD CONSTRAINT "PostedRun_boardId_fkey" FOREIGN KEY ("boardId") REFERENCES "PostedBoard"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PostedRun" ADD CONSTRAINT "PostedRun_playerId_fkey" FOREIGN KEY ("playerId") REFERENCES "Player"("id") ON DELETE CASCADE ON UPDATE CASCADE;
