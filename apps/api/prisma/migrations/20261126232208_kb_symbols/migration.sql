-- CreateTable
CREATE TABLE "kb_symbols" (
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "synonyms" TEXT[],
    "librarySlug" TEXT,
    "dreamBook" JSONB,
    "spiritual" JSONB,
    "research" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "kb_symbols_pkey" PRIMARY KEY ("slug")
);

-- CreateIndex
CREATE INDEX "kb_symbols_librarySlug_idx" ON "kb_symbols"("librarySlug");
