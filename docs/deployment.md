---
title: Deployment and Operator Notes
description: Vercel, Railway, and Neon deployment runbook with production URLs, required settings, smoke checks, constraints, and known limitations.
---

# Deployment and Operator Notes

The MVP deploys the web app to Vercel, the API to Railway, and Postgres to
Neon. This document is a public, non-secret runbook for the current deployment
shape.

## Production URLs

- Web: `https://fiveweave.vercel.app`
- API health: `https://sequence-api-production-8687.up.railway.app/health`
- API origin: `https://sequence-api-production-8687.up.railway.app`
- API WebSocket origin: `wss://sequence-api-production-8687.up.railway.app`

## Switching to the Fiveweave board

The [versioned API path](api-reference.md#api-path-and-board-version) keeps
clients on the wrong board from playing. It does not convert saved positions.
The new API must start with no games from the previous layout, including
lobbies, rematches and finished games. This also resets game-derived records.

**Complete steps 1 and 2 before merging.** Merging this board change to
`main` triggers both Railway and Vercel deployments.

1. Confirm the production service, database branch and recovery window. Stop
   every old API instance so moves, timers and new games cannot race the switch.
   Verify the counts of games and accounts.
2. Retire only the verified old games in a single transaction. Check the
   dependent seats and events and confirm the account counts are unchanged.
   Roll back if the scope is uncertain. This is a one-time operator action.
   Never add it to startup or a recurring migration.
3. Merge and verify both deployments. Check the current and retired
   paths below. If the rollout fails, keep play stopped until the API and stored
   games use the same layout. Never restore old games over new play.

Older screens can hide the 412 update notice. An invite may show “Game not
found” on the web or a connection error on iPhone. Ask players to reload the
website and use a new invite. Invites from the previous board no longer work.
The web deployment does not update installed apps. Until a matching iPhone
build is available, players with older builds can use the website.

## Railway API

Railway project/service:

- Project: `sequence`
- Environment: `production`
- Service: `sequence-api`
- Git source: `tkstang/fiveweave`
- Deploy branch: `main`
- Region: `us-east4-eqdc4a`

Relevant files:

- `packages/api/Dockerfile` pins Node 26.15.0 and installs pnpm 10.34.10 with
  npm because Node 26 does not bundle Corepack.
- `packages/api/drizzle` holds the database migrations.

Railway stores the production settings on the service. Leave the Config File
path empty. When restoring the service, set the Dockerfile path explicitly
and check the deployment details to confirm Railway used it.

- Dockerfile path: `packages/api/Dockerfile` from the repository root
- Pre-deploy command: `pnpm --filter @sequence/api exec drizzle-kit migrate`
- Start command: `pnpm --filter @sequence/api start`
- Health check: `/health` with a 120-second timeout
- Restart on failure with up to 10 retries. Keep sleep disabled and run one
  replica in the region above.

Set these watch patterns on the service so pushes to `main` deploy the API
only when a matching path changes:

```text
packages/api/**
packages/game-logic/**
package.json
pnpm-lock.yaml
pnpm-workspace.yaml
tsconfig.base.json
```

Required Railway environment variables:

- `DATABASE_URL` - Neon direct production connection string, not the pooler and
  not `DATABASE_URL_TEST`
- `BETTER_AUTH_SECRET` - at least 32 characters
- `BETTER_AUTH_URL` - public API origin
- `WEB_ORIGIN` - public web origin
- `AUTH_COOKIE_SAME_SITE=none`
- `AUTH_COOKIE_SECURE=true`
- `TRUST_PROXY=false`
- `NODE_ENV=production`
- `PORT` - usually omitted so Railway can inject it

Optional social auth variables:

- `GITHUB_CLIENT_ID`
- `GITHUB_CLIENT_SECRET`
- `GOOGLE_CLIENT_ID`
- `GOOGLE_CLIENT_SECRET`

Email/password auth works without social provider variables.

See `configuration.md` for the full environment-variable reference (scopes,
defaults, and validation).

## Vercel Web

Vercel project:

- Project: `sequence-online`
- Git source: `tkstang/fiveweave`
- Production branch: `main`
- Root directory: `apps/web`
- Install command: `pnpm install --frozen-lockfile`
- Build command: `pnpm --filter @sequence/web build`
- Production alias: `https://fiveweave.vercel.app`

Required Vercel environment variables:

- `NEXT_PUBLIC_API_URL=https://sequence-api-production-8687.up.railway.app`
- `NEXT_PUBLIC_WS_URL=wss://sequence-api-production-8687.up.railway.app`

The production web project is connected to the GitHub repository. Commits
pushed to `main` create the production deployment; other branches create preview
deployments.

The public `vercel.app` alias needs to be reachable for operator testing.

## Smoke Checks

After deploying, verify:

1. The provider deployment metadata points at `tkstang/fiveweave` on `main` and
   the expected commit SHA.
2. `GET /health` on the API returns `200` and `{"status":"ok"}`.
3. A WebSocket connection can open to the API `/trpc-v2` endpoint, and
   `GET /trpc/health.ping` returns `412` with the update notice.
4. Signup/login sets a session cookie and `health.me` succeeds.
5. Guest invite join sets the guest cookie.
6. Local pass-and-play can create a game and render the board.
7. Two browser contexts can share a remote game and receive move broadcasts.
8. Concede reaches game over in all connected contexts.
9. A 375px viewport shows the board, hand, and player rail without horizontal
   scrolling.
10. A forged-XFF invite preview/join burst cannot bypass the anonymous limiter.

## Production Constraints

The MVP intentionally runs one API instance. These are process-local:

- realtime rooms
- turn timers
- presence state
- anonymous and auth rate-limit buckets

Do not horizontally scale the API without introducing external pub/sub, durable
timer coordination, and distributed rate limiting.

Production currently keeps `TRUST_PROXY=false` because Railway forwarded enough
client-supplied `X-Forwarded-For` to make IP-keyed anonymous invite throttling
forgeable when proxy trust was enabled.

## Known Limitations

- Browsers that block third-party cookies and lack partitioned cookie support
  can return to login after a successful sign-in. To support those browsers,
  serve the web app and API on the same site. See
  [cookie configuration](configuration.md#auth_cookie_same_site-and-auth_cookie_secure).
- Real physical-phone verification has not replaced the automated 375px mobile
  viewport pass.
- Social OAuth is supported in code (presence-gated) but left unconfigured in
  the production deployment.
- Anonymous invite preview/join traffic shares one anonymous limiter bucket.
- Server processing latency is measured with `Server-Timing`; total client
  round-trip can be higher because of edge and network paths.

## Operator Follow-Ups

- Revoke any legacy cloud service keys that are no longer needed.
- Configure social OAuth only when product requirements need it.
- Keep `AUTH_COOKIE_SAME_SITE=none` for the current Vercel-to-Railway
  cross-site deployment.
