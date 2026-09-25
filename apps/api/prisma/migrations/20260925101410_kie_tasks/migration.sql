-- CreateTable
CREATE TABLE "kie_tasks" (
    "id" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "userId" UUID,
    "dreamId" UUID,
    "state" TEXT NOT NULL DEFAULT 'pending',
    "failCode" TEXT,
    "failMsg" TEXT,
    "resultUrls" TEXT[],
    "pollCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finishedAt" TIMESTAMP(3),

    CONSTRAINT "kie_tasks_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "kie_tasks_state_createdAt_idx" ON "kie_tasks"("state", "createdAt");

-- AddForeignKey
ALTER TABLE "kie_tasks" ADD CONSTRAINT "kie_tasks_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "kie_tasks" ADD CONSTRAINT "kie_tasks_dreamId_fkey" FOREIGN KEY ("dreamId") REFERENCES "dreams"("id") ON DELETE CASCADE ON UPDATE CASCADE;
