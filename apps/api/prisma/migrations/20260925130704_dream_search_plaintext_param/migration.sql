-- Dream texts are now encrypted by the API (BE-10.2): SQL cannot read them,
-- so the search vector is built from the plaintext the API passes in. The
-- one-argument version, which read "text" itself, goes.
DROP FUNCTION IF EXISTS dream_search_vector(uuid);

CREATE OR REPLACE FUNCTION dream_search_vector(dream_id uuid, dream_text text) RETURNS tsvector
LANGUAGE sql STABLE AS $$
  SELECT
    setweight(to_tsvector('english', coalesce(d."title", '')), 'A') ||
    setweight(to_tsvector('english', coalesce((
      SELECT string_agg(s."name" || ' ' || s."keyword", ' ')
      FROM "dream_symbols" s WHERE s."dreamId" = d."id"
    ), '')), 'A') ||
    setweight(to_tsvector('english', coalesce(dream_text, '')), 'B') ||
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

-- Rows written before encryption still hold plaintext: index them from it.
UPDATE "dreams" SET "search" = dream_search_vector("id", "text") WHERE "text" NOT LIKE 'v1:%';
