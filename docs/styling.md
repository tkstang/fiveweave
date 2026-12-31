---
title: Styling (StyleX)
description: 'How the web app styles UI with StyleX: shared design tokens, light and dark themes, the build pipeline, tests, and styling conventions.'
---

# Styling (StyleX)

The web app (`apps/web`) styles its UI with [StyleX](https://stylexjs.com) —
typed, co-located, atomic styles compiled at build time. There is no Tailwind and
no global utility-class system; every component declares its styles with
`stylex.create` and applies them with `stylex.props`.

## Tokens and themes

Design values come from
[`@sequence/design-tokens`](../packages/design-tokens/README.md), not
hard-coded literals. The package exports the shared `palette`, `space`,
`radius`, `shadow`, `fontFamily`, `fontSize`, `fontWeight`, `lineHeight`, and
`zIndex` values consumed by both clients.

The web StyleX files are generated from that package:

- [`apps/web/src/styles/tokens.stylex.ts`](../apps/web/src/styles/tokens.stylex.ts)
  — generated `defineVars` groups for color, spacing, radius, shadow,
  typography, line height, and z-index.
- [`apps/web/src/styles/themes.stylex.ts`](../apps/web/src/styles/themes.stylex.ts)
  — generated `lightTheme` / `darkTheme` as `createTheme(color, …)` overrides.

When adding a token, edit `packages/design-tokens/src/*` first, then regenerate
the web StyleX files:

```bash
pnpm --filter @sequence/design-tokens generate:web-stylex
```

Prefer an existing token over a new literal.

## Dark mode

Theming is layered:

- `defineVars` carries a `@media (prefers-color-scheme: dark)` default, so the
  app respects the OS preference out of the box.
- A manual override is applied by
  [`components/theme/theme-provider.tsx`](../apps/web/src/components/theme/theme-provider.tsx),
  which holds the mode (`light` / `dark` / `system`), persists it to
  `localStorage` (`sequence-theme`), and re-syncs across tabs (and the `/dev`
  playground's preview iframes) via the `storage` event. `useTheme()` returns a
  safe fallback when no provider is present, so components stay usable in tests.
- `components/theme/theme-toggle.tsx` is the segmented control (built on a
  `<fieldset>`).

## Clubhouse look

Both clients share one look: felt green, ivory and warm gold, with serif
headings. Light mode is ivory paper with green actions. Dark mode is deep felt
with gold actions.

- **Felt panels** carry the main invitation on the landing page and dashboard,
  the background of the sign-in pages, and the whole table during a game. They use `felt` and `feltDark`, which
  are the same in both themes. Put `textOnDark`, `feltMuted` or `gold` text on
  them, and `feltLine` for hairlines.
- **Actions on felt** use the `gold` and `felt` button variants. Use `primary`
  and `secondary` everywhere else, because `accent` changes between themes.
- **Headings** use `fontFamily.display` (Georgia) at regular weight. Body text
  and controls stay in the sans-serif family. Reserve italics for headlines on
  felt panels.
- **`slate` and `slateSoft`** are the header and game-panel greens. The names
  predate this palette.
- **Game panels** use `teamBlue`, `teamGreen` and `teamRed` for team bands
  and badges, `accent` with `accentText` for actions, and `danger` with
  `dangerText` for errors.
- **Board tokens** (`boardFelt`, `boardPaper`, `boardInk`, `boardRed` and
  `boardGold`) are the same in both themes, because the cards stay light.
- **`CardFan`** is decorative and hidden from assistive technology. Never use it
  to show game state.

### The game table

Web and iPhone draw the same table while a game is active or paused. Web keeps
it for the result too. It looks the same in both themes, because it is always
felt.

- **On the board and hand, a bright gold fill or ring means act here.** It marks
  playable spaces and the selected card. The guidance line and the player whose
  turn it is are gold too. The board frame, header and chip rims use thin or
  quieter gold, so they do not look like a move.
- **Team chips** use the same files in `assets/chips/` on web and iPhone in
  both themes. The woven five and rim marks are pressed into the team color.
  Blue has six wide bars, green has four pairs and red has eight narrow bars.
  A gold ring inside the rim marks a completed line. Use `TeamChip` beside the
  board so the player indicators match the pieces. Board controls announce the
  team and lock state for occupied spaces. The five turns with full cards
  and stays upright with large ranks. The six original 360 × 360 transparent
  PNGs are the source artwork. Replace each color and its `-locked` version
  together, preserving the filenames and alignment.
- **The board stays readable while a card is selected.** Full cards that cannot be
  played fade slightly. Chips and large ranks do not fade.
- **A turn never resizes the board.** Player cards, the guidance line and the
  actions keep their size when the turn, selection or message changes.
- **Controls on the table** need colors made for felt in light mode too. On web,
  use the `felt` badge and the `feltDanger` button there.
- **Other table-only colors**, such as the board frame and playable spaces, sit
  beside the component that uses them. Move one to `@sequence/design-tokens` when
  other surfaces need it.

The palette test in `@sequence/design-tokens` holds text pairs at 4.5:1 or
better in both themes. Add a pair there when you put text on a new surface.

## Build pipeline

StyleX compiles at build time through Babel + PostCSS:

- [`apps/web/babel.config.js`](../apps/web/babel.config.js) — `next/babel` plus
  `@stylexjs/babel-plugin`. It must be a **CommonJS `.js`** file: Next's Babel
  loader rejects `.cjs`/`.mjs` config, which is why `apps/web/package.json` does
  **not** set `"type": "module"`.
- [`apps/web/postcss.config.mjs`](../apps/web/postcss.config.mjs) —
  `@stylexjs/postcss-plugin` replaces the `@stylex;` directive in
  [`globals.css`](../apps/web/src/app/globals.css) with the generated atomic CSS
  (under CSS layers, so the base reset is overridden deterministically).

### Turbopack `rootDir` gotcha

Next.js 16 runs on Turbopack, which virtualizes `__dirname` to `/ROOT/*`. That
breaks StyleX's module resolution unless the StyleX `rootDir` is reconstructed
from the real `process.cwd()` (the Babel config walks up to the repo root). This
is the single most load-bearing piece of the setup — keep `rootDir` derived from
`process.cwd()`, not `__dirname`.

Replacing the Babel pipeline with the SWC-based `@stylexswc` compiler (which would
let `apps/web` restore `"type": "module"` and drop the `rootDir` workaround) is a
scoped spike, tracked as backlog `BL-260622-spike-stylex-swc-plugin`.

## Card artwork

`scripts/generate-cards.mjs` draws the Clubhouse Classic deck: 52 faces and two
backs, with no fonts or outside artwork. It writes the same SVG files to
`apps/web/public/cards/` and `apps/mobile/src/assets/cards/`. To change a card,
edit the script and run:

```bash
node scripts/generate-cards.mjs
```

The jacks differ on purpose. Clubs and diamonds show two eyes, because those
jacks are wild. Hearts and spades show one eye, because those jacks remove a
chip. Large ranks and suits on the board are text styled by each app, not part
of these files.

A web test runs the script with `--check` and fails when a card in either folder
no longer matches it.

## Tests

StyleX's runtime helpers throw on uncompiled `defineVars` under jsdom, so the web
Vitest config aliases `@stylexjs/stylex` to a no-op stub
([`src/test/stylex-mock.ts`](../apps/web/src/test/stylex-mock.ts)) via
[`vitest.config.ts`](../apps/web/vitest.config.ts). Component tests therefore
render without real styles — styling is verified visually in the
[`/dev` playground](development.md#dev-ui-playground), not asserted in unit tests.

## Conventions

- Style with `stylex.create` + `stylex.props`; no inline style objects for static
  styling and no utility-class system.
- Pull values from the token groups; add new values in
  `@sequence/design-tokens` and regenerate web StyleX files.
- Use semantic accent tokens (e.g. `color.highlight`) rather than raw hex.
- Keep explicit `.ts`/`.tsx` extensions on imports, including the token/theme
  files (the `@/styles/*.stylex.ts` alias works; bare extensionless or other
  unconfigured `@` aliases do not — see the root [`AGENTS.md`](../AGENTS.md) and
  `bl-3fcf`).

## See also

- [`development.md`](development.md#dev-ui-playground) — the `/dev` playground used
  to review components and themes.
- [`architecture.md`](architecture.md#ui-state-shape) — the web boundary and the
  `GameSnapshotView` shape the components render from.
