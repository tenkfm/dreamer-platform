import type { LibraryEntry } from './library-content';

/* The library beyond the web demo's sixteen symbols (see library-content.ts). */

export const LIBRARY_CONTENT_MORE: LibraryEntry[] = [
  {
    slug: 'death',
    title: 'Death',
    meaning: 'An ending that makes room',
    icon: 'moon',
    categories: ['popular', 'fear'],
    popularity: 92,
    synonyms: ['dying', 'dead', 'someone dying', 'funeral', 'my death'],
    description:
      'Death in a dream almost never predicts one. It marks an ending - a role, a habit, a chapter - and the space that opens after it. The feeling on waking tells you whether the ending is a relief or a loss.',
    question: 'What in your life is ready to end?',
    lenses: {
      psychology:
        'Dreams of death usually mark a transition: something is ending so something else can begin. Grief or relief in the dream shows how you feel about that change.',
      spiritual:
        'Death is transformation, the oldest symbol of rebirth. An old self is being laid to rest so a truer one can step forward.',
      dreamBook:
        'Your own death: a long and changed life. Someone else’s death: news about them, usually good. A funeral: the end of a worry.',
    },
    related: ['ghost', 'grandparent', 'darkness'],
  },
  {
    slug: 'cheating-partner',
    title: 'A partner cheating',
    meaning: 'Fear of being left out',
    icon: 'heart',
    categories: ['popular', 'love'],
    popularity: 91,
    synonyms: ['cheating', 'infidelity', 'affair', 'betrayal', 'unfaithful'],
    description:
      'Dreams of a partner cheating rarely mean it is happening. They often show insecurity, or a feeling that something - work, a friend, a screen - is taking the attention you need.',
    question: 'What would help you feel more chosen right now?',
    lenses: {
      psychology:
        'These dreams usually reflect insecurity or a fear of being replaced, not facts. Ask where you feel less seen, and whether you can say so out loud.',
      spiritual:
        'The dream points to trust - in the other person and in your own worth. It invites you to heal old wounds of being left, so they do not shape the present.',
      dreamBook:
        'A partner cheating: a stronger bond after a talk. Being the one who cheats: guilt over a small matter. Forgiving: peace at home.',
    },
    related: ['your-ex', 'wedding', 'kiss'],
  },
  {
    slug: 'naked-in-public',
    title: 'Naked in public',
    meaning: 'Feeling exposed',
    icon: 'person',
    categories: ['popular', 'fear'],
    popularity: 90,
    synonyms: ['naked', 'nude', 'no clothes', 'undressed', 'exposed'],
    description:
      'Finding yourself without clothes in front of others is a dream about exposure: being seen before you are ready, or worrying that people will notice what you prefer to keep private.',
    question: 'Where are you afraid of being seen as you are?',
    lenses: {
      psychology:
        'Nakedness in public shows vulnerability and a fear of judgement. If nobody in the dream notices, your mind may be telling you the fear is bigger than the risk.',
      spiritual:
        'To be naked is to be without masks. The dream can be an invitation to authenticity - to let yourself be seen without armour.',
      dreamBook:
        'Being naked in a crowd: a secret revealed harmlessly. Nobody noticing: an unfounded worry. Covering up quickly: a narrow escape.',
    },
    related: ['teeth-falling-out', 'exam', 'mirror'],
  },
  {
    slug: 'exam',
    title: 'An exam',
    meaning: 'Fear of not being ready',
    icon: 'eye',
    categories: ['popular', 'fear'],
    popularity: 89,
    synonyms: ['test', 'exam', 'late for an exam', 'failing a test', 'unprepared'],
    description:
      'Sitting an exam you never studied for is one of the most familiar anxiety dreams. It appears when you feel measured - by others or yourself - and worry that you have not prepared enough.',
    question: 'Who are you really trying to prove something to?',
    lenses: {
      psychology:
        'Exam dreams show the pressure of being evaluated. They often come to people who are well prepared, as a rehearsal of the fear rather than a sign of real failure.',
      spiritual:
        'Every test is an invitation to grow. The dream asks you to meet the lesson in front of you without demanding perfection from yourself.',
      dreamBook:
        'Passing an exam: success in business. Failing: a delay that brings a better chance. Being late: worry that turns out unfounded.',
    },
    related: ['school', 'naked-in-public', 'missing-a-flight'],
  },
  {
    slug: 'being-lost',
    title: 'Being lost',
    meaning: 'Searching for direction',
    icon: 'eye',
    categories: ['popular', 'fear', 'places'],
    popularity: 88,
    synonyms: ['lost', 'can’t find my way', 'wandering', 'getting lost', 'maze'],
    description:
      'Being lost - in a city, a building, a forest - tends to come when you are unsure which way to go in waking life. The places you wander through often hint at which part of life feels unclear.',
    question: 'What decision are you circling around?',
    lenses: {
      psychology:
        'Being lost reflects uncertainty about direction: a career, a relationship, a next step. The anxiety is a sign you care about finding the right path.',
      spiritual:
        'Sometimes you must lose the map to find the way. The dream invites you to trust inner guidance rather than outside signposts.',
      dreamBook:
        'Being lost in a city: many options, choose calmly. Lost in a forest: a period of reflection. Finding the way: a problem solved soon.',
    },
    related: ['forest', 'being-chased', 'train'],
  },
  {
    slug: 'baby',
    title: 'A baby',
    meaning: 'A fresh start',
    icon: 'heart',
    categories: ['love', 'people'],
    popularity: 80,
    synonyms: ['baby', 'newborn', 'infant', 'holding a baby'],
    description:
      'A baby often represents something new and fragile in your life: a project, a relationship, a softer side of you. How the baby is cared for in the dream says a lot about how you are tending it.',
    question: 'What new thing in your life needs gentle care?',
    lenses: {
      psychology:
        'A baby stands for new beginnings and vulnerability. A crying baby can be a need you are not listening to; a calm one, something new that is doing well.',
      spiritual:
        'The baby is pure potential and innocence. It can be your inner child asking for play, warmth and attention.',
      dreamBook:
        'A smiling baby: joy and good luck. A crying baby: a small disappointment. Holding a baby: a new responsibility you will manage well.',
    },
    related: ['pregnancy', 'child', 'mother'],
  },
  {
    slug: 'car-out-of-control',
    title: 'A car out of control',
    meaning: 'Losing the steering wheel',
    icon: 'sparkle',
    categories: ['fear'],
    popularity: 78,
    synonyms: ['car', 'car crash', 'brakes not working', 'driving', 'accident'],
    description:
      'A car you cannot steer or stop is about direction and control. It often appears when life is moving fast and someone else - or old habit - seems to be doing the driving.',
    question: 'Who is steering your life right now?',
    lenses: {
      psychology:
        'The car is how you move through life. Failing brakes or steering point to feeling out of control, or pushed forward faster than you want to go.',
      spiritual:
        'The dream asks you to take back the wheel gently: slow down, choose your direction, and remember you are allowed to stop.',
      dreamBook:
        'Brakes failing: slow down at work. A crash avoided: a problem you will dodge. Someone else driving: advice from a friend.',
    },
    related: ['train', 'missing-a-flight', 'falling'],
  },
  {
    slug: 'fire',
    title: 'Fire',
    meaning: 'Passion or anger',
    icon: 'sparkle',
    categories: ['fear'],
    popularity: 74,
    synonyms: ['burning', 'flames', 'house on fire', 'wildfire'],
    description:
      'Fire carries strong energy: passion, anger, transformation. A warm fire can be desire or creativity; a fire out of control often shows a feeling that has grown bigger than you expected.',
    question: 'What is burning brightly in you right now?',
    lenses: {
      psychology:
        'Fire often represents intense emotion: passion, anger or excitement. A fire you control is energy you use; a fire that spreads is a feeling that needs space.',
      spiritual:
        'Fire purifies and transforms. What burns away in the dream makes room for renewal, like a forest that grows back greener.',
      dreamBook:
        'A warm fire: comfort at home. A burning house: big changes. Putting out a fire: a conflict that ends peacefully.',
    },
    related: ['storm', 'old-house', 'darkness'],
  },
  {
    slug: 'flood',
    title: 'A flood',
    meaning: 'Overwhelmed by feelings',
    icon: 'water',
    categories: ['fear', 'places'],
    popularity: 70,
    synonyms: ['flooding', 'rising water', 'tsunami', 'water rising'],
    description:
      'Floods are water out of its banks - feelings that have outgrown the space you gave them. They often come in stressful weeks, when too much arrives at once.',
    question: 'What feels like too much right now?',
    lenses: {
      psychology:
        'A flood usually mirrors emotional overwhelm. It can help to name each thing that is rising, so the water becomes separate streams you can handle.',
      spiritual:
        'Floods wash the land clean. After the overwhelming time, the ground will be fertile for something new.',
      dreamBook:
        'A flood: a sudden change of plans. Escaping a flood: help comes in time. Clear floodwater: a stressful time with a good end.',
    },
    related: ['water', 'drowning', 'storm'],
  },
  {
    slug: 'ocean',
    title: 'The ocean',
    meaning: 'Depth and the unknown',
    icon: 'water',
    categories: ['places'],
    popularity: 69,
    synonyms: ['sea', 'waves', 'beach', 'ocean waves', 'shore'],
    description:
      'The ocean is vast and deep, like the part of you that you do not see every day. Calm seas feel peaceful; big waves can mean emotions that are strong but not dangerous.',
    question: 'What lies beneath the surface for you?',
    lenses: {
      psychology:
        'The ocean represents the depths of your emotional life and the unconscious. Standing at the shore suggests you are ready to look deeper.',
      spiritual:
        'The sea connects everything. It speaks of belonging to something larger than yourself and of trusting the tides of your life.',
      dreamBook:
        'A calm sea: a peaceful period. Big waves: strong feelings that will settle. Swimming in the sea: freedom in a new place.',
    },
    related: ['water', 'fish', 'moon'],
  },
  {
    slug: 'forest',
    title: 'A forest',
    meaning: 'Growth and mystery',
    icon: 'leaf',
    categories: ['places'],
    popularity: 65,
    synonyms: ['woods', 'trees', 'jungle', 'dark forest'],
    description:
      'A forest is where paths are not marked. It can be a place of growth and quiet, or of getting lost - a picture of the parts of life you are still finding your way through.',
    question: 'Where are you exploring without a map?',
    lenses: {
      psychology:
        'The forest often represents the unconscious - rich, alive and a little unknown. How safe it feels shows how comfortable you are with uncertainty.',
      spiritual:
        'Forests are ancient places of initiation. Walking among the trees is walking into your own deeper wisdom.',
      dreamBook:
        'A green forest: health and growth. A dark forest: a puzzling choice. A clearing in the woods: an answer is near.',
    },
    related: ['being-lost', 'wolves', 'garden'],
  },
  {
    slug: 'mountain',
    title: 'A mountain',
    meaning: 'A goal worth the climb',
    icon: 'stairs',
    categories: ['places'],
    popularity: 58,
    synonyms: ['climbing a mountain', 'hill', 'summit', 'peak', 'cliff'],
    description:
      'Mountains stand for big goals and the effort they take. Climbing often mirrors ambition; looking out from the top, the satisfaction of seeing how far you have come.',
    question: 'What goal are you climbing toward?',
    lenses: {
      psychology:
        'A mountain often represents a challenge or ambition. The ease of the climb shows how you feel about the effort it requires.',
      spiritual:
        'Mountains are sacred places, closer to the sky. Reaching the summit can mean a moment of clarity or spiritual insight.',
      dreamBook:
        'Climbing a mountain: success after work. Standing on top: recognition. Slipping on a slope: be patient with a plan.',
    },
    related: ['stairs', 'flying', 'bridge'],
  },
  {
    slug: 'bridge',
    title: 'A bridge',
    meaning: 'A transition',
    icon: 'stairs',
    categories: ['places'],
    popularity: 52,
    synonyms: ['crossing a bridge', 'broken bridge', 'bridge over water'],
    description:
      'A bridge connects two places - who you were and who you are becoming, or two people. How solid it feels often reflects how confident you are about the change ahead.',
    question: 'What are you in the middle of crossing?',
    lenses: {
      psychology:
        'Bridges represent transitions and decisions. A shaky bridge shows doubt; a strong one shows readiness to move from one stage of life to the next.',
      spiritual:
        'The bridge links worlds. It can mean reconciliation, or a passage between an old life and a new one.',
      dreamBook:
        'Crossing a bridge: a problem solved. A broken bridge: a detour that helps. Standing on a bridge: a choice to make soon.',
    },
    related: ['doors', 'train', 'mountain'],
  },
  {
    slug: 'doors',
    title: 'Doors',
    meaning: 'New possibilities',
    icon: 'house',
    categories: ['places'],
    popularity: 55,
    synonyms: ['door', 'locked door', 'open door', 'doorway'],
    description:
      'Doors are thresholds. An open door invites you forward; a locked one can mean an opportunity that is not ready yet, or a part of yourself you keep closed.',
    question: 'Which door are you hesitating in front of?',
    lenses: {
      psychology:
        'Doors represent opportunities and boundaries. Many doors point to choices; a locked door to something you are not yet ready - or allowed - to explore.',
      spiritual:
        'Every door is an initiation. Stepping through means accepting a new stage of your journey.',
      dreamBook:
        'An open door: a new opportunity. A locked door: patience is needed. Knocking on a door: a request will be answered.',
    },
    related: ['keys', 'house-new-rooms', 'bridge'],
  },
  {
    slug: 'keys',
    title: 'Keys',
    meaning: 'Access and answers',
    icon: 'sparkle',
    categories: ['places'],
    popularity: 44,
    synonyms: ['key', 'lost keys', 'finding a key'],
    description:
      'A key opens what was closed: a solution, a secret, a chance. Losing keys often shows up when you feel locked out of something, or unsure how to get where you want to be.',
    question: 'What answer are you looking for?',
    lenses: {
      psychology:
        'Keys stand for access and control. Finding one suggests you are close to a solution; losing one, feeling shut out or powerless.',
      spiritual:
        'The key is knowledge that unlocks the next step. You may already hold the answer you are looking for.',
      dreamBook:
        'Finding a key: a secret revealed. Losing keys: a small worry. A golden key: an unexpected opportunity.',
    },
    related: ['doors', 'money', 'phone'],
  },
  {
    slug: 'money',
    title: 'Money',
    meaning: 'Worth and security',
    icon: 'sparkle',
    categories: ['places'],
    popularity: 57,
    synonyms: ['cash', 'coins', 'finding money', 'losing money', 'wallet'],
    description:
      'Money in dreams is often about value - what you are worth, what you give and receive - more than about finances. Finding it can be a new confidence; losing it, a fear of not being enough.',
    question: 'Where do you feel undervalued, or rich?',
    lenses: {
      psychology:
        'Money reflects self-worth and security. Losing money can mean feeling drained; finding it, discovering resources you did not know you had.',
      spiritual:
        'Money is energy that flows. The dream asks whether you allow yourself to receive as well as give.',
      dreamBook:
        'Finding money: good luck. Losing money: be careful with spending. Giving money: generosity comes back to you.',
    },
    related: ['keys', 'phone', 'house-new-rooms'],
  },
  {
    slug: 'phone',
    title: 'A phone that won’t work',
    meaning: 'Trouble getting through',
    icon: 'person',
    categories: ['fear'],
    popularity: 50,
    synonyms: ['phone', 'can’t call', 'broken phone', 'calling someone', 'texting'],
    description:
      'A phone that will not dial or a call that never connects is a dream about communication - something you want to say, or someone you feel you cannot reach.',
    question: 'What do you need to say, and to whom?',
    lenses: {
      psychology:
        'Failed calls reflect frustration in communication: feeling unheard, or not finding words for something important.',
      spiritual:
        'The dream calls for connection. It may be time to reach out - to someone else, or to your own inner voice.',
      dreamBook:
        'A call that fails: a message delayed. Receiving a call: news soon. Losing your phone: a break that will do you good.',
    },
    related: ['old-friend', 'keys', 'being-lost'],
  },
  {
    slug: 'hair',
    title: 'Hair',
    meaning: 'Strength and identity',
    icon: 'person',
    categories: ['fear'],
    popularity: 54,
    synonyms: ['hair falling out', 'haircut', 'losing hair', 'long hair'],
    description:
      'Hair is tied to how we present ourselves. Cutting it can mark a fresh start; losing it can show worry about strength, age or appeal.',
    question: 'How would you like to be seen?',
    lenses: {
      psychology:
        'Hair represents identity and self-image. A new haircut often means change; losing hair, concern about losing power or attractiveness.',
      spiritual:
        'Hair holds strength in many traditions. Its state in the dream can show how connected you feel to your own vitality.',
      dreamBook:
        'A haircut: a new beginning. Long, beautiful hair: health and success. Losing hair: a worry that passes.',
    },
    related: ['teeth-falling-out', 'mirror', 'naked-in-public'],
  },
  {
    slug: 'cats',
    title: 'Cats',
    meaning: 'Independence and intuition',
    icon: 'eye',
    categories: ['animals'],
    popularity: 62,
    synonyms: ['cat', 'kitten', 'black cat'],
    description:
      'Cats walk their own way. In dreams they often point to independence, intuition or a feminine, mysterious side - or to someone around you who keeps their distance.',
    question: 'Where could you trust your instincts more?',
    lenses: {
      psychology:
        'Cats reflect independence and intuition. A friendly cat suggests you are comfortable with those qualities; an aggressive one, conflict with them.',
      spiritual:
        'Cats are guardians of the unseen. Their presence can mean heightened intuition and a time to listen to subtle signs.',
      dreamBook:
        'A purring cat: comfort at home. A black cat: unexpected luck. A scratching cat: a sharp word from a friend.',
    },
    related: ['dogs', 'moon', 'birds'],
  },
  {
    slug: 'horses',
    title: 'Horses',
    meaning: 'Power and drive',
    icon: 'leaf',
    categories: ['animals'],
    popularity: 46,
    synonyms: ['horse', 'riding a horse', 'wild horse', 'stallion'],
    description:
      'Horses carry energy, freedom and drive. Riding one well suggests you are working with your strength; a runaway horse can mean ambition or emotion pulling you along.',
    question: 'What is carrying you forward right now?',
    lenses: {
      psychology:
        'Horses symbolise vitality and motivation. Riding with ease reflects harmony between will and instinct; a wild horse, energy looking for direction.',
      spiritual:
        'The horse is a companion on the journey of the soul, bringing freedom, courage and the strength to go further.',
      dreamBook:
        'Riding a horse: fast progress. A white horse: good news. A horse running away: an opportunity to catch quickly.',
    },
    related: ['dogs', 'birds', 'mountain'],
  },
  {
    slug: 'birds',
    title: 'Birds',
    meaning: 'Messages and freedom',
    icon: 'bird',
    categories: ['animals'],
    popularity: 59,
    synonyms: ['bird', 'owl', 'crow', 'eagle', 'birds flying'],
    description:
      'Birds bring lightness, freedom and news. Their song can be joy; a caged bird can show a part of you that wants more room to fly.',
    question: 'What message have you been waiting for?',
    lenses: {
      psychology:
        'Birds often stand for aspirations and freedom of thought. A caged bird can mirror feeling restricted; a flock, belonging and shared direction.',
      spiritual:
        'Birds are messengers between sky and earth. Their appearance can mean guidance is on its way.',
      dreamBook:
        'Singing birds: happy news. An owl: wisdom from an elder. A bird in a cage: a limit you can lift.',
    },
    related: ['flying', 'butterflies', 'cats'],
  },
  {
    slug: 'fish',
    title: 'Fish',
    meaning: 'Hidden feelings',
    icon: 'water',
    categories: ['animals'],
    popularity: 40,
    synonyms: ['fishing', 'goldfish', 'catching fish'],
    description:
      'Fish swim below the surface, like feelings and ideas not yet spoken. Catching one can be an insight rising into view; many fish, abundance.',
    question: 'What idea is swimming just below the surface?',
    lenses: {
      psychology:
        'Fish represent insights from the unconscious. Catching a fish is a thought or feeling becoming clear enough to name.',
      spiritual:
        'Fish are ancient symbols of faith and abundance, a reminder that there is more available to you than you think.',
      dreamBook:
        'Catching a fish: a gain. Many fish: prosperity. A fish slipping away: an idea worth writing down.',
    },
    related: ['ocean', 'water', 'birds'],
  },
  {
    slug: 'wolves',
    title: 'Wolves',
    meaning: 'Instinct and belonging',
    icon: 'moon',
    categories: ['animals', 'fear'],
    popularity: 48,
    synonyms: ['wolf', 'wolf pack', 'howling'],
    description:
      'Wolves are wild and loyal to their pack. A threatening wolf can be a fear or a person you do not trust; a calm one, your own instincts and need for belonging.',
    question: 'Where do you feel you belong?',
    lenses: {
      psychology:
        'The wolf represents instinct and wildness. Fear of it may mirror fear of your own untamed side; walking with it, trusting your instincts.',
      spiritual:
        'The wolf is a teacher of loyalty and intuition, showing you the way home to your pack and your true nature.',
      dreamBook:
        'A howling wolf: news from far away. A wolf pack: strong friendships. A wolf at the door: be careful with a new acquaintance.',
    },
    related: ['dogs', 'forest', 'being-chased'],
  },
  {
    slug: 'bears',
    title: 'Bears',
    meaning: 'Strength and rest',
    icon: 'leaf',
    categories: ['animals'],
    popularity: 38,
    synonyms: ['bear', 'teddy bear', 'grizzly'],
    description:
      'Bears are powerful and protective, and they know when to rest. A bear can show your own strength, a protective figure, or a need to withdraw and recover.',
    question: 'Where do you need more strength, or more rest?',
    lenses: {
      psychology:
        'A bear can be a protective parent figure or your own power. A threatening bear may reflect a force in your life that feels too big.',
      spiritual:
        'The bear hibernates and returns. It teaches the wisdom of retreat, rest and coming back renewed.',
      dreamBook:
        'A calm bear: a strong ally. An angry bear: a rival who backs down. A bear cub: a gentle new beginning.',
    },
    related: ['wolves', 'forest', 'father'],
  },
  {
    slug: 'butterflies',
    title: 'Butterflies',
    meaning: 'Transformation',
    icon: 'sparkle',
    categories: ['animals'],
    popularity: 42,
    synonyms: ['butterfly', 'moth', 'caterpillar'],
    description:
      'A butterfly is change made visible. Seeing one often comes when you have been through something hard and are starting to feel lighter.',
    question: 'How have you changed this year?',
    lenses: {
      psychology:
        'Butterflies mirror personal transformation and lightness after a difficult time. They can show that change is already happening.',
      spiritual:
        'The butterfly is the soul transformed. It speaks of rebirth, grace and trusting the stage you are in.',
      dreamBook:
        'A butterfly: joyful news. Many butterflies: a happy celebration. Catching a butterfly: a fleeting chance to take.',
    },
    related: ['birds', 'garden', 'death'],
  },
  {
    slug: 'father',
    title: 'Father',
    meaning: 'Guidance and structure',
    icon: 'person',
    categories: ['people'],
    popularity: 56,
    synonyms: ['dad', 'daddy', 'my father'],
    description:
      'A father figure often stands for authority, structure and the way you set goals. His mood in the dream can show how you feel about your own inner rules and ambitions.',
    question: 'Whose approval are you still looking for?',
    lenses: {
      psychology:
        'Your father in a dream often represents authority and your inner sense of direction. The relationship in the dream mirrors how you relate to your own ambitions.',
      spiritual:
        'The father can be a figure of protection and guidance, reminding you that you are supported as you build your life.',
      dreamBook:
        'A smiling father: support in a plan. Arguing with your father: a decision you will make on your own. A strong father: stability ahead.',
    },
    related: ['mother', 'grandparent', 'child'],
  },
  {
    slug: 'child',
    title: 'A child',
    meaning: 'The inner child',
    icon: 'person',
    categories: ['people'],
    popularity: 53,
    synonyms: ['children', 'kid', 'little girl', 'little boy', 'myself as a child'],
    description:
      'A child in a dream is often your younger self: playful, curious, sometimes hurt. It can be asking for play, for protection or for something you once loved and put aside.',
    question: 'What did you love doing as a child?',
    lenses: {
      psychology:
        'Children in dreams often represent the inner child - spontaneity, vulnerability, unmet needs. A child in distress may be a part of you asking for care.',
      spiritual:
        'The child is innocence and wonder. The dream invites you to see your life with fresh eyes again.',
      dreamBook:
        'Playing children: happy days. A lost child: an old dream to find again. A laughing child: good news at home.',
    },
    related: ['baby', 'mother', 'school'],
  },
  {
    slug: 'old-friend',
    title: 'An old friend',
    meaning: 'A part of your past',
    icon: 'person',
    categories: ['people'],
    popularity: 49,
    synonyms: ['friend', 'best friend', 'childhood friend', 'friends'],
    description:
      'An old friend usually brings back who you were at that time: your hopes, your humour, a quality you may miss. Sometimes it is simply a nudge to reconnect.',
    question: 'What quality of that friend do you miss in yourself?',
    lenses: {
      psychology:
        'An old friend can represent a trait you associate with them, or a time of life. The dream may ask you to bring that quality back.',
      spiritual:
        'Friends are companions of the soul. Their return in a dream can mean a bond still has something to give.',
      dreamBook:
        'Meeting an old friend: unexpected news. Laughing together: a joyful gathering. An argument: a misunderstanding cleared up.',
    },
    related: ['school', 'phone', 'your-ex'],
  },
  {
    slug: 'celebrity',
    title: 'A celebrity',
    meaning: 'Recognition and admiration',
    icon: 'sparkle',
    categories: ['people', 'love'],
    popularity: 47,
    synonyms: ['famous person', 'star', 'singer', 'actor', 'meeting a celebrity'],
    description:
      'Dreaming of someone famous is usually about a quality they represent - talent, confidence, beauty - and your wish to be seen or to grow in that direction.',
    question: 'What do you admire in them that is growing in you?',
    lenses: {
      psychology:
        'A celebrity often embodies a quality you admire or want recognised in yourself. The dream can be a mirror of ambition or self-worth.',
      spiritual:
        'The famous figure reflects your own light. What you admire in others is often waking up in you.',
      dreamBook:
        'Meeting a celebrity: recognition at work. Befriending a star: a useful new contact. A celebrity ignoring you: be patient with a goal.',
    },
    related: ['stranger', 'kiss', 'wedding'],
  },
  {
    slug: 'kiss',
    title: 'A kiss',
    meaning: 'Closeness and acceptance',
    icon: 'heart',
    categories: ['love'],
    popularity: 63,
    synonyms: ['kissing', 'being kissed', 'kiss a stranger'],
    description:
      'A kiss is closeness. It can reflect a wish for affection, or acceptance of a quality in the person you kiss - even when that person is someone unexpected.',
    question: 'What closeness are you longing for?',
    lenses: {
      psychology:
        'Kissing someone in a dream often means accepting something they represent, not attraction to them. It can also reflect a need for warmth and connection.',
      spiritual: 'A kiss is a meeting of spirits. It can mark harmony, blessing or reconciliation.',
      dreamBook:
        'Kissing a loved one: happiness in love. Kissing a stranger: a new friendship. A kiss on the forehead: protection and respect.',
    },
    related: ['wedding', 'your-ex', 'celebrity'],
  },
  {
    slug: 'hospital',
    title: 'A hospital',
    meaning: 'A need to heal',
    icon: 'house',
    categories: ['places', 'fear'],
    popularity: 45,
    synonyms: ['doctor', 'being ill', 'surgery', 'nurse'],
    description:
      'Hospitals are places of care and repair. They often appear when you are tired, recovering from something, or need to ask for help instead of carrying on alone.',
    question: 'What part of you needs rest and care?',
    lenses: {
      psychology:
        'A hospital suggests a need for healing - emotional or physical rest. It can also show worry about someone close to you.',
      spiritual:
        'The hospital is a place of restoration. The dream supports you in slowing down so healing can happen.',
      dreamBook:
        'Visiting someone in hospital: good health for them. Being a patient: rest will do you good. Leaving hospital: recovery and relief.',
    },
    related: ['death', 'mother', 'cant-move'],
  },
  {
    slug: 'missing-a-flight',
    title: 'Missing a flight',
    meaning: 'Fear of missing out',
    icon: 'bird',
    categories: ['places', 'fear'],
    popularity: 51,
    synonyms: ['airport', 'plane', 'missing a plane', 'late for a flight', 'airplane'],
    description:
      'Rushing to an airport and missing the flight is a dream about timing - the worry that a chance will leave without you, or that you are always a step behind.',
    question: 'What opportunity are you afraid of missing?',
    lenses: {
      psychology:
        'Missing a flight reflects anxiety about opportunities and deadlines. It often appears when life feels overscheduled.',
      spiritual:
        'The dream reminds you that what is truly yours will wait. You are allowed to arrive at your own pace.',
      dreamBook:
        'Missing a plane: a better option appears. Catching it at the last moment: success after stress. A delayed flight: patience rewarded.',
    },
    related: ['train', 'exam', 'car-out-of-control'],
  },
  {
    slug: 'train',
    title: 'A train',
    meaning: 'Life on track',
    icon: 'sparkle',
    categories: ['places'],
    popularity: 43,
    synonyms: ['train station', 'railway', 'missing a train', 'subway'],
    description:
      'Trains follow tracks laid by someone else. They can show a path you are on - chosen or expected - and whether you feel you are moving at the right speed.',
    question: 'Is the track you are on the one you chose?',
    lenses: {
      psychology:
        'A train often represents a life path with a set direction. Missing it shows worry about timing; the wrong train, doubt about the path.',
      spiritual:
        'The journey is as important as the destination. The dream invites you to notice where you are travelling now.',
      dreamBook:
        'Catching a train: a journey soon. Missing it: a delay for the best. A long train: many steps toward a goal.',
    },
    related: ['missing-a-flight', 'bridge', 'being-lost'],
  },
  {
    slug: 'elevator',
    title: 'An elevator',
    meaning: 'Ups and downs',
    icon: 'stairs',
    categories: ['places', 'fear'],
    popularity: 39,
    synonyms: ['lift', 'stuck in an elevator', 'falling elevator'],
    description:
      'Elevators move fast between levels without much control. Rising can be success; dropping or getting stuck, a sense that your position is changing faster than you can steer it.',
    question: 'Where do you feel your position changing?',
    lenses: {
      psychology:
        'An elevator reflects changes in status or mood. Getting stuck mirrors feeling blocked; a sudden drop, fear of losing ground.',
      spiritual:
        'The elevator moves between levels of awareness. The dream asks whether you are rising toward insight or sinking into worry.',
      dreamBook:
        'Going up: promotion. Going down: time to rest. Being stuck: a pause that brings clarity.',
    },
    related: ['stairs', 'falling', 'cant-move'],
  },
  {
    slug: 'mirror',
    title: 'A mirror',
    meaning: 'Seeing yourself',
    icon: 'eye',
    categories: ['places'],
    popularity: 41,
    synonyms: ['reflection', 'broken mirror', 'looking in a mirror'],
    description:
      'A mirror shows how you see yourself. A clear reflection can mean self-acceptance; a distorted or broken one, a self-image that is changing.',
    question: 'How do you see yourself these days?',
    lenses: {
      psychology:
        'Mirrors reflect self-image. A face you do not recognise may show change in identity; a distorted one, self-criticism.',
      spiritual:
        'The mirror invites self-reflection and truth. What you see is a message about how you treat yourself.',
      dreamBook:
        'A clear mirror: honesty rewarded. A broken mirror: an old habit ends. Looking beautiful in a mirror: happiness ahead.',
    },
    related: ['hair', 'naked-in-public', 'stranger'],
  },
  {
    slug: 'storm',
    title: 'A storm',
    meaning: 'Tension breaking',
    icon: 'water',
    categories: ['fear'],
    popularity: 45,
    synonyms: ['thunder', 'lightning', 'hurricane', 'rain storm'],
    description:
      'Storms gather and break. They often come when tension has been building and something needs to be said or released - and after a storm, the air is clearer.',
    question: 'What tension is ready to break?',
    lenses: {
      psychology:
        'A storm mirrors emotional turmoil or conflict. Watching it from shelter suggests you feel able to weather it.',
      spiritual:
        'Storms clear the air. The turbulence in the dream announces the renewal that follows.',
      dreamBook:
        'A storm: a quarrel that clears the air. Lightning: sudden inspiration. The sky clearing: good times ahead.',
    },
    related: ['flood', 'fire', 'darkness'],
  },
  {
    slug: 'moon',
    title: 'The moon',
    meaning: 'Intuition and cycles',
    icon: 'moon',
    categories: ['places'],
    popularity: 37,
    synonyms: ['full moon', 'moonlight', 'night sky'],
    description:
      'The moon waxes and wanes, and lights the dark softly. It often appears around intuition, feelings that come and go in cycles, and the quiet parts of you.',
    question: 'What is your intuition telling you?',
    lenses: {
      psychology:
        'The moon reflects your emotional rhythms and intuition - what you sense rather than think.',
      spiritual:
        'The moon is a guide through the night of the soul, bringing gentle light to what is hidden.',
      dreamBook:
        'A full moon: a wish comes true. A new moon: a fresh start. A cloudy moon: a secret revealed.',
    },
    related: ['darkness', 'ocean', 'cats'],
  },
  {
    slug: 'garden',
    title: 'A garden',
    meaning: 'Care and growth',
    icon: 'leaf',
    categories: ['places'],
    popularity: 36,
    synonyms: ['flowers', 'plants', 'blooming garden'],
    description:
      'A garden grows with care over time. Its state in the dream can mirror how you are tending your life: blooming, overgrown, or waiting for spring.',
    question: 'What are you growing slowly?',
    lenses: {
      psychology:
        'A garden represents your inner life and what you cultivate - relationships, projects, self-care.',
      spiritual: 'The garden is paradise and peace, a place where your soul rests and grows.',
      dreamBook:
        'A blooming garden: happiness and love. An overgrown garden: time to tidy your plans. Planting seeds: a good investment.',
    },
    related: ['forest', 'butterflies', 'old-house'],
  },
  {
    slug: 'darkness',
    title: 'Darkness',
    meaning: 'The unknown',
    icon: 'moon',
    categories: ['fear'],
    popularity: 44,
    synonyms: ['dark', 'night', 'can’t see', 'blackout'],
    description:
      'Darkness is what we cannot yet see. It can be frightening, or restful. It often comes when the way ahead is unclear and you are asked to move by feel.',
    question: 'What would you like to see more clearly?',
    lenses: {
      psychology:
        'Darkness mirrors uncertainty or something you are not ready to look at. Fear in the dark often eases once you name what is there.',
      spiritual:
        'The dark is where seeds germinate. Something is growing in you before it is ready for the light.',
      dreamBook:
        'Walking in the dark: a mystery solved. A light in the dark: help arrives. Fear of darkness: a worry that fades.',
    },
    related: ['moon', 'ghost', 'being-chased'],
  },
  {
    slug: 'ghost',
    title: 'A ghost',
    meaning: 'Something from the past',
    icon: 'moon',
    categories: ['fear', 'people'],
    popularity: 43,
    synonyms: ['ghosts', 'spirit', 'haunted house', 'haunting'],
    description:
      'Ghosts are what the past leaves behind - memories, regrets, unfinished conversations. They often return when something old asks to be acknowledged before it can rest.',
    question: 'What from the past is asking for attention?',
    lenses: {
      psychology:
        'A ghost can be an unresolved memory or feeling that keeps coming back. Acknowledging it often lets it go.',
      spiritual:
        'Ghosts may bring messages from ancestors or remind you to honour those who came before.',
      dreamBook:
        'Seeing a ghost: a long-forgotten matter returns. Talking to a ghost: good advice. A friendly ghost: protection.',
    },
    related: ['darkness', 'death', 'grandparent'],
  },
  {
    slug: 'drowning',
    title: 'Drowning',
    meaning: 'Overwhelmed',
    icon: 'water',
    categories: ['fear'],
    popularity: 52,
    synonyms: ['drown', 'underwater', 'can’t breathe', 'sinking'],
    description:
      'Drowning dreams come when emotions or responsibilities feel like too much to keep your head above. Being rescued, or finding you can breathe, is a hopeful turn.',
    question: 'What would lighten your load right now?',
    lenses: {
      psychology:
        'Drowning mirrors feeling overwhelmed. If you find you can breathe underwater, you may be adapting better than you think.',
      spiritual:
        'To go under and rise is an old image of rebirth. The dream points to the new strength that follows a hard season.',
      dreamBook:
        'Being rescued: help from a friend. Swimming up: overcoming trouble. Breathing underwater: a hidden talent.',
    },
    related: ['water', 'flood', 'cant-move'],
  },
  {
    slug: 'cant-move',
    title: 'Can’t move',
    meaning: 'Feeling stuck',
    icon: 'person',
    categories: ['fear'],
    popularity: 47,
    synonyms: ['paralysis', 'frozen', 'can’t run', 'stuck', 'sleep paralysis'],
    description:
      'Trying to run or scream and being unable to is a common and scary dream. It often mirrors a situation where you feel powerless - and sometimes simply the body’s natural stillness during sleep.',
    question: 'Where do you feel stuck at the moment?',
    lenses: {
      psychology:
        'Being unable to move reflects feeling blocked or powerless in waking life. It can also come from the body’s natural sleep paralysis and is harmless.',
      spiritual:
        'Stillness can be a pause the soul needs. The dream invites patience before the next movement.',
      dreamBook:
        'Being unable to run: a delay in plans. Breaking free: a problem solved. Feeling frozen: rest before a decision.',
    },
    related: ['being-chased', 'darkness', 'drowning'],
  },
  {
    slug: 'grandparent',
    title: 'A grandparent',
    meaning: 'Roots and wisdom',
    icon: 'person',
    categories: ['people', 'love'],
    popularity: 46,
    synonyms: ['grandmother', 'grandfather', 'grandma', 'grandpa', 'late grandmother'],
    description:
      'Grandparents often appear as guides: wise, calm, sometimes long gone. Their visit can feel like comfort, advice or a reminder of where you come from.',
    question: 'What would they tell you now?',
    lenses: {
      psychology:
        'Grandparents represent wisdom, family roots and unconditional care. Dreaming of one who has passed often reflects grief softening into warmth.',
      spiritual:
        'Ancestors watch over you. Their appearance may be a blessing or a sign of protection.',
      dreamBook:
        'A grandparent smiling: good fortune. Talking with them: wise advice. A visit from a late grandparent: protection and peace.',
    },
    related: ['old-house', 'mother', 'ghost'],
  },
  {
    slug: 'house-new-rooms',
    title: 'Finding new rooms',
    meaning: 'Unexplored potential',
    icon: 'house',
    categories: ['places'],
    popularity: 42,
    synonyms: ['hidden room', 'secret room', 'new room', 'discovering rooms'],
    description:
      'Discovering rooms you never knew your house had is a lovely, common dream. It usually appears when you are finding new abilities, interests or space in your life.',
    question: 'What new part of yourself are you discovering?',
    lenses: {
      psychology:
        'New rooms often represent untapped potential - skills or feelings you are just discovering. Their condition shows how you feel about them.',
      spiritual:
        'Hidden rooms are sacred spaces within you, waiting to be explored and filled with light.',
      dreamBook:
        'Finding a new room: an unexpected opportunity. A beautiful room: happiness. A dusty room: an old talent to revive.',
    },
    related: ['old-house', 'doors', 'keys'],
  },
];
