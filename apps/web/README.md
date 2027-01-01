# `@sequence/web`

Next.js App Router application for the Fiveweave browser experience.

Next.js uses `src/app/icon.svg` as the browser tab icon. This is the source
drawing for the iPhone icon too.

## Responsibilities

- Public shell, signup, login, dashboard, create, join, game, and history routes
- Better Auth browser client pointed at the API auth surface
- tRPC HTTP queries/mutations and WebSocket subscription client
- Game route state projection from snapshots and tracked events
- Responsive game UI for board, hand, player rail, lobby, handoff, game over,
  and rematch flows
- Vitest component/unit tests and Playwright E2E tests

## Key Routes

| Route             | Purpose                                              |
| ----------------- | ---------------------------------------------------- |
| `/`               | Public entry                                         |
| `/credits`        | Public card credits and source files                 |
| `/signup`         | Email/password signup                                |
| `/login`          | Email/password login                                 |
| `/dashboard`      | Saved and active games                               |
| `/account/delete` | Permanent account deletion from the dashboard        |
| `/create`         | Remote or local pass-and-play game creation          |
| `/join/[code]`    | Invite preview and join                              |
| `/game/[id]`      | Lobby, active game, reconnect, and game-over surface |
| `/history`        | Logged-in aggregate records                          |
| `/ping`           | Lightweight app route check                          |

## Local Development

Start the API first, then run:

```bash
pnpm --filter @sequence/web dev
```

By default the client points at:

- `NEXT_PUBLIC_API_URL=http://localhost:3001`
- `NEXT_PUBLIC_WS_URL=ws://localhost:3001`

Set `apps/web/.env.local` only when overriding those defaults. See
[`../../docs/configuration.md`](../../docs/configuration.md) for the full
variable reference.

## Commands

```bash
pnpm --filter @sequence/web dev
pnpm --filter @sequence/web test
pnpm --filter @sequence/web typecheck
pnpm --filter @sequence/web build
pnpm --filter @sequence/web e2e
```

## Testing

See [`../../docs/testing.md`](../../docs/testing.md) for the full testing strategy
(layers and the test-database workflow).

Vitest covers component and route helper behavior under `apps/web/src`.

Playwright lives in `apps/web/e2e`. It loads the root `.env`, then
`packages/api/.env` as a fallback, requires `DATABASE_URL_TEST`, and starts
API/web servers on `127.0.0.1` with a fixed test auth secret.

## Component Playground (`/dev`)

A dev-only UI playground renders the reusable UI and game components in
isolation across their key visual states — no login, no live tRPC
subscription. It reuses the production StyleX and typography pipeline, so previews
are visually faithful to what ships.

Open it by running the app and visiting [`/dev`](http://localhost:3000/dev):

```bash
pnpm --filter @sequence/web dev   # then open http://localhost:3000/dev
```

The whole `/dev` subtree is gated on `process.env.NODE_ENV !== 'production'`
(see `src/app/dev/layout.tsx`), so it 404s and never ships to users.

How it is wired:

- **Fixtures** — `src/app/game/[id]/components/game-fixtures.ts` exports
  representative `GameSnapshotView` states (lobby, active/your-turn,
  active/not-your-turn, dead-card, sequence-choice, game-over). These are shared
  by the playground and by tests (see `game-fixtures.test.ts`).
- **Sections** — `src/app/dev/_playground/sections.ts` lists the nav entries;
  `stories.tsx` maps each section slug to a renderer that drives the real
  components from the fixtures.

To add a component or state:

1. Add or extend a fixture in `game-fixtures.ts` (and surface it via
   `gameFixtures` if it is a new snapshot state).
2. Add a renderer in `_playground/stories.tsx` and a matching entry in
   `_playground/sections.ts` (the `slug` must match the `STORIES` key).

## Game UI Notes

The game route uses `GameSnapshotView` plus streamed events from
`components/game-state.ts`. Leaf components are prop-driven and should stay
usable from tests or the fixture-driven playground (see above).

The game fills the window with felt. A phone stacks the players, board, guidance,
hand and actions. From 900px wide, the players move to the left of the board and
the actions to its right. A phone on its side puts everything but the board to
its right. The board takes its size from the window height so the hand stays in
view.

Each player appears once: team chip, name, last card and turn. Your own turn
reads **Your turn**. Another player's turn reads **Current turn**, and so does
every pass-and-play turn because both players share the screen. While a move is
on its way the player reads **Playing…**. **Lines** shows one total per team in
the game, in blue, green, red order. In short landscape games with more than
two players, the active seat keeps its gold outline and name while the turn
label remains available to screen readers.

On a shared device, only the host’s opening hand starts visible. If the other
player starts a rematch, they tap **Show hand** first. A covered hand stays
hidden through a pause or reload. During a live handoff the last move names
the board space. When choosing a line, each button shows its rank and suit
or a star for a wild corner. Matching spaces also show their order in the line.

The line under the board says what to do next, such as **Choose a gold space**.
A pause, a save, a handoff or a choice of line takes its place. A
pause explains when online play resumes without guessing who is still offline.
Screen readers also hear each turn, moves in progress and the end of the game.

A successful move temporarily replaces the Fiveweave wordmark with a
dismissible confirmation. A new confirmation replaces the previous one and
disappears after five seconds. Connection warnings take priority in the
same spot. Errors replace the guidance until dismissed. Scroll to read older
errors. A repeated error replaces the earlier copy.

Use **Board settings**, the gear at the top, to switch between full cards (the default)
and large ranks and suits. This browser remembers the choice. Your hand and
other players’ boards stay the same. Full cards use SVGs from `public/cards`
with `object-fit: contain`.
