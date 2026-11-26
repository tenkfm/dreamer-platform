import type {
  ApiErrorBody,
  AuthTokens,
  DataExport,
  DreamAudio,
  DreamDetail,
  DreamList,
  AnswerDream,
  DreamProfile,
  DreamStatusResponse,
  Health,
  LibrarySymbol,
  LibrarySymbolList,
  MonthInsight,
  MorningInsight,
  HomeCards,
  VoiceList,
  Profile,
  RecordingUpload,
  ShareCard,
  Subscription,
  Transcript,
  WeekInsight,
} from '@dreamer/shared';
import { DreamCodesSchema, LIBRARY_CONTENT, dreamProfile } from '@dreamer/shared';

/*
  Example payloads of the contract, taken from the design (Dreamer-iOS-Handoff
  docs/03): the iOS team builds against these through the mock server, and the
  contract test checks each one against its schema - an example that drifts
  from the schema fails CI, not the app.
*/

const USER_ID = '6f1d2c3b-4a5e-4f60-8a7b-9c0d1e2f3a4b';
const DREAM_ID = '0b7e9d3c-1a2f-4c5d-8e6f-7a8b9c0d1e2f';
/** The library example is the real first entry, so the two never drift apart. */
const TEETH = LIBRARY_CONTENT[0]!;
const MEDIA = 'https://media.example.com';

export const EXAMPLE_TEXT =
  'I was back in my grandmother’s house, but the hallway kept getting longer. Every door opened onto another staircase going down, and someone was calling my name from below.';

export const EXAMPLE_LENSES = {
  psychology:
    'Endless stairs in a familiar house often appear when you are working through something slowly, one step at a time, without seeing where it ends. Your grandmother’s house points to roots and safety. The voice calling from below is a part of you asking for attention - a feeling or a decision you keep postponing.',
  spiritual:
    'Going down stairs is a classic image of a journey inward, toward memory and intuition. A house that keeps growing suggests your inner world is larger than you let yourself explore. The calling voice is often read as guidance: something from your past holds wisdom for your present.',
  dreamBook:
    'Stairs going down: a time of reflection before a change. An old family house: news from family, or a return to an old question. Hearing your name called: an important message is near, so listen to the people close to you this week.',
};

export const EXAMPLE_FOR_YOU =
  'You mentioned stress at work. Dreams like this often come when a decision feels unfinished. What is the one step you keep putting off?';

export const EXAMPLE_SYMBOLS = [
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
] as const;

