-- CreateEnum
CREATE TYPE "LibraryCategory" AS ENUM ('popular', 'love', 'fear', 'animals', 'places', 'people');

-- CreateTable
CREATE TABLE "library_symbols" (
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "meaning" TEXT NOT NULL,
    "icon" TEXT NOT NULL,
    "categories" "LibraryCategory"[],
    "popularity" INTEGER NOT NULL DEFAULT 0,
    "synonyms" TEXT[],
    "description" TEXT NOT NULL,
    "question" TEXT NOT NULL,
    "lenses" JSONB NOT NULL,
    "related" TEXT[],
    "imageKey" TEXT,
    "published" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "library_symbols_pkey" PRIMARY KEY ("slug")
);

-- CreateIndex
CREATE INDEX "library_symbols_popularity_idx" ON "library_symbols"("popularity");
