# Dreamer web - instructions for Claude Code

Design source: `../Dreamer-Web-Handoff` (read its `CLAUDE.md` and `docs/` before changing a screen).
Conventions mirror Creogen Studio (`~/Work/creogenstudio`); when something is not spelled out here, do what Creogen does.

## Before you finish any change

`pnpm lint && pnpm typecheck && pnpm test` - all three must pass. For UI changes, open the screen at
390 x 844 and compare it with `../Dreamer-Web-Handoff/screens/<NN>-<Name>.png`.

## Architecture rules (enforced by ESLint)

- `apps/web/src` layers: `shared -> data -> entities -> features -> widgets -> pages -> app`.
  Imports point leftward only. Another slice is imported through its `index.ts` only.
- A feature never imports another feature (same for widgets and pages) - compose them one layer up.
- Data is reached only through `useGateways()` (`src/data/contracts.ts`). A new endpoint means:
  contract -> mock implementation -> http implementation -> query key in `shared/api/query-keys.ts`.
- Rules both web and API need (pricing, access, insights, library content, DTO schemas) go in
  `packages/shared` with a test.
- Every route is in `shared/config/paths.ts`; no path string literals elsewhere.

## Design rules

- Tokens only: colours, type, radii and shadows from `tokens.css` via Tailwind. No hex values or
  arbitrary font sizes in feature code.
- Titles weight 500, never bold. Copy is final English: keep it verbatim, curly apostrophes, plain hyphen "-", never an em dash.
- Glass = `.glass*` classes. Entrances use `<Enter delay>` / `.e`; they are settled after playing
  (`shared/lib/motion.ts`) because a lingering opacity animation stops `backdrop-filter` in Chrome.
- Full-height screens use `Screen` + `Spacer` (capped gaps from the 844 px design, graceful on short phones).
- Every animation must respect `prefers-reduced-motion` (handled globally in `motion.css`; JS-driven motion checks `useReducedMotion`).
- Real `<button>` / `<a>` / `<label>`, `aria-label` on icon-only buttons, visible focus rings.

## React

- The React Compiler lint rules are on: no synchronous `setState` in effects (derive, adjust during
  render, or re-mount with a `key`), no mutation of values captured during render.
- Server state: React Query. Client flow state: `createPersistedStore` (selectors must return primitives or stable references).

## Standing rules

Never push, never deploy without asking, secrets by name only.
