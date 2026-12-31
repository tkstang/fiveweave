# @sequence/mobile

Expo SDK 57 iOS client for Fiveweave. Inherits the root `AGENTS.md`;
this file adds the mobile-specific command loop, simulator tooling, and
testID conventions.

## Commands

- `pnpm --filter @sequence/mobile start` - Expo dev server.
- `pnpm --filter @sequence/mobile ios` - local iOS dev build.
- `pnpm --filter @sequence/mobile test` - Jest via `jest-expo`.
- `pnpm --filter @sequence/mobile typecheck` - TypeScript.
- `pnpm --filter @sequence/mobile lint` - oxlint for mobile source/config.
- `pnpm --filter @sequence/mobile format` - oxfmt for mobile source/config.
- `pnpm format:check` - repo format gate, including mobile docs/config.

For local API-backed screens, start `pnpm --filter @sequence/api dev` first.
That command needs `packages/api/.env`; when it is absent, the home screen can
show a `health.ping` fetch error and the mobile tooling loop is still valid.

## Agent Loop

Run this loop as build -> launch -> screenshot -> drive by testID -> logs.

1. Build or reuse the dev client:
   - `pnpm --filter @sequence/mobile ios`
   - Generated `ios/`, `android/`, `.expo/`, and `expo-env.d.ts` are ignored
     build artifacts and must stay untracked.
2. Start Metro:
   - `EXPO_UNSTABLE_MCP_SERVER=1 pnpm --filter @sequence/mobile exec expo start --dev-client --host lan --port 8081`
3. Launch the installed dev build:
   - Preferred: use the Expo CLI prompt or QR/deep link.
   - Fallback when Expo CLI's Simulator activation path fails:
     `xcrun simctl launch --terminate-running-process booted com.tkstang.sequenceonline --initialUrl 'exp+sequence-online://expo-development-client/?url=http%3A%2F%2F<lan-ip>%3A8081%3FdisableOnboarding%3D1&disableOnboarding=1'`
   - Fallback for a deep link into an already-running app:
     `xcrun simctl openurl booted 'exp+sequence-online://expo-development-client/?url=http%3A%2F%2F<lan-ip>%3A8081%3FdisableOnboarding%3D1&disableOnboarding=1'`
   - Prefer `launch --initialUrl` over `openurl` for startup; `openurl` can
     surface the iOS confirmation prompt with the installed app’s display name.
   - Replace `<lan-ip>` with the LAN URL printed by Expo when Metro starts.
4. See the app:
   - Expo MCP local tool: `automation_take_screenshot`.
   - Argent tool: `screenshot`.
   - Fallback: `xcrun simctl io booted screenshot /tmp/mobile.png`.
5. Drive the app:
   - Expo MCP local tool: `automation_tap` with `testID` whenever available.
   - Expo MCP local tool: `automation_find_view` to inspect a named testID.
   - Argent tools: `describe`, `native-describe-screen`, `await-ui-element`,
     `gesture-tap`, and gesture tools for flows that need native inspection.
   - Fallback: Orca computer-use only when MCP tools are unavailable or a flow
     has no stable selector yet.
6. Inspect runtime behavior:
   - Expo MCP local tool: `collect_app_logs`.
   - Expo MCP local tool: `open_devtools` for React Native DevTools.
   - Expo MCP local tool: `expo_router_sitemap` for route inventory.
   - Argent tools: `debugger-status`, `debugger-log-registry`,
     `debugger-component-tree`, and profiler tools for performance work.

## MCP Tooling

Project MCP config lives at `../../.mcp.json`.

- Remote Expo MCP: `expo` uses HTTP transport at `https://mcp.expo.dev/mcp`.
  OAuth is per-user and optional before Phase 12; do not block simulator work on
  it.
- Local Expo MCP: `expo-mcp` is pinned to `0.3.1` (npm `next`) for Zod 4 support.
  Version `0.2.4` requires Zod 3. Start the dev tool against the running Metro
  server when the host does not auto-wire local tools:
  `pnpm --filter @sequence/mobile exec expo-mcp --dev-server-url http://127.0.0.1:8081 --root . --platform ios --app-id com.tkstang.sequenceonline`.
  Omit `--collect-logs` for long-lived MCP server mode; that flag is a
  one-shot log collector that prints logs and exits.
  When scripting the local stdio server directly, use newline-delimited
  JSON-RPC messages.
- Argent: `.mcp.json` starts `npx -y @swmansion/argent mcp`. Argent needs an
  installed dev build for native screen inspection and profiling; use
  `npx -y @swmansion/argent tools` to list the current tool surface. Browser or
  Expo Go sessions are not enough for the native/profiler loop. For native
  devtools-backed inspection, boot through `boot-device` and start the app with
  `launch-app` / `restart-app`; `native-describe-screen` can return
  `restart_required` when the app was launched outside Argent.

## testID Convention

Use `screen.element[.qualifier]`.

- Build IDs with `testId()` from `src/test/test-ids.ts`.
- Current examples: `home.ping`, `board.cell.1AC`, `hand.card.JH`,
  `lobby.start`.
- Interactive elements that an agent must find should expose a stable `testID`
  and, where applicable, an `accessibilityLabel` / `accessibilityRole`.
- Keep tests outside `src/app`; Expo Router route-local tests can be bundled by
  Metro.

## Guardrails

- Import relative local modules with explicit `.ts` / `.tsx` extensions and use
  `import type` for type-only imports. This is stricter than typical Expo
  examples because the API package runs native `.ts` files directly under
  `verbatimModuleSyntax`.
- Do not import Fastify, database, server runtime code, DOM-only APIs, or React
  web-only code into the mobile runtime.
- Keep Expo MCP, Argent, simulator utilities, and any `/dev` routes
  development-only. They should not be runtime imports or shipped surfaces.
- Measure the offset above the active board once per mounted game view. Board
  height uses the current scroll viewport minus that offset, top padding and
  `BELOW_BOARD` (guidance line, hand and actions). Extra rows push the hand off
  a 390-point iPhone, so keep turn state on the player cards, move feedback in
  the guidance line and short notices in `GameHeader`. The page must still scroll when the
  minimum board does not fit.
- Use `Text` from `src/components/Text.tsx` for scalable labels. On iOS, a
  live Dynamic Type change can clip native text to its previous bounds. The
  wrapper refreshes the label while keeping inputs and controls mounted.
  Fixed board faces use native text with scaling disabled.
- Sign out with `logout()` from `src/auth/logout.ts`, never `signOut()`
  directly. It holds the app on `signing-out` until the request settles and
  SecureStore is confirmed clear. List new root routes in a `Stack.Protected`
  group in `src/app/_layout.tsx`; an unlisted route stays open during logout.
- Redirect to login with the absolute `/login`. Game, join and credits routes
  outlive the signed-in ones, so a relative path can resolve against a game
  (`/game/login`).
- Do not commit generated native folders, Expo local state, local env files, or
  simulator screenshots.

## References

- `README.md` - workspace quick reference.
- `../../docs/development.md` - repo-wide local workflows.
- `../../docs/configuration.md` - environment variables.
- `../../docs/mobile-operator-runbook.md` - operator-only account, signing,
  TestFlight, physical-device, and production-smoke steps.
