/** Article sections - each has its own page, so the 100 articles stay reachable in two clicks. */
export const CATEGORIES = [
  {
    slug: 'dream-meanings',
    name: 'Dream meanings',
    blurb:
      'What common dream symbols and scenes can point to - falling, teeth, water, being chased.',
  },
  {
    slug: 'dream-science',
    name: 'Dream science',
    blurb: 'What sleep research says about why we dream and what dreams do for us.',
  },
  {
    slug: 'remembering-dreams',
    name: 'Remembering dreams',
    blurb: 'Why dreams fade so fast and simple habits that help you hold on to them.',
  },
  {
    slug: 'nightmares',
    name: 'Nightmares',
    blurb: 'Bad dreams, recurring dreams and calm ways to work with them.',
  },
  {
    slug: 'lucid-dreaming',
    name: 'Lucid dreaming',
    blurb: 'Knowing you are dreaming while you dream - what it is and how people learn it.',
  },
  {
    slug: 'dream-journaling',
    name: 'Dream journaling',
    blurb: 'How to keep a dream journal and notice the patterns in it.',
  },
] as const;

export type CategorySlug = (typeof CATEGORIES)[number]['slug'];

export function categoryOf(slug: string) {
  const category = CATEGORIES.find((c) => c.slug === slug);
  if (!category) throw new Error(`Unknown article category "${slug}"`);
  return category;
}
