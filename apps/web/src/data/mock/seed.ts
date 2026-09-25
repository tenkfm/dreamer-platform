import {
  estimateReadingSeconds,
  type Dream,
  type DreamSymbol,
  type Emotion,
  type Interpretation,
  type Profile,
} from '@dreamer/shared/web';

/*
  Seed content of the mock gateway: the design's copy verbatim (docs/03) plus
  enough older dreams to fill a month, so every computed view - week strip,
  morning insight, month summary - reads like the design.
*/

export const SEED_PROFILE: Profile = {
  name: 'Anna',
  email: 'anna@example.com',
  goal: null,
  preferredLens: 'PSYCHOLOGY',
  reminderOn: true,
  reminderTime: '07:30',
  nightMode: true,
  timezone: 'Europe/Berlin',
};

/** Transcript the Record screen types in when no speech recognition is available. */
export const DEMO_TRANSCRIPT =
  'I was back in my grandmother’s house, but the hallway kept getting longer. Every door opened onto another staircase going down, and someone was calling my name from below.';

const sym = (
  key: string,
  title: string,
  meaning: string,
  icon: DreamSymbol['icon'],
): DreamSymbol => ({
  key,
  title,
  meaning,
  icon,
});

/** A lens reading; audio length estimated unless the design names one. */
const read = (text: string, audioSeconds = estimateReadingSeconds(text)) => ({
  text,
  audioSeconds,
});

/** The interpretation of the design (Interpretation screen), verbatim. */
export const HOUSE_INTERPRETATION: Interpretation = {
  lenses: {
    PSYCHOLOGY: read(
      'Endless stairs in a familiar house often appear when you are working through something slowly, one step at a time, without seeing where it ends. Your grandmother’s house points to roots and safety. The voice calling from below is a part of you asking for attention - a feeling or a decision you keep postponing.',
      72,
    ),
    SPIRITUAL: read(
      'Going down stairs is a classic image of a journey inward, toward memory and intuition. A house that keeps growing suggests your inner world is larger than you let yourself explore. The calling voice is often read as guidance: something from your past holds wisdom for your present.',
      64,
    ),
    DREAM_BOOK: read(
      'Stairs going down: a time of reflection before a change. An old family house: news from family, or a return to an old question. Hearing your name called: an important message is near, so listen to the people close to you this week.',
      48,
    ),
  },
  forYou:
    'You mentioned stress at work. Dreams like this often come when a decision feels unfinished. What is the one step you keep putting off?',
  symbols: [
    sym('stairs', 'Staircase down', 'Progress you can’t see yet', 'stairs'),
    sym('house', 'Grandmother’s house', 'Roots and safety', 'house'),
    sym('voice', 'A voice calling', 'A part of you asking for attention', 'person'),
  ],
};

type SeedDream = {
  daysAgo: number;
  time: [hour: number, minute: number];
  title: string;
  transcript: string;
  emotions: Emotion[];
  image: 1 | 2 | 3 | 4;
  interpretation: Interpretation;
};

const lenses = (
  psychology: string,
  spiritual: string,
  dreamBook: string,
): Interpretation['lenses'] => ({
  PSYCHOLOGY: read(psychology),
  SPIRITUAL: read(spiritual),
  DREAM_BOOK: read(dreamBook),
});

