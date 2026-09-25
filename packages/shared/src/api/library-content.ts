import type { Glyph, LibraryCategory } from './enums';
import type { LibraryLenses } from './library';
import { LIBRARY_CONTENT_MORE } from './library-content-more';

/*
  The dream-symbol library (BE-07.1): what the API seeds into
  `library_symbols`. Drafted with an LLM in the product's voice and to be
  proofread by a person before launch (PROGRESS.md). The first sixteen are
  the web demo's symbols with the demo's texts word for word - a test keeps
  them in agreement - plus the three lenses.

  `popularity` orders the Popular shelf: the first eight are the design's
  "Most searched dreams", in its order. `synonyms` feed search only.
*/

export interface LibraryEntry {
  slug: string;
  title: string;
  /** Two to six words: the tile's second line. */
  meaning: string;
  icon: Glyph;
  categories: LibraryCategory[];
  popularity: number;
  synonyms: string[];
  description: string;
  question: string;
  lenses: LibraryLenses;
  related: string[];
}

const LIBRARY_CONTENT_DEMO: LibraryEntry[] = [
  {
    slug: 'teeth-falling-out',
    title: 'Teeth falling out',
    meaning: 'Control and self-image',
    icon: 'person',
    categories: ['popular', 'fear'],
    popularity: 100,
    synonyms: ['teeth', 'tooth', 'losing teeth', 'broken teeth', 'crumbling teeth'],
    description:
      'One of the most common dreams there is. Teeth are how we bite into the world and how we smile at it, so losing them often shows up when you feel you are losing grip on a situation, or worry about how others see you.',
    question: 'Where in your life do you feel less in control than you would like?',
    lenses: {
      psychology:
        'Losing teeth tends to appear in periods of pressure about control or appearance: a new job, a conflict, a moment of being watched. The anxiety is real, but it is about confidence, not about your health.',
      spiritual:
        'Teeth falling away can mark the end of an old way of holding on. Something you gripped tightly is ready to be released, making room for a softer, more honest way of meeting the world.',
      dreamBook:
        'Teeth falling out: worry that will pass. One tooth: news from a relative. Teeth growing back: recovery after a loss. Painless loss: a change you will be glad of later.',
    },
    related: ['falling', 'naked-in-public', 'hair'],
  },
  {
    slug: 'falling',
    title: 'Falling',
    meaning: 'Losing your footing',
    icon: 'stairs',
    categories: ['popular', 'fear'],
    popularity: 99,
    synonyms: ['fall', 'fell', 'falling down', 'dropping'],
    description:
      'Falling tends to come in seasons of change, when the ground you stood on - a job, a relationship, a plan - suddenly feels less solid. It is rarely a warning; more often it is your mind rehearsing the feeling of letting go.',
    question: 'What recently changed faster than you expected?',
    lenses: {
      psychology:
        'Falling often reflects a sense that things are moving without your consent. Your mind replays the feeling of losing support so you can practise staying steady while life settles into a new shape.',
      spiritual:
        'A fall can be a surrender. When you stop holding on, you discover what actually holds you. The dream invites trust in a ground you cannot see yet.',
      dreamBook:
        'Falling from a height: a plan will need changing. Landing softly: help arrives in time. Waking before you land: a worry that never comes true.',
    },
    related: ['flying', 'stairs', 'elevator'],
  },
  {
    slug: 'your-ex',
    title: 'Your ex',
    meaning: 'Unfinished feelings',
    icon: 'heart',
    categories: ['popular', 'love', 'people'],
    popularity: 98,
    synonyms: ['ex', 'ex-boyfriend', 'ex-girlfriend', 'former partner', 'ex-husband', 'ex-wife'],
    description:
      'Dreaming of an ex is usually less about them and more about who you were then. It can point to a feeling that never got closure, or to a pattern from that time that is quietly repeating now.',
    question: 'What did that time in your life teach you that you still carry?',
    lenses: {
      psychology:
        'An ex often stands for a chapter of yourself rather than the person. The dream may be revisiting an emotion that was never fully felt, or noticing a familiar pattern in your life today.',
      spiritual:
        'Old loves return in dreams when something from that bond is ready to be healed or blessed. Letting the memory be gentle frees energy for what is ahead of you.',
      dreamBook:
        'Meeting an ex: an old question gets an answer. Arguing with an ex: peace with yourself. Getting back together: a return to an abandoned plan.',
    },
    related: ['cheating-partner', 'wedding', 'kiss'],
  },
  {
    slug: 'being-chased',
    title: 'Being chased',
    meaning: 'Avoiding something',
    icon: 'person',
    categories: ['popular', 'fear', 'people'],
    popularity: 97,
    synonyms: ['chase', 'chased', 'running away', 'pursued', 'hunted'],
    description:
      'Being chased is the classic image of avoidance. Whatever runs after you is often a conversation, a decision or an emotion you keep stepping away from. Notice how close it gets - it tends to shrink once you turn around.',
    question: 'What would happen if you stopped and faced it?',
    lenses: {
      psychology:
        'The chaser is usually something you avoid naming: a feeling, a choice, a conversation. Its speed shows how much energy the avoiding costs you. Naming it often makes it smaller.',
      spiritual:
        'What pursues you may be a part of yourself asking to be welcomed home. Turning to face it is the moment the dream wants to lead you to.',
      dreamBook:
        'Being chased: an obstacle you will overcome. Escaping: a worry resolves on its own. Being caught: a problem is smaller than it looks.',
    },
    related: ['darkness', 'wolves', 'ghost'],
  },
  {
    slug: 'water',
    title: 'Water',
    meaning: 'Emotions rising',
    icon: 'water',
    categories: ['popular', 'places'],
    popularity: 96,
    synonyms: ['lake', 'river', 'pool', 'waves', 'swimming'],
    description:
      'Water mirrors your emotional state. Calm, clear water suggests ease; rising or stormy water often appears when feelings are building up faster than you can name them.',
    question: 'What feeling has been growing quietly in the background?',
    lenses: {
      psychology:
        'The state of the water is the state of your feelings. Clear and calm means ease; murky or rising water points to emotions building up without a place to go.',
      spiritual:
        'Water is the element of flow and cleansing. It invites you to let feelings move through you rather than hold them still, trusting where the current goes.',
      dreamBook:
        'Clear water: good health and calm days. Muddy water: a misunderstanding to clear up. Swimming easily: success in a new venture.',
    },
    related: ['ocean', 'flood', 'drowning'],
  },
  {
    slug: 'flying',
    title: 'Flying',
    meaning: 'Freedom and perspective',
    icon: 'bird',
    categories: ['popular'],
    popularity: 95,
    synonyms: ['fly', 'flight', 'floating', 'soaring', 'levitating'],
    description:
      'Flying dreams are often joyful. They come when you rise above a problem, see it from a distance or feel newly free. Struggling to stay up can mean you are not yet sure you are allowed that freedom.',
    question: 'Where do you want more room to breathe?',
    lenses: {
      psychology:
        'Flying usually comes with a new sense of freedom or perspective. Effortless flight shows confidence; struggling to stay up can show doubt about whether you are allowed to feel this free.',
      spiritual:
        'Flight is the soul rising above ordinary concerns. It reminds you that you can see your life from higher ground, and that lightness is available to you.',
      dreamBook:
        'Flying high: success and good news. Flying low: a steady rise at work. Falling from flight: take one careful step at a time.',
    },
    related: ['birds', 'falling', 'mountain'],
  },
  {
    slug: 'snakes',
    title: 'Snakes',
    meaning: 'Hidden fear or healing',
    icon: 'leaf',
    categories: ['popular', 'animals', 'fear'],
    popularity: 94,
    synonyms: ['snake', 'serpent', 'viper', 'python', 'snake bite'],
    description:
      'Snakes carry two old meanings at once: a threat you have not looked at directly, and transformation - a snake sheds its skin to grow. How the dream felt usually tells you which one is speaking.',
    question: 'What are you ready to leave behind?',
    lenses: {
      psychology:
        'A snake can be a fear you have not looked at directly, or energy you have been keeping down. The feeling in the dream - dread or fascination - tells you which.',
      spiritual:
        'The snake sheds its skin to grow. It is an ancient sign of renewal and healing, appearing when an old version of you is ready to be left behind.',
      dreamBook:
        'A snake: wisdom comes to you. A bite: a warning to be careful with trust. Killing a snake: victory over a rival.',
    },
    related: ['spiders', 'forest', 'darkness'],
  },
  {
    slug: 'pregnancy',
    title: 'Pregnancy',
    meaning: 'Something new growing',
    icon: 'heart',
    categories: ['popular', 'love'],
    popularity: 93,
    synonyms: ['pregnant', 'expecting', 'giving birth', 'birth'],
    description:
      'Pregnancy dreams rarely predict a baby. They tend to appear when an idea, a project or a new side of you is taking shape and needs time and care before it is ready to meet the world.',
    question: 'What are you quietly nurturing right now?',
    lenses: {
      psychology:
        'Pregnancy in a dream usually means something is developing inside you: a plan, a skill, a change of direction. It asks for patience while it grows.',
      spiritual:
        'You are carrying a new beginning. The dream honours the quiet, sacred time before something new is born into your life.',
      dreamBook:
        'Being pregnant: a fruitful period ahead. Someone else pregnant: good news in the family. Giving birth: a project comes to life.',
    },
    related: ['baby', 'wedding', 'mother'],
  },
  {
    slug: 'wedding',
    title: 'Wedding',
    meaning: 'Commitment and union',
    icon: 'heart',
    categories: ['love'],
    popularity: 70,
    synonyms: ['marriage', 'getting married', 'bride', 'groom', 'engagement'],
    description:
      'A wedding can mirror a commitment you are making, to a person or to a path. It may also be two parts of you coming together - who you are and who you are becoming.',
    question: 'What are you saying yes to?',
    lenses: {
      psychology:
        'Weddings reflect commitment and integration. The dream may be about a decision you are making, or about two sides of you learning to live together.',
      spiritual:
        'A wedding is a sacred union. It can speak of your inner masculine and feminine, head and heart, finding harmony at last.',
      dreamBook:
        'Your own wedding: a new chapter begins. A friend’s wedding: joyful news. An interrupted wedding: a delay that turns out well.',
    },
    related: ['your-ex', 'kiss', 'pregnancy'],
  },
  {
    slug: 'dogs',
    title: 'Dogs',
    meaning: 'Loyalty and trust',
    icon: 'heart',
    categories: ['animals'],
    popularity: 72,
    synonyms: ['dog', 'puppy', 'pet dog'],
    description:
      'Dogs usually stand for loyalty, companionship and instinct. A friendly dog can be a sign of support around you; an anxious or lost one may point to a friendship that needs attention.',
    question: 'Who has been quietly on your side lately?',
    lenses: {
      psychology:
        'Dogs often mirror your relationships and your instincts. A friendly dog shows trust and support; a barking or lost dog may point to a bond that needs attention.',
      spiritual:
        'The dog is a faithful guide and guardian. Its presence says you are accompanied, even on stretches of the road that feel lonely.',
      dreamBook:
        'A friendly dog: a loyal friend nearby. A barking dog: gossip to ignore. A lost dog: a friendship worth calling back.',
    },
    related: ['cats', 'wolves', 'old-friend'],
  },
  {
    slug: 'spiders',
    title: 'Spiders',
    meaning: 'Patience and entanglement',
    icon: 'eye',
    categories: ['animals', 'fear'],
    popularity: 68,
    synonyms: ['spider', 'web', 'cobweb', 'tarantula'],
    description:
      'Spiders weave, wait and build. In dreams they can point to patient creativity, or to feeling caught in a web of obligations that is harder to leave than it was to enter.',
    question: 'What feels tangled that you would like to simplify?',
    lenses: {
      psychology:
        'A spider can reflect feeling caught in obligations, or a controlling influence around you. It can also be your own patient, creative side weaving something slowly.',
      spiritual:
        'The spider is the weaver of fate. It reminds you that you are spinning your own life thread by thread, and can weave it differently.',
      dreamBook:
        'A spider spinning: hard work will pay. A spider on you: money coming. A web: a tricky situation that untangles itself.',
    },
    related: ['snakes', 'darkness', 'house-new-rooms'],
  },
  {
    slug: 'stairs',
    title: 'Stairs',
    meaning: 'Progress step by step',
    icon: 'stairs',
    categories: ['places'],
    popularity: 75,
    synonyms: ['staircase', 'stair', 'steps', 'stairway', 'climbing stairs'],
    description:
      'Stairs describe movement between levels: going up toward a goal, going down into memory and feeling. Endless stairs often come when progress is real but slow and the end is not in sight yet.',
    question: 'Which small step would move you forward today?',
    lenses: {
      psychology:
        'Climbing stairs often means effort toward a goal; going down, a turn inward toward memory and feeling. Endless stairs show progress that is real but slow.',
      spiritual:
        'Stairs connect the levels of your being. Each step is a stage of growth; the dream asks you to honour the climb, not only the top.',
      dreamBook:
        'Going up stairs: promotion and success. Going down: a time of reflection. Missing a step: a small mistake that teaches something.',
    },
    related: ['elevator', 'old-house', 'falling'],
  },
  {
    slug: 'old-house',
    title: 'An old house',
    meaning: 'Roots and memory',
    icon: 'house',
    categories: ['places'],
    popularity: 66,
    synonyms: ['house', 'childhood home', 'home', 'grandmother’s house', 'family home'],
    description:
      'Houses are often the dreamer themselves. An old or childhood house brings back roots, family and the safety - or the rules - you grew up with. New rooms in it can be parts of you still unexplored.',
    question: 'What from your past is asking to be revisited?',
    lenses: {
      psychology:
        'A house often stands for yourself. An old or childhood home brings back your roots and the patterns you learned there - some that still protect you, some you may outgrow.',
      spiritual:
        'The old house holds the memory of your lineage. Visiting it in a dream can be a way of gathering strength and wisdom from where you come from.',
      dreamBook:
        'An old house: news from family. A house in good repair: stable times. A crumbling house: time to let go of an old habit.',
    },
    related: ['house-new-rooms', 'mother', 'grandparent'],
  },
  {
    slug: 'school',
    title: 'School',
    meaning: 'Being tested',
    icon: 'house',
    categories: ['places'],
    popularity: 64,
    synonyms: ['classroom', 'teacher', 'old school', 'high school'],
    description:
      'Years after graduating, school still returns in dreams whenever life feels like an exam: a new role, a performance review, a moment where you feel judged or unprepared.',
    question: 'Where do you feel you have to prove yourself?',
    lenses: {
      psychology:
        'School returns when life feels like a test. It can reflect feeling judged, unprepared or still learning something you think you should already know.',
      spiritual:
        'Life is the school of the soul. The dream asks what lesson is in front of you now, and whether you can meet it with curiosity instead of fear.',
      dreamBook:
        'Being back at school: an old lesson becomes useful. A good grade: recognition at work. A strict teacher: advice worth taking.',
    },
    related: ['exam', 'old-friend', 'stairs'],
  },
  {
    slug: 'mother',
    title: 'Mother',
    meaning: 'Care and inner support',
    icon: 'person',
    categories: ['people', 'love'],
    popularity: 67,
    synonyms: ['mom', 'mum', 'mama', 'my mother'],
    description:
      'A mother figure in a dream often represents care, protection and the voice you learned to comfort yourself with. Her mood in the dream can show how kindly you treat yourself right now.',
    question: 'How could you look after yourself a little better this week?',
    lenses: {
      psychology:
        'Your mother in a dream often stands for the way you care for yourself. Her mood can show whether your inner voice is currently kind or critical.',
      spiritual:
        'The mother is the great nurturer. Her presence can mean you are being held and supported, even when you feel you have to manage alone.',
      dreamBook:
        'A smiling mother: happiness at home. Talking with your mother: good advice arrives. A worried mother: take better care of your health.',
    },
    related: ['father', 'child', 'grandparent'],
  },
  {
    slug: 'stranger',
    title: 'A stranger',
    meaning: 'An unknown side of you',
    icon: 'person',
    categories: ['people'],
    popularity: 60,
    synonyms: ['unknown person', 'someone I don’t know', 'strange man', 'strange woman'],
    description:
      'Strangers are frequently parts of ourselves we have not met yet: a talent, a need or a feeling. Whether the stranger felt threatening or kind says a lot about how you meet that side of you.',
    question: 'What part of you have you not given a voice yet?',
    lenses: {
      psychology:
        'A stranger is often a part of you not yet recognised: a talent, a need, a feeling. How you react to them shows how you meet the unfamiliar in yourself.',
      spiritual:
        'Strangers can be messengers. The dream may be introducing you to guidance that arrives from an unexpected direction.',
      dreamBook:
        'A kind stranger: an unexpected helper. A threatening stranger: be careful with new offers. Talking with a stranger: news from far away.',
    },
    related: ['being-chased', 'ghost', 'celebrity'],
  },
];

export const LIBRARY_CONTENT: readonly LibraryEntry[] = [
  ...LIBRARY_CONTENT_DEMO,
  ...LIBRARY_CONTENT_MORE,
];
