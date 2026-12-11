# Between Us

*Two phones. One connection. Zero boredom.*

A private, real-time, two-player couples game played on two separate phones in the browser.

## Tech Stack & Installed Versions

- **Next.js:** `16.5.1` (App Router, Turbopack)
- **React:** `19.3.1`
- **TypeScript:** `^5`
- **Tailwind CSS:** `4.3.3` (`@tailwindcss/turbopack`)
- **Supabase JS:** `^2.120.0` (`@supabase/supabase-js`)
- **Fonts:** `Cormorant Garamond` & `Plus Jakarta Sans` via `next/font/google`

## Required Environment Variables

See `.env.example` for the template:

| Variable | Scope | Description |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Public | Your Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public | Your Supabase anon key (used for Realtime channels) |
| `SUPABASE_SERVICE_ROLE_KEY` | **Server-only** | Service role key used by Next.js Route Handlers & seed script |
| `SESSION_SECRET` | **Server-only** | Optional dedicated HMAC-SHA256 secret for `between_us_session` cookies |
| `ROOM_EXPIRY_HOURS` | Server | Room inactivity expiry in hours (default `2`) |

## Supabase SQL Migrations (Run in Order)

Execute the files in `supabase/migrations/` in exact order in your **Supabase SQL Editor**:

1. `supabase/migrations/0001_initial_schema.sql` — Core tables (`rooms`, `players`, `questions`, `rounds`, `submissions`, `score_events`), indexes, RLS enabled, and `service_role` grants.
2. `supabase/migrations/0002_grant_service_role.sql` — Standalone `service_role` grants (if `0001` was run before grants were added).
3. `supabase/migrations/0003_milestone3_schema.sql` — Adds `distance_friendly`, integer `intensity`, and unique `prompt_text` on `public.questions`.
4. `supabase/migrations/0004_simultaneous_rpc.sql` — Adds atomic `submit_simultaneous_answer` Postgres RPC (`SELECT ... FOR UPDATE`).
5. `supabase/migrations/0005_after_dark_safety.sql` — Adds `purge_expired_rooms()` cleanup RPC.

## Local Setup & Run Commands

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Configure environment variables:**
   Copy `.env.example` to `.env` (or `.env.local`) and fill in your Supabase credentials.

3. **Seed the prompt bank:**
   ```bash
   npm run seed:prompts
   ```

4. **Start the development server:**
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000) in your browser.

5. **Run lint, type-check, and production build:**
   ```bash
   npm run lint
   npx tsc --noEmit
   npm run build
   ```

## Deploying to Vercel

1. **Push the repository** to GitHub/GitLab/Bitbucket (confirm `.env` and `.env.local` are not committed).
2. **Create a Supabase production project** (or use your target project) and run migrations `0001` through `0005` in order.
3. **Seed the production prompt bank** by running `npm run seed:prompts` against your production credentials.
4. **Import the repo in Vercel** (Framework Preset: **Next.js**).
5. **Configure Environment Variables in Vercel** (Project Settings → Environment Variables):
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY` (mark as Sensitive / server-only)
   - `SESSION_SECRET` (generate a random 32-byte string)
   - `ROOM_EXPIRY_HOURS=2`
6. **Deploy** and run a two-phone smoke test:
   - Create room on Phone 1 → share link/code → join on Phone 2.
   - Verify Ready sync, Truth or Dare, Know Me (confirm pre-reveal privacy), This or That, After Dark 18+ consent gate + Exit Mode, and Leave Room.

## Security & Architecture Notes

- Security headers (`X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, and `Content-Security-Policy` allowing `https://*.supabase.co` and `wss://*.supabase.co`) are configured in `next.config.ts`.
- Player sessions use an HMAC-SHA256 signed `httpOnly` cookie (`between_us_session`, `sameSite: "lax"`, `secure` in production).
- `next.config.ts` includes `experimental.turbopackPluginRuntimeStrategy: "forceWorkerThreads"` for Turbopack CSS/PostCSS worker compatibility.
