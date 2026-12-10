-- CreateTable
CREATE TABLE "Placeholder" (
    "id" TEXT NOT NULL,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Placeholder_pkey" PRIMARY KEY ("id")
);
