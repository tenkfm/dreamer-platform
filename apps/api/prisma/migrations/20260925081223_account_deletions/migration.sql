-- CreateTable
CREATE TABLE "account_deletions" (
    "id" UUID NOT NULL,
    "userIdHash" TEXT NOT NULL,
    "requestedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMP(3),
    "steps" JSONB NOT NULL DEFAULT '{}',

    CONSTRAINT "account_deletions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "account_deletions_userIdHash_idx" ON "account_deletions"("userIdHash");
