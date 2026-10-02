/*
  The "Dream tip" cards on Home, one a day in turn. Each one is a sentence or
  two from a site article (dreamerapp.io), and its button opens that article -
  the source and the longer version are one tap away. Keep them in step with
  the articles: a tip says nothing the article does not.
*/

export interface HomeTip {
  /** Stable: the card id is "tip-<id>". */
  id: string;
  title: string;
  text: string;
  /** The article on the site, "/sleep/how-to-remember-dreams". */
  path: string;
}

const RECALL = '/sleep/how-to-remember-dreams';
const RECURRING = '/dream-meaning/recurring-dreams';
const LUCID = '/lucid-dreaming/techniques-for-beginners';

export const HOME_TIPS: readonly HomeTip[] = [
  {
    id: 'stay-still',
    title: 'Don’t move yet',
    text: 'When you wake, keep your eyes closed and stay as you are. Ask: “What was I just dreaming?” The first minute is when most dreams are won or lost.',
    path: RECALL,
  },
  {
    id: 'set-intention',
    title: 'Set the intention',
    text: 'As you fall asleep, tell yourself: “When I wake up, I will remember my dream.” It sounds too simple, but intention shapes what you notice on waking.',
    path: RECALL,
  },
  {
    id: 'one-image',
    title: 'One image is enough',
    text: 'Record the dream before you do anything else, even if all you have is one image or a feeling. You can fill in the story once the essentials are safe.',
    path: RECALL,
  },
  {
    id: 'name-the-feeling',
    title: 'Name the feeling',
    text: 'Describe a dream’s feeling in one word: trapped, exposed, late, ashamed. That word is usually the bridge to your waking life.',
    path: RECURRING,
  },
  {
    id: 'pull-the-thread',
    title: 'Pull the thread',
    text: 'If all you have is a scrap - a color, a face, a sense of dread - ask what came just before and who else was there. Fragments often unroll into whole scenes.',
    path: RECALL,
  },
  {
    id: 'dreamsigns',
    title: 'Spot your dreamsigns',
    text: 'Things that keep showing up in your dreams - your childhood home, a certain friend, a broken phone - are your dreamsigns. Noticing them is the first step to lucid dreaming.',
    path: LUCID,
  },
  {
    id: 'wake-near-a-dream',
    title: 'Wake near a dream',
    text: 'Dream periods grow longer toward morning. On a day off, wake without an alarm: you are more likely to wake right out of a dream.',
    path: RECALL,
  },
  {
    id: 'the-day-before',
    title: 'Look at the day before',
    text: 'When a dream repeats, look at the day or two before it. Most people find a pattern: a type of conversation, a deadline, a person.',
    path: RECURRING,
  },
  {
    id: 'every-morning',
    title: 'Every morning counts',
    text: 'Record every morning, even “nothing remembered”. Keeping a dream log is shown to increase recall, and after two or three weeks patterns start to appear.',
    path: RECALL,
  },
  {
    id: 'reality-check',
    title: 'Try a reality check',
    text: 'A few times a day, read a line of text twice and genuinely ask: “Am I dreaming right now?” In dreams, text tends to change when you look again.',
    path: LUCID,
  },
  {
    id: 'rewrite-the-ending',
    title: 'Rewrite the ending',
    text: 'For a dream that frightens you, write a new version while awake and picture it for a few minutes a day. It is one of the best-supported ways to loosen a nightmare.',
    path: '/dream-meaning/how-to-stop-recurring-dreams',
  },
  {
    id: 'nothing-remembered',
    title: 'Nothing remembered?',
    text: 'You almost certainly dreamed anyway: dreaming happens in both REM and non-REM sleep. Not remembering a dream is not the same as not dreaming.',
    path: '/sleep/why-dont-i-dream',
  },
  {
    id: 'protect-your-sleep',
    title: 'Protect your sleep',
    text: 'Short, broken sleep means fewer long dream periods and a groggier wake-up. A regular schedule and enough time in bed are the foundation of recall.',
    path: RECALL,
  },
];
