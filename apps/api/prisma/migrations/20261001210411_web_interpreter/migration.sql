-- CreateTable
CREATE TABLE "web_interpretations" (
    "id" TEXT NOT NULL,
    "deviceHash" TEXT NOT NULL,
    "textEncrypted" TEXT NOT NULL,
    "resultEncrypted" TEXT NOT NULL,
    "emotions" TEXT[],
    "safetyFlag" BOOLEAN NOT NULL DEFAULT false,
    "provider" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "promptVersion" TEXT NOT NULL,
    "sharedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "web_interpretations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "web_leads" (
    "id" UUID NOT NULL,
    "email" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "marketingConsent" BOOLEAN NOT NULL DEFAULT false,
    "deviceHash" TEXT NOT NULL,
    "emailSentAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "web_leads_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "web_interpretations_deviceHash_createdAt_idx" ON "web_interpretations"("deviceHash", "createdAt");

-- CreateIndex
CREATE INDEX "web_interpretations_createdAt_idx" ON "web_interpretations"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "web_leads_email_source_key" ON "web_leads"("email", "source");
