-- CreateEnum
CREATE TYPE "KbSourceKind" AS ENUM ('paper', 'dream_book', 'encyclopedia', 'norms');

-- CreateEnum
CREATE TYPE "KbTier" AS ENUM ('A', 'B');

-- CreateEnum
CREATE TYPE "KbFindingStatus" AS ENUM ('verified', 'reviewed', 'hidden');

-- AlterEnum
ALTER TYPE "AiKind" ADD VALUE 'kb';

-- CreateTable
CREATE TABLE "kb_sources" (
    "id" TEXT NOT NULL,
    "kind" "KbSourceKind" NOT NULL,
    "title" TEXT NOT NULL,
    "authors" TEXT[],
    "year" INTEGER,
    "journal" TEXT,
    "doi" TEXT,
    "url" TEXT,
    "license" TEXT,
    "tier" "KbTier" NOT NULL,
    "studyType" TEXT,
    "sampleSize" INTEGER,
    "retrievedAt" DATE NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "kb_sources_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "kb_findings" (
    "id" TEXT NOT NULL,
    "sourceId" TEXT NOT NULL,
    "claim" TEXT NOT NULL,
    "population" TEXT NOT NULL,
    "method" TEXT NOT NULL,
    "domain" TEXT NOT NULL,
    "topics" TEXT[],
    "conditions" TEXT[],
    "symbols" TEXT[],
    "appUse" TEXT NOT NULL,
    "strength" TEXT NOT NULL,
    "status" "KbFindingStatus" NOT NULL DEFAULT 'verified',
    "embedding" DOUBLE PRECISION[],
    "embeddingModel" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "kb_findings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "kb_findings_sourceId_idx" ON "kb_findings"("sourceId");

-- CreateIndex
CREATE INDEX "kb_findings_status_idx" ON "kb_findings"("status");

-- AddForeignKey
ALTER TABLE "kb_findings" ADD CONSTRAINT "kb_findings_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "kb_sources"("id") ON DELETE CASCADE ON UPDATE CASCADE;
