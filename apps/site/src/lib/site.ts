import { APP_STORE_ID, APP_STORE_URL } from './app-store.mjs';

export { appStoreLink } from './app-store.mjs';

/** Everything the pages say about the product in one place. */
export const site = {
  name: 'Dreamer',
  fullName: 'Dreamer: Dream Meaning & Diary',
  url: 'https://dreamerapp.io',
  description:
    'Dreamer is a dream journal for iPhone. Tell your dream out loud in 10 seconds after you wake up and get a personal interpretation, the symbols behind it and an image of your dream.',
  /** App Store listing - live once the app is released. */
  appStoreUrl: APP_STORE_URL,
  appStoreId: APP_STORE_ID,
  supportEmail: 'support@dreamerapp.io',
  company: 'BrainCode Sp. z o.o.',
  ogImage: '/images/og.jpg',
} as const;
