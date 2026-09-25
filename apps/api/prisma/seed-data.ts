import type { Emotion, Glyph, LensTexts, Recurrence } from '@dreamer/shared';

/*
  The five dreams of the design's Journal screen, with interpretations in all
  three lenses. The first one is the design's Interpretation screen verbatim;
  the others are written in the same voice and length.
*/

export interface SeedDream {
  clientId: string;
  daysAgo: number;
  time: [hour: number, minute: number];
  title: string;
  text: string;
  emotions: Emotion[];
  recurrence: Recurrence;
  someoneSpecific: boolean;
  lenses: LensTexts;
  forYou: string;
  imagePrompt: string;
  symbols: Array<{ name: string; meaning: string; icon: Glyph; keyword: string }>;
}

export const SEED_USER = {
  email: 'anna@example.com',
  name: 'Anna',
  appleSubject: 'seed-apple-sub-anna',
} as const;

export const SEED_DREAMS: SeedDream[] = [
  {
    clientId: 'seed-dream-house',
    daysAgo: 1,
    time: [7, 12],
    title: 'The house with endless stairs',
    text: 'I was back in my grandmother’s house, but the hallway kept getting longer. Every door opened onto another staircase going down, and someone was calling my name from below.',
    emotions: ['anxiety', 'confusion'],
    recurrence: 'sometimes',
    someoneSpecific: true,
    lenses: {
      psychology:
        'Endless stairs in a familiar house often appear when you are working through something slowly, one step at a time, without seeing where it ends. Your grandmother’s house points to roots and safety. The voice calling from below is a part of you asking for attention - a feeling or a decision you keep postponing.',
      spiritual:
        'Going down stairs is a classic image of a journey inward, toward memory and intuition. A house that keeps growing suggests your inner world is larger than you let yourself explore. The calling voice is often read as guidance: something from your past holds wisdom for your present.',
      dreamBook:
        'Stairs going down: a time of reflection before a change. An old family house: news from family, or a return to an old question. Hearing your name called: an important message is near, so listen to the people close to you this week.',
    },
    forYou:
      'You mentioned stress at work. Dreams like this often come when a decision feels unfinished. What is the one step you keep putting off?',
    imagePrompt:
      'An endless staircase descending inside a warm old family house, doors opening onto more stairs',
    symbols: [
      {
        name: 'Staircase down',
        meaning: 'Progress you can’t see yet',
        icon: 'stairs',
        keyword: 'stairs',
      },
      { name: 'Grandmother’s house', meaning: 'Roots and safety', icon: 'house', keyword: 'house' },
      {
        name: 'A voice calling',
        meaning: 'A part of you asking for attention',
        icon: 'person',
        keyword: 'voice',
      },
    ],
  },
  {
    clientId: 'seed-dream-lake',
    daysAgo: 3,
    time: [6, 48],
    title: 'Flying over a frozen lake',
    text: 'I was flying low over a frozen lake at sunrise. The ice was glowing pink and there were stairs cut into it, leading down under the surface. I wasn’t scared at all.',
    emotions: ['joy'],
    recurrence: 'never',
    someoneSpecific: false,
    lenses: {
      psychology:
        'Flying without fear usually comes when you feel a new sense of freedom or perspective. The frozen lake holds feelings you have set aside for now; the stairs cut into it suggest you are almost ready to look at them, calmly and at your own pace, without being pulled under.',
      spiritual:
        'Flight is the soul rising above ordinary concerns. Ice at sunrise is something old beginning to thaw. The stairs beneath the surface invite you to go deeper when you feel ready - the light is already there, waiting for you.',
      dreamBook:
        'Flying high: success and good news. A frozen lake: a pause before movement returns. Stairs under ice: a secret that will be revealed gently. Sunrise: a fresh start in a matter you thought was closed.',
    },
    forYou:
      'Something in you feels lighter lately. What would you do with that lightness if nothing held you back this week, even for a single afternoon?',
    imagePrompt:
      'Flying low over a frozen lake glowing pink at sunrise, stairs carved into the ice',
    symbols: [
      { name: 'Flying', meaning: 'Freedom and perspective', icon: 'bird', keyword: 'flying' },
      { name: 'A frozen lake', meaning: 'Feelings on pause', icon: 'water', keyword: 'lake' },
      {
        name: 'Stairs in the ice',
        meaning: 'A careful way down',
        icon: 'stairs',
        keyword: 'stairs',
      },
    ],
  },
  {
    clientId: 'seed-dream-exam',
    daysAgo: 4,
    time: [7, 30],
    title: 'Late for an exam I never took',
    text: 'I was running up the stairs of my old school because the exam had already started, but I realised I had never gone to a single class of that subject.',
    emotions: ['anxiety'],
    recurrence: 'often',
    someoneSpecific: false,
    lenses: {
      psychology:
        'Exam dreams show up when you feel tested or judged, often long after school is over. Never having attended the class points to feeling unprepared for something new. Running up the stairs is the effort you are putting in to catch up - effort that deserves more credit than you give it.',
      spiritual:
        'A test you never studied for is a lesson life is offering before you feel ready. The stairs upward are growth; being late is simply impatience with your own pace. You are allowed to learn while already on the way.',
      dreamBook:
        'An exam: a test of character coming soon. Running late: worry that will turn out unfounded. An old school: meeting someone from your past. Stairs going up: steady progress in your work.',
    },
    forYou:
      'Where do you feel you have to prove something right now, and who are you really proving it to - them, or an older version of yourself?',
    imagePrompt:
      'Running up the stairs of an old school corridor towards an exam hall, morning light',
    symbols: [
      { name: 'An exam', meaning: 'Feeling tested', icon: 'eye', keyword: 'exam' },
      {
        name: 'Running up stairs',
        meaning: 'Pushing to catch up',
        icon: 'stairs',
        keyword: 'stairs',
      },
      { name: 'Old school', meaning: 'Old expectations', icon: 'house', keyword: 'school' },
    ],
  },
  {
    clientId: 'seed-dream-dog',
    daysAgo: 8,
    time: [6, 55],
    title: 'My old dog came back',
    text: 'My old dog was waiting for me at the garden gate like nothing had happened. We walked around the garden together and I felt completely at peace.',
    emotions: ['calm'],
    recurrence: 'never',
    someoneSpecific: true,
    lenses: {
      psychology:
        'A beloved pet returning often brings back the comfort and unconditional loyalty you felt then. It can appear when you need that kind of support, or when grief is softening into warm memory. The calm you felt is your mind showing you that this bond is still part of you.',
      spiritual:
        'Animals who have passed are often read as guardians. Your dog waiting at the gate suggests you are being welcomed and looked after, even in times you feel alone. The garden is a safe place your spirit returns to.',
      dreamBook:
        'A faithful dog: a loyal friend nearby. A garden: calm days ahead. Walking together: a reconciliation. A gate: a new opportunity opening close to home.',
    },
    forYou:
      'Who in your life makes you feel the way your dog did - safe, expected, welcome? Maybe this is a good week to tell them so.',
    imagePrompt: 'An old dog waiting at a garden gate in soft morning light, peaceful garden',
    symbols: [
      { name: 'Your old dog', meaning: 'Loyalty and comfort', icon: 'heart', keyword: 'dog' },
      { name: 'The garden', meaning: 'A safe place', icon: 'leaf', keyword: 'garden' },
      { name: 'Coming home', meaning: 'Belonging', icon: 'house', keyword: 'home' },
    ],
  },
  {
    clientId: 'seed-dream-market',
    daysAgo: 10,
    time: [5, 40],
    title: 'Chased through a night market',
    text: 'Someone was chasing me through a crowded night market full of lanterns. I kept turning into new alleys but I could never see who it was.',
    emotions: ['fear'],
    recurrence: 'sometimes',
    someoneSpecific: false,
    lenses: {
      psychology:
        'Being chased usually means avoiding something - a conversation, a feeling, a choice. The busy market suggests many demands on you at once. Not seeing the chaser means you have not named what you are running from yet; naming it is often what makes it smaller.',
      spiritual:
        'The pursuer is often a part of yourself asking to be integrated. Lanterns are small guiding lights: even in the crowd, the way is lit. Turning to face what follows you is where this dream wants you to go.',
      dreamBook:
        'Being chased: an obstacle you will overcome. A night market: many options, choose carefully. Lanterns: help from an unexpected side. New alleys: a change of plans that works in your favour.',
    },
    forYou:
      'If you had stopped and turned around in the dream, what do you think you would have seen standing there - and what would it have wanted from you?',
    imagePrompt: 'A crowded night market full of glowing lanterns, winding alleys, dreamlike haze',
    symbols: [
      { name: 'Being chased', meaning: 'Something you avoid', icon: 'person', keyword: 'chase' },
      { name: 'A night market', meaning: 'Too many demands', icon: 'sparkle', keyword: 'market' },
      { name: 'Lanterns', meaning: 'Small guiding lights', icon: 'moon', keyword: 'lanterns' },
    ],
  },
];
