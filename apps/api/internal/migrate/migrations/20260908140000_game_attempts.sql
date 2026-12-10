CREATE TABLE "GameAttempt" (
    "id" TEXT NOT NULL,
    "playerId" TEXT NOT NULL,
    "fingerprint" TEXT NOT NULL,
    "postedBoardId" TEXT,
    "consumedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "GameAttempt_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "GameAttempt_playerId_fingerprint_key" ON "GameAttempt"("playerId", "fingerprint");
CREATE INDEX "GameAttempt_createdAt_idx" ON "GameAttempt"("createdAt");
ALTER TABLE "GameAttempt" ADD CONSTRAINT "GameAttempt_playerId_fkey" FOREIGN KEY ("playerId") REFERENCES "Player"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "GameAttempt" ADD CONSTRAINT "GameAttempt_postedBoardId_fkey" FOREIGN KEY ("postedBoardId") REFERENCES "PostedBoard"("id") ON DELETE CASCADE ON UPDATE CASCADE;
