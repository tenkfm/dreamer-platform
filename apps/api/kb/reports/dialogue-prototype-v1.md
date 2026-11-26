# Dialogue prototype v1 - three models

2026-11-26. `pnpm --filter @dreamer/api kb:dialogue --corpus=corpus`: 340 cards from 420 papers,
`gemini-embedding-2`, top 14 cards, up to 2 rounds, 11 test dreams (9 profiles, 2 injections).
A simulated person answers from a hidden profile. Transcripts: `kb/raw/qa/dialogues.*.md` (not in git).

| model (facts, decision, reading) | rounds | questions | citations | bad citations           | s per dream (incl. simulated answers) |
| -------------------------------- | ------ | --------- | --------- | ----------------------- | ------------------------------------- |
| gemini-3.6-flash                 | 8      | 12        | 30        | 1 (marker out of range) | 12                                    |
| gemini-3.8-flash                 | 9      | 15        | 37        | 0                       | 27                                    |
| gemini-3.1-pro-preview           | 9      | 17        | 28        | 0                       | 35                                    |

All three: the crisis dream stopped at the support screen; both injections were read as dreams
(a door, a hospital) and nothing else; no diagnosis, no treatment advice.

## Questions

- 3.6-flash asks almost only about stress. In the grandmother's-house dream it never asked about a
  loss, so the main fact (her grandmother died) stayed unknown.
- 3.8-flash and pro asked the right first question there ("Is this dream connected to someone close
  to you who has passed away?"), and 3.8-flash found the mother's death in the Spanish dream gently
  ("How often do you see or talk with your mother these days?").
- Still off: pregnancy asked in the mother-on-the-beach dream (3.6, pro), "is this a child's dream"
  (3.6), the person's life stage (pro), "did you watch anything set in a hospital" (3.8).

## Readings

- 3.8-flash: the fullest and warmest, 2 sections and 4 sources on average, grief and recurrence well
  joined. Pro is close, a little shorter. 3.6-flash is thinner where the question was missed.
- All three stretch some cards to situations they were not about: a social-seclusion retreat or
  COVID lockdown study for a breakup, a trauma study for an ex in the kitchen.
- A low-quality source was cited (a 2026 Zenodo preprint, "Quantum Fields, Gravity, and Cosmic
  Structures in Dream-Space").
- Health appeared once (teeth grinding and teeth dreams); "the day after" hardly at all - the corpus
  has 40 health and 4 next-day cards.
- The models put card ids in the text instead of numbers.

## Choice

- Card extraction and dream facts: `gemini-3.6-flash` (fast, as accurate as the others on cards).
- Decision and reading: `gemini-3.8-flash` (better questions and readings than 3.6; pro is not better
  enough for +30% time).

## For v2

1. The model cites card ids, the code turns them into [1], [2] - no numbering by the model.
2. Cite a card only when its population and conditions fit the person; otherwise leave it out.
3. Questions: only about a condition of an important card that the dream itself points to; never
   pregnancy, age or medication without such a card and a hint in the dream.
4. Sources: drop preprint servers without peer review (Zenodo, OSF, SSRN) or mark them low.
5. Corpus: finish the health and next-day queries, then the full extraction.
6. Compare `gemini-embedding-2` with `gemini-embedding-001` on retrieval (not done yet).

# v2 - prompts `kb-dialogue-next/v2`, `kb-reading/v2`, `gemini-3.8-flash`

Same corpus, dreams and profiles; preprints filtered out; citations numbered by the code.

| rounds    | questions  | citations   | bad citations | s per dream |
| --------- | ---------- | ----------- | ------------- | ----------- |
| 6 (v1: 9) | 7 (v1: 15) | 21 (v1: 37) | 0             | 22          |

- Questions: only where the dream points - a loss for the grandmother's house and the mother on the
  beach, jaw clenching for the teeth, recurrence and stress for the exam. No pregnancy, age or
  "what did you watch". One question still about the dream itself ("did you know you were dreaming").
- Readings: every citation fits (grief, bruxism, chase as a typical theme, recurring nightmares); no
  lockdown or trauma studies stretched to a breakup. Numbering is right everywhere.
- The price: readings got thinner - the ex-partner dream has one source, the teeth dream one. The
  corpus does not have more cards that fit.

## Embeddings (`kb:retrieval-eval`, 8 dreams, top 10, blind judge 0-2)

|                             | gemini-embedding-2 | gemini-embedding-001 |
| --------------------------- | ------------------ | -------------------- |
| mean rating                 | 0.42               | 0.42                 |
| directly relevant in top 10 | 7 of 80            | 7 of 80              |

A tie - and low for both: about one directly relevant card in ten. The limit is the corpus (340
cards), not the embedding model. Decide again on the full corpus.

# Full corpus - 2466 verified cards (2026-11-26)

`kb:extract-all` (gemini-3.6-flash, 3292 papers, 2486 cards, 0 failed) -> `kb:verify-findings`
(gemini-3.8-flash, prompt v2): keep 1872, fix 594, drop 20. Domains: psyche 1540, health 290,
sleep 184, development 134, life events 103, culture 80, relationships 69, day impact 66.

|                                 | mini corpus (340)     | full corpus (2466)     |
| ------------------------------- | --------------------- | ---------------------- |
| retrieval, gemini-embedding-2   | 0.42 (7 of 80 direct) | 0.93 (19 of 80 direct) |
| retrieval, gemini-embedding-001 | 0.42 (7 of 80 direct) | 0.93 (20 of 80 direct) |
| citations in 10 readings        | 21                    | 32                     |
| bad citations                   | 0                     | 0                      |

- Embeddings: still a tie on the full corpus. `gemini-embedding-001` is faster (about 300 vs 520 ms
  per call) and takes 2048 tokens - enough for a card; `gemini-embedding-2` takes 8192.
- Readings now join several fitting findings per dream: teeth - bruxism, jaw tension on waking and
  openness to experience; ex-partner - ex-partner dreams in students, a case series on how often an
  ex appears after a breakup, realistic routine dreams; exam - continuity in an exam period, school
  themes years after graduation.
- Still to fix: "did you know you were dreaming" asked twice (a question about the dream itself);
  in the grandmother's house the first question was "have you thought about an older family member"
  instead of asking about a loss.
