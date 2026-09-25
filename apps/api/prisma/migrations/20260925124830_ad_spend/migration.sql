-- CreateTable
CREATE TABLE "ad_spend" (
    "id" UUID NOT NULL,
    "date" DATE NOT NULL,
    "network" TEXT NOT NULL,
    "campaign" TEXT NOT NULL,
    "creative" TEXT NOT NULL DEFAULT '',
    "spendUsd" DECIMAL(12,2) NOT NULL,
    "installs" INTEGER,
    "importedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ad_spend_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ad_spend_date_idx" ON "ad_spend"("date");

-- CreateIndex
CREATE UNIQUE INDEX "ad_spend_date_network_campaign_creative_key" ON "ad_spend"("date", "network", "campaign", "creative");
