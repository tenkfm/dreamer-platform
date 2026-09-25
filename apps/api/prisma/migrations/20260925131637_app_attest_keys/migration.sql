-- CreateTable
CREATE TABLE "app_attest_keys" (
    "keyId" TEXT NOT NULL,
    "userId" UUID NOT NULL,
    "publicKeyPem" TEXT NOT NULL,
    "counter" INTEGER NOT NULL DEFAULT 0,
    "environment" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastUsedAt" TIMESTAMP(3),

    CONSTRAINT "app_attest_keys_pkey" PRIMARY KEY ("keyId")
);

-- CreateIndex
CREATE INDEX "app_attest_keys_userId_idx" ON "app_attest_keys"("userId");

-- AddForeignKey
ALTER TABLE "app_attest_keys" ADD CONSTRAINT "app_attest_keys_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
