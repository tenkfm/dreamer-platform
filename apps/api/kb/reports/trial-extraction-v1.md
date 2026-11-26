# Trial extraction - prompt `kb-findings/v1`

`gemini-3.6-flash` (Google AI Studio), 30 abstracts, 2026-11-26. Picked strongest first, one per
topic in turn. Checked by hand against each abstract (cards next to abstracts:
`kb/raw/qa/findings-sample.md`, not in git).

|                             |                                                                                                                                                                               |
| --------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| papers                      | 30 (0 failed calls, about 3 s each)                                                                                                                                           |
| papers with no finding      | 6 - five not about dreams (communication theory, Deep Dream software, HIV aspirations, a statistics chapter, bucket lists) and one whose abstract has no results; all correct |
| cards                       | 38                                                                                                                                                                            |
| claim matches the abstract  | 36 of 38                                                                                                                                                                      |
| claim wrong                 | 2 - one says "overestimate" where the paper says "under- or overestimate"; one gives a cross-sectional result to the longitudinal sample                                      |
| invented numbers            | 0                                                                                                                                                                             |
| copied sentences            | 0 (all paraphrased)                                                                                                                                                           |
| `app_use` to fix            | 3 - two point towards treatment (IRT, galantamine), one garbled                                                                                                               |
| cards with a library symbol | 9 of 38 (death, baby, child, pregnancy, falling, flying, stairs, elevator, water, exam)                                                                                       |

Fixed after the trial: the sample size counted "in 2004 with Swedish subjects" and "1612 diary
dreams" as people, which inflated `strength`.

For v2: no treatments, drugs or supplements in `app_use`; a number belongs to the sample it was
measured in; hedge in the paper's own words ("tend to", "in students"); new fields `domain` and
`conditions` for the dialogue mode.
