# 03 — ARCHITECTURE & DATA MODEL

## 1. Stack

| Layer | Technology | Responsibility |
|---|---|---|
| Web app | Next.js (App Router) + TypeScript | Pages, routing, UI, server-side application logic |
| Styling | Tailwind CSS | Responsive styling + design tokens (see `05`) |
| Backend | Supabase | Postgres, auth primitives, Realtime |
| Realtime | Supabase Realtime | Room-safe change notifications + presence |
| Hosting | Vercel | Deploy the Next.js app |
| Content | Curated seed data | Versioned prompt bank; no AI dependency |

Do not add other major dependencies (state libs, ORMs, UI kits, animation libs) without asking the user. Install current stable versions and document them in the README.

## 2. High-level architecture

`Player 1 phone ↔ Next.js app ↔ Supabase (Postgres + Realtime) ↔ Next.js app ↔ Player 2 phone`

### The Architecture Rule

> The database/server is the **source of truth**. Realtime events **notify** clients; they do not grant authority. Never trust browser state for turn order, scoring, reveal timing or room membership. Service-role secrets stay server-side.

## 3. Logical responsibilities

- **Client UI:** collects input, shows permitted room state.
- **Server/application layer:** validates membership, processes actions, enforces rules, computes scores.
- **Database:** persists rooms, player sessions, rounds, submissions, score events.
- **Realtime layer:** tells clients "safe room state changed".
- **Content layer:** supplies curated prompts filtered by mode/category/intensity.

## 4. Modules (keep separated: UI / rules / data access / content)

| Module | Responsibility |
|---|---|
| `rooms` | Create, join, validate, expire, close rooms |
| `players` | Membership, nickname, session, presence |
| `game-engine` | Mode rules, turn order, round transitions, completion |
| `prompts` | Select curated prompts |
| `submissions` | Validate and store answers / completion / skip |
| `scoring` | Calculate points, record score events |
| `realtime` | Room-safe subscriptions + reconnect |
| `safety` | Age gate, opt-in, intensity agreement, skip/exit |

### Suggested folder layout (ADDED — adjust only if needed, and tell the user)

```
/app                 routes, layouts (UI only)
/components          reusable UI (Button, Card, Input, Badge, Avatar, Layout…)
/lib/modules/<name>  one folder per module above
/lib/supabase        server + browser clients (service role = server only)
/content             seed prompt files
/supabase            migrations, RLS policies, seed SQL
/docs                spec files (this folder)
```

## 5. Data model

| Table | Suggested fields / purpose |
|---|---|
| `rooms` | id, code, status, host_player_id, selected_mode, current_round, settings, created_at, expires_at |
| `players` | id, room_id, session_id, nickname, avatar_key, ready, connected_at, last_seen_at |
| `rounds` | id, room_id, round_number, mode, prompt_id, status, active_player_id, started_at, revealed_at |
| `submissions` | id, round_id, player_id, answer_payload, submitted_at, status — **restricted before reveal** |
| `questions` | id, mode, prompt_text, answer_type, category, intensity, active |
| `score_events` | id, room_id, round_id, player_id, points, reason, created_at |

### Required additions not in the blueprint (ADDED — needed to implement stated requirements)

- `questions.options` (JSON) — answer options for Know Me / This or That.
- After Dark consent state per player: age-confirmed flag, opt-in flag, chosen tier (e.g. on `players`, or a small `after_dark_consent` table). Needed so each player opts in independently (see `04`).
- `score_events` idempotency: a unique key (e.g. `room_id + round_id + player_id + reason`) to stop duplicate scoring on retries.
- `rooms.settings` JSON holds: `rounds` (5/10/15), `play_style` (same_room / long_distance), `requirePartnerConfirmation`, agreed `after_dark_tier` when applicable.

### Data model rules

- UUIDs internally; a **separate random short code** for room entry.
- Unique constraint on active room codes; **one submission per player per round**.
- Foreign keys + indexes on `room_id`, `round_id`, `player_id`.
- Store the minimum player info for a temporary session.
- Unrevealed answer payloads must never appear in shared room-state responses.
- Use transactions or server-side functions (e.g. Postgres functions/RPC) for transitions and scoring.

### Room code (DEFAULT)

6 characters, uppercase, generated with a cryptographically secure random source from an alphabet without look-alike characters (no `0/O`, `1/I/L`). Display grouped 3+3 (e.g. `A7K 9P2`); store and validate without the space.

### Room expiry (OPEN DECISION with DEFAULT)

DEFAULT: expire after 2 hours of inactivity, configurable via env/config. Cleanup of expired rooms and their data must be implemented and tested (Milestone 5).

### Player sessions (OPEN DECISION)

No accounts in MVP. Propose how a temporary player session is created and recognized (e.g. Supabase anonymous sign-in vs. signed httpOnly cookie holding a session id) at the start of Milestone 2, with a recommendation. Wait for the user's approval.

## 6. Realtime flow

### Example: This or That round

1. Host starts round; server creates round and selects prompt.
2. Both clients receive prompt + options, **no answers**.
3. Player 1 submits; server validates and stores privately.
4. Player 2 submits; server validates and stores privately.
5. After both submissions, server computes match result + score events.
6. Server marks round revealed and exposes both answers.
7. Both clients render the reveal and wait for the manual Next Round.

### Rules

- Clients subscribe only to their own room's channel.
- Realtime messages are **notifications**; on notification the client fetches sanitized state from the server (or reads only RLS-permitted rows).
- **DEFAULT:** clients have **no direct SELECT access** to `submissions` before reveal. Answers become readable only after the round is revealed.
- Presence (connected / disconnected) uses Realtime presence and/or `last_seen_at`.

## 7. Client-visible room state (allow-list)

Expose ONLY: room status, selected mode, player display data (nickname, avatar), ready flags, round number, prompt + options, **submission status** (submitted yes/no, not content), reveal state, public scores, connection indicators.

**Never expose:** unrevealed answer payloads, other players' session ids, service-role data, other rooms' data.

## 8. Server actions (behavior, not final names)

Every action must: authenticate the caller's session → verify active membership in that room → verify it is legal in the current state/turn → write inside a transaction/function → be idempotent on retry.

Actions needed: create room, join room, set ready, set settings (host only), select mode (host only), start match, submit answer / choose truth-dare / complete / skip / confirm completion, advance round (manual), leave room, rematch, change mode, After Dark consent actions (Milestone 5).
