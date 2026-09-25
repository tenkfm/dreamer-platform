import type { LibraryCategory } from './enums';
import type { SymbolDetail, SymbolTile } from './schemas';

/**
 * The dream-symbol library. Static content: the API seeds it into the database,
 * the mock gateway serves it as is. The first eight are the "Most searched
 * dreams" of the design, in its order.
 */
export const LIBRARY_SYMBOLS: readonly SymbolDetail[] = [
  {
    id: 'teeth-falling-out',
    title: 'Teeth falling out',
    meaning: 'Control and self-image',
    imageUrl: '/images/dream-1.webp',
    categories: ['POPULAR', 'FEAR'],
    description:
      'One of the most common dreams there is. Teeth are how we bite into the world and how we smile at it, so losing them often shows up when you feel you are losing grip on a situation, or worry about how others see you.',
    question: 'Where in your life do you feel less in control than you would like?',
  },
  {
    id: 'falling',
    title: 'Falling',
    meaning: 'Losing your footing',
    imageUrl: '/images/dream-2.webp',
    categories: ['POPULAR', 'FEAR'],
    description:
      'Falling tends to come in seasons of change, when the ground you stood on - a job, a relationship, a plan - suddenly feels less solid. It is rarely a warning; more often it is your mind rehearsing the feeling of letting go.',
    question: 'What recently changed faster than you expected?',
  },
  {
    id: 'your-ex',
    title: 'Your ex',
    meaning: 'Unfinished feelings',
    imageUrl: '/images/dream-3.webp',
    categories: ['POPULAR', 'LOVE', 'PEOPLE'],
    description:
      'Dreaming of an ex is usually less about them and more about who you were then. It can point to a feeling that never got closure, or to a pattern from that time that is quietly repeating now.',
    question: 'What did that time in your life teach you that you still carry?',
  },
  {
    id: 'being-chased',
    title: 'Being chased',
    meaning: 'Avoiding something',
    imageUrl: '/images/dream-4.webp',
    categories: ['POPULAR', 'FEAR', 'PEOPLE'],
    description:
      'Being chased is the classic image of avoidance. Whatever runs after you is often a conversation, a decision or an emotion you keep stepping away from. Notice how close it gets - it tends to shrink once you turn around.',
    question: 'What would happen if you stopped and faced it?',
  },
  {
    id: 'water',
    title: 'Water',
    meaning: 'Emotions rising',
    imageUrl: '/images/dream-3.webp',
    categories: ['POPULAR', 'PLACES'],
    description:
      'Water mirrors your emotional state. Calm, clear water suggests ease; rising or stormy water often appears when feelings are building up faster than you can name them.',
    question: 'What feeling has been growing quietly in the background?',
  },
  {
    id: 'flying',
    title: 'Flying',
    meaning: 'Freedom and perspective',
    imageUrl: '/images/dream-1.webp',
    categories: ['POPULAR'],
    description:
      'Flying dreams are often joyful. They come when you rise above a problem, see it from a distance or feel newly free. Struggling to stay up can mean you are not yet sure you are allowed that freedom.',
    question: 'Where do you want more room to breathe?',
  },
  {
    id: 'snakes',
    title: 'Snakes',
    meaning: 'Hidden fear or healing',
    imageUrl: '/images/dream-4.webp',
    categories: ['POPULAR', 'ANIMALS', 'FEAR'],
    description:
      'Snakes carry two old meanings at once: a threat you have not looked at directly, and transformation - a snake sheds its skin to grow. How the dream felt usually tells you which one is speaking.',
    question: 'What are you ready to leave behind?',
  },
  {
    id: 'pregnancy',
    title: 'Pregnancy',
    meaning: 'Something new growing',
    imageUrl: '/images/dream-2.webp',
    categories: ['POPULAR', 'LOVE'],
    description:
      'Pregnancy dreams rarely predict a baby. They tend to appear when an idea, a project or a new side of you is taking shape and needs time and care before it is ready to meet the world.',
    question: 'What are you quietly nurturing right now?',
  },
  {
    id: 'wedding',
    title: 'Wedding',
    meaning: 'Commitment and union',
    imageUrl: '/images/dream-1.webp',
    categories: ['LOVE'],
    description:
      'A wedding can mirror a commitment you are making, to a person or to a path. It may also be two parts of you coming together - who you are and who you are becoming.',
    question: 'What are you saying yes to?',
  },
  {
    id: 'dogs',
    title: 'Dogs',
    meaning: 'Loyalty and trust',
    imageUrl: '/images/dream-2.webp',
    categories: ['ANIMALS'],
    description:
      'Dogs usually stand for loyalty, companionship and instinct. A friendly dog can be a sign of support around you; an anxious or lost one may point to a friendship that needs attention.',
    question: 'Who has been quietly on your side lately?',
  },
  {
    id: 'spiders',
    title: 'Spiders',
    meaning: 'Patience and entanglement',
    imageUrl: '/images/dream-3.webp',
    categories: ['ANIMALS', 'FEAR'],
    description:
      'Spiders weave, wait and build. In dreams they can point to patient creativity, or to feeling caught in a web of obligations that is harder to leave than it was to enter.',
    question: 'What feels tangled that you would like to simplify?',
  },
  {
    id: 'stairs',
    title: 'Stairs',
    meaning: 'Progress step by step',
    imageUrl: '/images/dream-4.webp',
    categories: ['PLACES'],
    description:
      'Stairs describe movement between levels: going up toward a goal, going down into memory and feeling. Endless stairs often come when progress is real but slow and the end is not in sight yet.',
    question: 'Which small step would move you forward today?',
  },
  {
    id: 'old-house',
    title: 'An old house',
    meaning: 'Roots and memory',
    imageUrl: '/images/dream-1.webp',
    categories: ['PLACES'],
    description:
      'Houses are often the dreamer themselves. An old or childhood house brings back roots, family and the safety - or the rules - you grew up with. New rooms in it can be parts of you still unexplored.',
    question: 'What from your past is asking to be revisited?',
  },
  {
    id: 'school',
    title: 'School',
    meaning: 'Being tested',
    imageUrl: '/images/dream-2.webp',
    categories: ['PLACES'],
    description:
      'Years after graduating, school still returns in dreams whenever life feels like an exam: a new role, a performance review, a moment where you feel judged or unprepared.',
    question: 'Where do you feel you have to prove yourself?',
  },
  {
    id: 'mother',
    title: 'Mother',
    meaning: 'Care and inner support',
    imageUrl: '/images/dream-3.webp',
    categories: ['PEOPLE', 'LOVE'],
    description:
      'A mother figure in a dream often represents care, protection and the voice you learned to comfort yourself with. Her mood in the dream can show how kindly you treat yourself right now.',
    question: 'How could you look after yourself a little better this week?',
  },
  {
    id: 'stranger',
    title: 'A stranger',
    meaning: 'An unknown side of you',
    imageUrl: '/images/dream-4.webp',
    categories: ['PEOPLE'],
    description:
      'Strangers are frequently parts of ourselves we have not met yet: a talent, a need or a feeling. Whether the stranger felt threatening or kind says a lot about how you meet that side of you.',
    question: 'What part of you have you not given a voice yet?',
  },
];

export function toSymbolTile(symbol: SymbolDetail): SymbolTile {
  const { id, title, meaning, imageUrl, categories } = symbol;
  return { id, title, meaning, imageUrl, categories };
}

/**
 * Library search: a query matches the title or the meaning, case-insensitively;
 * a category narrows the list. With a query, the category is ignored - people
 * who type are looking for one symbol, not browsing a shelf.
 */
export function searchSymbols(
  symbols: readonly SymbolDetail[],
  query?: string,
  category?: LibraryCategory,
): SymbolTile[] {
  const q = query?.trim().toLowerCase() ?? '';
  const found = q
    ? symbols.filter((s) => `${s.title} ${s.meaning}`.toLowerCase().includes(q))
    : symbols.filter((s) => !category || s.categories.includes(category));
  return found.map(toSymbolTile);
}
