# Knowledge base (BE-17)

The dream reading is moving from "the LLM says what a dream means" to "what research found that
fits this dream and this person", with the papers cited. This file covers the data side: where the
papers come from, how a paper becomes a finding card, what may be stored, and the scripts. The
plan and the decisions are in `../Dreamer-Backend-Tasks/tasks/BE-17-knowledge-base-rag.md`.

Status (2026-11-26): data collected and checked, dialogue prototyped offline; the base is in the
database with its search (BE-17.1, 17.2). The dialogue in the API is next (BE-17.6).

## Lenses

- **Psychology** - research. Every finding it states is a card with a link to the paper.
- **Spiritual** and **Dream book** - the traditional method / symbolism, never shown as science.
  Sources: public-domain dream books (Miller 1901 and others) and our own texts from facts in
  Wikipedia, with attribution.

## What may be stored

| Tier | What                                                | Kept                                                                                                            | Card written from              |
| ---- | --------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- | ------------------------------ |
| A    | CC BY, CC BY-SA, CC0, public domain                 | full text, quotable with attribution                                                                            | the abstract (full text later) |
| B    | everything else: paywalled, CC BY-NC/ND, no licence | metadata and link only; the abstract is read for the card and not stored                                        | the abstract                   |
| -    | never                                               | DreamBank reports (until written permission), modern dream books, Jung, Reddit, pirate copies, new translations | -                              |

A card is always our own words: findings are facts, the wording is not ours to copy. Left out:
retracted papers, preprints without peer review (Zenodo, OSF/PsyArXiv, SSRN, arXiv, bioRxiv...),
animal studies, drug trials, papers that use "dream" as a metaphor.

Dream books must be public domain in the US (published before 1931) and in the EU (every author
and translator died more than 70 years ago) - "Fortunes and dreams" (Astra Cielo, died 1957) fails
the second rule.

## A finding card

```json
{
  "finding_id": "W2106751831-1",
  "claim": "In late teenagers and young adults, recurring dreams were associated with lower psychological well-being ...",
  "population": "52 young adults aged 18 to 21",
  "method": "diary",
  "domain": "psyche",
  "topics": ["recurring", "emotion", "mental_health"],
  "conditions": ["recurring_dream", "stress"],
  "symbols": [],
  "app_use": "...",
  "strength": "low",
  "doi": "10.2190/llxl-d4db-9cp5-brgt",
  "title": "...",
  "year": 1998,
  "tier": "B",
  "license": null
}
```

- `conditions` - when the finding applies to a person (closed list in `scripts/kb/screen.ts`); the
  dialogue asks about them when it does not know.
- `strength` comes from the metadata (meta-analysis / review / sample size), never from a model.
- `topics`, `conditions` and `symbols` are closed lists filtered after the model answers: as enums
  in arrays they make Gemini refuse the schema ("too many states for serving").

## Scripts (`apps/api/scripts/kb/`, output in `apps/api/kb/`)

| Command (`pnpm --filter @dreamer/api ...`)                | Does                                                                           | Costs                                                            |
| --------------------------------------------------------- | ------------------------------------------------------------------------------ | ---------------------------------------------------------------- |
| `kb:fetch-papers [--pages=3]`                             | OpenAlex search for the queries in `fetch-papers.ts`, cached per page          | free key: $1/day budget, a search is $0.001 (`OPENALEX_API_KEY`) |
| `kb:fetch-books`                                          | dream books from the Gutenberg mirror (the main site answers scripts with 503) | free                                                             |
| `kb:parse-miller`                                         | Miller's dictionary into one record per heading                                | free                                                             |
| `kb:report`                                               | screens papers, writes `kb/reports/collection.md`                              | free                                                             |
| `kb:extract-sample [--prompt=v2] [--tag=...]` / `--top=N` | trial cards on a frozen sample / a mini corpus                                 | LLM                                                              |
| `kb:extract-all [--tag=full]`                             | cards for every usable paper; resumable                                        | LLM, ~$5 for 3300 papers                                         |
| `kb:verify-findings [--tag=full]`                         | a second model keeps, fixes or drops each card against its paper; resumable    | LLM, ~$2                                                         |
| `kb:retrieval-eval --corpus=...`                          | embedding models compared by a blind judge                                     | LLM + embeddings                                                 |
| `kb:dialogue --corpus=... [--prompts=v2]`                 | the dialogue offline on test dreams with a simulated person                    | LLM                                                              |

The model comes from the env (`GEMINI_FALLBACK_MODEL=... pnpm ...`): cards with
`gemini-3.6-flash`, the check, the decision and the reading with `gemini-3.8-flash`. Downloads,
cards, vectors and transcripts are in `apps/api/kb/raw/` (git-ignored); the reports in
`apps/api/kb/reports/` are committed.

## In the database and the search (BE-17.1, 17.2)

- `apps/api/kb/sources.jsonl` and `findings.jsonl` are the committed base (`pnpm kb:build` from the
  checked cards; each row checked against `KbSourceSchema` / `KbFindingSchema` in
  `packages/shared/src/api/knowledge.ts`). The image carries them; `kb/raw` and `kb/reports` stay out.
- `pnpm --filter @dreamer/api db:seed-kb [--overwrite]` loads them into `kb_sources` and
  `kb_findings`: new rows are created, existing ones left as a person changed them unless
  `--overwrite`, which rewrites the text but never un-hides a card and drops the vector only when
  the claim changed. Content only, no personal data - production on Tony's go-ahead.
- `pnpm --filter @dreamer/api kb:embed` fills the vectors that are missing for the current
  `EMBEDDING_MODEL` (about $0.01 for the base) and bumps `kb:version` in Redis.
- Search (`KbIndexService`): every process keeps the searchable findings in memory (not hidden,
  embedded with the current model and `EMBEDDING_DIM`; 2466 x 768 floats is a few MB) and reloads
  when `kb:version` moves, checked at most once a minute. A search embeds the query (the dream's
  summary - it goes to the embedding model, never to logs) and scans: about 0.3 s, almost all of it
  the embedding call. No vector database and no pgvector at this size.
- Embedding calls are one `ai_usage` row each; Gemini reports no tokens for them, so input tokens
  are estimated as characters / 4.

## The dialogue (prototype)

```
dream -> facts (summary, symbols, topics, known conditions; crisis -> support screen)
      -> search: cosine of the summary to card vectors + topic, symbol and strength boosts,
         cards for a group the person is known not to be in pushed down
      -> enough to tell which important cards apply?  no -> 1-3 questions (2 rounds at most,
         each can be skipped) -> search again
      -> reading: sections by area, every finding with a card id; the code numbers them [1], [2]
         and drops any id that was not found
```

Results and what is still to fix: `apps/api/kb/reports/dialogue-prototype-v1.md`.
