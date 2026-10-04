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
      'One of the most common dreams there is. Teeth are how you bite into the world and how you smile at it, so losing them often shows up when you feel your grip on a situation slipping, or worry about how others see you. The details shift the reading. Teeth crumbling in your hand can point to slow, wearing stress, while a single loose tooth may be one specific worry. Losing them in front of people leans toward embarrassment or a fear of being judged. Spitting them out without pain often comes in a season of change you have not fully named yet. If a dentist visit is coming up, the dream may simply be borrowing that.',
    question: 'Where in your life do you feel less in control than you would like?',
  },
  {
    id: 'falling',
    title: 'Falling',
    meaning: 'Losing your footing',
    imageUrl: '/images/dream-2.webp',
    categories: ['POPULAR', 'FEAR'],
    description:
      'Falling tends to come in seasons of change, when the ground you stood on - a job, a relationship, a plan - suddenly feels less solid. It is rarely a warning; more often it is your mind rehearsing the feeling of letting go. Slipping off a cliff or a tall building may point to a goal that feels shaky, while tripping on flat ground can reflect small, everyday stumbles. A fall that jolts you awake is very common and usually harmless. Landing gently suggests you are more resilient than you feel, and falling alongside someone else may show a shared worry. What you were standing on before the fall usually says the most.',
    question: 'What recently changed faster than you expected?',
  },
  {
    id: 'your-ex',
    title: 'Your ex',
    meaning: 'Unfinished feelings',
    imageUrl: '/images/dream-3.webp',
    categories: ['POPULAR', 'LOVE', 'PEOPLE'],
    description:
      'Dreaming of an ex is usually less about them and more about who you were then. It can point to a feeling that never got closure, or to a pattern from that time that is quietly repeating now. A calm, friendly meeting often signals acceptance, while arguing may show something still unsaid. Getting back together rarely means you want them back; it more often reflects missing a quality of that period, such as freedom or excitement. Seeing an ex with someone new can stir comparison or old insecurity. If you are happy in a relationship now, the dream is usually about your own growth, not doubt. A song or a chance sighting can be enough to bring it on.',
    question: 'What did that time in your life teach you that you still carry?',
  },
  {
    id: 'being-chased',
    title: 'Being chased',
    meaning: 'Avoiding something',
    imageUrl: '/images/dream-4.webp',
    categories: ['POPULAR', 'FEAR', 'PEOPLE'],
    description:
      'Being chased is the classic image of avoidance. Whatever runs after you is often a conversation, a decision or an emotion you keep stepping away from. Notice how close it gets - it tends to shrink once you turn around. A faceless pursuer may stand for a vague pressure, while someone you know can point to tension in that relationship. Animals often carry instincts or strong feelings. Hiding suggests you are waiting for a moment to pass, and getting away can mean relief is near. Turning to face the chaser is often where the dream changes tone. A demanding week or a looming deadline can be enough to set this dream in motion.',
    question: 'What would happen if you stopped and faced it?',
  },
  {
    id: 'water',
    title: 'Water',
    meaning: 'Emotions rising',
    imageUrl: '/images/dream-3.webp',
    categories: ['POPULAR', 'PLACES'],
    description:
      'Water mirrors your emotional state. Calm, clear water suggests ease; rising or stormy water often appears when feelings are building up faster than you can name them. Swimming comfortably can show that you are handling your emotions well, while struggling against a current may point to a situation pulling you somewhere you did not choose. Murky water can reflect confusion or something not yet understood. Standing at the edge suggests you are weighing whether to dive into a feeling or a decision. Your own history with water matters: for a keen swimmer it may feel like freedom, and for someone wary of it the same image can carry more tension.',
    question: 'What feeling has been growing quietly in the background?',
  },
  {
    id: 'flying',
    title: 'Flying',
    meaning: 'Freedom and perspective',
    imageUrl: '/images/dream-1.webp',
    categories: ['POPULAR'],
    description:
      'Flying dreams are often joyful. They come when you rise above a problem, see it from a distance or feel newly free. Struggling to stay up can mean you are not yet sure you are allowed that freedom. Soaring high over cities or landscapes often reflects ambition and a wider view of your life, while hovering just above the ground may show cautious progress. Flying away from someone suggests a need for space; flying with others can point to shared plans. Some people realize they are dreaming once they take off and can steer the flight. If daily life feels heavy or stuck, the dream may be showing you what lightness feels like.',
    question: 'Where do you want more room to breathe?',
  },
  {
    id: 'snakes',
    title: 'Snakes',
    meaning: 'Hidden fear or healing',
    imageUrl: '/images/dream-4.webp',
    categories: ['POPULAR', 'ANIMALS', 'FEAR'],
    description:
      'Snakes carry two old meanings at once: a threat you have not looked at directly, and transformation - a snake sheds its skin to grow. How the dream felt usually tells you which one is speaking. A snake watching you quietly may point to something you sense but have not named, while a bite often comes when a person or a situation has stung you, or when a truth is hard to ignore. Many snakes can reflect feeling surrounded by small worries. Calmly moving a snake aside suggests growing confidence. If snakes frighten you in waking life, the dream may simply be borrowing that fear to carry another one.',
    question: 'What are you ready to leave behind?',
  },
  {
    id: 'pregnancy',
    title: 'Pregnancy',
    meaning: 'Something new growing',
    imageUrl: '/images/dream-2.webp',
    categories: ['POPULAR', 'LOVE'],
    description:
      'Pregnancy dreams rarely predict a baby. They tend to appear when an idea, a project or a new side of you is taking shape and needs time and care before it is ready to meet the world. Being pregnant yourself often points to something you are personally developing; seeing someone else pregnant may reflect growth you notice in them or wish for yourself. An easy birth suggests a plan coming together, while a difficult one can mirror worry about whether you are ready. Unexpected pregnancy dreams often appear around big responsibilities. If you are expecting or hoping to be, the dream may simply reflect the hopes and nerves you already carry.',
    question: 'What are you quietly nurturing right now?',
  },
  {
    id: 'wedding',
    title: 'Wedding',
    meaning: 'Commitment and union',
    imageUrl: '/images/dream-1.webp',
    categories: ['LOVE'],
    description:
      "A wedding can mirror a commitment you are making, to a person or to a path. It may also be two parts of you coming together - who you are and who you are becoming. Your own wedding often points to a big decision or a new chapter, while attending someone else's can reflect changes in that relationship or your feelings about partnership. A wedding where things go wrong - a missing ring, a late guest, a partner you cannot see - usually reflects nerves about getting a choice right rather than a bad sign. Marrying a stranger may point to an unfamiliar side of you. With a real wedding coming up, the dream is likely working through the planning.",
    question: 'What are you saying yes to?',
  },
  {
    id: 'dogs',
    title: 'Dogs',
    meaning: 'Loyalty and trust',
    imageUrl: '/images/dream-2.webp',
    categories: ['ANIMALS'],
    description:
      'Dogs usually stand for loyalty, companionship and instinct. A friendly dog can be a sign of support around you; an anxious or lost one may point to a friendship that needs attention. A dog guarding you suggests you feel protected, or would like to. A growling or biting dog can reflect tension with someone close or a loyalty that feels tested. Puppies often point to a new bond or a playful side of you returning. Finding a stray may show a wish to care for someone. If you have or once had a dog, the dream may simply carry love and memory, and seeing a dog who has passed often brings comfort.',
    question: 'Who has been quietly on your side lately?',
  },
  {
    id: 'spiders',
    title: 'Spiders',
    meaning: 'Patience and entanglement',
    imageUrl: '/images/dream-3.webp',
    categories: ['ANIMALS', 'FEAR'],
    description:
      'Spiders weave, wait and build. In dreams they can point to patient creativity, or to feeling caught in a web of obligations that is harder to leave than it was to enter. A spider spinning calmly may reflect a plan coming together slowly, while being trapped in a web suggests feeling stuck in a situation or a relationship. A large or approaching spider often stands for a worry that seems bigger at night than by day. Many small spiders can mirror scattered tasks. Brushing one off may show you are ready to deal with something. If you fear spiders while awake, the dream may simply be using that fear to hold another one.',
    question: 'What feels tangled that you would like to simplify?',
  },
  {
    id: 'stairs',
    title: 'Stairs',
    meaning: 'Progress step by step',
    imageUrl: '/images/dream-4.webp',
    categories: ['PLACES'],
    description:
      'Stairs describe movement between levels: going up toward a goal, going down into memory and feeling. Endless stairs often come when progress is real but slow and the end is not in sight yet. Climbing easily suggests confidence in where you are heading, while steep or broken steps may point to a path that feels harder than it should. Going down to a basement can mean looking into something older or more private. Spiral stairs suggest returning to a familiar issue from a new angle. Stairs that lead nowhere may reflect effort without clear reward. Your current situation - a promotion, a recovery, a study plan - usually shows what the climb is about.',
    question: 'Which small step would move you forward today?',
  },
  {
    id: 'old-house',
    title: 'An old house',
    meaning: 'Roots and memory',
    imageUrl: '/images/dream-1.webp',
    categories: ['PLACES'],
    description:
      'Houses are often the dreamer themselves. An old or childhood house brings back roots, family and the safety - or the rules - you grew up with. New rooms in it can be parts of you still unexplored. Walking through a well-kept old home may reflect feeling grounded, while a dusty, crumbling one can point to habits or memories that need care. Finding it lived in by strangers suggests you have changed more than you realize. Being unable to leave can mirror an old pattern that still holds on. The rooms matter too: kitchens for nourishment, bedrooms for privacy, attics for the past. Your own memories of that home shape what it means to you.',
    question: 'What from your past is asking to be revisited?',
  },
  {
    id: 'school',
    title: 'School',
    meaning: 'Being tested',
    imageUrl: '/images/dream-2.webp',
    categories: ['PLACES'],
    description:
      'Years after graduating, school still returns in dreams whenever life feels like an exam: a new role, a performance review, a moment where you feel judged or unprepared. Being lost in the corridors or unable to find a classroom can mirror uncertainty about where you belong. Forgetting homework or missing a class often reflects a fear of falling behind. Being a student again as an adult suggests you are learning something new or revisiting an old lesson. Meeting old classmates may point to comparison or nostalgia, and a pleasant school dream can simply reflect curiosity. Your own school years, happy or hard, color how this dream feels and what it points to.',
    question: 'Where do you feel you have to prove yourself?',
  },
  {
    id: 'mother',
    title: 'Mother',
    meaning: 'Care and inner support',
    imageUrl: '/images/dream-3.webp',
    categories: ['PEOPLE', 'LOVE'],
    description:
      'A mother figure in a dream often represents care, protection and the voice you learned to comfort yourself with. Her mood in the dream can show how kindly you treat yourself right now. A warm conversation may point to a need for reassurance, while an argument can reflect tension between your own choices and the expectations you grew up with. Seeing your mother younger, or in an old family home, often brings back early memories. If she has passed away, the dream can feel like a visit and often brings comfort or unfinished words. When the relationship is complicated, the dream may be less about her and more about the care you still need.',
    question: 'How could you look after yourself a little better this week?',
  },
  {
    id: 'stranger',
    title: 'A stranger',
    meaning: 'An unknown side of you',
    imageUrl: '/images/dream-4.webp',
    categories: ['PEOPLE'],
    description:
      'A stranger in a dream is often a part of you that you have not met yet: a talent, a need or a feeling waiting for room. The way the stranger behaved matters most. A kind or curious stranger can point to a new quality you are ready to welcome, while a threatening one may stand for something you have pushed away, such as anger, ambition or grief. A stranger at your door suggests change asking to come in; a stranger inside your home hints that this side of you is closer than you think. If you recently met new people or moved somewhere unfamiliar, your mind may also be sorting through those new faces.',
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
