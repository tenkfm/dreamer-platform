# Writing SEO articles for dreamerapp.io

How an article for the marketing site (`apps/site`) is written. The list of articles - title,
main keyword, extra keywords, URL, angle and CTA hook for each - is the content plan,
`apps/site/scripts/content-plan.json` (from Tony's plan of 1 October 2026; its "angle" notes are
in Russian, the articles are in English). Check every article with
`node apps/site/scripts/check-articles.mjs <slug>` until it passes.

## Who it is for and how it sounds

US, UK, Canada, Australia; someone who just woke up from a dream and searched for it. Tone: a
smart, warm friend who knows the research - calm, no mysticism, no scare stories, no promises
that a dream "will come true". Dreamer reads dreams through sleep research, not a 1920s dream
book: explain the mechanism (why the brain produces this plot), not only the symbol. Be visibly
deeper than the usual "snake = transformation" page. Never copy competitors' structure or
phrasing.

## The file

`apps/site/src/content/articles/<section>/<slug>.md`, where `/<section>/<slug>` is the plan's
`path` (for example `dream-meaning/teeth-falling-out.md`).

```yaml
---
title: 'Dream About Teeth Falling Out: What It Really Means' # exactly the plan's title (= H1)
description: 'Dream about teeth falling out? What it really means - stress, control, ...' # 70-155 characters, contains the main keyword
cluster: teeth # the plan's cluster
keyword: dream about teeth falling out # exactly the plan's keyword
keywords: # the plan's extra keywords
  - what does it mean when you dream about your teeth falling out
p1: true # the plan's p1
shortAnswer: 'A dream about teeth falling out ...' # 40-60 words, a direct answer, contains the main keyword - the featured-snippet target
contextCta: 'The same teeth dream can mean opposite things depending on ...' # 1-2 sentences, 40-320 characters (see "CTA" below)
faq: # 4-6 questions, built from the extra keywords; answers 40-80 words
  - q: Why do I dream my teeth are falling out?
    a: '...'
sources: # only exact lines from apps/site/src/lib/sources.ts, the ones the text relies on
  - 'Rozen, N., & Soffer-Dudek, N. (2018). Dreams of teeth falling out: ...'
published: 2026-10-01
---
```

Quote any YAML value that contains `: ` or starts with a quote. The FAQ, the sources list, the
short-answer box and every app CTA except the contextual one are rendered by the page template -
do not write them in the body.

## The body

1800-2500 words in total (short answer + body + FAQ answers). No H1 (the title is the H1).
Paragraphs of 2-4 sentences, scannable headings. The H2 blocks, in this order:

1. `## What does it mean when you ...` - what it really means: the 3-5 most common readings, each
   with where it comes from. Put the main keyword in this H2 (or another one) naturally.
2. `## What sleep science says about ...` - tie it to research: continuity of waking concerns
   (Schredl), threat simulation (Revonsuo), emotional processing in REM (Walker), activation-synthesis
   (Hobson), content analysis (Domhoff, Hall and Van de Castle). Only claims the source list
   supports.
3. `## Common ... dreams and what each one means` - 5-10 variants of the plot, an `###` H3 each,
   with its own reading. This is the meat and the long tail. Add a table that sums the variants
   up (`| Variant | What it often reflects |`).
4. `## Context changes the meaning` (wording free) - how the same image changes with the emotion
   in the dream, the life situation and how often it repeats. End this section with a line that
   holds only `<!-- cta -->` - the contextual app CTA is placed there.
5. `## The spiritual and cultural view` - respectful, one lens among others, never "this is a
   sign from above".
6. `## What to do after this dream` - practical steps: write it down, name the feeling, find the
   link to the day, notice repeats.

Sensitive topics (death, grief, pregnancy, nightmares, sleep paralysis, waking up crying,
violence): one neutral line - "if dreams keep you from sleeping or living well, it is worth
talking to a doctor or a therapist". No medical claims, no diagnoses.

## Keywords and links

- Main keyword: in the title, in the first 100 words (the short answer counts), in one H2, in the
  description; 4-7 times in the whole article, never stuffed. Extra keywords naturally in H2/H3
  and the text, and as FAQ questions.
- At least 3 internal links to articles of the same cluster (`[anchor](/dream-meaning/snakes)`,
  paths from the content plan only), plus any other relevant ones - the cluster hub, and
  `/dream-interpretation/ai` or `/dream-interpretation/interpret-my-dream` where it fits.
  Natural anchor text, never "click here". No external links in the body.

## Sources and facts

- Cite only works listed in `apps/site/src/lib/sources.ts`, and only for what its `about` line
  says. Name them in the text the way a journalist would ("a 2018 study of teeth dreams found
  ..."), and copy the exact `cite` line into `sources`.
- No invented studies, numbers, percentages or quotes. A number appears only if the `about` line
  states it. When no listed source supports a claim, present it as a common interpretation, not a
  finding.
- No predictions of the future, no "prophetic dreams" as fact.

## CTA

The template places three: a soft one under the short answer, the contextual one at
`<!-- cta -->`, and the final "Decode your own dream" block. Write only `contextCta`, based on the
plan's `ctaHook` and this pattern: "The same [symbol] can mean opposite things depending on
[factor]. Dreamer asks about your feelings and situation and decodes your version, not the
textbook one." Sell the concrete benefit (my dream, my context, 30 seconds), not "download the
app".

## Style

Plain hyphen "-", never an em or en dash. Straight apostrophes. American spelling. Second person
("you"). No emojis, no exclamation marks in headings.
