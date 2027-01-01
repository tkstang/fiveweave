# `@sequence/mobile`

Expo SDK 57 iOS client for Fiveweave. The app consumes the existing
server-authoritative tRPC API, shares redacted game-view state with the web
client, and uses shared design tokens for light/dark theming. Game rules,
persistence, auth, redaction, timers, and realtime behavior remain owned by
`@sequence/api`.

Use this file as the package quick reference. Repo-wide workflow details live in
[`../../docs/development.md`](../../docs/development.md), environment behavior in
[`../../docs/configuration.md`](../../docs/configuration.md), and operator-only
TestFlight work in
[`../../docs/mobile-operator-runbook.md`](../../docs/mobile-operator-runbook.md).

On the login and signup screens, tap **Next** to move between fields and
**Go** on the password keyboard to submit. Saved guest games appear below
the login form. The dashboard shows your initial beside **Settings**, where
you can check the signed-in name and email. **Full history & head-to-head**
appears below recent results. Your record and head-to-head totals cover online
games. Pass & play results name the winning team. In local setup, tap **Go**
on the opponent name keyboard to start.

If you open an invite directly, **Back** takes you to the dashboard or, as
a guest, to Log in. From an in-app link, **Back** returns to the previous
screen.

Credits is available from Log in and Settings. It says where the card artwork
comes from and links to the SVG files. The cards in `src/assets/cards/` are
generated; see [Card artwork](../../docs/styling.md#card-artwork).

The home screen icon in `src/assets/icon.png` is a 1024 × 1024 RGB export of
`../web/src/app/icon.svg`. Export without transparency or rounded corners.
Changing the icon requires a native rebuild.

In Settings, turn on **Large ranks and suits** to simplify the board.
During a game, tap the gear to switch views, including as a guest. The choice stays on this device. Both views show your hand as
full cards.

During play the header shows the round and one line total per team in the game,
in blue, green, red order. The player cards show whose turn it is, and the line
under the board says what to do next. The active board sizes itself to leave
room for that line, the hand and the actions below it. When more than two players, a
smaller phone or larger text needs more space, scroll down to see the rest.
You can change the iPhone text size during a turn without losing your selected
card. The board keeps its card and chip positions.

In drag mode, select a card, then drag from the raised card or the board to
a space. Let go outside the grid to cancel. The server chooses the matching
card before a wild jack, as on the web.

When a move gives you a choice of lines, tap a row of five cards to highlight
those spaces on the board, then tap **Lock line**. A star marks a wild corner.
The result screen uses the same symbols for the winning lines.

On a shared device, only the host’s opening hand starts visible. If the other
player starts a rematch, they tap **Show hand** first. A covered hand stays
hidden through a pause or reload. After a win, both players see the winning
team and player name. If someone concedes, the result names the winner and
the team that conceded. Only online games show a personal win or loss.
VoiceOver announces the result in place of the final move notice. The five
winning chips fade in one after another unless Reduce Motion is on.

Under **Settings → Account → Delete account**, players can review the
[effects on games and personal data](../../docs/architecture.md#account-deletion)
and confirm deletion without leaving the app.

## Commands

```bash
pnpm --filter @sequence/mobile start
pnpm --filter @sequence/mobile ios
pnpm --filter @sequence/mobile test
pnpm --filter @sequence/mobile typecheck
pnpm --filter @sequence/mobile lint
pnpm --filter @sequence/mobile format
```

`ios` runs a local Expo dev build. Generated native output (`ios/`, `android/`)
and Expo local state (`.expo/`) are intentionally ignored build artifacts.

## Local Simulator Loop

For API-backed screens, start the API in a separate terminal:

```bash
pnpm --filter @sequence/api dev
```

Start Metro with the local Expo MCP server enabled:

```bash
EXPO_UNSTABLE_MCP_SERVER=1 pnpm --filter @sequence/mobile exec expo start --dev-client --host lan --port 8081
```

Build or launch the iOS development client:

```bash
pnpm --filter @sequence/mobile ios
```

The installed dev client uses bundle identifier `com.tkstang.sequenceonline` and
scheme `sequence`. If Expo CLI cannot activate Simulator through macOS
automation, use the `simctl launch --initialUrl` fallback documented in
[`AGENTS.md`](AGENTS.md#agent-loop).

## API Configuration

The mobile app reads `extra.apiUrl` and `extra.wsUrl` from Expo config. Defaults
are local development endpoints:

- `apiUrl`: `http://localhost:3001`
- `wsUrl`: `ws://localhost:3001`

Override them for a dev session with:

```bash
EXPO_PUBLIC_API_URL=https://sequence-api-production-8687.up.railway.app \
EXPO_PUBLIC_WS_URL=wss://sequence-api-production-8687.up.railway.app \
pnpm --filter @sequence/mobile start
```

For local API work, create `packages/api/.env` from the root `.env.example` and
run `pnpm --filter @sequence/api dev` in a separate terminal.

Production config fails closed for insecure URLs: with `NODE_ENV=production`,
`EXPO_PUBLIC_API_URL` must be `https://...` and `EXPO_PUBLIC_WS_URL` must be
`wss://...`.

## Shared Packages

- `@sequence/client-state` - redacted `GameSnapshotView`, stream reducers,
  route-screen selection, fixtures, and rule-violation messages shared with web.
- `@sequence/design-tokens` - shared light/dark palette and dimensions used by
  mobile theme code and generated web StyleX files.
- `@sequence/game-logic` - framework-free board metadata and rule types.

Do not import API server runtime, database code, DOM-only APIs, or Next.js code
into the mobile runtime.

## Testing

Mobile tests use Jest with `jest-expo` and live under
`apps/mobile/src/**/*.test.{ts,tsx}`. Keep tests outside `src/app`; Expo Router
can bundle route-local test files into Metro/export output.

Focused gates:

```bash
pnpm --filter @sequence/mobile test
pnpm --filter @sequence/mobile typecheck
pnpm --filter @sequence/mobile lint
pnpm --filter @sequence/mobile format
```

## Development Notes

- Route files live under `src/app` and are owned by Expo Router.
- Tests must stay outside the route tree, for example under `src/test` or a
  feature-local non-route folder, so Metro does not bundle test-only modules.
- Imports follow the repo convention: explicit `.ts` / `.tsx` extensions for
  relative imports and `import type` for type-only imports.
- Metro consumes `@sequence/game-logic`, `@sequence/client-state`,
  `@sequence/design-tokens`, and the type-only `AppRouter` contract from
  `@sequence/api` without a resolver shim.
- Dev-only routes and Expo/Argent tooling are excluded from release behavior;
  release audits live in the OAT implementation record.
