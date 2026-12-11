# 06 — MILESTONES, TESTING & RELEASE

## Implementation discipline

- Build and test **one milestone at a time**. Do not start the next until "Done when" passes and the user approves.
- Do not add features while a milestone is incomplete.
- Keep a `README.md` with setup, environment variables (`.env.example`), architecture notes, installed versions.
- **Milestone 1 uses mock data only — do not connect a database.**
- Document known limitations in the README.

## Milestones

| # | Work | Done when |
|---|---|---|
| 1 | **UI foundation:** Next.js + TS + Tailwind setup, design tokens/fonts from `05`, Home, Create, Join, Lobby, Mode selection, Mode rules screens with mock data | Responsive screens navigate using mock data |
| 2 | **Room system:** Supabase setup, create/join, player sessions, presence, ready state | Two devices enter the same room and see each other |
| 3 | **Truth or Dare:** turn ownership, prompts, complete/skip/confirm, score events | Full match playable end-to-end |
| 4 | **Know Me + This or That:** private submissions, reveal sync, scoring, reveal + results screens | Both modes work with two clients |
| 5 | **Safety + polish:** reconnect, expiry/cleanup, RLS, After Dark age gate / opt-in / tier agreement / safety bar | Core security and safety tests pass |
| 6 | **Deployment:** Vercel deploy, production Supabase config, smoke tests | Shareable build works on two separate phones |

Before Milestone 2 starts: agree the **player-session approach** (see `03`). Before Milestone 4 ends: agree the **reveal-timeout rule** (see `02`).

## Milestone 1 acceptance criteria

- Project runs locally with a documented setup command.
- Home shows brand, tagline and the two primary actions.
- Create/Join screens have validation and navigation.
- Lobby shows two player placeholders, room code, and ready states using mock data.
- Three core mode cards present with descriptions.
- After Dark card is separate and marked 18+ / opt-in (UI only; no content, non-functional beyond placeholder navigation).
- Reusable buttons, cards, inputs, badges and layout components exist.
- No horizontal scrolling at narrow mobile widths (320–430px).
- Fonts, colors and component styles match `05` exactly.

## Non-functional requirements

| Area | Requirement |
|---|---|
| Performance | Responsive on typical mobile connections; avoid large assets |
| Reliability | Refresh/reconnect recovers the active room where possible |
| Consistency | Server/database authoritative for turns, submissions, reveal, score |
| Accessibility | Readable contrast, touch-friendly controls, semantic labels, visible focus states, reduced motion |
| Compatibility | Current mobile Chrome/Safari + desktop browsers |
| Maintainability | UI, game rules, data access and prompt content separated |
| Privacy | Minimize personal data; expire abandoned room data |

## Testing checklist

- Create room on one phone and join from another.
- Reject invalid, expired and full room codes; reject a third player.
- Require both players Ready before starting.
- Both devices receive the same prompt and round number.
- First submitted answer stays hidden (verify in network responses).
- Reveal only after both submissions (or the agreed timeout rule).
- Retries do not duplicate points or submissions.
- Test refresh, network loss, reconnect, and a player leaving.
- Test all skip paths; scores never go negative.
- After Dark requires independent opt-in and age gate; lower tier is applied; either player can exit immediately.
- Test room expiry and cleanup.

## Pre-release checklist

- Brand and visual identity consistent across screens.
- Room creation/joining works on separate devices and networks.
- Private answers cannot be read before reveal.
- Scores calculated server-side and protected from client manipulation.
- All modes have clear instructions and skip controls.
- After Dark separately gated, mutually opted into, easy to exit.
- Room expiry and temporary data deletion tested.
- No secrets committed or exposed in browser bundles.
- README covers setup, deployment and database configuration.
- At least two people tested the full flow on real phones.
