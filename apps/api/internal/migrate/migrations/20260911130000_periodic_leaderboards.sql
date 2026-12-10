ALTER TABLE "PostedRun" ADD COLUMN IF NOT EXISTS "longestWord" TEXT NOT NULL DEFAULT '';
ALTER TABLE "PostedRun" ADD COLUMN IF NOT EXISTS "boardCompleted" BOOLEAN NOT NULL DEFAULT FALSE;
CREATE INDEX IF NOT EXISTS "PostedRun_createdAt_verified_idx" ON "PostedRun"("createdAt") WHERE "validationStatus" = 'VERIFIED';
