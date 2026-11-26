-- AlterEnum
ALTER TYPE "DreamStatus" ADD VALUE 'awaiting_answers';

-- AlterTable
ALTER TABLE "dreams" ADD COLUMN     "dialogue" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "dream_dialogues" (
    "dreamId" UUID NOT NULL,
    "round" INTEGER NOT NULL DEFAULT 0,
    "state" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "dream_dialogues_pkey" PRIMARY KEY ("dreamId")
);

-- AddForeignKey
ALTER TABLE "dream_dialogues" ADD CONSTRAINT "dream_dialogues_dreamId_fkey" FOREIGN KEY ("dreamId") REFERENCES "dreams"("id") ON DELETE CASCADE ON UPDATE CASCADE;