const SEED_DREAMS: SeedDream[] = [
  {
    daysAgo: 1,
    time: [7, 12],
    title: 'The house with endless stairs',
    transcript: DEMO_TRANSCRIPT,
    emotions: ['ANXIETY', 'CONFUSION'],
    image: 1,
    interpretation: HOUSE_INTERPRETATION,
  },
  {
    daysAgo: 3,
    time: [6, 48],
    title: 'Flying over a frozen lake',
    transcript:
      'I was flying low over a frozen lake at sunrise. The ice was glowing pink and there were stairs cut into it, leading down under the surface. I wasn’t scared at all.',
    emotions: ['JOY'],
    image: 2,
    interpretation: {
      lenses: lenses(
        'Flying without fear usually comes when you feel a new sense of freedom or perspective. The frozen lake holds feelings you have set aside for now; the stairs into it suggest you are almost ready to look at them, calmly and at your own pace.',
        'Flight is the soul rising above ordinary concerns. Ice at sunrise is something old beginning to thaw. The stairs beneath the surface invite you to go deeper when you feel ready - the light is already there.',
        'Flying high: success and good news. A frozen lake: a pause before movement returns. Stairs under ice: a secret that will be revealed gently.',
      ),
      forYou:
        'Something in you feels lighter lately. What would you do with that lightness if nothing held you back this week?',
      symbols: [
        sym('flying', 'Flying', 'Freedom and perspective', 'wings'),
        sym('lake', 'A frozen lake', 'Feelings on pause', 'water'),
        sym('stairs', 'Stairs in the ice', 'A careful way down', 'stairs'),
      ],
    },
  },
  {
    daysAgo: 4,
    time: [7, 30],
    title: 'Late for an exam I never took',
    transcript:
      'I was running up the stairs of my old school because the exam had already started, but I realised I had never gone to a single class of that subject.',
    emotions: ['ANXIETY'],
    image: 3,
    interpretation: {
      lenses: lenses(
        'Exam dreams show up when you feel tested or judged, often long after school is over. Never having attended the class points to feeling unprepared for something new. Running up the stairs is the effort you are putting in to catch up.',
        'A test you never studied for is a lesson life is offering before you feel ready. The stairs upward are growth; being late is simply impatience with your own pace.',
        'An exam: a test of character coming soon. Running late: worry that will turn out unfounded. Old school: meeting someone from your past.',
      ),
      forYou:
        'Where do you feel you have to prove something right now, and who are you proving it to?',
      symbols: [
        sym('exam', 'An exam', 'Feeling tested', 'clock'),
        sym('stairs', 'Running up stairs', 'Pushing to catch up', 'stairs'),
        sym('school', 'Old school', 'Old expectations', 'door'),
      ],
    },
  },
  {
    daysAgo: 8,
    time: [6, 55],
    title: 'My old dog came back',
    transcript:
      'My old dog was waiting for me at the garden gate like nothing had happened. We walked around the garden together and I felt completely at peace.',
    emotions: ['CALM'],
    image: 4,
    interpretation: {
      lenses: lenses(
        'A beloved pet returning often brings back the comfort and unconditional loyalty you felt then. It can appear when you need that kind of support, or when grief is softening into warm memory.',
        'Animals who have passed are often read as guardians. Your dog waiting at the gate suggests you are being welcomed and looked after, even in times you feel alone.',
        'A faithful dog: a loyal friend nearby. A garden: calm days ahead. Walking together: a reconciliation.',
      ),
      forYou:
        'Who in your life makes you feel the way your dog did? Maybe it is time to tell them.',
      symbols: [
        sym('dog', 'Your old dog', 'Loyalty and comfort', 'paw'),
        sym('garden', 'The garden', 'A safe place', 'house'),
        sym('home', 'Coming home', 'Belonging', 'heart'),
      ],
    },
  },
  {
    daysAgo: 10,
    time: [5, 40],
    title: 'Chased through a night market',
    transcript:
      'Someone was chasing me through a crowded night market full of lanterns. I kept turning into new alleys but I could never see who it was.',
    emotions: ['FEAR'],
    image: 2,
    interpretation: {
      lenses: lenses(
        'Being chased usually means avoiding something - a conversation, a feeling, a choice. The busy market suggests many demands on you at once. Not seeing the chaser means you have not named what you are running from yet.',
        'The pursuer is often a part of yourself asking to be integrated. Lanterns are small guiding lights: even in the crowd, the way is lit.',
        'Being chased: an obstacle you will overcome. A night market: many options, choose carefully. Lanterns: help from an unexpected side.',
      ),
      forYou:
        'If you stopped and turned around in the dream, what do you think you would have seen?',
      symbols: [
        sym('chase', 'Being chased', 'Something you avoid', 'person'),
        sym('market', 'A night market', 'Too many demands', 'sparkle'),
        sym('lanterns', 'Lanterns', 'Small guiding lights', 'moon'),
      ],
    },
  },
  {
    daysAgo: 12,
    time: [7, 5],
    title: 'A room I never noticed',
    transcript:
      'In my flat there was a door I had never noticed. Behind it was a quiet sunny room with a piano.',
    emotions: ['CALM', 'CONFUSION'],
    image: 1,
    interpretation: {
      lenses: lenses(
        'Discovering a new room is a well-known image for discovering new parts of yourself - talents or needs you have not made space for yet.',
        'A hidden room is an invitation from your inner life. The piano speaks of creativity waiting to be played.',
        'A new room: an unexpected opportunity. A piano: harmony at home.',
      ),
      forYou: 'What would you put in a room that was only yours?',
      symbols: [
        sym('house', 'Your home', 'The self', 'house'),
        sym('door', 'A hidden door', 'New possibilities', 'door'),
      ],
    },
  },
  {
    daysAgo: 13,
    time: [6, 20],
    title: 'The elevator that wouldn’t stop',
    transcript:
      'I was in an elevator that kept going up past the top floor. I pressed every button and nothing happened.',
    emotions: ['ANXIETY'],
    image: 3,
    interpretation: {
      lenses: lenses(
        'An elevator you cannot stop points to feeling carried along by events - progress that is happening faster than you can steer it.',
        'Rising without end can be a spiritual ascent you are not yet comfortable with. Let it carry you and notice where it wants to go.',
        'An elevator going up: a promotion or a rise in status. Buttons that do not work: patience is needed.',
      ),
      forYou: 'What in your life is moving faster than you would like?',
      symbols: [
        sym('stairs', 'An endless elevator', 'Progress out of control', 'stairs'),
        sym('buttons', 'Buttons that fail', 'Wanting control', 'sparkle'),
      ],
    },
  },
  {
    daysAgo: 15,
    time: [7, 45],
    title: 'Swimming with my sister',
    transcript:
      'My sister and I were swimming in warm clear water, laughing like when we were kids.',
    emotions: ['JOY', 'CALM'],
    image: 2,
    interpretation: {
      lenses: lenses(
        'Clear warm water reflects emotional ease. Swimming with your sister points to closeness and a longing for the simplicity of childhood.',
        'Water cleanses and renews. Sharing it with family is a sign of bonds that support you.',
        'Clear water: health and good fortune. A sister: news from family.',
      ),
      forYou: 'When did you last laugh like that? What could bring more of it into this week?',
      symbols: [
        sym('water', 'Warm water', 'Emotional ease', 'water'),
        sym('sister', 'Your sister', 'Closeness', 'person'),
      ],
    },
  },
  {
    daysAgo: 17,
    time: [6, 10],
    title: 'Losing my phone on a train',
    transcript:
      'I left my phone on a train and watched it leave without me. I had no way to call anyone.',
    emotions: ['ANXIETY'],
    image: 4,
    interpretation: {
      lenses: lenses(
        'Losing your phone is losing connection. It often comes when you feel out of touch, or quietly wish for a break from being reachable.',
        'A departing train is a chapter moving on. Being unreachable can be an invitation to listen inward for a while.',
        'A lost phone: a misunderstanding with a friend. A departing train: a missed chance that will return.',
      ),
      forYou: 'Who have you been meaning to call?',
      symbols: [
        sym('phone', 'A lost phone', 'Losing connection', 'sparkle'),
        sym('train', 'A departing train', 'Life moving on', 'door'),
      ],
    },
  },
  {
    daysAgo: 19,
    time: [7, 0],
    title: 'Teeth falling out at dinner',
    transcript:
      'At a family dinner my teeth started coming loose one by one and I tried to hide it.',
    emotions: ['ANXIETY'],
    image: 1,
    interpretation: {
      lenses: lenses(
        'Losing teeth in front of others is about self-image and control. Hiding it points to a worry about how you come across.',
        'Teeth are strength and expression. Losing them may mean you are holding back something you want to say.',
        'Loose teeth: worries about health that will pass. A family dinner: a gathering soon.',
      ),
      forYou: 'What have you been holding back from saying?',
      symbols: [
        sym('teeth', 'Teeth falling out', 'Control and self-image', 'sparkle'),
        sym('family', 'Family dinner', 'Being seen', 'heart'),
      ],
    },
  },
  {
    daysAgo: 21,
    time: [6, 30],
    title: 'A letter from my grandmother',
    transcript:
      'My grandmother handed me a letter in her handwriting. I woke up before I could read it.',
    emotions: ['CALM'],
    image: 3,
    interpretation: {
      lenses: lenses(
        'A letter you cannot read is a message you already sense but have not put into words. Your grandmother brings warmth and old wisdom.',
        'Ancestors in dreams often carry guidance. The unread letter will reveal itself when you are ready.',
        'A letter: news on its way. A grandmother: protection and good advice.',
      ),
      forYou: 'What would she tell you about the choice in front of you?',
      symbols: [
        sym('letter', 'An unread letter', 'A message you sense', 'sparkle'),
        sym('house', 'Grandmother', 'Roots and safety', 'house'),
      ],
    },
  },
  {
    daysAgo: 23,
    time: [7, 20],
    title: 'Floating above my hometown',
    transcript: 'I floated above the town where I grew up and could see every street at once.',
    emotions: ['JOY'],
    image: 4,
    interpretation: {
      lenses: lenses(
        'Seeing your hometown from above is gaining perspective on where you come from and how far you have travelled.',
        'Floating is lightness of spirit. Your roots are visible and you are free to rise above them.',
        'Flying over a town: recognition and success. A hometown: a return to old plans.',
      ),
      forYou: 'What from where you grew up do you want to keep, and what are you ready to let go?',
      symbols: [
        sym('flying', 'Floating', 'Perspective', 'wings'),
        sym('hometown', 'Your hometown', 'Roots', 'house'),
      ],
    },
  },
];

