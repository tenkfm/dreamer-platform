# Dreamer - web

Mobile-first web app of **Dreamer**: tell a dream by voice right after waking up, get a personal
interpretation in your chosen lens, the key symbols behind it and an image of the dream.
Built from the design handoff in `../Dreamer-Web-Handoff` (14 screens + the account step).

Phase 1 is complete: every screen, state and animation runs in the browser on a mock backend.
The API (`apps/api`, phase 2) plugs in behind the same gateway interfaces.

## Quick start

```bash
pnpm install
pnpm dev            # http://localhost:5183 (mock data source)
```

Walk the funnel from a fresh visitor: Welcome -> onboarding -> quiz -> account -> paywall -> Today.
On the "Check your inbox" step, **Open the link (demo)** stands in for the email.

Dev switches (mock mode, in the URL):

| URL                 | Effect                                                                       |
| ------------------- | ---------------------------------------------------------------------------- |
| `/?mock=subscribed` | Signed in with a yearly trial - straight into the app                        |
| `/?mock=reset`      | Fresh, signed-out visitor                                                    |
| `/dev/ui`           | Design-system preview: tokens, type scale, every component (dev builds only) |

## Scripts

| Command          | What                                                                   |
| ---------------- | ---------------------------------------------------------------------- |
| `pnpm dev`       | Vite dev server for the web app                                        |
| `pnpm build`     | Typecheck + production build (`apps/web/dist`)                         |
| `pnpm lint`      | ESLint, including the architecture rules below                         |
| `pnpm typecheck` | `tsc --noEmit` in every package                                        |
| `pnpm test`      | Vitest in every package                                                |
| `pnpm format`    | Prettier                                                               |
| `pnpm infra:up`  | Postgres + PgBouncer + Redis for the API (ports 57432 / 57433 / 57379) |

## Configuration

`apps/web` reads only public `VITE_*` values - see `.env.example`.

| Variable             | Default                        |                                                      |
| -------------------- | ------------------------------ | ---------------------------------------------------- |
| `VITE_DATA_SOURCE`   | `mock`                         | `mock` = in-browser backend, `http` = the NestJS API |
| `VITE_API_URL`       | `http://localhost:3100`        | API base URL (http mode)                             |
| `VITE_PAYWALL_MODE`  | `soft` on mock, `hard` on http | `soft`: the paywall's close button opens the app     |
| `VITE_SUPPORT_EMAIL` | `support@dreamer.app`          | "Contact support"                                    |

## Monorepo

```
apps/web/            React 19 + Vite 7 + Tailwind 3 + React Router 7 + TanStack Query 5
packages/shared/     zod schemas + rules both sides share: enums, DTOs, plans, access,
                     insights (week strip, morning insight, month summary), symbol library
docker-compose.yml   local infrastructure for the API (phase 2)
```

## Architecture of `apps/web/src`

Feature-sliced. Layers import **only leftward**, and slices of another layer only through their
public `index.ts` - both enforced by ESLint (`no-restricted-imports`, see `eslint.config.mjs`).

```
shared -> data -> entities -> features -> widgets -> pages -> app
```

| Layer       | Holds                                               | Examples                                                                                                                                                        |
| ----------- | --------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `shared/`   | Design system, hooks, config, no business knowledge | `ui/` (GlassCard, Orb, RadioCards, BottomSheet...), `lib/` (useSpeech, useRecorder, format), `config/paths.ts`, `api/query-keys.ts`                             |
| `data/`     | Gateway interfaces and their two implementations    | `contracts.ts`, `mock/` (seeded, persisted to localStorage), `http/` (zod-validated)                                                                            |
| `entities/` | Business objects: queries + small UI                | `dream`, `symbol`, `user`, `session`, `subscription`, `insight`, `lens`, `emotion`                                                                              |
| `features/` | One user action each                                | `auth`, `billing`, `record`, `dream-details`, `analysis`, `read-aloud`, `lens-switch`, `dream-notes`, `dream-share`, `library-search`, `settings`, `onboarding` |
| `widgets/`  | Compositions used by pages                          | `app-tab-bar`, `onboarding-slide`, `quiz-frame`, `lens-cards`, `week-card`, `insight-card`, `month-summary`, `dream-list`, `symbol-grid`                        |
| `pages/`    | One per route                                       | `today`, `record`, `interpretation`, ...                                                                                                                        |
| `app/`      | Providers, router, guards, layouts                  | `router/routes.tsx`, `router/rules.ts` (pure, tested)                                                                                                           |

Key decisions:

- **Data only through gateways.** Screens ask for capabilities (`useGateways().dreams`), never a
  transport. `VITE_DATA_SOURCE` picks the adapter once at startup; both must satisfy
  `data/contracts.ts`, so the typecheck fails the moment they drift.
- **Server state in React Query, flow state in tiny persisted stores.** Quiz answers live in
  localStorage until sign-up; the dream being recorded in sessionStorage between Record and Details.
- **Rules live in `packages/shared`.** Insights, access and plan pricing are pure functions used by
  the mock today and by the API tomorrow - one implementation, one test suite.
- **Every screen has a URL** (`shared/config/paths.ts`), code-split per route.
- **One persistent sky.** The root layout renders the sky from the route's `handle`, so it never
  re-mounts between pages; pages cross-fade above it with the View Transitions API.
- **Design tokens only.** Colours, type and shadows come from `shared/styles/tokens.css` through
  Tailwind; feature code has no hex values or arbitrary font sizes.

## Web replacements for native features

| Native         | Web                                                                                          |
| -------------- | -------------------------------------------------------------------------------------------- |
| Speech-to-text | `MediaRecorder` upload + live preview via `SpeechRecognition` where available                |
| Waveform       | `AudioContext` + `AnalyserNode`, 24 bars                                                     |
| Read aloud     | `speechSynthesis`, sentence by sentence (reliable pause/resume on Chrome Android and Safari) |
| StoreKit       | Stripe Checkout + Customer Portal (`BillingGateway`)                                         |
| Share          | Web Share API level 2 with the image file, download otherwise                                |
| Face ID lock   | not on the web (row hidden)                                                                  |

## Testing

- `packages/shared`: insights, pricing, access, library search, schemas.
- `apps/web`: keyboard and focus behaviour of the interactive components (radio cards, segmented,
  toggle, chip, bottom-sheet focus trap), lens cards, route rules and guards, the mock backend end
  to end (a recorded dream lands on top of the journal), formatting.

## Phase 2 (next)

`apps/api` on NestJS 11 + Prisma 6 + BullMQ per `Dreamer-Web-Handoff/docs/04-architecture.md`:
auth (magic link + Google), `/me`, recordings -> R2 -> STT, the `interpret` and `dream-image`
queues, Stripe checkout/portal/webhooks, PostHog behind a consent banner. Then switch
`VITE_DATA_SOURCE=http` - no screen changes needed.
