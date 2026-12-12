# Between Us — Progress & Handoff Log

## 1. Current Milestone & Status

- **Current Milestone:** Milestone 6 — Production Readiness & Deployment Prep (**READY FOR LIVE DEPLOYMENT**)
- **Done:**
  - **Milestone 1 (UI Foundation):** Next.js 16.5.1 + TypeScript + Tailwind CSS v4, `Cormorant Garamond` + `Plus Jakarta Sans`, `#790B13` / `#FFF0DC` / `#160305` design system, reusable primitives, and mobile `100dvh` / `max-w-md` layout.
  - **Milestone 2 (Room System):** Supabase clients, `0001` & `0002` migrations, HMAC-SHA256 signed `httpOnly` session cookie, rate-limited join, Realtime Presence + Broadcast, and `visibilitychange` reconnect.
  - **Milestone 3 (Truth or Dare):** `0003` migration, `npm run seed:prompts` (`supabase/seed/prompts.json`), warmth curve, server-authoritative turns, partner confirmation, and idempotent `+10` scoring.
  - **Milestone 4 (Know Me + This or That):** `0004` atomic `submit_simultaneous_answer` RPC, strict pre-reveal answer privacy, simultaneous Reveal screen, and ephemeral Broadcast reactions (`😂`, `😳`, `🔥`, `❤️`).
  - **Milestone 5 (Safety + After Dark 18+):** `0005` `purge_expired_rooms()` cleanup RPC, independent 18+ age gate & opt-in, anonymous lower-tier resolution, `data-theme="after-dark"`, Persistent Safety Bar (`Skip`, `Change Level`, `Exit Mode`), and partner-disconnected recovery.
  - **Milestone 6 (Production Readiness):** Added security headers + CSP in `next.config.ts`, updated shareable `metadata` (`"Between Us"` / `"Two phones. One connection. Zero boredom."`) + OpenGraph/Twitter tags in `src/app/layout.tsx`, audited cookies & server-only secrets, updated `.env.example`, and documented Vercel deployment + ordered migrations in `README.md`.
  - **Sync Latency Optimization:**
    - Added `SharedSanitizedRoomState` (`src/lib/supabase/types.ts`), `buildSharedSanitizedState` / `getSharedSanitizedRoomState` (`src/lib/modules/rooms/service.ts`), and `projectSharedStateForPlayer` (`src/lib/modules/rooms/projection.ts`).
    - All mutating `/api/rooms/*` and `/api/game/*` routes now return `{ state, sharedState }`; clients attach `sharedState` to Supabase Realtime `room_updated` broadcasts so receiving devices update directly without an extra `GET /api/rooms/state` round-trip (`GET /api/rooms/state` is kept for initial load and `visibilitychange` reconnects).
    - Parallelized independent Supabase queries (`rooms`, `players`, `rounds`, `questions`, `submissions`, `score_events`) with `Promise.all` across `rooms/service.ts`, `prompts/service.ts`, `truth-or-dare.ts`, `match.ts`, and `after-dark.ts`.
  - **Landing Page Editorial Redesign (`/`):**
    - Upgraded `src/app/page.tsx` and `src/app/globals.css` with a full-viewport (`100dvh`) dark-crimson backlit hero featuring `public/illustration/between-us-hero-couple.svg` (mobile upper-right layered scrim + desktop `max-w-5xl` asymmetric 2-column split), gentle `heroFadeRise` entrance animation (respecting `prefers-reduced-motion`), left-aligned editorial lockup + pill CTA stack, and a 3-card numbered `.card-editorial-glass` preview strip (`01 Truth or Dare`, `02 Know Me`, `03 This or That`).
- **Remaining:**
  - Deploy to Vercel and run two-phone production smoke tests.

## 2. Project Structure & Key Files

- `next.config.ts` — Security headers (`X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Content-Security-Policy`) + Turbopack config.
- `src/app/layout.tsx` — Fonts (`Cormorant_Garamond`, `Plus_Jakarta_Sans`), shareable `metadata`, film grain, ambient crimson backdrop.
- `supabase/migrations/0001_initial_schema.sql` through `0005_after_dark_safety.sql` — Ordered database schema, RPCs, and RLS.
- `scripts/seed-prompts.ts` & `supabase/seed/prompts.json` — Idempotent 96-prompt seed script (`npm run seed:prompts`).
- `src/lib/modules/` — Separated modules: `players/session.ts`, `rooms/{code,rate-limit,cleanup,service,http}.ts`, `prompts/service.ts`, `scoring/service.ts`, `game-engine/{truth-or-dare,match}.ts`, `safety/after-dark.ts`, `realtime/lobby.ts`.
- `src/app/api/` — Server-authoritative Route Handlers for `/api/rooms/*` and `/api/game/*`.
- `src/app/` — Mobile-first screens: `/`, `/create`, `/join`, `/lobby`, `/modes`, `/play`.

## 3. Design & Architecture Decisions Made

- **Packages Installed:** `next@16.5.1`, `react@19.3.1`, `react-dom@19.3.1`, `@supabase/supabase-js@^2.120.0`, `tailwindcss@4.3.3`, `@tailwindcss/turbopack@4.3.3`, `typescript@^5`, `eslint@^10`, `eslint-config-next@16.5.1`.
- **Security Headers:** CSP restricts `connect-src` to `'self'`, `https://*.supabase.co`, and `wss://*.supabase.co`, with `frame-ancestors 'none'` and `X-Frame-Options: DENY`.
- **Session & Secrets Audit:** `between_us_session` cookie uses `httpOnly: true`, `sameSite: "lax"`, `secure: process.env.NODE_ENV === "production"`. `SUPABASE_SERVICE_ROLE_KEY` and `SESSION_SECRET` are server-only and never appear in client components or `NEXT_PUBLIC_*` vars.

## 4. Verification Results

- `npm run lint`: Passed (0 errors, 0 warnings).
- `npx tsc --noEmit`: Passed (0 errors).
- `npm run build`: Passed cleanly (all 6 pages and 13 API routes built).
- **Cookie & Env Audit:** Verified `session.ts` flags, server-only secret usage, `.gitignore` (`.env*` + `!.env.example`), and `.env.example` placeholders.

## 5. Exact Next Step

1. Ensure migrations `0001` through `0005` are applied in your production Supabase SQL Editor and run `npm run seed:prompts`.
2. Deploy to Vercel with the environment variables listed in `README.md`.
3. Run the two-phone smoke test checklist from `docs/06-MILESTONES-AND-TESTING.md`.