function momentDaysAgo(now: Date, daysAgo: number, [hour, minute]: [number, number]): string {
  return new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() - daysAgo,
    hour,
    minute,
  ).toISOString();
}

/** Seeded journal with dates relative to `now`, newest first. */
export function seedDreams(now: Date = new Date()): Dream[] {
  return SEED_DREAMS.map((seed, i) => ({
    id: `dream-${i + 1}`,
    title: seed.title,
    createdAt: momentDaysAgo(now, seed.daysAgo, seed.time),
    emotions: seed.emotions,
    imageUrl: `/images/dream-${seed.image}.webp`,
    symbolKeys: seed.interpretation.symbols.map((s) => s.key),
    status: 'READY',
    transcript: seed.transcript,
    recurrence: i === 0 ? 'SOMETIMES' : null,
    someoneSpecific: i === 0 ? true : null,
    interpretation: seed.interpretation,
    notes: '',
  }));
}

/**
 * Title for a freshly recorded dream in mock mode: the design's title for the
 * demo transcript, otherwise the opening words of what was said.
 */
export function titleFromTranscript(transcript: string): string {
  if (transcript.trim() === DEMO_TRANSCRIPT) return 'The house with endless stairs';
  const firstSentence = transcript.trim().split(/[.!?\n]/)[0] ?? '';
  const words = firstSentence.split(/\s+/).filter(Boolean).slice(0, 6).join(' ');
  if (!words) return 'Untitled dream';
  return words.charAt(0).toUpperCase() + words.slice(1);
}
