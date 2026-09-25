-- AlterTable
ALTER TABLE "dreams" ADD COLUMN     "search" tsvector;

-- CreateIndex
CREATE INDEX "dreams_search_idx" ON "dreams" USING GIN ("search");

-- The one definition of what journal search reads. Title and symbols weigh
-- most (A), the dream's own words next (B), the interpretation last (C).
-- 'english': the product is English-only in phase 1 (US/CA/UK/AU).
CREATE OR REPLACE FUNCTION dream_search_vector(dream_id uuid) RETURNS tsvector
LANGUAGE sql STABLE AS $$
  SELECT
    setweight(to_tsvector('english', coalesce(d."title", '')), 'A') ||
    setweight(to_tsvector('english', coalesce((
      SELECT string_agg(s."name" || ' ' || s."keyword", ' ')
      FROM "dream_symbols" s WHERE s."dreamId" = d."id"
    ), '')), 'A') ||
    setweight(to_tsvector('english', d."text"), 'B') ||
    setweight(to_tsvector('english', coalesce((
      SELECT concat_ws(' ',
        i."content"->'lenses'->>'psychology',
        i."content"->'lenses'->>'spiritual',
        i."content"->'lenses'->>'dreamBook',
        i."content"->>'forYou')
      FROM "interpretations" i WHERE i."dreamId" = d."id"
    ), '')), 'C')
  FROM "dreams" d WHERE d."id" = dream_id
$$;

UPDATE "dreams" SET "search" = dream_search_vector("id");
