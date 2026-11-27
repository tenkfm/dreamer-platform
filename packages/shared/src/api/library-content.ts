import type { Glyph, LibraryCategory } from './enums';
import type { LibraryLenses } from './library';
import { LIBRARY_CONTENT_KB } from './library-content-kb';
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
    synonyms: [
      'teeth',
      'tooth',
      'losing teeth',
      'broken teeth',
      'crumbling teeth',
      'loose tooth',
      'teeth crumbling',
      'teeth breaking',
    ],
    description:
      'One of the most common dreams there is. Teeth are how you bite into the world and how you smile at it, so losing them often shows up when you feel your grip on a situation slipping, or worry about how others see you. The details shift the reading. Teeth crumbling in your hand can point to slow, wearing stress, while a single loose tooth may be one specific worry. Losing them in front of people leans toward embarrassment or a fear of being judged. Spitting them out without pain often comes in a season of change you have not fully named yet. If a dentist visit is coming up, the dream may simply be borrowing that.',
    question: 'Where in your life do you feel less in control than you would like?',
    lenses: {
      psychology:
        'Losing teeth tends to appear in periods of pressure about control or appearance: a new job, a conflict, a moment of being watched or evaluated. Dreams often carry the emotional tone of waking life forward, so a week of feeling exposed or unsure can surface as this very physical image. The anxiety is real, but it is about confidence and self-image, not about your health. Noticing when you feel least in charge during the day can make the dream easier to understand.',
      spiritual:
        'Teeth falling away can mark the end of an old way of holding on. Something you gripped tightly - a role, an image of yourself, a need to look composed - may be ready to be released. Like a child losing milk teeth before stronger ones come through, the dream can point to a passage rather than a loss, making room for a softer, more honest way of meeting the world.',
      dreamBook:
        'Teeth falling out: worry that will pass. One tooth: news from a relative. Several teeth at once: many small tasks pressing together. Teeth crumbling: tiredness that asks for rest. Teeth growing back: recovery after a loss. Painless loss: a change you will be glad of later. Teeth in your hand: a decision you are holding onto. A loose tooth you fix: a problem solved by acting early.',
    },
    related: ['falling', 'naked-in-public', 'hair', 'mirror'],
  },
  {
    slug: 'falling',
    title: 'Falling',
    meaning: 'Losing your footing',
    icon: 'stairs',
    categories: ['popular', 'fear'],
    popularity: 99,
    synonyms: [
      'fall',
      'fell',
      'falling down',
      'dropping',
      'falling from a height',
      'falling off a cliff',
      'tripping',
    ],
    description:
      'Falling tends to come in seasons of change, when the ground you stood on - a job, a relationship, a plan - suddenly feels less solid. It is rarely a warning; more often it is your mind rehearsing the feeling of letting go. Slipping off a cliff or a tall building may point to a goal that feels shaky, while tripping on flat ground can reflect small, everyday stumbles. A fall that jolts you awake is very common and usually harmless. Landing gently suggests you are more resilient than you feel, and falling alongside someone else may show a shared worry. What you were standing on before the fall usually says the most.',
    question: 'What recently changed faster than you expected?',
    lenses: {
      psychology:
        'Falling often reflects a sense that things are moving without your consent - a deadline shifting, support disappearing, a plan coming apart. Your mind replays the feeling of losing your footing so you can practice staying steady while life settles into a new shape. The sudden jerk awake that many people know often happens as the body drifts into sleep. A useful question is where in waking life you feel least supported right now.',
      spiritual:
        'A fall can be a surrender. When you stop holding on, you discover what actually holds you. The dream invites trust in a ground you cannot see yet, and a willingness to let an old structure go without knowing exactly what replaces it. Seen this way, falling is less a failure than a descent into something deeper, where you meet a steadier version of yourself.',
      dreamBook:
        'Falling from a height: a plan will need changing. Falling from a cliff: a risk to weigh carefully. Tripping on the street: a small setback, soon forgotten. Landing softly: help arrives in time. Falling into water: feelings ask for attention. Someone pushing you: watch whose advice you follow. Waking before you land: a worry that never comes true. Falling and getting up: strength you did not know you had.',
    },
    related: ['flying', 'stairs', 'elevator', 'mountain'],
  },
  {
    slug: 'your-ex',
    title: 'Your ex',
    meaning: 'Unfinished feelings',
    icon: 'heart',
    categories: ['popular', 'love', 'people'],
    popularity: 98,
    synonyms: [
      'ex',
      'ex-boyfriend',
      'ex-girlfriend',
      'former partner',
      'ex-husband',
      'ex-wife',
      'old flame',
      'ex partner',
      'first love',
    ],
    description:
      'Dreaming of an ex is usually less about them and more about who you were then. It can point to a feeling that never got closure, or to a pattern from that time that is quietly repeating now. A calm, friendly meeting often signals acceptance, while arguing may show something still unsaid. Getting back together rarely means you want them back; it more often reflects missing a quality of that period, such as freedom or excitement. Seeing an ex with someone new can stir comparison or old insecurity. If you are happy in a relationship now, the dream is usually about your own growth, not doubt. A song or a chance sighting can be enough to bring it on.',
    question: 'What did that time in your life teach you that you still carry?',
    lenses: {
      psychology:
        'An ex often stands for a chapter of yourself rather than the person. Dreams tend to pick up threads from waking life, so a new relationship, an anniversary or a stressful week can bring an old bond back to the surface. The dream may be revisiting an emotion that was never fully felt, or noticing a familiar pattern in your life today. Feeling unsettled afterwards is normal and does not mean you made the wrong choice.',
      spiritual:
        'Old loves return in dreams when something from that bond is ready to be healed or blessed. Every relationship leaves a lesson, and the dream may be offering you a chance to thank it and set it down. Letting the memory be gentle, without needing to reopen the story, frees energy for what is ahead of you and for the people already beside you.',
      dreamBook:
        'Meeting an ex: an old question gets an answer. Arguing with an ex: peace with yourself. Getting back together: a return to an abandoned plan. An ex apologizing: a weight lifted. An ex ignoring you: freedom from an old habit. An ex with a new partner: a chance to move on cleanly. Kissing an ex: warmth returning to your life. An ex in your home: a memory asking to be tidied away.',
    },
    related: ['cheating-partner', 'wedding', 'kiss', 'old-friend'],
  },
  {
    slug: 'being-chased',
    title: 'Being chased',
    meaning: 'Avoiding something',
    icon: 'person',
    categories: ['popular', 'fear', 'people'],
    popularity: 97,
    synonyms: [
      'chase',
      'chased',
      'running away',
      'pursued',
      'hunted',
      'someone chasing me',
      'running from someone',
      'being followed',
    ],
    description:
      'Being chased is the classic image of avoidance. Whatever runs after you is often a conversation, a decision or an emotion you keep stepping away from. Notice how close it gets - it tends to shrink once you turn around. A faceless pursuer may stand for a vague pressure, while someone you know can point to tension in that relationship. Animals often carry instincts or strong feelings. Hiding suggests you are waiting for a moment to pass, and getting away can mean relief is near. Turning to face the chaser is often where the dream changes tone. A demanding week or a looming deadline can be enough to set this dream in motion.',
    question: 'What would happen if you stopped and faced it?',
    lenses: {
      psychology:
        'The chaser is usually something you avoid naming: a feeling, a choice, a conversation, a responsibility. Its speed shows how much energy the avoiding costs you. Chase dreams often rise during busy, stressful stretches, when the mind keeps working on unresolved concerns overnight. Who or what follows you, and where you run, can hint at the area of life involved. Naming the thing in daylight often makes it smaller.',
      spiritual:
        'What pursues you may be a part of yourself asking to be welcomed home - a gift, a grief or a truth you have kept at a distance. Turning to face it is the moment the dream wants to lead you to. Many people find that when they stop running, even in imagination, the pursuer softens or changes shape, and the energy spent fleeing becomes available for living.',
      dreamBook:
        'Being chased: an obstacle you will overcome. Escaping: a worry resolves on its own. Being caught: a problem is smaller than it looks. Chased by an animal: a strong feeling wants release. Chased by a stranger: a new responsibility approaches. Hiding from a pursuer: a delay that buys you time. Turning to face the chaser: courage rewarded. Unable to run: a moment to stop and rest.',
    },
    related: ['darkness', 'wolves', 'ghost', 'stranger', 'cant-move'],
  },
  {
    slug: 'water',
    title: 'Water',
    meaning: 'Emotions rising',
    icon: 'water',
    categories: ['popular', 'places'],
    popularity: 96,
    synonyms: [
      'lake',
      'river',
      'pool',
      'waves',
      'swimming',
      'stream',
      'clear water',
      'dirty water',
    ],
    description:
      'Water mirrors your emotional state. Calm, clear water suggests ease; rising or stormy water often appears when feelings are building up faster than you can name them. Swimming comfortably can show that you are handling your emotions well, while struggling against a current may point to a situation pulling you somewhere you did not choose. Murky water can reflect confusion or something not yet understood. Standing at the edge suggests you are weighing whether to dive into a feeling or a decision. Your own history with water matters: for a keen swimmer it may feel like freedom, and for someone wary of it the same image can carry more tension.',
    question: 'What feeling has been growing quietly in the background?',
    lenses: {
      psychology:
        'The state of the water is often the state of your feelings. Clear and calm means ease; murky or rising water points to emotions building up without a place to go. Dreams tend to borrow strong images from waking life to carry a mood, and water is one of the most flexible. Notice whether you were in it, near it or watching from afar, since that distance can echo how close you let yourself get to a feeling.',
      spiritual:
        'Water is the element of flow and cleansing. It invites you to let feelings move through you rather than hold them still, trusting where the current goes. Many traditions use water for renewal and fresh beginnings, and a dream of it can be a quiet invitation to wash off what no longer belongs to you. Still water asks for reflection; moving water asks for trust.',
      dreamBook:
        'Clear water: good health and calm days. Muddy water: a misunderstanding to clear up. Swimming easily: success in a new venture. Rising water: feelings that need an outlet. Drinking clean water: refreshment after a tiring time. Still water: a peaceful period. Fast-flowing water: events moving quickly in your favor. Water entering a house: emotions spilling into home life. Walking on water: confidence in a tricky matter.',
    },
    related: ['ocean', 'flood', 'drowning', 'storm'],
  },
  {
    slug: 'flying',
    title: 'Flying',
    meaning: 'Freedom and perspective',
    icon: 'bird',
    categories: ['popular'],
    popularity: 95,
    synonyms: [
      'fly',
      'flight',
      'floating',
      'soaring',
      'levitating',
      'gliding',
      'flying dream',
      'lucid flying',
    ],
    description:
      'Flying dreams are often joyful. They come when you rise above a problem, see it from a distance or feel newly free. Struggling to stay up can mean you are not yet sure you are allowed that freedom. Soaring high over cities or landscapes often reflects ambition and a wider view of your life, while hovering just above the ground may show cautious progress. Flying away from someone suggests a need for space; flying with others can point to shared plans. Some people realize they are dreaming once they take off and can steer the flight. If daily life feels heavy or stuck, the dream may be showing you what lightness feels like.',
    question: 'Where do you want more room to breathe?',
    lenses: {
      psychology:
        'Flying usually comes with a new sense of freedom or perspective - after a decision, a success or the end of a heavy stretch. Effortless flight shows confidence; struggling to stay up can show doubt about whether you are allowed to feel this free. Flying is also a common moment for people to notice they are dreaming, which can feel empowering. The dream often mirrors how much room you feel you have to move.',
      spiritual:
        'Flight is the soul rising above ordinary concerns. It reminds you that you can see your life from higher ground, and that lightness is available to you even in busy seasons. From up there, problems look smaller and paths look connected. The dream can be an invitation to carry that wider view into the day, holding your plans firmly and your worries lightly.',
      dreamBook:
        'Flying high: success and good news. Flying low: a steady rise at work. Flying over water: calm after a stressful time. Flying with wings: talents ready to be used. Struggling to take off: patience before a breakthrough. Flying with someone: a partnership that lifts you. Flying at night: a secret hope taking shape. Falling from flight: take one careful step at a time.',
    },
    related: ['birds', 'falling', 'mountain', 'moon'],
  },
  {
    slug: 'snakes',
    title: 'Snakes',
    meaning: 'Hidden fear or healing',
    icon: 'leaf',
    categories: ['popular', 'animals', 'fear'],
    popularity: 94,
    synonyms: [
      'snake',
      'serpent',
      'viper',
      'python',
      'snake bite',
      'cobra',
      'rattlesnake',
      'snake in house',
    ],
    description:
      'Snakes carry two old meanings at once: a threat you have not looked at directly, and transformation - a snake sheds its skin to grow. How the dream felt usually tells you which one is speaking. A snake watching you quietly may point to something you sense but have not named, while a bite often comes when a person or a situation has stung you, or when a truth is hard to ignore. Many snakes can reflect feeling surrounded by small worries. Calmly moving a snake aside suggests growing confidence. If snakes frighten you in waking life, the dream may simply be borrowing that fear to carry another one.',
    question: 'What are you ready to leave behind?',
    lenses: {
      psychology:
        'A snake can be a fear you have not looked at directly, or energy you have been keeping down - anger, desire, ambition. The feeling in the dream, dread or fascination, tells you which. Dreams often pick vivid, instinctive images for emotions that are hard to put into words. Where the snake appears - at home, at work, in bed - can hint at which part of your life the feeling belongs to.',
      spiritual:
        'The snake sheds its skin to grow. It is an ancient sign of renewal and healing, appearing when an old version of you is ready to be left behind. Its coiled shape suggests energy waiting to rise. Rather than something to fear, the dream snake can be a guardian at a threshold, asking you to move slowly, stay aware and trust that change can be gentle.',
      dreamBook:
        'A snake: wisdom comes to you. A bite: a warning to be careful with trust. Killing a snake: victory over a rival. A snake shedding skin: a fresh start. Many snakes: gossip to step away from. A snake in water: feelings to look at calmly. A snake in the house: a family matter to address. A snake moving away: a worry leaving your life.',
    },
    related: ['spiders', 'forest', 'darkness', 'garden'],
  },
  {
    slug: 'pregnancy',
    title: 'Pregnancy',
    meaning: 'Something new growing',
    icon: 'heart',
    categories: ['popular', 'love'],
    popularity: 93,
    synonyms: [
      'pregnant',
      'expecting',
      'giving birth',
      'birth',
      'pregnancy dream',
      'baby bump',
      'labor',
    ],
    description:
      'Pregnancy dreams rarely predict a baby. They tend to appear when an idea, a project or a new side of you is taking shape and needs time and care before it is ready to meet the world. Being pregnant yourself often points to something you are personally developing; seeing someone else pregnant may reflect growth you notice in them or wish for yourself. An easy birth suggests a plan coming together, while a difficult one can mirror worry about whether you are ready. Unexpected pregnancy dreams often appear around big responsibilities. If you are expecting or hoping to be, the dream may simply reflect the hopes and nerves you already carry.',
    question: 'What are you quietly nurturing right now?',
    lenses: {
      psychology:
        'Pregnancy in a dream usually means something is developing inside you: a plan, a skill, a change of direction. It asks for patience while it grows. When pregnancy is part of waking life, as a wish or a worry, dreams naturally rehearse it, and anxious versions are common. Notice the emotion in the dream - excitement, fear, calm - as it often matches how you feel about a new responsibility.',
      spiritual:
        'You are carrying a new beginning. The dream honors the quiet, sacred time before something new is born into your life. Like any season of growth, it asks for rest, nourishment and trust that things are forming even when nothing shows yet. Treat what you are creating with tenderness, and give it the time it needs before showing it to the world.',
      dreamBook:
        'Being pregnant: a fruitful period ahead. Someone else pregnant: good news in the family. Giving birth: a project comes to life. Twins: double rewards for your effort. A man dreaming of pregnancy: a creative idea ready to grow. Hiding a pregnancy: a plan you are not ready to share. An easy birth: things fall into place. Feeling the baby move: a hope stirring.',
    },
    related: ['baby', 'wedding', 'mother', 'child'],
  },
  {
    slug: 'wedding',
    title: 'Wedding',
    meaning: 'Commitment and union',
    icon: 'heart',
    categories: ['love'],
    popularity: 70,
    synonyms: [
      'marriage',
      'getting married',
      'bride',
      'groom',
      'engagement',
      'wedding dress',
      'marrying',
      'wedding day',
    ],
    description:
      "A wedding can mirror a commitment you are making, to a person or to a path. It may also be two parts of you coming together - who you are and who you are becoming. Your own wedding often points to a big decision or a new chapter, while attending someone else's can reflect changes in that relationship or your feelings about partnership. A wedding where things go wrong - a missing ring, a late guest, a partner you cannot see - usually reflects nerves about getting a choice right rather than a bad sign. Marrying a stranger may point to an unfamiliar side of you. With a real wedding coming up, the dream is likely working through the planning.",
    question: 'What are you saying yes to?',
    lenses: {
      psychology:
        'Weddings reflect commitment and integration. The dream may be about a decision you are making - a new job, a move, a relationship step - or about two sides of you learning to live together. Planning, family expectations and the pressure to get a big day right often slip into sleep. Noticing whether the mood was joyful or tense can show how settled you feel about what you are agreeing to.',
      spiritual:
        'A wedding is a sacred union. It can speak of opposites within you finding harmony at last: head and heart, strength and softness, the practical and the dreaming parts of you. Rather than a promise to someone else, the dream may be a vow to yourself, a quiet commitment to live more wholly and to honor what truly matters to you.',
      dreamBook:
        "Your own wedding: a new chapter begins. A friend's wedding: joyful news. An interrupted wedding: a delay that turns out well. A wedding dress: hopes close to coming true. Marrying a stranger: an unexpected opportunity. A wedding in the rain: a blessing in disguise. Forgetting the rings: a detail to double-check. Dancing at a wedding: harmony with the people close to you.",
    },
    related: ['your-ex', 'kiss', 'pregnancy', 'stranger'],
  },
  {
    slug: 'dogs',
    title: 'Dogs',
    meaning: 'Loyalty and trust',
    icon: 'heart',
    categories: ['animals'],
    popularity: 72,
    synonyms: ['dog', 'puppy', 'pet dog', 'dog bite', 'black dog', 'barking dog'],
    description:
      'Dogs usually stand for loyalty, companionship and instinct. A friendly dog can be a sign of support around you; an anxious or lost one may point to a friendship that needs attention. A dog guarding you suggests you feel protected, or would like to. A growling or biting dog can reflect tension with someone close or a loyalty that feels tested. Puppies often point to a new bond or a playful side of you returning. Finding a stray may show a wish to care for someone. If you have or once had a dog, the dream may simply carry love and memory, and seeing a dog who has passed often brings comfort.',
    question: 'Who has been quietly on your side lately?',
    lenses: {
      psychology:
        "Dogs often mirror your relationships and your instincts. A friendly dog shows trust and support; a barking or lost dog may point to a bond that needs attention. Because so many people live with dogs, dreams readily use them to carry feelings about closeness, protection and being needed. The dog's behavior toward you can echo how safe or uneasy you have felt with the people around you lately.",
      spiritual:
        'The dog is a faithful guide and guardian. Its presence says you are accompanied, even on stretches of the road that feel lonely. In many cultures the dog walks beside people at thresholds, and in dreams it may remind you of the steady loyalty you give and receive. Let it ask where you could be a little more faithful to yourself, too.',
      dreamBook:
        'A friendly dog: a loyal friend nearby. A barking dog: gossip to ignore. A lost dog: a friendship worth calling back. A puppy: a new friendship begins. A dog biting: a disagreement soon mended. A dog guarding a door: protection in a hard moment. A black dog: a quiet worry to share. A dog following you: support you have not noticed yet.',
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
    synonyms: ['spider', 'web', 'cobweb', 'tarantula', 'spider web', 'spider bite', 'black widow'],
    description:
      'Spiders weave, wait and build. In dreams they can point to patient creativity, or to feeling caught in a web of obligations that is harder to leave than it was to enter. A spider spinning calmly may reflect a plan coming together slowly, while being trapped in a web suggests feeling stuck in a situation or a relationship. A large or approaching spider often stands for a worry that seems bigger at night than by day. Many small spiders can mirror scattered tasks. Brushing one off may show you are ready to deal with something. If you fear spiders while awake, the dream may simply be using that fear to hold another one.',
    question: 'What feels tangled that you would like to simplify?',
    lenses: {
      psychology:
        'A spider can reflect feeling caught in obligations, or a controlling influence around you - a demanding boss, a family expectation, your own perfectionism. It can also be your own patient, creative side weaving something slowly. Dreams often magnify everyday unease into a vivid image. Noticing where the web was, and whether you were watching or caught, can point to the area of life that feels tangled.',
      spiritual:
        'The spider is the weaver of fate in many old stories. It reminds you that you are spinning your own life thread by thread, and can weave it differently. Its patience suggests that the things that last are made slowly. The dream may invite you to look at your web of habits and connections and keep the strands that truly hold you.',
      dreamBook:
        'A spider spinning: hard work will pay. A spider on you: money coming. A web: a tricky situation that untangles itself. A big spider: a fear that proves smaller than it looks. Killing a spider: an end to a nagging problem. Many spiders: busy days with good results. A spider in a corner: patience brings a reward at home. Caught in a web: a commitment to review.',
    },
    related: ['snakes', 'darkness', 'house-new-rooms', 'old-house'],
  },
  {
    slug: 'stairs',
    title: 'Stairs',
    meaning: 'Progress step by step',
    icon: 'stairs',
    categories: ['places'],
    popularity: 75,
    synonyms: [
      'staircase',
      'stair',
      'steps',
      'stairway',
      'climbing stairs',
      'spiral staircase',
      'going down stairs',
      'endless stairs',
    ],
    description:
      'Stairs describe movement between levels: going up toward a goal, going down into memory and feeling. Endless stairs often come when progress is real but slow and the end is not in sight yet. Climbing easily suggests confidence in where you are heading, while steep or broken steps may point to a path that feels harder than it should. Going down to a basement can mean looking into something older or more private. Spiral stairs suggest returning to a familiar issue from a new angle. Stairs that lead nowhere may reflect effort without clear reward. Your current situation - a promotion, a recovery, a study plan - usually shows what the climb is about.',
    question: 'Which small step would move you forward today?',
    lenses: {
      psychology:
        'Climbing stairs often means effort toward a goal; going down, a turn inward toward memory and feeling. Endless stairs show progress that is real but slow. Dreams tend to turn abstract ideas like advancement or setback into physical movement, so the stairs can be a picture of how your effort feels right now. Whether you climb alone or with others may reflect how supported you feel.',
      spiritual:
        'Stairs connect the levels of your being. Each step is a stage of growth; the dream asks you to honor the climb, not only the top. Going up can feel like reaching for a clearer view, and going down like visiting the roots of who you are. Both directions matter. Rest on a landing when you need to, since growth is rarely a straight line.',
      dreamBook:
        'Going up stairs: promotion and success. Going down: a time of reflection. Missing a step: a small mistake that teaches something. Endless stairs: patience before reward. Broken stairs: a plan that needs repair. Spiral stairs: an old matter returns in a better light. Running up stairs: quick progress. Sitting on the stairs: a pause before a choice. A grand staircase: recognition from others.',
    },
    related: ['elevator', 'old-house', 'falling', 'mountain'],
  },
  {
    slug: 'old-house',
    title: 'An old house',
    meaning: 'Roots and memory',
    icon: 'house',
    categories: ['places'],
    popularity: 66,
    synonyms: [
      'house',
      'childhood home',
      'home',
      'grandmother’s house',
      'family home',
      'old house',
      'abandoned house',
      "parents' house",
    ],
    description:
      'Houses are often the dreamer themselves. An old or childhood house brings back roots, family and the safety - or the rules - you grew up with. New rooms in it can be parts of you still unexplored. Walking through a well-kept old home may reflect feeling grounded, while a dusty, crumbling one can point to habits or memories that need care. Finding it lived in by strangers suggests you have changed more than you realize. Being unable to leave can mirror an old pattern that still holds on. The rooms matter too: kitchens for nourishment, bedrooms for privacy, attics for the past. Your own memories of that home shape what it means to you.',
    question: 'What from your past is asking to be revisited?',
    lenses: {
      psychology:
        'A house often stands for yourself. An old or childhood home brings back your roots and the patterns you learned there - some that still protect you, some you may outgrow. These dreams often surface around family events, moves or birthdays, when the past feels close. How you feel inside the house, at ease or uneasy, can show how you relate to that part of your history today.',
      spiritual:
        'The old house holds the memory of your lineage. Visiting it in a dream can be a way of gathering strength and wisdom from where you come from. Each room is a chapter, and you are free to open windows, clear corners and keep only what still feels like home. The dream invites you to honor your roots without being ruled by them.',
      dreamBook:
        'An old house: news from family. A house in good repair: stable times. A crumbling house: time to let go of an old habit. Your childhood home: comfort in a busy period. A house full of strangers: a change in your circle. Cleaning an old house: a fresh start at home. An attic: memories worth revisiting. Leaving the house: independence well earned. A locked room: a family story still untold.',
    },
    related: ['house-new-rooms', 'mother', 'grandparent', 'doors'],
  },
  {
    slug: 'school',
    title: 'School',
    meaning: 'Being tested',
    icon: 'house',
    categories: ['places'],
    popularity: 64,
    synonyms: [
      'classroom',
      'teacher',
      'old school',
      'high school',
      'college',
      'university',
      'late for class',
      'classmates',
    ],
    description:
      'Years after graduating, school still returns in dreams whenever life feels like an exam: a new role, a performance review, a moment where you feel judged or unprepared. Being lost in the corridors or unable to find a classroom can mirror uncertainty about where you belong. Forgetting homework or missing a class often reflects a fear of falling behind. Being a student again as an adult suggests you are learning something new or revisiting an old lesson. Meeting old classmates may point to comparison or nostalgia, and a pleasant school dream can simply reflect curiosity. Your own school years, happy or hard, color how this dream feels and what it points to.',
    question: 'Where do you feel you have to prove yourself?',
    lenses: {
      psychology:
        "School returns when life feels like a test. It can reflect feeling judged, unprepared or still learning something you think you should already know. Because school is many people's first experience of being evaluated, the mind reaches for it when today's pressures feel similar. Noticing the subject or the teacher in the dream can point to the skill or relationship that is asking for attention.",
      spiritual:
        'Life is the school of the soul. The dream asks what lesson is in front of you now, and whether you can meet it with curiosity instead of fear. Every hallway and classroom can be a reminder that you are still growing, at any age. There are no failing grades here, only lessons that come back until you are ready to understand them.',
      dreamBook:
        'Being back at school: an old lesson becomes useful. A good grade: recognition at work. A strict teacher: advice worth taking. Being late for class: a chance you can still catch. Lost in the corridors: a choice that needs clarity. Forgetting homework: a task to finish soon. Old classmates: a reunion or welcome news. Graduating: the end of a demanding period. Teaching a class: respect for your experience.',
    },
    related: ['exam', 'old-friend', 'stairs', 'being-lost'],
  },
  {
    slug: 'mother',
    title: 'Mother',
    meaning: 'Care and inner support',
    icon: 'person',
    categories: ['people', 'love'],
    popularity: 67,
    synonyms: ['mom', 'mum', 'mama', 'my mother', 'mommy', 'late mother'],
    description:
      'A mother figure in a dream often represents care, protection and the voice you learned to comfort yourself with. Her mood in the dream can show how kindly you treat yourself right now. A warm conversation may point to a need for reassurance, while an argument can reflect tension between your own choices and the expectations you grew up with. Seeing your mother younger, or in an old family home, often brings back early memories. If she has passed away, the dream can feel like a visit and often brings comfort or unfinished words. When the relationship is complicated, the dream may be less about her and more about the care you still need.',
    question: 'How could you look after yourself a little better this week?',
    lenses: {
      psychology:
        'Your mother in a dream often stands for the way you care for yourself. Her mood can show whether your inner voice is currently kind or critical. These dreams commonly appear during transitions - becoming a parent, moving away, caring for someone, or simply a tiring week - when questions of support feel close. Whatever your real relationship with her, the dream reflects your own needs and feelings.',
      spiritual:
        'The mother is the great nurturer. Her presence can mean you are being held and supported, even when you feel you have to manage alone. She can also point to the nurturing energy within you, the part that tends and protects. If she has passed, the dream may bring a gentle sense of connection, a reminder that love keeps its place in you.',
      dreamBook:
        'A smiling mother: happiness at home. Talking with your mother: good advice arrives. A worried mother: a reminder to look after yourself. Hugging your mother: comfort after a hard time. Arguing with your mother: a disagreement soon healed. A mother who has passed: a blessing and peace. Your mother cooking: abundance at home. Searching for your mother: a wish to be cared for.',
    },
    related: ['father', 'child', 'grandparent', 'old-house'],
  },
  {
    slug: 'stranger',
    title: 'A stranger',
    meaning: 'An unknown side of you',
    icon: 'person',
    categories: ['people'],
    popularity: 60,
    synonyms: [
      'unknown person',
      'someone I don’t know',
      'strange man',
      'strange woman',
      'unknown face',
      'mysterious person',
      'stranger in my house',
    ],
    description:
      'A stranger in a dream is often a part of you that you have not met yet: a talent, a need or a feeling waiting for room. The way the stranger behaved matters most. A kind or curious stranger can point to a new quality you are ready to welcome, while a threatening one may stand for something you have pushed away, such as anger, ambition or grief. A stranger at your door suggests change asking to come in; a stranger inside your home hints that this side of you is closer than you think. If you recently met new people or moved somewhere unfamiliar, your mind may also be sorting through those new faces.',
    question: 'What part of you have you not given a voice yet?',
    lenses: {
      psychology:
        'Dream strangers are often built from your own traits, especially ones you have not fully owned yet. How you reacted - with fear, curiosity or warmth - shows how you tend to meet the unfamiliar in yourself and in others. Strangers also appear during transitions, like a new job or a new city, when your mind is adjusting to people and roles it does not know yet. Noticing what the stranger wanted can point to an unmet need.',
      spiritual:
        'In many traditions the stranger is a messenger, someone who arrives from outside the usual circle with something you need to hear. The dream may be introducing you to guidance that comes from an unexpected direction, or to a wiser, braver version of yourself. Rather than asking who the stranger was, you might ask what they brought. Treat the meeting as an invitation to stay open to people and ideas you would normally pass by.',
      dreamBook:
        'A kind stranger: an unexpected helper. A threatening stranger: be careful with new offers. Talking with a stranger: news from far away. A stranger giving you a gift: a pleasant surprise. A stranger following you: an old worry that wants attention. Welcoming a stranger into your home: a new friendship. A stranger who becomes familiar: a hidden talent coming forward. Many strangers in a crowd: a change of surroundings.',
    },
    related: ['being-chased', 'ghost', 'celebrity', 'mirror'],
  },
];

export const LIBRARY_CONTENT: readonly LibraryEntry[] = [
  ...LIBRARY_CONTENT_DEMO,
  ...LIBRARY_CONTENT_MORE,
  ...LIBRARY_CONTENT_KB,
];
