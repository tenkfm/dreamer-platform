/**
 * Where articles live. A section is the first URL segment (/dream-meaning/...);
 * a cluster is a topic inside it whose hub article links to every other one.
 */
export const SECTIONS = [
  {
    slug: 'dream-meaning',
    name: 'Dream meanings',
    title: 'Dream Meanings: What Your Dreams Are Telling You',
    blurb:
      'What common dreams can mean - teeth, exes, snakes, being chased, falling - explained through sleep research, psychology and the classic symbol traditions.',
  },
  {
    slug: 'sleep',
    name: 'Sleep and dream science',
    title: 'Sleep and Dream Science: Why We Dream',
    blurb:
      'Why we dream, why some nights are so vivid, what nightmares are and how to remember more of your dreams - what sleep research actually says.',
  },
  {
    slug: 'lucid-dreaming',
    name: 'Lucid dreaming',
    title: 'Lucid Dreaming: Techniques, Safety and Science',
    blurb:
      'Knowing you are dreaming while you dream - beginner techniques, what research says about safety, sleep paralysis and the devices that claim to help.',
  },
  {
    slug: 'dream-interpretation',
    name: 'Dream interpretation',
    title: 'Dream Interpretation: How to Understand Your Dreams',
    blurb:
      'How to interpret a dream step by step, what science says about dream interpretation and how AI dream interpretation works.',
  },
] as const;

export const CLUSTERS = [
  { slug: 'teeth', name: 'Teeth dreams', hub: 'dream-meaning/teeth-falling-out' },
  {
    slug: 'people',
    name: 'Exes, partners and people',
    hub: 'dream-meaning/dreaming-about-your-ex',
  },
  {
    slug: 'death',
    name: 'Death and loved ones',
    hub: 'dream-meaning/dreaming-of-deceased-loved-ones',
  },
  { slug: 'pregnancy', name: 'Pregnancy and babies', hub: 'dream-meaning/being-pregnant' },
  { slug: 'animals', name: 'Animals', hub: 'dream-meaning/snakes' },
  { slug: 'scenarios', name: 'Dream scenarios', hub: 'dream-meaning/being-chased' },
  { slug: 'science', name: 'Dream science', hub: 'sleep/why-do-i-dream-so-much' },
  { slug: 'recurring', name: 'Recurring dreams', hub: 'dream-meaning/recurring-dreams' },
  { slug: 'lucid', name: 'Lucid dreaming', hub: 'lucid-dreaming/techniques-for-beginners' },
  { slug: 'interpretation', name: 'Dream interpretation', hub: 'dream-interpretation/ai' },
] as const;

export type SectionSlug = (typeof SECTIONS)[number]['slug'];
export type ClusterSlug = (typeof CLUSTERS)[number]['slug'];

export function sectionOf(slug: string) {
  const section = SECTIONS.find((s) => s.slug === slug);
  if (!section) throw new Error(`Unknown section "${slug}"`);
  return section;
}

export function clusterOf(slug: string) {
  const cluster = CLUSTERS.find((c) => c.slug === slug);
  if (!cluster) throw new Error(`Unknown cluster "${slug}"`);
  return cluster;
}
