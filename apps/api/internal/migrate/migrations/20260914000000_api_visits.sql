CREATE TABLE "ApiVisit" (
    "day" DATE NOT NULL,
    "visitorDigest" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ApiVisit_pkey" PRIMARY KEY ("day", "visitorDigest")
);

CREATE INDEX "ApiVisit_day_idx" ON "ApiVisit"("day");