export const examples = {
  health: {
    status: 'ok',
    version: '0.1.0',
    uptimeSec: 3600,
    services: { database: 'up', redis: 'up' },
  } satisfies Health,

  authTokens: {
    accessToken: 'eyJhbGciOiJIUzI1NiJ9.example.access',
    accessExpiresAt: '2026-10-01T07:27:00.000Z',
    refreshToken: 'rt_example_refresh_token_value_0123456789',
    refreshExpiresAt: '2026-11-30T07:12:00.000Z',
    user: { id: USER_ID, isNew: true },
  } satisfies AuthTokens,

  profile: {
    id: USER_ID,
    email: 'anna@example.com',
    name: 'Anna',
    goal: 'understand',
    preferredLens: 'psychology',
    reminder: { enabled: true, time: '07:30' },
    timezone: 'America/New_York',
    nightMode: true,
    voice: 'eve',
    createdAt: '2026-09-20T07:00:00.000Z',
  } satisfies Profile,

  dream: {
    id: DREAM_ID,
    clientId: 'b1f0c6e2-5d8a-4b7e-9c3f-2a1e0d9c8b7a',
    createdAt: '2026-09-24T11:12:00.000Z',
    recordedAt: '2026-09-24T11:10:00.000Z',
    title: 'The house with endless stairs',
    text: EXAMPLE_TEXT,
    emotions: ['anxiety', 'confusion'],
    recurrence: 'sometimes',
    someoneSpecific: true,
    status: 'ready',
    analysisStep: 4,
    errorCode: null,
    mainLens: 'psychology',
    interpretation: {
      lenses: EXAMPLE_LENSES,
      forYou: EXAMPLE_FOR_YOU,
      symbols: [...EXAMPLE_SYMBOLS],
      safetyFlag: false,
      research: {
        opening:
          'Returning to a family home in a dream can bring old memories and unsettled feelings together. Hearing your name called through changing hallways often mirrors the quiet weight of grief.',
        sections: [
          {
            heading: 'Grief and connection',
            text: 'Dreaming of loved ones who have died is common across cultures and often helps with the emotional work of mourning [1]. These dreams often center on messages or a sense of an ongoing bond [2].',
          },
        ],
        day: 'You might notice moments today when familiar places bring a memory of your grandmother back.',
        question: 'What would you want to say to the voice calling from below?',
        unknown: null,
        sources: [
          {
            n: 1,
            title: 'Dreams of the deceased: A scoping and mixed-methods systematic review',
            year: 2026,
            journal: 'Sleep Medicine',
            url: 'https://doi.org/10.1016/j.sleep.2026.108787',
            finding:
              'Dreaming of deceased loved ones was common across cultures and often served grief processing, such as comfort, guidance and a sense of continued connection.',
          },
          {
            n: 2,
            title: 'Through a Glass Darkly: Images of the Dead in Dreams',
            year: 1992,
            journal: 'OMEGA - Journal of Death and Dying',
            url: 'https://doi.org/10.2190/h9g7-7ak5-15tf-2awa',
            finding:
              'Dreams of the deceased often feature messages, a description of the death or a final farewell.',
          },
        ],
      },
      traditionalSources: [
        {
          title: 'Gustavus Hindman Miller, Ten Thousand Dreams Interpreted (1901), public domain',
          url: 'https://www.gutenberg.org/ebooks/926',
        },
        { title: 'Stairs in culture', url: 'https://en.wikipedia.org/wiki/Stairs' },
      ],
    },
    image: {
      status: 'ready',
      url: `${MEDIA}/dreams/${DREAM_ID}/image-v1.webp`,
      previewUrl: `${MEDIA}/dreams/${DREAM_ID}/image-v1-540.webp`,
      thumbnailUrl: `${MEDIA}/dreams/${DREAM_ID}/image-v1-270.webp`,
      width: 1080,
      height: 1920,
      version: 1,
    },
    audio: {
      psychology: {
        status: 'ready',
        url: `${MEDIA}/dreams/${DREAM_ID}/audio-psychology.mp3`,
        durationSec: 72,
      },
      spiritual: null,
      dreamBook: null,
    },
    video: {
      status: 'ready',
      url: `${MEDIA}/dreams/${DREAM_ID}/video-3f9c2a7e1b4d8c60.mp4`,
      durationSec: 72.8,
      lens: 'psychology',
      width: 1080,
      height: 1920,
    },
    notes: '',
    updatedAt: '2026-09-24T11:12:30.000Z',
  } satisfies DreamDetail,

  dreamList: {
    items: [
      [
        'The house with endless stairs',
        '2026-09-24T11:12:00.000Z',
        '2026-09-21',
        ['anxiety', 'confusion'],
        ['stairs', 'house', 'voice'],
      ],
      [
        'Flying over a frozen lake',
        '2026-09-22T10:48:00.000Z',
        '2026-09-21',
        ['joy'],
        ['flying', 'lake', 'stairs'],
      ],
      [
        'Late for an exam I never took',
        '2026-09-21T11:30:00.000Z',
        '2026-09-21',
        ['anxiety'],
        ['exam', 'stairs', 'school'],
      ],
      [
        'My old dog came back',
        '2026-09-17T10:55:00.000Z',
        '2026-09-14',
        ['calm'],
        ['dog', 'garden', 'home'],
      ],
      [
        'Chased through a night market',
        '2026-09-15T09:40:00.000Z',
        '2026-09-14',
        ['fear'],
        ['chase', 'market', 'lanterns'],
      ],
    ].map(([title, createdAt, weekOf, emotions, symbols], i) => ({
      id: `0b7e9d3c-1a2f-4c5d-8e6f-7a8b9c0d1e${String(20 + i)}`,
      createdAt: createdAt as string,
      weekOf: weekOf as string,
      title: title as string,
      status: 'ready' as const,
      emotions: emotions as DreamList['items'][number]['emotions'],
      thumbnailUrl: `${MEDIA}/dreams/example-${i + 1}/image-v1-270.webp`,
      symbols: symbols as string[],
      snippet: null,
    })),
    nextCursor: null,
  } satisfies DreamList,

  dreamStatus: {
    id: DREAM_ID,
    status: 'analyzing',
    analysisStep: 2,
    title: null,
    errorCode: null,
    questions: null,
  } satisfies DreamStatusResponse,

  statusAwaitingAnswers: {
    id: DREAM_ID,
    status: 'awaiting_answers',
    analysisStep: 2,
    title: null,
    errorCode: null,
    questions: {
      round: 1,
      questions: [
        {
          id: 'r1q1',
          text: 'Is this dream connected to someone you have lost?',
          options: ['Yes, someone who passed away', 'No, they are living'],
        },
      ],
    },
  } satisfies DreamStatusResponse,

  dreamProfile: dreamProfile(
    Array.from({ length: 12 }, (_, i) => ({
      ...DreamCodesSchema.parse({}),
      maleCharacters: 1,
      femaleCharacters: i % 2,
      familiarCharacters: 1,
      unfamiliarCharacters: i % 3 === 0 ? 1 : 0,
      aggressions: i % 4 === 0 ? 1 : 0,
      friendliness: i % 3 === 0 ? 1 : 0,
      indoorSettings: 1,
      familiarSettings: i % 2,
      unfamiliarSettings: 1 - (i % 2),
      negativeEmotions: 1,
      positiveEmotions: i % 3 === 0 ? 1 : 0,
    })),
  ) satisfies DreamProfile,

  answers: {
    round: 1,
    answers: [{ id: 'r1q1', answer: 'Yes, someone who passed away' }],
  } satisfies AnswerDream,

  audio: {
    lens: 'psychology',
    status: 'ready',
    url: `${MEDIA}/dreams/${DREAM_ID}/audio-psychology.mp3`,
    durationSec: 72,
    wordTimings: [
      { word: 'Endless', startSec: 0, endSec: 0.52 },
      { word: 'stairs', startSec: 0.52, endSec: 1.01 },
      { word: 'in', startSec: 1.01, endSec: 1.13 },
    ],
  } satisfies DreamAudio,

  shareCard: {
    url: `${MEDIA}/dreams/${DREAM_ID}/share-card.png`,
    width: 1080,
    height: 1920,
  } satisfies ShareCard,

  dataExport: {
    format: 'dreamer-export-v1',
    exportedAt: '2026-09-25T09:00:00.000Z',
    account: {
      id: '7d0f3c2a-5b1e-4c8d-9a6f-2e4b8c1d3f5a',
      email: 'anna@example.com',
      createdAt: '2026-09-01T08:00:00.000Z',
      signInMethods: ['apple'],
      paywallVariant: 'hard',
      freeInterpretationsUsed: 0,
    },
    profile: {
      id: '7d0f3c2a-5b1e-4c8d-9a6f-2e4b8c1d3f5a',
      email: 'anna@example.com',
      name: 'Anna',
      goal: 'understand',
      preferredLens: 'psychology',
      reminder: { enabled: true, time: '07:30' },
      timezone: 'Europe/Warsaw',
      nightMode: true,
      voice: 'eve',
      createdAt: '2026-09-01T08:00:00.000Z',
    },
    subscription: {
      status: 'trialing',
      plan: 'yearly',
      store: 'appStore',
      expiresAt: '2026-10-01T07:12:00.000Z',
      willRenew: true,
    },
    devices: [
      {
        platform: 'ios',
        environment: 'production',
        tokenEnding: 'a1b2c3',
        registeredAt: '2026-09-01T08:01:00.000Z',
        lastSeenAt: '2026-09-25T06:58:00.000Z',
      },
    ],
    dreams: [],
    aiUsage: [{ kind: 'interpret', calls: 12 }],
  } satisfies DataExport,

  week: {
    days: [
      ['2026-09-21', 'M', true],
      ['2026-09-22', 'T', true],
      ['2026-09-23', 'W', false],
      ['2026-09-24', 'T', true],
      ['2026-09-25', 'F', false],
      ['2026-09-26', 'S', false],
      ['2026-09-27', 'S', false],
    ].map(([date, letter, caught]) => ({
      date: date as string,
      letter: letter as string,
      caught: caught as boolean,
      isToday: date === '2026-09-25',
    })),
    count: 3,
  } satisfies WeekInsight,

  morning: {
    symbol: 'stairs',
    count: 3,
    text: 'Stairs appeared in 3 of your dreams this week.',
  } satisfies MorningInsight,

  voices: {
    items: [
      {
        id: 'eve',
        name: 'Eve',
        gender: 'female',
        accent: 'american',
        description: 'Warm audiobook narrator',
        previewUrl: `${MEDIA}/voices/previews/eve-8b1c0d2e4f6a.mp3`,
        isDefault: true,
      },
      {
        id: 'george',
        name: 'George',
        gender: 'male',
        accent: 'british',
        description: 'Warm storyteller',
        previewUrl: `${MEDIA}/voices/previews/george-3f2a9c1b7d4e.mp3`,
        isDefault: false,
      },
    ],
    defaultVoiceId: 'eve',
  } satisfies VoiceList,

  homeCards: {
    cards: [
      {
        id: 'recap-0d4b8a3e-6f0e-4d8e-9a43-2b8f5a1c7e10',
        kind: 'dream_recap',
        overline: 'Yesterday’s dream',
        title: 'The house with endless stairs',
        text: 'What are you working toward right now?',
        imageUrl: `${MEDIA}/users/7c1e/dreams/0d4b/image-v1-540.webp`,
        action: {
          label: 'Add a thought',
          target: 'dream',
          dreamId: '0d4b8a3e-6f0e-4d8e-9a43-2b8f5a1c7e10',
          slug: null,
          url: null,
        },
      },
      {
        id: 'tip-stay-still',
        kind: 'tip',
        overline: 'Dream tip',
        title: 'Don’t move yet',
        text: 'When you wake, keep your eyes closed and stay as you are. Ask: “What was I just dreaming?” The first minute is when most dreams are won or lost.',
        imageUrl: null,
        action: {
          label: 'Read more',
          target: 'article',
          dreamId: null,
          slug: null,
          url: 'https://dreamerapp.io/sleep/how-to-remember-dreams',
        },
      },
    ],
  } satisfies HomeCards,

  month: {
    month: '2026-09',
    monthName: 'September',
    dreamCount: 12,
    nightsSoFar: 25,
    topSymbol: 'stairs',
    emotions: [
      { emotion: 'anxiety', share: 0.38 },
      { emotion: 'calm', share: 0.24 },
      { emotion: 'joy', share: 0.18 },
      { emotion: 'confusion', share: 0.12 },
      { emotion: 'fear', share: 0.08 },
    ],
    recurringSymbols: [
      { keyword: 'stairs', count: 4 },
      { keyword: 'house', count: 3 },
    ],
  } satisfies MonthInsight,

  librarySymbol: {
    slug: TEETH.slug,
    title: TEETH.title,
    meaning: TEETH.meaning,
    icon: TEETH.icon,
    imageUrl: `${MEDIA}/library/teeth-falling-out.webp`,
    categories: TEETH.categories,
    description: TEETH.description,
    question: TEETH.question,
    lenses: TEETH.lenses,
    related: TEETH.related,
    research: {
      text: 'In one study of university students, dreams of teeth falling out went with jaw tension and dental irritation on waking more than with psychological distress [1].',
      sources: [
        {
          n: 1,
          title:
            'Dreams of Teeth Falling Out: An Empirical Investigation of Physiological and Psychological Correlates',
          year: 2018,
          journal: 'Frontiers in Psychology',
          url: 'https://doi.org/10.3389/fpsyg.2018.01812',
          finding:
            'Dreams about teeth falling out or rotting were linked to dental irritation on awakening, such as jaw tension, rather than to psychological distress.',
        },
      ],
    },
    traditionalSources: [
      {
        title: 'Gustavus Hindman Miller, Ten Thousand Dreams Interpreted (1901), public domain',
        url: 'https://www.gutenberg.org/ebooks/926',
      },
    ],
  } satisfies LibrarySymbol,

  libraryList: {
    items: [
      [
        'teeth-falling-out',
        'Teeth falling out',
        'Control and self-image',
        'person',
        ['popular', 'fear'],
      ],
      ['falling', 'Falling', 'Losing your footing', 'bird', ['popular', 'fear']],
      ['your-ex', 'Your ex', 'Unfinished feelings', 'heart', ['popular', 'love', 'people']],
      [
        'being-chased',
        'Being chased',
        'Avoiding something',
        'person',
        ['popular', 'fear', 'people'],
      ],
    ].map(([slug, title, meaning, icon, categories]) => ({
      slug: slug as string,
      title: title as string,
      meaning: meaning as string,
      icon: icon as LibrarySymbolList['items'][number]['icon'],
      imageUrl: `${MEDIA}/library/${slug as string}.webp`,
      categories: categories as LibrarySymbolList['items'][number]['categories'],
    })),
    nextCursor: null,
  } satisfies LibrarySymbolList,

  subscription: {
    status: 'trialing',
    isPremium: true,
    plan: 'yearly',
    store: 'appStore',
    expiresAt: '2026-10-01T07:12:00.000Z',
    willRenew: true,
    freeInterpretationsLeft: 0,
    paywallVariant: 'hard',
  } satisfies Subscription,

  recordingUpload: {
    recordingId: 'a3c1e5f7-2b4d-4f6a-8c0e-1f3a5c7e9b2d',
    uploadUrl:
      'https://account.r2.cloudflarestorage.com/dreamer-media/recordings/a3c1e5f7.m4a?X-Amz-Signature=example',
    expiresAt: '2026-09-25T07:27:00.000Z',
  } satisfies RecordingUpload,

  transcript: {
    recordingId: 'a3c1e5f7-2b4d-4f6a-8c0e-1f3a5c7e9b2d',
    text: EXAMPLE_TEXT,
  } satisfies Transcript,

  errors: {
    validation: {
      error: {
        code: 'VALIDATION_FAILED',
        message: 'Request validation failed',
        details: {
          issues: [{ path: 'text', message: 'Too small: expected string to have >=3 characters' }],
        },
      },
    },
    authRequired: { error: { code: 'AUTH_REQUIRED', message: 'Sign in to continue' } },
    premiumRequired: { error: { code: 'PREMIUM_REQUIRED', message: 'A subscription is required' } },
    rateLimited: {
      error: { code: 'RATE_LIMITED', message: 'Too many requests', details: { retryAfterSec: 60 } },
    },
    dailyLimit: {
      error: {
        code: 'RATE_LIMITED',
        message: 'You have reached today’s limit of interpretations',
        details: {
          retryAfterSec: 25_200,
          limit: 'interpretations_per_day',
          max: 10,
          resetAt: '2026-05-13T07:00:00.000Z',
        },
      },
    },
    notFound: { error: { code: 'NOT_FOUND', message: 'Dream not found' } },
    ttsUnavailable: {
      error: { code: 'TTS_UNAVAILABLE', message: 'Voice is not available right now' },
    },
  } satisfies Record<string, ApiErrorBody>,
};
