# Interpretation eval

Reference dreams for comparing models and prompt versions (BE-03.5).

- `dreams.sample.json` - 10 stand-in dreams covering the edge cases (crisis, prompt injection,
  very short, non-English). Committed.
- `dreams.json` - the real set of 50 reference dreams (provided by Tony, docs/03). Same format.
  Git-ignored: reference dreams may come from real people.

The eval script prefers `dreams.json` and falls back to the sample.
