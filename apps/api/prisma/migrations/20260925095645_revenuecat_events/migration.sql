-- AlterTable
ALTER TABLE "subscriptions" ADD COLUMN     "environment" TEXT;

-- CreateTable
CREATE TABLE "revenuecat_events" (
    "id" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "appUserId" TEXT NOT NULL,
    "userId" UUID,
    "environment" TEXT NOT NULL,
    "eventAt" TIMESTAMP(3) NOT NULL,
    "receivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "outcome" TEXT NOT NULL,
    "payload" JSONB NOT NULL,

    CONSTRAINT "revenuecat_events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "revenuecat_events_userId_eventAt_idx" ON "revenuecat_events"("userId", "eventAt");

-- CreateIndex
CREATE INDEX "revenuecat_events_appUserId_idx" ON "revenuecat_events"("appUserId");

-- AddForeignKey
ALTER TABLE "revenuecat_events" ADD CONSTRAINT "revenuecat_events_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
