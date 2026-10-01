/** Article sections - each has its own page, so the 100 articles stay reachable in two clicks. */
export const CATEGORIES = [
  {
    slug: 'dream-meanings',
    name: 'Dream meanings',
    blurb:
      'What common dream symbols and scenes can point to - falling, teeth, water, houses, being chased - read through psychology, a spiritual lens and classic dream books.',
  },
  {
    slug: 'dream-science',
    name: 'Dream science',
    blurb:
      'What sleep research says about why we dream, what happens in REM sleep and what dreams do for our emotions and memory.',
  },
  {
    slug: 'remembering-dreams',
    name: 'Remembering dreams',
    blurb:
      'Why dreams fade within minutes of waking and simple, research-backed habits that help you remember more of them.',
  },
  {
    slug: 'nightmares',
    name: 'Nightmares',
    blurb:
      'Why we have nightmares and recurring dreams, what they can point to and calm, proven ways to have fewer of them.',
  },
  {
    slug: 'lucid-dreaming',
    name: 'Lucid dreaming',
    blurb:
      'Knowing you are dreaming while you dream - what lucid dreaming is, what research says about it and how people learn it.',
  },
  {
    slug: 'dream-journaling',
    name: 'Dream journaling',
    blurb:
      'How to keep a dream journal that lasts, what to write down each morning and how to notice the patterns in your dreams.',
  },
] as const;

export type CategorySlug = (typeof CATEGORIES)[number]['slug'];

export function categoryOf(slug: string) {
  const category = CATEGORIES.find((c) => c.slug === slug);
  if (!category) throw new Error(`Unknown article category "${slug}"`);
  return category;
}
