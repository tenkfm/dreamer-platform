import type { ComponentType } from 'react';
import { createBrowserRouter, type RouteObject } from 'react-router-dom';
import { ErrorPage } from '@/pages/not-found';
import { WelcomePage } from '@/pages/welcome';
import { env } from '@/shared/config/env';
import { paths } from '@/shared/config/paths';
import { AppShell } from '../layouts/AppShell';
import { RootLayout, type RouteHandle } from '../layouts/RootLayout';
import { EntryRedirect, RedirectIfSignedIn, RequireAccess, RequireAuth, Splash } from './guards';

/** Code-split page: loaded when first visited, so the landing ships only what it needs. */
function page<M>(
  load: () => Promise<M>,
  pick: (module: M) => ComponentType,
): Pick<RouteObject, 'lazy'> {
  return { lazy: async () => ({ Component: pick(await load()) }) };
}

const sky = (value: RouteHandle['sky'], fade?: number): { handle: RouteHandle } => ({
  handle: { sky: value, fade },
});

/** Full sky with the fade starting higher (Paywall 360/844, the record flow 420/844). */
const PAYWALL_FADE = 360 / 844;
const FLOW_FADE = 420 / 844;

export const routes: RouteObject[] = [
  {
    element: <RootLayout />,
    errorElement: <ErrorPage />,
    hydrateFallbackElement: <Splash />,
    children: [
      { path: paths.root, element: <EntryRedirect /> },

      // ---- Funnel: onboarding and quiz (docs/01) ----
      { path: paths.welcome, element: <WelcomePage />, ...sky('full') },
      {
        path: paths.onboardingRecord,
        ...sky('full'),
        ...page(
          () => import('@/pages/onboarding-record'),
          (m) => m.OnboardingRecordPage,
        ),
      },
      {
        path: paths.onboardingUnderstand,
        ...sky('full'),
        ...page(
          () => import('@/pages/onboarding-understand'),
          (m) => m.OnboardingUnderstandPage,
        ),
      },
      {
        path: paths.quizGoal,
        ...sky('top'),
        ...page(
          () => import('@/pages/quiz-goal'),
          (m) => m.QuizGoalPage,
        ),
      },
      {
        path: paths.quizLens,
        ...sky('top'),
        ...page(
          () => import('@/pages/quiz-lens'),
          (m) => m.QuizLensPage,
        ),
      },
      {
        element: <RedirectIfSignedIn />,
        children: [
          {
            path: '/account',
            ...sky('full'),
            ...page(
              () => import('@/pages/account'),
              (m) => m.AccountPage,
            ),
          },
        ],
      },
      {
        path: paths.authCallback,
        ...sky('full'),
        ...page(
          () => import('@/pages/auth-callback'),
          (m) => m.AuthCallbackPage,
        ),
      },

      // ---- Signed in, subscription not required ----
      {
        element: <RequireAuth />,
        children: [
          {
            path: paths.paywall,
            ...sky('full', PAYWALL_FADE),
            ...page(
              () => import('@/pages/paywall'),
              (m) => m.PaywallPage,
            ),
          },
          {
            path: paths.checkoutSuccess,
            ...sky('full'),
            ...page(
              () => import('@/pages/checkout-success'),
              (m) => m.CheckoutSuccessPage,
            ),
          },
        ],
      },

      // ---- The app: signed in with access ----
      {
        element: <RequireAccess />,
        children: [
          {
            element: <AppShell />,
            ...sky('top'),
            children: [
              {
                path: paths.today,
                ...page(
                  () => import('@/pages/today'),
                  (m) => m.TodayPage,
                ),
              },
              {
                path: paths.journal,
                ...page(
                  () => import('@/pages/journal'),
                  (m) => m.JournalPage,
                ),
              },
              {
                path: paths.library,
                ...page(
                  () => import('@/pages/library'),
                  (m) => m.LibraryPage,
                ),
              },
            ],
          },
          {
            path: '/library/:symbolId',
            ...sky('none'),
            ...page(
              () => import('@/pages/symbol'),
              (m) => m.SymbolPage,
            ),
          },
          {
            path: paths.settings,
            ...sky('top'),
            ...page(
              () => import('@/pages/settings'),
              (m) => m.SettingsPage,
            ),
          },
          {
            path: paths.record,
            ...sky('full', FLOW_FADE),
            ...page(
              () => import('@/pages/record'),
              (m) => m.RecordPage,
            ),
          },
          {
            path: paths.details,
            ...sky('full', FLOW_FADE),
            ...page(
              () => import('@/pages/details'),
              (m) => m.DetailsPage,
            ),
          },
          {
            path: '/record/analysis/:draftId',
            ...sky('full', FLOW_FADE),
            ...page(
              () => import('@/pages/analysis'),
              (m) => m.AnalysisPage,
            ),
          },
          {
            path: '/dreams/:dreamId',
            ...sky('none'),
            ...page(
              () => import('@/pages/interpretation'),
              (m) => m.InterpretationPage,
            ),
          },
        ],
      },

      // ---- Public ----
      {
        path: paths.terms,
        ...sky('top'),
        ...page(
          () => import('@/pages/legal'),
          (m) => m.LegalPage,
        ),
      },
      {
        path: paths.privacy,
        ...sky('top'),
        ...page(
          () => import('@/pages/legal'),
          (m) => m.LegalPage,
        ),
      },
      ...(env.isDev
        ? [
            {
              path: paths.devUi,
              ...sky('top'),
              ...page(
                () => import('@/pages/dev-ui'),
                (m) => m.DevUiPage,
              ),
            },
          ]
        : []),
      {
        path: '*',
        ...sky('full'),
        ...page(
          () => import('@/pages/not-found'),
          (m) => m.NotFoundPage,
        ),
      },
    ],
  },
];

export function createAppRouter() {
  return createBrowserRouter(routes);
}
