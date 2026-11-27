import type { LibraryEntry } from './library-content';

/*
  Library symbols from the symbol dictionary (BE-17.4): drafted by the LLM
  (prompt library-symbol v2) with the Dream book and Spiritual lenses grounded
  in the symbol's dictionary entry - the sources its page lists under them.
  Drafts like the rest of the library: a person proofreads them before launch
  (PROGRESS.md). Tile images: apps/api/assets/library/<slug>.webp.
*/
export const LIBRARY_CONTENT_KB: LibraryEntry[] = [
  {
    slug: 'rain',
    title: 'Rain',
    meaning: 'Emotional release and quiet renewal',
    icon: 'water',
    categories: ['popular'],
    popularity: 30,
    synonyms: ['raining', 'downpour', 'rainstorm', 'shower', 'rainfall', 'getting rained on'],
    description:
      'Rain in a dream often mirrors your emotional atmosphere. It can show a need to shed accumulated tension or let yourself cry. If you are standing in a light, soft shower, you may be experiencing a refreshing sense of relief or renewed energy. Watching heavy rain from inside a warm shelter speaks of quiet comfort and feeling protected from life’s turbulence. However, if the rain falls from dark clouds and leaves you feeling cold or drenched, it usually reflects hidden worries or feeling overwhelmed by responsibilities. Notice how the water felt against your skin. Your current awake life determines whether this rain feels like a welcome cleansing or a passing storm.',
    question: 'What feelings have you been holding back that are ready to fall away?',
    lenses: {
      psychology:
        'Psychologically, rain acts as an emotional release valve. It often appears when you are ready to let down your guard and process hidden sadness or stress. Soft rain shows a gentle acceptance of your feelings. A sudden downpour points to sudden insights or a buildup of pressure in your daily life. It invites you to acknowledge your true feelings rather than keeping them bottled up inside.',
      spiritual:
        'Spiritually, rain represents purification and grace. It cleanses the old to make space for new growth in your soul’s journey. Soft showers bring quiet renewal and steady spiritual nourishing, while watching a storm safely reminds you of your inner resilience. This symbol calls you to trust the natural cycles of release and rebirth happening within your life right now.',
      dreamBook:
        'Clear shower: youthful joy. Rain from dark clouds: temporary worry. Staying dry indoors: quiet security. Watching rain safely: deep affection. Warm rain: gentle good fortune. Cold downpour: lingering tension. Fresh rainfall on earth: unexpected growth.',
    },
    related: ['water', 'storm', 'flood', 'ocean'],
  },
  {
    slug: 'snow',
    title: 'Snow',
    meaning: 'Stillness, rest, and hidden feelings',
    icon: 'sparkle',
    categories: ['places'],
    popularity: 30,
    synonyms: ['blizzard', 'snowing', 'deep snow', 'falling snow', 'ice', 'winter landscape'],
    description:
      'Snow in a dream often points to a quiet pause, emotional cooling, or a desire for a clean slate. Soft, falling snow suggests peace, rest, and a gentle softening of recent stress. If you are caught in a freezing blizzard, it highlights feelings of isolation or disappointment when plans fall flat. Seeing dirty snow often reflects swallowing your pride to heal a relationship. Watching snow melt under bright sunlight shows that coldness and worry are giving way to warmth. How you feel in the dream tells you whether this wintery landscape offers cozy sanctuary or temporary emotional distance in your waking life.',
    question:
      'What area of your life feels like it is waiting under a blanket of cold silence right now?',
    lenses: {
      psychology:
        'Psychologically, snow signals a period of quiet reflection, numbness, or self-protection. It often shows up when you feel overwhelmed and long to mute the noise of daily life. A snowstorm may reveal inner loneliness or frustration when an expectation falls short. However, fresh snow also symbolizes a pure, unwritten chapter, helping your mind rest before new growth begins.',
      spiritual:
        'Spiritually, snow brings the gift of stillness and purity. It invites you to step back from bustling action and enter a season of inner quiet. Just as winter covers the ground to nourish seeds beneath, a snow dream suggests that secret growth is taking place out of sight, preparing your spirit for an upcoming renewal.',
      dreamBook:
        'Quiet snow scene: temporary delays resolve safely. Caught in a snowstorm: short-lived disappointment. Eating snow: adjusting high expectations. Dirty snow: humbling yourself to make peace. Melting snow: worry turning into joy. Snow in sunshine: sudden comfort and happiness.',
    },
    related: ['storm', 'water', 'mountain', 'darkness'],
  },
  {
    slug: 'island',
    title: 'An island',
    meaning: 'Solitude, sanctuary, and self-reliance',
    icon: 'water',
    categories: ['places'],
    popularity: 30,
    synonyms: ['island', 'isle', 'tropical island', 'desert island', 'isolated land', 'atoll'],
    description:
      'An island in a dream often reflects your need for quiet, boundaries, or a retreat from the noise of waking life. It can mark a period where you feel separate from others, by choice or by circumstance. If the island feels lush and peaceful, surrounded by calm waters, it speaks to self-reliance, rest, and finding a sanctuary within yourself. If the land is barren, it may highlight feelings of isolation or a worry that you are cut off from support. Watching an island from afar suggests a gentle longing for rest or a new project. Your life shapes this symbol: an island can mean a healthy boundary or a lonely distance.',
    question:
      'Are you seeking a peaceful retreat, or are you feeling isolated from those around you?',
    lenses: {
      psychology:
        'Psychologically, an island represents the ego and your sense of individuality. It often highlights boundaries between yourself and the world. You might dream of an island when you feel overwhelmed by social demands, family noise, or work stress, signaling a healthy psychological need to rest and reset. Alternatively, it can point to emotional defense mechanisms, showing where you have walled yourself off from vulnerability or connection to keep yourself safe.',
      spiritual:
        'Spiritually, an island is a sacred space of inner stillness and self-discovery. It represents the quiet sanctuary of the soul where deep reflection takes place away from distraction. Being on an island invites you to gather your personal energy, honor your unique path, and recognize that even in moments of solitude, you are held by the vast ocean of life around you.',
      dreamBook:
        'Island in clear water: pleasant journeys and a happy union. Barren island: a call for moderation and calm care. Viewing an island: eventual ease after honest effort. People on an island: a desire to find your true place in the world. Isolated at sea: a quiet retreat for rest. Finding land: comfort following hard work.',
    },
    related: ['water', 'ocean', 'drowning', 'being-lost'],
  },
  {
    slug: 'cave',
    title: 'A cave',
    meaning: 'Inner depths and quiet retreat',
    icon: 'house',
    categories: ['places', 'fear'],
    popularity: 30,
    synonyms: ['cavern', 'grotto', 'underground cave', 'dark cave', 'cave entrance', 'shelter'],
    description:
      'A cave in a dream often points to your inner life, forgotten feelings, or a need for quiet sanctuary. It is a space set apart from the busy outside world. If you feel calm inside the cave, your dream may be offering you a safe place to rest and gather your thoughts. If the cave feels dark or frightening, you might be confronting hidden fears or uncertain changes ahead. Entering a cave with someone else can highlight questions around trust and closeness in your relationships. Notice how daylight or moonlight filters through the entrance. Your current need for solitude or self-discovery shapes what this subterranean shelter brings to light.',
    question: 'What part of your inner world is asking for your gentle attention right now?',
    lenses: {
      psychology:
        'Psychologically, a cave represents the unconscious mind and the hidden aspects of yourself. Dreaming of entering a cave often signals a period of introspection, self-sheltering, or facing repressed emotions. It usually arises when waking life feels overwhelming, prompting a need to pull back, rest, and rediscover your core strengths before stepping out again.',
      spiritual:
        'Spiritual traditions view the cave as a sacred womb of transformation, initiation, and quiet revelation. Retreating into a cave reflects a call to turn inward, away from surface distractions. It is a invitation to listen deeply to your intuition, shed old ways of being, and emerge reborn into a clearer light.',
      dreamBook:
        'Cavern in moonlight: a period of trial or uncertainty. Sitting inside a cave: upcoming changes in personal ties. Walking in a cave with a friend: a reminder to guard your trust wisely. Finding light in a cave: unexpected hope. Dark cavern entrance: deep mystery. Emerging from a cave: new vitality. Warm cave: safe retreat.',
    },
    related: ['darkness', 'mountain', 'forest', 'being-lost'],
  },
  {
    slug: 'road',
    title: 'A road',
    meaning: 'Direction, life choices, and progress',
    icon: 'stairs',
    categories: ['places'],
    popularity: 30,
    synonyms: ['highway', 'path', 'street', 'dirt road', 'route', 'paved road', 'fork in the road'],
    description:
      'A road in a dream often points to your direction in life and how you feel about your choices. It reflects your current journey, your goals, and the pace you are setting. A smooth, paved road suggests ease and clarity. A rough or winding path usually points to delays, uncertainties, or frustration with a new project. Walking with friends on the road reflects harmony and support in your personal life. Getting lost on the road suggests you might be questioning a recent decision. Pay attention to how you felt on the path - peaceful, rushed, or uncertain - to understand what your inner self is navigating right now.',
    question: 'What direction in your life are you currently reconsidering?',
    lenses: {
      psychology:
        'Psychologically, a road represents your path, your ambition, and your personal timeline. Dreaming of a straight highway often points to confidence and clear goals. A blocked or broken road suggests feeling stuck, overburdened, or unsure about your next steps. These dreams frequently surface when you are making major life decisions, switching careers, or evaluating long-term plans, urging you to check if your current route still aligns with your true needs.',
      spiritual:
        'Spiritually, a road symbolizes your soul’s journey and personal growth. It reminds you that the path itself is just as meaningful as the destination. A quiet path through nature invites reflection, groundings, and patience. When you encounter a fork in the road, it serves as gentle guidance to trust your intuition, honor your inner wisdom, and take your next step with faith.',
      dreamBook:
        'Rough road: a new effort that takes extra time. Road lined with trees: unexpected pleasant fortune. Traveling with friends: a peaceful and joyful home. Losing your way: a call to take care with practical choices. Straight highway: clear success ahead. Winding path: a creative journey with surprising twists.',
    },
    related: ['being-lost', 'bridge', 'car-out-of-control', 'mountain'],
  },
  {
    slug: 'ship',
    title: 'A ship',
    meaning: 'Life journey, purpose, and direction',
    icon: 'water',
    categories: ['places'],
    popularity: 30,
    synonyms: ['ship', 'sailboat', 'sailing', 'boat', 'cruise ship', 'sea vessel', 'voyage'],
    description:
      'A ship in your dream often points to how you navigate the large currents of your life. It carries your long-term goals, shared ventures, and emotional journeys across unknown waters. If the ship sails smoothly under calm skies, you may be feeling aligned with your current path and confident in your direction. If the ship is tossed in a storm, it can reflect stress around your responsibilities or fear of losing control. Seeing a distant ship might suggest a desire for new horizons or a journey you feel ready to take. Your real-life transition, whether career or personal, shapes how this vessel feels to you.',
    question: 'What broad journey or major life transition are you currently navigating?',
    lenses: {
      psychology:
        'Psychologically, a ship represents the ego navigating the vast unconscious sea of emotions. It reflects your coping strategies, collective goals, and sense of agency. Dreaming of a calm voyage shows internal stability during change, while a damaged ship suggests feeling overwhelmed by hidden worries or shared stresses in waking life. It often appears when you are making large life choices or changing your long-term direction.',
      spiritual:
        "Spiritually, a ship symbolises your soul's journey across the tides of existence. It carries the wisdom you have gathered and your trust in the unseen. A steady ship calls you to trust the flow of your life and honor your higher purpose. Navigating rough waters encourages faith, reminding you that every storm eventually gives way to new, calm shores.",
      dreamBook:
        'Ship in calm waters: Rising honor and steady progress. Ship in a storm: Temporary stress over complex affairs. Hearing of a shipwreck: A warning to protect your trust and reputation. Surviving a wreck: A narrow escape from worry. A grand ship arriving: Welcome news from afar. Leaving the harbor: A fresh chapter beginning.',
    },
    related: ['ocean', 'water', 'storm', 'drowning'],
  },
  {
    slug: 'castle',
    title: 'A castle',
    meaning: 'Boundaries, ambition, and protection',
    icon: 'house',
    categories: ['places'],
    popularity: 30,
    synonyms: [
      'fortress',
      'palace',
      'stone castle',
      'castle ruins',
      'tower',
      'inside a castle',
      'castle gates',
    ],
    description:
      'A castle in your dream often reflects how you protect your inner world, your ambitions, or your desire for sanctuary. If you are safe inside, it points to feeling secure, self-reliant, or comfortable with your achievements. Wandering an overgrown or ruined castle shows romantic idealism, quiet reflection, or a tender longing for the past. Leaving a castle suggests stepping away from safety, leaving behind a familiar role, or facing a minor loss to explore new ground. The walls you build can shelter your growth or isolate you from others. Consider where in your waking life you are building stronger boundaries or reaching for a sense of mastery.',
    question:
      'What part of your life needs stronger protection right now, or are your walls keeping someone out?',
    lenses: {
      psychology:
        'Psychologically, a castle represents your ego defenses, personal strength, and self-worth. Dreaming of an impenetrable fortress may point to a need for safety after stress, or a habit of keeping emotional distance. Exploring grand rooms reflects your potential and rising confidence. A crumbling wall shows where old self-protective habits no longer serve you, opening room for authentic connections.',
      spiritual:
        'Spiritually, a castle symbolizes the inner temple of your soul and your highest potential. Standing high on a hill, it represents broad vision and spiritual maturity. Exploring its halls encourages you to claim your sovereignty, honor your boundaries, and recognize the quiet wisdom resting within your quietest, most private places.',
      dreamBook:
        'Inside a castle: quiet prosperity. Leaving a castle: a parting of ways. Overgrown fortress: gentle romantic thoughts. High tower: clear vision ahead. Strong gates: deep protection. Ruined walls: a soft change in plans. Heavy drawbridge: patient waiting.',
    },
    related: ['old-house', 'house-new-rooms', 'doors', 'mountain'],
  },
  {
    slug: 'window',
    title: 'A window',
    meaning: 'Perspective, hope, and emotional boundaries',
    icon: 'house',
    categories: ['places'],
    popularity: 30,
    synonyms: [
      'window',
      'open window',
      'broken window',
      'looking out window',
      'glass window',
      'stained glass',
      'window sill',
    ],
    description:
      'A window in a dream reflects how you view your life and what you allow into your personal world. Looking out of a bright, open window often shows hope, curiosity, or a desire for fresh opportunities. Closed windows suggest a need for privacy, or a temporary feeling of being isolated from others. If the glass is dirty or shattered, it points to unclear boundaries, breached trust, or feeling exposed to outer stress. Climbing through a window implies taking an unusual route to solve a problem. Your waking life context shapes the image: it often appears when you are reconsidering your goals, seeking fresh clarity, or deciding how much of yourself to share.',
    question: 'What parts of your world are you eager to see more clearly right now?',
    lenses: {
      psychology:
        'Psychologically, a window acts as the boundary between your inner mind and the outer world. It reflects your perspective, mental clarity, and open capacity to receive new experiences. Feeling trapped behind glass often points to stress around emotional detachment or feeling left out. Seeing a clear view signals readiness for change, while broken glass usually surfaces when you feel vulnerable, distrustful, or uncertain about your safety and personal boundaries.',
      spiritual:
        'Spiritually, windows represent insight, awareness, and light entering your path. They remind you that illumination often comes from stepping back and observing without immediate action. A clear window encourages you to widen your vision and trust what lies ahead. Shutters or closed frames invite quiet reflection, asking you to look inward to find warmth before seeking answers from the outer world.',
      dreamBook:
        'Window: a shift in your outlook. Open window: clear hope. Closed window: solitude and quiet reflection. Broken glass: a call to guard your heart. Sitting in a window: a gentle plea to act with care. Dirty window: foggy plans soon clearing. Looking out: fresh news arriving. Looking in: a discovery about yourself.',
    },
    related: ['doors', 'house-new-rooms', 'old-house', 'mirror'],
  },
  {
    slug: 'bathroom',
    title: 'A bathroom',
    meaning: 'Privacy, release, and clearing away',
    icon: 'water',
    categories: ['places'],
    popularity: 30,
    synonyms: [
      'restroom',
      'washroom',
      'toilet',
      'shower',
      'taking a bath',
      'public bathroom',
      'dirty bathroom',
    ],
    description:
      'A bathroom in a dream often points to your need for personal space, relief, or emotional cleansing. It is a place where you let go of what you no longer need to carry. If the bathroom is clean and quiet, it suggests a healthy process of resetting your boundaries and tending to your private needs. If it is dirty, crowded, or lacks doors, you may feel exposed or overwhelmed by daily pressures, struggling to find a moment just for yourself. A broken tap or clogged sink suggests backed-up feelings that want an outlet. Your real-world privacy and daily stress levels shape how this personal sanctuary shows up.',
    question: 'What feelings or responsibilities are you ready to release right now?',
    lenses: {
      psychology:
        'Psychologically, the bathroom represents self-care, boundaries, and emotional regulation. It is often set off by moments in waking life where you feel overstimulated, depleted, or lacking personal privacy. Dreaming of seeking a bathroom signals a healthy psychological need to process hidden emotions, drop your social mask, and restore your personal equilibrium away from the demands of others.',
      spiritual:
        'Spiritually, a bathroom symbolizes purification and renewal. It marks a sacred pause where you wash away old burdens, clear energetic clutter, and shed past regret. This dream invites you to honor your need for rest and quiet solitude. By letting go of what has served its purpose, you create fresh space for peace, vitality, and inner clarity to take root.',
      dreamBook:
        'Clean bathroom: simple pleasures restored. Dirty bathroom: temporary setbacks cleared. White flowers in the bath: brief rest brings lasting joy. Yellow flowers in a box: quiet comfort ahead. Seeking a bathroom: a search for peaceful solitude. Finding a locked door: patience with private matters. Washing your hands: a fresh emotional start.',
    },
    related: ['water', 'naked-in-public', 'doors', 'mirror'],
  },
  {
    slug: 'shoes',
    title: 'Shoes',
    meaning: 'Identity, direction, and daily progress',
    icon: 'stairs',
    categories: ['popular'],
    popularity: 30,
    synonyms: [
      'footwear',
      'boots',
      'sneakers',
      'losing shoes',
      'wearing new shoes',
      'barefoot',
      'wrong shoes',
    ],
    description:
      'Shoes in a dream often reflect how you move through the world and the role you are stepping into. They protect your feet, grounding you as you walk your path. If you are wearing brand-new shoes, your mind may be celebrating a fresh start, a new job, or a shift in how you present yourself. If your shoes are torn or dirty, you might feel unprepared for a current challenge or worried about how others judge you. Tight, pinching shoes suggest you feel constrained by expectations. Walking barefoot because you lost your shoes often points to vulnerability or a desire to return to a simpler, more authentic state.',
    question: 'What new path or role are you preparing to step into right now?',
    lenses: {
      psychology:
        'Psychologically, shoes represent your external identity and how grounded you feel in daily life. Changing shoes reflects shifting roles, such as moving from work to home life. Loose or ill-fitting shoes show self-doubt, while sturdy footwear signals readiness to tackle goals. Pay attention to how your feet felt in the dream, as it often reveals whether your current waking path feels comfortable or strain-filled.',
      spiritual:
        'Spiritually, footwear connects to your sacred walk and purpose. To walk gently on the earth requires protection yet sensitivity. Taking off your shoes can symbolize standing on holy ground, shedding past pretenses to connect with pure truth. Searching for shoes suggests a search for your spiritual direction, inviting you to tread your path with mindfulness, patience, and authentic intention.',
      dreamBook:
        'New shoes: a welcome turn of events. Polished shoes: steady progress and quiet pride. Soiled shoes: a gentle reminder to speak with kindness. Pinching shoes: minor friction with friends. Lost shoes: a search for your true footing. Barefoot: returning to simple, honest beginnings.',
    },
    related: ['naked-in-public', 'being-lost', 'stairs', 'missing-a-flight'],
  },
  {
    slug: 'ring',
    title: 'A ring',
    meaning: 'Commitment, connection, and life cycles',
    icon: 'heart',
    categories: ['love'],
    popularity: 30,
    synonyms: [
      'wedding ring',
      'gold ring',
      'silver ring',
      'jewelry',
      'band',
      'engagement ring',
      'receiving a ring',
    ],
    description:
      'Rings in dreams often speak to the promises you make to others or to yourself. They point to your sense of devotion, identity, and shared purpose. Wearing a ring usually reflects an inner readiness to honor a bond or step into a new role. If you lose a ring, you might be feeling a shift in trust or worrying about a promise slipping away. A broken ring gently highlights friction or the need to repair a bond that feels strained. Seeing someone else present you with a ring shows a quiet desire for reassurance and deep acceptance in a current relationship.',
    question:
      'What commitment or promise in your life is asking for your gentle attention right now?',
    lenses: {
      psychology:
        'Psychologically, a ring represents wholeness, continuity, and self-worth. It often appears when you are evaluating your commitments, whether to a romantic partner, a career path, or a personal goal. Feeling anxious about a ring in your dream can point to a fear of losing independence or feeling trapped by an expectation. Conversely, feeling comfort around a ring suggests contentment with where your loyalty currently rests.',
      spiritual:
        'Spiritually, a ring is a sacred circle with no beginning and no end. It symbolizes eternal connection, divine unity, and the cycles of growth you experience over time. Wearing a ring in a dream can be a gentle reminder of your inherent completeness. It encourages you to stay true to your core values and trust the ongoing loop of giving and receiving love.',
      dreamBook:
        'Wearing a new ring: Prosperity in fresh endeavors. A broken ring: Reassessing a close bond. Receiving a ring: Inner peace regarding a partner’s heart. Others wearing rings: Expanding your circle of warm friends. Losing a ring: A moment to recalibrate trust. Finding a ring: Unexpected harmony and connection.',
    },
    related: ['wedding', 'kiss', 'your-ex', 'cheating-partner'],
  },
  {
    slug: 'crown',
    title: 'A crown',
    meaning: 'Authority, worth, and personal sovereignty',
    icon: 'sparkle',
    categories: ['people'],
    popularity: 30,
    synonyms: ['tiara', 'diadem', 'royal crown', 'wearing a crown', 'coronation', 'king', 'queen'],
    description:
      'A crown in a dream often touches on your relationship with power, achievement, and self-worth. It points to how you claim your own space or feel called to step into leadership. If you wear the crown, the dream invites you to honor your talents while staying anchored in real life. Crowning someone else often reflects your appreciation for their character or a desire to honor the gifts of those around you. Holding a heavy or ornate crown suggests the quiet weight of new responsibilities. Notice the emotions in the dream: feeling proud points to self-acceptance, while feeling burdened highlights pressure to perform.',
    question:
      'Where in your waking life are you being asked to step up and honor your own authority?',
    lenses: {
      psychology:
        'Psychologically, a crown highlights your self-image, ambition, and inner authority. It often appears when you are taking on a new leadership role, recognizing your own value, or balancing the pressure of high expectations. Feeling uncomfortable wearing it may point to imposter syndrome or a fear of standing out, while wearing it with ease shows rising confidence and self-possession.',
      spiritual:
        'Spiritually, a crown represents your higher mind, divine alignment, and spiritual sovereignty. It signifies the union of wisdom and responsibility. Seeing a glowing or simple crown suggests quiet self-mastery, reminding you that true power comes from integrity, grace, and serving the greater good rather than seeking external validation.',
      dreamBook:
        'Crown on a table: incoming change in your routine. Wearing a crown: a reminder to guard your resources. Crowning someone else: honoring deep personal worth. Heavy crown: hidden burdens ahead. Golden crown: a long journey brings fresh perspective. Crown falling off: quiet humility restored.',
    },
    related: ['celebrity', 'mirror', 'money'],
  },
  {
    slug: 'gold',
    title: 'Gold',
    meaning: 'Inner worth, gifts, and value',
    icon: 'sparkle',
    categories: ['popular'],
    popularity: 30,
    synonyms: [
      'gold coin',
      'gold jewellery',
      'finding gold',
      'golden light',
      'gold bars',
      'treasure',
    ],
    description:
      'Gold in a dream often brings your attention to what you truly value. It can represent your personal talents, inner wealth, or self-worth. If you hold shiny gold, you may be coming to appreciate your own strengths and accomplishments. Finding gold points to discovering a hidden skill, a creative spark, or a fresh opportunity. If you lose gold, the dream might highlight a fear of wasting your potential or missing a chance. Receiving gold could suggest feeling recognized by others. How you felt in the dream shows whether you view this richness as a genuine blessing or a heavy burden to protect.',
    question:
      'What quiet strength or valuable talent are you ready to recognize in yourself right now?',
    lenses: {
      psychology:
        'Psychologically, gold points to your sense of intrinsic value and self-worth. It often appears when you are realizing your potential or recognizing your unique talents. If you are struggling with confidence, dreaming of gold might remind you of your core strength. Waking stress around money, career success, or feeling undervalued often triggers this dream image, encouraging you to focus on your inner richness rather than external validation.',
      spiritual:
        'Spiritually, gold symbolises pure light, transformation, and divine wisdom. It represents the refined self after enduring life’s tests, much like metal purified in fire. Gold invites you to connect with your deepest truth and honour your sacred path. It reminds you that your true essence is eternal, luminous, and precious, urging you to share your unique warmth and wisdom with the world around you.',
      dreamBook:
        'Handling gold: personal success in your projects. Finding gold: your talents lead to well-earned praise. Losing gold: a gentle reminder to stay attentive to rare opportunities. Receiving gold as a gift: prospective partners or allies with steady fortune. Discovering a gold vein: hidden strengths coming to light. Guarding gold: a protective heart.',
    },
    related: ['money', 'keys', 'house-new-rooms'],
  },
  {
    slug: 'candle',
    title: 'A candle',
    meaning: 'Hope, focus, and quiet truth',
    icon: 'sparkle',
    categories: ['popular'],
    popularity: 30,
    synonyms: [
      'candle',
      'candlelight',
      'candle flame',
      'lighting a candle',
      'wax candle',
      'flickering candle',
    ],
    description:
      'A candle in a dream often points to inner guidance, calm focus, or a quiet spark of hope. The flame represents your attention and emotional warmth. If the flame burns steadily, you may be feeling grounded, supported, and clear in your values. Lighting a candle can reflect a fresh intention, a gentle search for truth, or a secret desire you are ready to honor. If the flame flickers in a draft or goes out, it suggests feelings of uncertainty, vulnerability to outside opinions, or fear of losing your motivation. Consider where you need light or stillness right now.',
    question: 'What area of your life is asking for your quiet attention and steady light?',
    lenses: {
      psychology:
        'Psychologically, a candle symbolizes consciousness, focus, and self-awareness amidst uncertainty. It often appears when you are navigating a transition, seeking clarity, or trying to stay present despite surrounding noise. The gentle light reflects your capacity to soothe yourself and illuminate small steps forward. If the candle burns out, it may highlight emotional exhaustion, worry over external opinions, or a need to protect your personal energy.',
      spiritual:
        'Spiritually, a candle represents the divine spark within you, quiet prayer, and unwavering devotion. It serves as a reminder that even a small light can soften deep darkness. Lighting a candle in your dream invites you to cultivate patience, honor quiet wisdom, and trust the slow unfolding of your personal journey.',
      dreamBook:
        'Steady flame: loyal friends and reliable comfort. Lighting a candle: quiet reunions or secret warm affections. Molding candles: unexpected happy news or pleasant visits. Flickering flame: mild misunderstandings or passing rumors. Extinguished flame: a need for rest and gentle care. Bright candlelight: clarity of heart and steady progress.',
    },
    related: ['fire', 'darkness', 'moon', 'keys'],
  },
  {
    slug: 'rainbow',
    title: 'A rainbow',
    meaning: 'Hope, harmony, and renewal',
    icon: 'sparkle',
    categories: ['love'],
    popularity: 30,
    synonyms: [
      'rainbow',
      'double rainbow',
      'seeing a rainbow',
      'colorful sky',
      'rainbow after storm',
      'bright rainbow',
    ],
    description:
      'A rainbow in a dream often arrives after a period of emotional storm or uncertainty. It marks a moment of quiet transition, suggesting that clarity and relief are close by. If the rainbow appears bright and vivid, it reflects renewed faith in your path. If it spans low over green trees, it points to steady growth and grounded success in your personal goals. Seeing a rainbow with a partner signals deep harmony and shared joy. Pay attention to how you felt in the dream. Relieved, peaceful, or awed feelings point to a fresh chapter opening in your waking life.',
    question: 'What quiet hope or resolution is beginning to take shape in your life right now?',
    lenses: {
      psychology:
        'Psychologically, a rainbow bridges two distinct states of mind. It often appears when your psyche is processing stress and moving toward calm integration. You may be resolving internal conflicts or releasing prolonged anxiety. The dream highlights a shift in perspective, offering a gentle reminder that balance returns after difficult emotional weather.',
      spiritual:
        'Spiritual readings view the rainbow as a bridge between the earthy and the sacred, symbolizing promise, healing, and light after darkness. It invites you to trust the timing of your journey. The dream asks you to honor both the storm and the sunshine, recognizing that difficult seasons often cultivate deep personal grace.',
      dreamBook:
        'Rainbow seen: a promising turnaround and unexpected joy. Rainbow for lovers: deep satisfaction and lasting harmony. Low over green trees: success in your chosen endeavor. Bright colors: fresh hope ahead. Fading rainbow: quiet peace settled within. Double rainbow: double blessings arriving soon.',
    },
    related: ['storm', 'bridge', 'moon'],
  },
  {
    slug: 'sun',
    title: 'The sun',
    meaning: 'Vitality, clarity, and personal illumination',
    icon: 'sparkle',
    categories: ['places'],
    popularity: 30,
    synonyms: ['sunlight', 'sunshine', 'sunrise', 'sunset', 'bright sky', 'solar rays'],
    description:
      'The sun in a dream usually points to energy, truth, and a period of newfound understanding. It shines light on what was once hidden. If you see a bright sunrise, your dream may reflect fresh beginnings or incoming hope. A blazing midday sun suggests a time of peak confidence or abundance, while a quiet sunset marks a moment of gentle reflection and resting after achievement. If clouds partially cover the sun, it shows that current worries are beginning to lift. How the light felt on your skin reveals your relationship to your own power and visibility right now.',
    question: 'Where in your life are you feeling ready to step into the light and be seen?',
    lenses: {
      psychology:
        'Psychologically, the sun represents conscious awareness, vital force, and self-expression. Dreaming of bright sunlight often signals that you are gaining insight into a problem that previously felt murky. It shows up when your confidence is returning or when you are reclaiming your sense of personal identity. Warm sunshine indicates feeling emotionally supported, whereas an overwhelming or scorching sun might reflect pressure to perform or feeling overly exposed in waking life.',
      spiritual:
        'Spiritual traditions view the sun as a sacred symbol of life, truth, and renewal. It serves as a cosmic pulse, reminding us of natural cycles and steady warmth. When the sun visits your sleep, it invites you to align with your inner radiance. It asks you to focus on what brings clarity and warmth to your soul, encouraging you to share your gifts openly with the world around you.',
      dreamBook:
        'Bright sunrise: joyful events arrive. Noon sun: mature ambition and lasting peace. Sunset: protecting your current success. Sun through clouds: financial worries ease. Blazing light: sudden insight unfolds. Soft sunbeams: quiet comfort enters. Golden sky: harmonious days ahead.',
    },
    related: ['moon', 'fire', 'garden', 'darkness'],
  },
  {
    slug: 'clock',
    title: 'A clock',
    meaning: 'Time pressure and life transitions',
    icon: 'moon',
    categories: ['popular'],
    popularity: 30,
    synonyms: [
      'clock',
      'watch',
      'ticking clock',
      'alarm clock',
      'clock tower',
      'timepiece',
      'running out of time',
    ],
    description:
      'A clock in a dream usually points to your relationship with time, urgency, and passing phases. If the clock is ticking loudly or running fast, you might feel rushed or worried about an upcoming deadline in your waking life. A clock that has stopped often suggests feeling stuck, resting, or sensing that a particular chapter has reached its natural end. If you are watching a clock anxiously, it shows a fear of running out of time to achieve your goals. Watching the hands move smoothly brings attention to the steady rhythm of your life. How time felt in the dream reveals whether you feel hurried or balanced.',
    question:
      'Where in your life do you feel squeezed by time, and where can you allow yourself to slow down?',
    lenses: {
      psychology:
        'Psychologically, clocks mirror your internal deadline and current stress level. Dreaming of clocks often happens when you face big milestones, career changes, or feel time slipping away. It reveals your need for control and organization, or your anxiety about aging and unmet expectations. When you notice a clock, your mind is asking you to evaluate how you spend your energy and whether your current daily pace truly serves your well-being.',
      spiritual:
        'Spiritual readings view the clock as a symbol of divine timing and life cycles. Across many cultures, timepieces mark meaningful shifts rather than simple minutes. A ticking clock reminds you that every phase is temporary and precious. If the clock stops or shifts strangely, it invites you to step outside of linear urgency and trust that your inner growth unfolds exactly when it needs to.',
      dreamBook:
        'Seeing a clock: a gentle call to protect your boundaries. Hearing a clock strike: news that asks for your patience. A ticking clock: steady progress on your path. A stopped clock: a quiet period of rest ahead. A broken clock: time to release old schedules. Looking at the time: a reminder to focus on what matters.',
    },
    related: ['missing-a-flight', 'exam', 'being-lost', 'phone'],
  },
  {
    slug: 'book',
    title: 'A book',
    meaning: 'Knowledge, memory, and self-discovery',
    icon: 'leaf',
    categories: ['popular'],
    popularity: 30,
    synonyms: [
      'reading a book',
      'library book',
      'writing in a book',
      'open book',
      'textbook',
      'old book',
    ],
    description:
      'A book in a dream often reflects your relationship with knowledge, personal story, and hidden truth. Reading a book peacefully suggests a search for understanding or a quiet moment of integration in your life. If you are searching for a specific page or reading words that shift before your eyes, it points to uncertainty about your direction or a story you are still writing. Holding a blank book suggests fresh starts and unwritten potential. Finding an ancient or hidden volume often reveals forgotten memories or deep inner wisdom waiting to be reclaimed. Your feelings during the dream show whether you feel ready to learn or burdened by expectations.',
    question: 'What part of your personal story feels ready to be written or understood?',
    lenses: {
      psychology:
        'Psychologically, books represent the mind’s database - your memories, beliefs, and learned experiences. Dreaming of a book often arises when you are processing a major life transition, seeking answers, or re-evaluating your personal narrative. It can highlight a desire for clarity, a need for quiet reflection, or the pressure to perform intellectually in waking life.',
      spiritual:
        'Across many traditions, books are sacred containers of guidance, sacred truth, and community wisdom. In a spiritual sense, a dream book invites you to consult your inner scripture and personal values. It suggests that the answers you seek are already recorded within your spirit, waiting for you to open the cover and trust your own intuition.',
      dreamBook:
        'Open book: pleasant endeavors ahead. Studying hard: earned honor and recognition. Closed book: hidden truths revealed in time. Children reading: domestic harmony. Writing a book: patience with your creative output. Blank pages: fresh opportunities. Old manuscript: wisdom from the past.',
    },
    related: ['school', 'exam', 'keys', 'doors'],
  },
  {
    slug: 'letter',
    title: 'A letter',
    meaning: 'Communication, secrets, and pending news',
    icon: 'sparkle',
    categories: ['people'],
    popularity: 30,
    synonyms: [
      'envelope',
      'note',
      'written message',
      'receiving a letter',
      'writing a letter',
      'mail',
      'unread mail',
    ],
    description:
      "A letter in a dream often points to your desire to express something unspoken or a search for clarity. It brings messages from your deeper self or reflects your waiting for news in waking life. If the letter is sealed or unread, you may be hesitating to face a truth or a boundary. Opening a letter with joyful news brings relief and lightness, while an unreadable or anonymous letter points to subtle tension or uncertainty about someone's intentions. Writing a letter suggests you are processing complex feelings about a past event or trying to make peace with a decision. Your current relationships shape how the letter feels.",
    question: 'What words are you currently holding back from someone you care about?',
    lenses: {
      psychology:
        'Psychologically, a letter represents unexpressed thoughts, hidden desires, or the need to resolve a lingering issue. Receiving a letter highlights a willingness to listen to your intuition. Writing one suggests you are trying to organize your internal narrative or communicate a boundary. This dream often appears when you are waiting for answers, feeling misunderstood, or reconsidering a recent judgment you made about someone.',
      spiritual:
        'Spiritually, letters symbolise unseen connections and sacred messages sent from your higher self. Across many traditions, written symbols represent the essence of creation and fresh starts. A dream letter encourages you to pay attention to quiet signs in daily life. It invites you to pause, trust incoming guidance, and reflect on what new chapter is gently opening for you.',
      dreamBook:
        'Receiving a letter: incoming news. Sealed envelope: quiet secrets kept. Opening a letter with good news: reasons for gratitude. Anonymous letter: unexpected friction. Writing a letter: hasty judgments regretted. Burning a letter: letting go of past grief. Lost letter: missed connections restored.',
    },
    related: ['phone', 'keys', 'doors', 'old-friend'],
  },
  {
    slug: 'mask',
    title: 'A mask',
    meaning: 'Identity, concealment, and self-protection',
    icon: 'eye',
    categories: ['fear'],
    popularity: 30,
    synonyms: ['mask', 'costume mask', 'disguise', 'hiding face', 'covered face', 'masquerade'],
    description:
      'A mask in a dream often points to the faces you show the world and the feelings you keep hidden. It speaks to your social persona, your boundaries, and your need for safety. If you are wearing the mask, you might be trying to protect your inner life or navigate a temporary misunderstanding with a friend. If others are masked, you may feel uncertain about who to trust or sense hidden motives around you. Taking off a mask signals a desire to be seen clearly, while putting one on suggests a pause before revealing your true self. Notice how comfortable the mask feels to understand your current balance.',
    question: 'What part of your true self feels unsafe to show right now?',
    lenses: {
      psychology:
        'Psychologically, a mask reflects your persona - the social disguise you wear to adapt, fit in, or protect your private self. Dreaming of a mask often coincides with periods of social fatigue, workplace stress, or impostor syndrome. It highlights a rift between your inner reality and outer presentation. You may be trying to manage others’ expectations or guarding sensitive emotions after a recent loss of trust.',
      spiritual:
        'Spiritually, masks are tools of transformation and sacred boundary-making. In many traditions, wearing a mask allows a person to step into a new role during pivotal life transitions and community rituals. Rather than a simple deceit, the dream mask can be a protective threshold. It invites you to honor the hidden, unseen aspects of your soul while you grow into your next stage of life.',
      dreamBook:
        'Wearing a mask: temporary misunderstanding with a loved one. Removing a mask: a honest truth comes to light. Others in masks: a call to guard your boundaries against envy. A dropped mask: trust restored. A wooden mask: solid quiet protection. A painted mask: playful creativity hidden away. A dark mask: peaceful privacy needed.',
    },
    related: ['mirror', 'naked-in-public', 'stranger', 'celebrity'],
  },
  {
    slug: 'egg',
    title: 'An egg',
    meaning: 'Potential, hidden growth, and creation',
    icon: 'sparkle',
    categories: ['popular'],
    popularity: 30,
    synonyms: ['egg', 'eggs', 'nest of eggs', 'cracked egg', 'hatching egg', 'egg shell'],
    description:
      'An egg carries raw potential and quiet beginnings. It speaks to things incubating within you - a new project, a fresh relationship, or a tender side of yourself still taking shape. If you discover a nest full of eggs, you may be feeling abundance and warmth in your household. Holding a delicate egg gently suggests a need to protect something precious. If the egg breaks open, notice your feelings. A freshly cracked egg can signal a breakthrough and surprising good fortune, while a spoiled or rotten egg points to disappointment or fears of a wasted opportunity. Your inner life is preparing to bring something new into the light.',
    question:
      'What quiet idea or new beginning in your life is waiting for the right moment to hatch?',
    lenses: {
      psychology:
        'Psychologically, an egg symbolizes unexpressed creativity, vulnerability, and the unconscious mind housing fragile possibilities. Dreaming of an egg often coincides with times of quiet transformation, life transitions, or early ideation. It reveals a deep need to nurture an aspect of yourself before exposing it to the outside world. If the shell feels paper-thin, you might be sensing heightened emotional sensitivity or a fear of being bruised by everyday stress.',
      spiritual:
        'Spiritually, the egg is an ancient emblem of creation, protection, and life renewed. It holds the mystery of unseen spirit taking form within a protective boundary. Across many traditions, including spring and Easter customs, it celebrates resurrection and the return of light. Seeing an egg invites you to trust the quiet, hidden stages of your spiritual journey, knowing that meaningful growth happens long before it becomes visible to others.',
      dreamBook:
        'Finding a nest of eggs: Lasting family joy. Freshly broken eggs: Unexpected good fortune. Eating eggs: Gentle friction at home. Rotten eggs: Concern for lost standing. Golden egg: Rare inspiration ahead. Holding an egg: Protection of wealth. A cracked shell: A secret revealed.',
    },
    related: ['baby', 'pregnancy', 'birds', 'garden'],
  },
  {
    slug: 'lion',
    title: 'A lion',
    meaning: 'Courage, leadership, and personal strength',
    icon: 'sparkle',
    categories: ['animals'],
    popularity: 30,
    synonyms: [
      'lion',
      'mountain lion',
      'lioness',
      'roaring lion',
      'caged lion',
      'wild lion',
      'big cat',
    ],
    description:
      'A lion in your dream often touches on power, confidence, and how you stand up for yourself. If the lion is calm or majestic, it can mean you are stepping into your own authority or recognizing a steady courage inside you. Taming or walking alongside the animal suggests you are finding balance with strong feelings like anger or ambition. If the lion is roaring or threatening, it points to feeling overwhelmed by a big pressure in your life or fearing a strong personality around you. A caged lion often mirrors energy that feels trapped or restrained. Your personal life shapes whether the lion feels like a protective guide or a force you must manage.',
    question: 'Where in your waking life are you being asked to claim your courage?',
    lenses: {
      psychology:
        'Psychologically, a lion represents raw vital energy, pride, and self-assertion. It often appears when you are confronting a boundary issue, taking on a leadership role, or trying to manage intense emotions. The dream asks how comfortable you feel holding space and making your voice heard. If the lion feels scary, you might be projecting your own unexpressed anger or strength onto an outside situation.',
      spiritual:
        'Spiritually, the lion is a timeless guardian of heart and dignity. It encourages you to walk through your life with quiet nobility, trusting your instinctual wisdom. Meeting a lion invites you to honor your personal sovereignty without needing to dominate others. It reminds you that true strength is gentle, rooted in love, and patient.',
      dreamBook:
        'A lion seen clearly: bold energy surrounds you. Taming a lion: victory through courage. Overpowered by a lion: a call to rest and regroup. A lion in a cage: strength held in reserve. A roaring lion: honor and new respect coming your way. A friendly lion: a powerful alliance formed.',
    },
    related: ['cats', 'bears', 'wolves', 'forest'],
  },
  {
    slug: 'tiger',
    title: 'A tiger',
    meaning: 'Raw power, passion, and instincts',
    icon: 'leaf',
    categories: ['animals', 'fear'],
    popularity: 30,
    synonyms: ['tiger', 'wild tiger', 'tiger attack', 'friendly tiger', 'tiger cub', 'big cat'],
    description:
      'A tiger in a dream often points to strong emotions, boundary-setting, or an intense presence in your life. If the tiger advances toward you, it suggests a waking pressure that feels impossible to ignore. Feeling attacked by the tiger reflects a fear of being overwhelmed by sudden setbacks. However, if you manage to ward off the tiger or see it running away from you, your subconscious is showing you that you have the strength to overcome current obstacles and gain respect. How you felt during the encounter reveals whether this powerful energy feels like a threat or a deep source of vitality waiting to be claimed.',
    question:
      'What powerful emotion or challenge in your waking life is asking for your attention right now?',
    lenses: {
      psychology:
        'Psychologically, a tiger represents your untamed energy, anger, or deep ambition. It often appears when you are facing strong external opposition or internal conflicts about taking control. A threatening tiger shows where you feel vulnerable to external pressures, while a calm tiger reflects an integration of your personal power and boundary-setting abilities.',
      spiritual:
        'Spiritually, the tiger is a symbol of wild grace, courage, and instinctual wisdom. It invites you to step into your authentic power without fear. Dreaming of a tiger encourages you to trust your gut instincts and walk through current trials with nobility, balance, and quiet strength.',
      dreamBook:
        'Tiger advancing: a rising challenge approaches. Tiger attacking: a temporary setback tests your patience. Defeating a tiger: major success is near. Tiger running away: you will conquer obstacles gracefully. Caged tiger: bound strength awaits release. Gentle tiger: steady protection surrounds your path.',
    },
    related: ['cats', 'wolves', 'bears', 'being-chased'],
  },
  {
    slug: 'rats',
    title: 'Rats',
    meaning: 'Resourcefulness, hidden anxieties, and mistrust',
    icon: 'leaf',
    categories: ['animals', 'fear'],
    popularity: 30,
    synonyms: ['rat', 'rodents', 'mice', 'vermin', 'catching a rat', 'killing a rat'],
    description:
      'Rats in dreams often bring up strong feelings about quiet threats, hidden stress, or feeling compromised in a personal relationship. Because rats survive in dark, forgotten places, they frequently represent thoughts or worries you have pushed out of sight. If the rats in your dream are scurrying away, you may be getting ready to face a hidden issue. If you are catching or clearing them out, it shows your capability to resolve nagging problems and clear space. If you feel calm around the rat, it can reveal your own cleverness and adaptability. Pay attention to where the rats appear, as that area of your life may need honest attention.',
    question:
      'What quiet worry or tension in your life is asking to be acknowledged and cleared away?',
    lenses: {
      psychology:
        'Psychologically, rats often symbolize anxiety over secrets, distrust, or feeling overwhelmed by small, lingering stressors. They can point to subtle conflicts with colleagues or neighbors that feel draining. When you dream of rats, your subconscious might be highlighting a need for stronger boundaries or prompting you to trust your instincts about a situation that feels slightly off.',
      spiritual:
        'Spiritually, rats carry dual meanings of survival and spiritual clutter. They remind us to clean away emotional debris and resolve lingering mistrust before it grows. Rats are remarkably resilient creatures, so dreaming of them can also call you to tap into your own resourcefulness, adaptability, and quiet persistence when navigating difficult spaces.',
      dreamBook:
        'Rats in a house: unresolved tension nearby. Catching a rat: rising above deceit. Killing a rat: victory over an obstacle. Rats running away: a hidden worry fading. A tame rat: finding unexpected wisdom. Many rats together: time to tidy your surroundings.',
    },
    related: ['snakes', 'spiders', 'cats', 'being-chased'],
  },
  {
    slug: 'shark',
    title: 'A shark',
    meaning: 'Emotional threats and boundary anxiety',
    icon: 'water',
    categories: ['fear', 'animals'],
    popularity: 30,
    synonyms: [
      'shark in water',
      'shark attack',
      'swimming with sharks',
      'dead shark',
      'shark chasing me',
      'great white shark',
      'sea predator',
    ],
    description:
      'A shark in a dream often brings a sharp sense of vulnerability. It points to a situation or person in your waking life that feels overwhelming, dominant, or emotionally unsafe. If the shark is chasing you, you may be avoiding a conflict or a scary feeling that feels too big to face. Seeing a shark circling in clear water suggests that despite a calm exterior, you sense hidden tension or envy beneath the surface. Finding a dead shark brings a deep sense of relief, signaling that an old fear or conflict is losing its power over you. Your dream invites you to look at where you need stronger boundaries.',
    question:
      'What situation or relationship in your life right now feels like it requires extra caution or stronger boundaries?',
    lenses: {
      psychology:
        'Psychologically, sharks often represent primal fear, intense instinct, or feeling hunted by emotional stress. They surface when you feel exposed to hostility, competition, or your own unexpressed anger. You might feel like someone in your life is acting like a predator, or you may be worried about your own survival instincts kicking in. Paying attention to your stress levels can help you regain a sense of safety and inner control.',
      spiritual:
        'Spiritually, the ocean represents the vast uncharted depths of the subconscious mind. A shark emerges from these deep waters as a guardian of truths you may be reluctant to face. Rather than a sign of harm, encountering a shark invites spiritual courage. It challenges you to face deep-seated fears with grace, reclaim your personal authority, and trust your ability to navigate uncertain emotional depths.',
      dreamBook:
        'Shark in deep water: a hidden challenge approaches. Shark pursuing you: unexpected anxieties seeking resolution. Shark swimming in clear waters: tension underlying apparent prosperity. Dead shark: peace restored and past conflicts resolved. Feeding a shark: taming a fierce emotion. Many sharks together: temporary overwhelm that will clear.',
    },
    related: ['water', 'ocean', 'drowning', 'being-chased'],
  },
  {
    slug: 'whale',
    title: 'A whale',
    meaning: 'Deep emotions and life choices',
    icon: 'water',
    categories: ['animals'],
    popularity: 30,
    synonyms: [
      'whale',
      'blue whale',
      'humpback whale',
      'orca',
      'sea monster',
      'ocean giant',
      'swimming with whales',
    ],
    description:
      'A whale in a dream often signals vast emotional depths, ancient wisdom, or a heavy sense of responsibility. Because whales live beneath the surface, seeing one suggests feelings that have been swimming quietly in your subconscious. If the whale is peaceful, it reflects a calm trust in your own intuition. If it is approaching a ship, you might feel torn between personal desire and your daily duties. If the whale overturns your boat, a sudden emotional wave may be overwhelming your routine. Noticing how you felt beside this huge creature helps you understand where you need more room to breathe in waking life.',
    question: 'What large emotion or choice is waiting just beneath the surface of your life?',
    lenses: {
      psychology:
        'Psychologically, a whale represents the vast unconscious mind. Its appearance often points to deep feelings, heavy responsibilities, or a tension between duty and desire. When life feels overwhelming, your mind may summon a whale to show the sheer scale of what you are carrying. Feeling safe near the whale marks a growing comfort with your inner world, while fear indicates a reluctance to dive into unresolved emotional matters.',
      spiritual:
        'Spiritually, whales invite you to drop into stillness and listen to your inner guidance. Swimming in deep waters, they symbolize emotional depth, intuition, and communal connection. Dreaming of a whale gently encourages you to trust the quiet currents of your life. It calls you to honor your inner voice, seek alignment with your core truth, and trust that you are supported even in the deepest waters.',
      dreamBook:
        'Whale approaching a ship: torn between competing duties. Whale overturning a ship: a sudden wave of life events. Defeated whale: a conflict resolved with wisdom. Whale swimming freely: peace after uncertainty. Hearing a whale: quiet guidance ahead. Riding a whale: strong faith in your path. Seeing a pod: supportive community.',
    },
    related: ['ocean', 'water', 'drowning', 'fish'],
  },
  {
    slug: 'party',
    title: 'A party',
    meaning: 'Social connection, celebration, and belonging',
    icon: 'sparkle',
    categories: ['people'],
    popularity: 30,
    synonyms: ['gathering', 'celebration', 'crowd', 'feast', 'party guests', 'social gathering'],
    description:
      'A party in a dream often reflects how you feel about your place among others. It highlights your desire for connection, joyful expression, and shared moments. If the gathering feels warm and bright, you may be welcoming more play and camaraderie into your life. If you feel awkward, invisible, or overwhelmed by the crowd, the dream can point to social fatigue or a fear of not fitting in. Conflict at a party suggests feeling out of harmony with your current social circle. Notice whether you are hosting, guesting, or hiding. Your inner state reveals how comfortable you feel showing your true self to the world.',
    question: 'Where in your life are you seeking deeper connection or permission to celebrate?',
    lenses: {
      psychology:
        'Psychologically, a party represents your social self, your need for belonging, and your current comfort level with visibility. It often surfaces when you are evaluating friendships, navigating group dynamics, or feeling isolated. Dreaming of an enjoyable party shows self-acceptance and easy connection. Feeling excluded or attacked by a crowd suggests anxiety about judgment, social competition, or losing your personal identity to fit in with others.',
      spiritual:
        'Spiritually, a party symbolizes the shared celebration of life, community energy, and collective joy. It reminds you that growth happens in relation to others, not just in solitude. Gathering with peaceful crowds invites you to honor your shared humanity and cultivate gratitude. If the gathering feels hostile, it calls you to stand securely in your own spirit, trusting your worth even when external harmony seems temporarily disrupted.',
      dreamBook:
        'Joyful gathering: abundant happiness. Hostile crowd: unexpected tension. Escaping a crowd unscathed: overcoming opposition. Dancing at a feast: lighthearted days. Unpleasant party: feeling out of step. Unknown guests: hidden alliances forming. Peaceful celebration: steady harmony ahead.',
    },
    related: ['wedding', 'old-friend', 'stranger', 'naked-in-public'],
  },
  {
    slug: 'earthquake',
    title: 'An earthquake',
    meaning: 'Shifting foundations and sudden change',
    icon: 'house',
    categories: ['fear'],
    popularity: 30,
    synonyms: [
      'earthquake',
      'tremor',
      'ground shaking',
      'quake',
      'shaking house',
      'natural disaster',
    ],
    description:
      'An earthquake in a dream often signals that something you relied on feels unsteady. When the ground beneath you shakes, your mind is processing sudden shifts in your wakefulness. If you feel panic as the walls crumble, you may be facing a sudden life transition that feels beyond your control. If you stand firm and stay calm while the earth moves, it points to your inner resilience during times of chaos. Experiencing the aftermath of a quake suggests you are ready to rebuild after a period of stress. Your dream reflects how secure you feel in your current environment.',
    question: 'What part of your life feels like it is shifting under your feet right now?',
    lenses: {
      psychology:
        'Psychologically, an earthquake reflects internal turmoil or a fear that your security is slipping away. It often arises during career changes, relationship strain, or times of financial stress. The dream highlights a subconscious need for safety and structure when your waking routine feels disrupted. It invites you to find your inner balance when outside circumstances feel unpredictable.',
      spiritual:
        'Spiritually, tremors call your attention to hidden forces beneath the surface. Drawing on Japanese lore where the subterranean catfish Namazu thrashes when vigilance slips, the dream suggests that unexpressed feelings or neglected needs are breaking through. It invites you to acknowledge what has been suppressed so you can ground yourself on a truer, stronger foundation.',
      dreamBook:
        'Earthquake felt: an unexpected shift in routine. Seeing cracked ground: hidden truths revealed. A safe escape: resilience in hard times. Sheltering indoors: finding comfort in family. Crumbly walls: rebuilding your daily plans. Quiet after the quake: peaceful renewal ahead.',
    },
    related: ['storm', 'flood', 'fire', 'falling'],
  },
  {
    slug: 'prison',
    title: 'Prison',
    meaning: 'Restriction and emotional captivity',
    icon: 'house',
    categories: ['fear', 'places'],
    popularity: 30,
    synonyms: ['jail', 'prison cell', 'locked up', 'imprisonment', 'jail cell', 'behind bars'],
    description:
      'Dreaming of a prison often reflects feeling trapped by external obligations, toxic habits, or your own self-doubt. If you are locked in a cell, you may feel powerless or restricted by a situation in waking life. Seeing a friend behind bars points to worries about someone close to you feeling stuck or overburdened. When you dream of escaping or watching someone being released, it signals a shift toward freedom and overcoming persistent obstacles. Pay attention to how you felt inside the dream. Feeling calm inside a cell suggests a need for solitude or self-protection, while feeling desperate to leave signals that a boundary in your life needs to change.',
    question: 'What belief or habit is currently keeping you from moving forward?',
    lenses: {
      psychology:
        'Psychologically, a prison dream highlights feelings of helplessness, self-imposed rules, or external pressure. It often surfaces when you feel stuck in a job, a relationship, or a rigid routine. The dream asks you to examine where you are suppressing your natural instincts to keep the peace. Recognizing the bars helps you identify the boundaries you need to reset in waking life.',
      spiritual:
        'Spiritually, a prison represents a period of quiet reflection, retreat, or soul-searching. Captivity in a dream often prompts you to look inward when outer movements are blocked. Release from a cell symbolizes a major spiritual breakthrough, showing that you are ready to let go of old guilt, forgive past mistakes, and step fully into personal freedom.',
      dreamBook:
        'Prison: impending restraint. Locked in a cell: quiet reflection needed. Friend in prison: a bond tested. Escaping a cell: overcoming current troubles. Prison release: joy returning soon. Prison guard: hidden fears. Old stone walls: patient enduring. Open prison door: relief is near.',
    },
    related: ['cant-move', 'doors', 'keys', 'being-lost'],
  },
  {
    slug: 'angel',
    title: 'An angel',
    meaning: 'Protection, inner guidance, and grace',
    icon: 'sparkle',
    categories: ['people'],
    popularity: 30,
    synonyms: [
      'archangel',
      'guardian angel',
      'cherub',
      'divine messenger',
      'winged figure',
      'heavenly figure',
    ],
    description:
      'An angel in a dream often arrives during times of transition, self-doubt, or deep emotional need. It reflects your inner capacity for compassion, hope, and peace. If the angel brings a feeling of comfort, it suggests you are finding quiet reassurance and healing after a difficult spell. If the messenger warns you, it may highlight a need to protect your boundaries, step back from gossip, or examine your recent choices with honesty. If you speak with the angel, your subconscious is giving voice to your deepest wisdom. How you feel during the encounter reveals whether you are seeking forgiveness, looking for safety, or stepping into a new season of personal growth.',
    question: 'Where in your life are you currently seeking comfort, clarity, or reassurance?',
    lenses: {
      psychology:
        'Psychologically, an angel often symbolizes your highest self, conscience, or internalized protective figure. It appears when you need to offer yourself grace or when you are navigating a moral dilemma. The image often reflects a desire for safety, relief from anxiety, or a shift in how you view a stressful situation in waking life.',
      spiritual:
        'Spiritual readings view the angel as a symbol of divine presence, guidance, and peaceful movement within your soul. It reminds you that you are supported through times of change. This presence calls you to trust your quiet inner voice, act with integrity, and cultivate peace in your relationships.',
      dreamBook:
        'Pleasing angel: peaceful news arriving soon. Warning angel: a call to guard against careless talk. Speaking angel: wise counsel revealed. Bright angel: an unexpected blessing or comfort. Gentle angel: healing from worry. Angel hovering: quiet protection over your home.',
    },
    related: ['ghost', 'stranger', 'grandparent', 'flying'],
  },
  {
    slug: 'dancing',
    title: 'Dancing',
    meaning: 'Joy, alignment, and life flow',
    icon: 'sparkle',
    categories: ['love'],
    popularity: 30,
    synonyms: [
      'dancing',
      'ballroom dancing',
      'ballet',
      'slow dance',
      'dancing alone',
      'dancing with someone',
      'party dancing',
    ],
    description:
      "Dancing in a dream often reflects how smoothly you are moving with the rhythm of your daily life. It touches on creative freedom, release, and harmony with others. If you are dancing joyfully alone, it usually suggests self-acceptance and uninhibited expression. Dancing with a partner may mirror how you balance give-and-take in a relationship. If the dance feels chaotic or forced, you might be trying to meet someone else's rhythm rather than your own. Watching others dance suggests a desire to join in on shared happiness. Pay attention to how your body felt in the dream, as your waking emotional ease often shows up through movement.",
    question: 'Where in your life are you moving naturally, and where are you forcing the rhythm?',
    lenses: {
      psychology:
        'Psychologically, dreaming of dance points to self-expression, emotional release, and social connection. It often arises when you feel in sync with your desires or, conversely, when you long for more playfulness. The dream asks how comfortable you feel occupying space and expressing your authentic feelings without self-criticism. It highlights your relationship with your physical body and your balance between personal control and spontaneous flow.',
      spiritual:
        'Spiritually, dance represents the flow of life energy and sacred celebration. It reflects a state of grace where your inner self and outer actions align. When you dance in a dream, your spirit is releasing heavy burdens and realigning with joy. It invites you to trust the movement of your life journey, celebrating where you are right now rather than worrying about the next steps.',
      dreamBook:
        'Dancing yourself: unexpected happy news arriving soon. Merry children dancing: a warm home and lighthearted days ahead. Older people dancing: bright prospects for your projects and work. Dancing in synch: harmonious friendships. Fast dancing: a rapid burst of energy. Slow dancing: steady comfort and inner peace. Dancing alone: newfound self-reliance and creative joy.',
    },
    related: ['wedding', 'kiss', 'flying', 'child'],
  },
  {
    slug: 'monster',
    title: 'A monster',
    meaning: 'Unseen fears and inner strength',
    icon: 'eye',
    categories: ['fear'],
    popularity: 30,
    synonyms: [
      'creature',
      'beast',
      'monster chasing me',
      'scary creature',
      'demon',
      'fighting a monster',
    ],
    description:
      'A monster in a dream usually brings form to emotions that feel too big or terrifying to face awake. It often represents stress, suppressed anger, or an unaddressed challenge. If the monster is chasing you, it points to a problem you are avoiding in waking life. If you stand your ground or defeat the creature, your mind is recognizing your resilience and courage. Seeing a friendly or misunderstood monster suggests you are ready to make peace with parts of yourself you once feared. The shape of the monster matters less than how you felt when you faced it.',
    question: 'What looming worry in your life might feel smaller once you look at it directly?',
    lenses: {
      psychology:
        'Psychologically, a monster is a projection of the shadow self or unacknowledged distress. It often appears when stress accumulates or when you push heavy feelings like grief, guilt, or frustration beneath the surface. Facing a monster in a dream marks a shift in how you handle anxiety, signaling that your inner mind is preparing to process and integrate difficult emotions instead of running from them.',
      spiritual:
        'Spiritually, monsters represent the threshold between fear and wisdom. They test your courage and invite you to look past alarming outer appearances to find your quiet center. When a monster appears, it calls you to reclaim your personal power. By bringing light and compassion to your deepest fears, you transform intimidating barriers into sacred milestones of inner growth and self-discovery.',
      dreamBook:
        'Pursued by a monster: worry in daily affairs. Slaying the creature: victory over difficult obstacles. Friendly monster: peace made with a rival. Seeing a shadow beast: hidden distress coming to light. Trapped by a monster: a call to seek help. Escaping a creature: relief from a heavy burden. Hiding from a monster: a quiet delay in progress.',
    },
    related: ['being-chased', 'darkness', 'ghost', 'cant-move'],
  },
  {
    slug: 'office',
    title: 'The office',
    meaning: 'Structure, effort, and self-worth',
    icon: 'house',
    categories: ['places'],
    popularity: 30,
    synonyms: ['workplace', 'work', 'cubicle', 'desk', 'job', 'boss office', 'working'],
    description:
      'An office in a dream often reflects your relationship with responsibility, ambition, and how you measure your own value. If the workplace feels calm and productive, it suggests you feel aligned with your current goals and capability. An overwhelming, chaotic office often points to workplace stress or feeling evaluated by others. Losing your job or being removed from an office highlights an inner fear of losing status or security. Empty offices might show a desire to step back and re-evaluate your direction. Your dream reflects how you carry your everyday duties and where you seek approval.',
    question:
      'What part of your life currently feels like it needs more balance between effort and rest?',
    lenses: {
      psychology:
        'Psychologically, the office symbol highlights your inner judge, productivity, and social role. It often appears when you are navigating career transitions, pressure to perform, or fears of inadequacy. Dreaming of an office reflects how much of your identity is tied to your achievements. It invites you to check whether your current standards are realistic or if you are carrying unfair expectations from yourself or authority figures.',
      spiritual:
        'Spiritually, an office represents your life’s work beyond just a paycheck. It calls you to examine your true purpose and how you serve the world. When you dream of an office, your spirit may be asking if your daily labor aligns with your deeper values. It is an invitation to bring integrity, passion, and mindful presence to whatever work you put your hand to.',
      dreamBook:
        'Holding an office: steady success earned through brave effort. Seeking an office: new goals taking root. Denied a position: a temporary delay that teaches patience. Dismissed from an office: a call to guard what you value. Empty desk: peace after heavy labor. Busy office: busy days filled with purposeful activity.',
    },
    related: ['exam', 'school', 'money', 'phone'],
  },
  {
    slug: 'ladder',
    title: 'A ladder',
    meaning: 'Ambition, progress, and personal growth',
    icon: 'stairs',
    categories: ['places'],
    popularity: 30,
    synonyms: [
      'wooden ladder',
      'climbing a ladder',
      'stepladder',
      'falling off ladder',
      'broken ladder',
      'tall ladder',
    ],
    description:
      'A ladder in your dream often touches on your goals, ambitions, and how you measure your progress in life. Climbing up suggests you are moving forward with confidence, reaching for higher potential or seeking a broader perspective. Descending may mean you are stepping back to reassess your foundation or grounding yourself. A shaky or broken ladder often reflects self-doubt, hidden obstacles, or fear that your current support system feels uncertain. If someone holds the ladder steady for you, it shows that encouragement and trust from others are helping you rise. Pay attention to how safe you felt on the rungs.',
    question: 'What goal or new level of growth are you reaching toward right now?',
    lenses: {
      psychology:
        'Psychologically, ladders represent your internal drive and self-esteem. Climbing shows motivation, focus, and a desire to overcome current limits. Reaching the top reflects a sense of achievement or seeking clarity. Feeling frozen on a rung points to anxiety around taking your next big step. A shaky ladder often signals that you need more emotional stability, clear boundaries, or practical support before moving further ahead in waking life.',
      spiritual:
        'Spiritually, a ladder acts as a bridge between your physical daily life and higher awareness. It symbolizes steady, step-by-step ascension in consciousness, wisdom, and personal maturity. Climbing calls you to trust your path and keep moving upward, while descending invites you to bring spiritual insights back down into practical, everyday living.',
      dreamBook:
        'Climbing a ladder: quiet success follows. A raised ladder: steady efforts bring good recognition. Falling from a ladder: a prompt to rest and regroup. A broken ladder: unexpected delay. Descending safely: returning to your roots. A sturdy ladder: strong support around you.',
    },
    related: ['stairs', 'elevator', 'mountain', 'falling'],
  },
  {
    slug: 'well',
    title: 'A well',
    meaning: 'Inner depths and hidden reserves',
    icon: 'water',
    categories: ['places'],
    popularity: 30,
    synonyms: [
      'water well',
      'wishing well',
      'deep well',
      'drawing water',
      'empty well',
      'looking into a well',
    ],
    description:
      'A well in a dream often points to your inner life, hidden emotions, and unseen reserves. It is a place where deep feelings settle below the surface. If you pull up clear water, you may be tapping into your true desires and finding quiet contentment. If the well is dry, you might feel burnt out or worried that your energy is drained. Looking down into murky water suggests unexamined feelings that feel heavy to confront. Working inside a well often reveals a sense of being trapped by outside demands. Your current life situation determines whether this image calls you to rest or invites you to drink deeply from your own spirit.',
    question: 'What quiet feeling or truth is waiting for you in your inner depths?',
    lenses: {
      psychology:
        'Psychologically, a well represents the unconscious mind and emotional capacity. Dreaming of one often occurs when you are seeking clarity, wisdom, or emotional nourishment. Clear water shows a healthy connection to your inner self, while a pump signals active effort to improve your circumstances. If you feel trapped in the well, you may be letting external pressures guide your choices rather than honoring your own personal values and boundaries.',
      spiritual:
        'Spiritually, wells are sacred meeting places of community, nourishment, and quiet revelation. They mark locations where weary travelers rest and find renewed life. Drawing from a well symbolizes reaching past surface distractions to connect with your spiritual source. It invites you to pause, restore your soul, and recognize the quiet wisdom that already resides within your own heart.',
      dreamBook:
        'Clear water in a well: fulfilling your desires. Murky well water: minor worries clear soon. Well with a pump: new opportunities arrive. Artesian well: abundance of knowledge. Empty well: guard your energy carefully. Falling into a well: a call to rest. Working in a well: refocusing your energy.',
    },
    related: ['water', 'ocean', 'drowning', 'garden'],
  },
  {
    slug: 'apple',
    title: 'An apple',
    meaning: 'Wisdom, health, and fresh beginnings',
    icon: 'leaf',
    categories: ['places'],
    popularity: 30,
    synonyms: ['apples', 'eating an apple', 'apple tree', 'picking apples', 'red apple', 'fruit'],
    description:
      'An apple in a dream often points to nourishment, simple pleasures, and the rewards of your effort. Seeing bright red apples among green leaves suggests a period of warmth and personal fulfillment. If the apples are ripe and hanging high on a tree, your dream may be inviting you to reach carefully for your next goal rather than stretching yourself too thin. Eating a crisp, sweet apple signals that you are taking in something beneficial, while discovering a bruised or sour fruit invites you to check what needs more care in your waking life. Your personal feelings around food, nature, and growth give this classic image its true shape.',
    question: 'What fresh opportunity or healthy choice is ready for you to enjoy right now?',
    lenses: {
      psychology:
        'Psychologically, an apple often represents wholeness, temptation, or basic emotional nourishment. It can highlight your desire for vitality and simple goodness. Dreaming of apples frequently occurs when you are ready to harvest the results of hard work or when you are considering making healthier choices for your mind and body. It reflects your relationship with desire, satisfaction, and self-care.',
      spiritual:
        'Spiritually, the apple is a rich symbol of sacred knowledge, natural abundance, and spiritual growth. It represents the quiet wisdom of nature and the cycles of planting and harvest. A healthy apple encourages you to stay rooted in gratitude, honoring the sweet gifts life offers while staying mindful of your boundaries.',
      dreamBook:
        'Red apples on green trees: a joyful time. Ripe fruit on branches: your hopes are coming to pass. Apples at the very top of a tree: set practical goals. Eating sweet apples: comfort and good health. Eating sour apples: a need for patience. Gathering apples from the ground: shared peace.',
    },
    related: ['garden', 'forest', 'house-new-rooms'],
  },
  {
    slug: 'bread',
    title: 'Bread',
    meaning: 'Nourishment, security, and daily care',
    icon: 'house',
    categories: ['popular'],
    popularity: 30,
    synonyms: [
      'baking bread',
      'loaf of bread',
      'eating bread',
      'stale bread',
      'breaking bread',
      'fresh bread',
    ],
    description:
      'Bread in a dream speaks to your basic needs and your feeling of security. It touches on what feeds your spirit as well as your daily comfort. If you dream of fresh, warm bread, it often reflects a deep sense of abundance and quiet contentment. Sharing a loaf with others suggests closeness, connection, and a desire to support those around you. Eating stale or spoiled bread can point to worry around resources, energy, or feeling unappreciated. Baking bread yourself highlights the quiet patience needed to create stability in your life. Notice how you felt in the dream, as your emotional state shapes whether the bread represents comfort or scarcity.',
    question:
      'What areas of your life currently feel well nourished, and where are you craving more care?',
    lenses: {
      psychology:
        'Psychologically, bread touches your foundational safety, routine, and self-care. It often appears when you are assessing your personal energy or feeling tired from life’s daily demands. Warm bread shows self-compassion and emotional grounding. Stale bread may reveal anxiety about lacking warmth, affection, or security in your environment. It prompts you to look at how you replenish yourself after long periods of effort.',
      spiritual:
        'Spiritual traditions view bread as a sacred gift of life, transformation, and shared grace. The journey from simple grain to finished loaf mirrors your own inner growth through time and care. Breaking bread with others represents connection and community. It invites you to recognize the quiet miracles in your everyday routine and to trust that your essential needs are being met.',
      dreamBook:
        'Fresh loaf: abundant comfort. Warm bread: quiet joy. Sharing a loaf: lasting friendship. Baking bread: patient work rewarded. Stale bread: temporary exhaustion. Spoiled bread: fear of scarcity. Eating crusts: simple blessings.',
    },
    related: ['mother', 'grandparent', 'garden', 'house-new-rooms'],
  },
  {
    slug: 'frog',
    title: 'A frog',
    meaning: 'Transformation, adaptation, and sudden change',
    icon: 'leaf',
    categories: ['animals'],
    popularity: 30,
    synonyms: ['frog', 'toad', 'frogs', 'bullfrog', 'leaping frog', 'green frog'],
    description:
      'A frog in a dream often signals a transition, an emotional leap, or a period of personal growth. Because frogs move easily between land and water, they frequently represent your ability to navigate both practical matters and deep emotions. Seeing a frog leaping suggests swift changes or taking a leap of faith in your waking life. A calm frog sitting still reflects quiet patience and waiting for the right moment. If you feel frightened by the frog, it may point to a subtle unease with an upcoming change. Catching or holding a frog brings focus to how you care for yourself and your daily well-being.',
    question: 'What new phase or leap of faith are you currently preparing to take?',
    lenses: {
      psychology:
        'Psychologically, frogs represent adaptability, emotional flexibility, and psychological metamorphosis. They often appear when you are shifting between different emotional states or adapting to a new environment. This symbol can emerge during life transitions, reminding you to stay grounded while trusting your instincts through messy or uncertain stages of growth.',
      spiritual:
        'Spiritually, the frog carries energy of renewal, cleansing, and spiritual evolution. Moving between water and earth, it invites you to clear old emotional energy and embrace personal rebirth. It encourages trusting life’s natural cycles, reminding you that small steps or sudden leaps both lead to meaningful transformation.',
      dreamBook:
        'Frog in the grass: a loyal and agreeable friend. Catching a frog: a gentle reminder to care for your health. A large bullfrog: a meaningful partnership with a mature person. Frogs in a marsh: brief troubles eased by the kindness of others. Hearing frogs sing: joyful news ahead. A frog leaps: a fortunate turn of events.',
    },
    related: ['water', 'butterflies', 'fish', 'garden'],
  },
  {
    slug: 'turtle',
    title: 'A turtle',
    meaning: 'Patience, protection, and steady progress',
    icon: 'leaf',
    categories: ['animals'],
    popularity: 30,
    synonyms: ['turtle', 'sea turtle', 'tortoise', 'turtle shell', 'turtles swimming'],
    description:
      'A turtle in your dream often touches on how you move through time and shield your softest places. If the turtle is gliding smoothly through clear water, you may be finding your flow without rushing. A turtle tucked tightly inside its shell can point to feeling overwhelmed, reminding you that taking a pause to feel safe is okay. If you are walking alongside a turtle, your subconscious might be encouraging you to embrace a slower pace instead of hurrying toward a outcome. Pay attention to how you felt in the dream. Resting, steady energy brings reassurance, while feeling stuck suggests a desire to break out of self-imposed limits.',
    question:
      'Where in your waking life might you benefit from slowing down and trusting your own pace?',
    lenses: {
      psychology:
        'Psychologically, a turtle represents self-protection, emotional boundaries, and endurance. Dreaming of a turtle often arises when you are feeling vulnerable or under pressure to perform quickly. It highlights a tension between guarding your inner world and exposing yourself to growth. If you are stressed in waking life, the turtle invites you to retreat into your personal boundary until you feel grounded enough to step out again.',
      spiritual:
        "Spiritually, the turtle symbolizes ancient wisdom, grounding, and carrying your home within yourself. It invites you to align with natural rhythms rather than forcing progress. The turtle reminds you that steady, deliberate movement creates deep foundations. When this creature appears, it often encourages you to practice patience, trust life's timing, and nourish your inner spirit without feeling compelled to keep up with others.",
      dreamBook:
        'Turtle swimming: joy arrives from unexpected places. Turtle in shell: safe retreat brings peace. Slow turtle walking: steady effort yields success. Turtle soup: navigating complex matters with ease. Swimming alongside a turtle: long life and gentle steady progress. Large turtle: strong protection around your home. Helping a turtle: kindness returned when you least expect it.',
    },
    related: ['water', 'ocean', 'bears', 'garden'],
  },
  {
    slug: 'dove',
    title: 'A dove',
    meaning: 'Peace, harmony, and quiet trust',
    icon: 'bird',
    categories: ['animals', 'love'],
    popularity: 30,
    synonyms: ['pigeon', 'white dove', 'bird of peace', 'white bird', 'soft bird', 'mourning dove'],
    description:
      'A dove in a dream often signals a gentle return to calm, healing, and emotional safety. If the dove flies freely or nests in your home, it speaks to deep contentment, quiet affection, and peace in your personal space. A white dove usually highlights purity of intent, forgiveness, or a fresh start in a close bond. However, if the bird seems hurt or utters a soft mournful call, your dream may be reflecting a quiet sadness or a slight rift with someone you care about. Pay attention to how you felt upon waking. Your current desire for tranquility shapes this gentle symbol.',
    question: 'Where in your life are you ready to offer forgiveness or invite more calm?',
    lenses: {
      psychology:
        'Psychologically, a dove represents your need for peace, safety, and reconciliation. It often appears after a period of stress, conflict, or high anxiety, signaling that your emotional system is seeking rest. Dreaming of a peaceful dove reflects a healthy longing to settle disputes, nurture your relationships, and cultivate inner quiet. When waking life feels chaotic, this dream reminds you of your capacity for tenderness and composure.',
      spiritual:
        'Spiritually, the dove is a timeless messenger of hope, divine grace, and spiritual renewal. It symbolizes a blessing of harmony entering your life and a softening of your heart. Seeing a dove suggests that your spirit is aligning with peace, encouraging you to let go of old grudges and trust the gentle process of healing and growth unfolding within you.',
      dreamBook:
        "White doves flying: bright prospects and true friends. Dove building a nest: a peaceful home. Hearing a dove's sad call: gentle sorrow or quiet disappointment. A wounded dove: hurt feelings in love. A dead dove: temporary separation. A pair of doves: lasting devotion and harmony.",
    },
    related: ['birds', 'butterflies', 'garden', 'wedding'],
  },
];
