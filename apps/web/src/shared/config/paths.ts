/**
 * Every route in one place (docs/04, Routes) - no path literals scattered
 * through the app. Every screen has an address, so it can be linked, reloaded
 * and reached with Back.
 */
export const paths = {
  root: '/',
  welcome: '/welcome',
  onboardingRecord: '/start/record',
  onboardingUnderstand: '/start/understand',
  quizGoal: '/start/goal',
  quizLens: '/start/lens',
  account: (mode: 'signup' | 'signin' = 'signup') =>
    mode === 'signin' ? '/account?mode=signin' : '/account',
  authCallback: '/auth/callback',
  paywall: '/paywall',
  checkoutSuccess: '/checkout/success',
  today: '/today',
  journal: '/journal',
  library: '/library',
  symbol: (id: string) => `/library/${encodeURIComponent(id)}`,
  settings: '/settings',
  record: '/record',
  details: '/record/details',
  analysis: (draftId: string) => `/record/analysis/${encodeURIComponent(draftId)}`,
  dream: (id: string) => `/dreams/${encodeURIComponent(id)}`,
  terms: '/terms',
  privacy: '/privacy',
  devUi: '/dev/ui',
} as const;
