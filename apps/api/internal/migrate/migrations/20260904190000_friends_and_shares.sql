-- CreateEnum
CREATE TYPE "FriendshipStatus" AS ENUM ('PENDING', 'ACCEPTED');

-- AlterTable
ALTER TABLE "Player" ADD COLUMN "friendCode" TEXT;
UPDATE "Player" SET "friendCode" = gen_random_uuid()::text WHERE "friendCode" IS NULL;
ALTER TABLE "Player" ALTER COLUMN "friendCode" SET NOT NULL;

-- CreateTable
CREATE TABLE "Friendship" (
    "id" TEXT NOT NULL,
    "requesterId" TEXT NOT NULL,
    "recipientId" TEXT NOT NULL,
    "status" "FriendshipStatus" NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Friendship_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BoardShare" (
    "id" TEXT NOT NULL,
    "boardId" TEXT NOT NULL,
    "senderId" TEXT NOT NULL,
    "recipientId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "BoardShare_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Player_friendCode_key" ON "Player"("friendCode");
CREATE UNIQUE INDEX "Friendship_requesterId_recipientId_key" ON "Friendship"("requesterId", "recipientId");
CREATE INDEX "Friendship_recipientId_status_idx" ON "Friendship"("recipientId", "status");
CREATE UNIQUE INDEX "BoardShare_boardId_recipientId_key" ON "BoardShare"("boardId", "recipientId");
CREATE INDEX "BoardShare_recipientId_createdAt_idx" ON "BoardShare"("recipientId", "createdAt");

ALTER TABLE "Friendship" ADD CONSTRAINT "Friendship_requesterId_fkey" FOREIGN KEY ("requesterId") REFERENCES "Player"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Friendship" ADD CONSTRAINT "Friendship_recipientId_fkey" FOREIGN KEY ("recipientId") REFERENCES "Player"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "BoardShare" ADD CONSTRAINT "BoardShare_boardId_fkey" FOREIGN KEY ("boardId") REFERENCES "PostedBoard"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "BoardShare" ADD CONSTRAINT "BoardShare_senderId_fkey" FOREIGN KEY ("senderId") REFERENCES "Player"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "BoardShare" ADD CONSTRAINT "BoardShare_recipientId_fkey" FOREIGN KEY ("recipientId") REFERENCES "Player"("id") ON DELETE CASCADE ON UPDATE CASCADE;
