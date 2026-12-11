# 02 — GAME MODES, SCORING & MATCH LIFECYCLE

All rules below are enforced **on the server**. The client only renders sanitized state and sends intent (e.g. "submit choice B").

## 1. Default match configuration

| Setting | Value |
|---|---|
| Players | Exactly 2 |
| Rounds | 5 / 10 / 15 selectable by host, **default 10** |
| Truth or Dare | Alternating turns (one turn = one round) |
| Know Me | Subject/guesser roles alternate each round |
| This or That | Both answer every round |
| After Dark | Both opt in; agree on tier first |
| Skip | Always available, no penalty |
| Rematch | Available on results screen |

## 2. Mode 1 — Truth or Dare

- Turns alternate between players.
- Active player chooses **Truth** or **Dare**.
- Prompt appears on both devices.
- Active player chooses **Complete** or **Skip**.
- Partner confirmation of completion: config flag `requirePartnerConfirmation`, **DEFAULT `true`**.
- Next turn starts only after the current turn resolves.
- Skip is always allowed, no penalty.
- **Scoring:** +10 for a completed challenge; 0 for a skip. Never award points on an unverified claim where confirmation is required.

Turn flow: `ROUND_STARTED → PLAYER_TURN → PROMPT_SELECTED → COMPLETE_OR_SKIP → TURN_RESOLVED → NEXT_TURN`

## 3. Mode 2 — How Well Do You Know Me?

- Each round is about one partner (the **subject**). Roles alternate each round.
- Subject privately selects their own answer.
- Other partner (the **guesser**) privately predicts the subject's answer.
- Server waits for both submissions; answers reveal together.
- Answer type in MVP: **multiple choice, 4 options** (no free text).
- **Scoring:** +10 to the guesser for an exact correct prediction. Subject earns nothing. No penalty for a wrong guess.

## 4. Mode 3 — This or That

- Both see the same two options.
- Each chooses privately; server waits for both; reveal is simultaneous.
- Next round starts after reveal (manual — user taps Next Round).
- **Scoring:** +10 to **each** player when choices match. Mismatch = 0 points, framed as a conversation starter, never a penalty.

## 5. Mode 4 — After Dark (18+) — BUILD ONLY IN MILESTONE 5

A separate adults-only mode for consenting partners. Never mixed into standard modes. Never enabled by default.

| Tier | Content direction |
|---|---|
| 01 Temptation | Flirty questions, attraction, sensual preferences, romantic tension |
| 02 Desire | More intimate adult conversation, fantasies, mutually agreed sensual challenges |
| 03 Unfiltered | More sexually explicit discussion prompts and adult challenges, with boundaries and skip controls |

Rules (full consent model in `04`):
- Each player independently confirms 18+ and opts in. One cannot opt in the other.
- Both choose an intensity; if they differ, **use the lower tier**. UI shows only `Intensity set to: [Agreed Tier]` — never who picked lower.
- Every prompt has Skip. Either player can change level or exit at any time.
- No challenge requires sexual activity, physical contact, disclosure or media sharing.
- Never require intimate photos/videos/recordings or proof of completion.
- **Scoring:** +10 only for a mutually agreed, voluntarily completed challenge. No penalty for refusal, skip or changing intensity. Discussion prompts may be unscored.

## 6. Mode 5 — Dare Me, Baby — PHASE 2, DO NOT BUILD

## 7. Scoring rules (all modes)

- Server calculates and writes **all** points. Clients can never award points.
- Store a **score event** per award: player, round, points, reason.
- Prevent duplicate scoring when a client retries (idempotency — see `03`).
- Never deduct points for skip, mismatch, refusal or leaving a mode.
- Tie language is friendly. Never frame the result as a relationship test.
- Suggested `reason` values (ADDED): `truth_dare_completed`, `know_me_correct`, `this_or_that_match`, `after_dark_completed`.

## 8. Prompt bank (curated seed data)

- Versioned seed files in the repo (e.g. JSON/SQL seed). **No AI generation in MVP.**
- Fields per prompt: `id, mode, prompt_text, answer_type, category, intensity, active` plus `options` (ADDED, JSON array — needed for Know Me and This or That).
- `answer_type` values (ADDED): `choice_2` (This or That), `choice_4` (Know Me), `truth_dare` (Truth or Dare turn prompts, each tagged truth or dare via `category`), `discussion` / `challenge` (After Dark).
- Standard modes: agent writes a **small placeholder seed** (about 10–15 prompts per mode) so the modes are playable. Tone: playful, flirty, PG-13. The user may replace them later.
- After Dark: in Milestone 5 the agent may add **at most 3 clearly labeled placeholder prompts per tier** (e.g. text starts with `[PLACEHOLDER]`) solely to test gating/flows. The **user authors/approves all real After Dark content.**
- Prompt review exclusions (apply to everything): no coercion, threats, blackmail, non-consensual scenarios, exploitation, minors, intoxication-based pressure, unsafe instructions, or requests to share intimate media. Prompts must be voluntary, clearly worded, easy to decline.
- Avoid repeating a prompt within the same match.

## 9. Match state machine

Room/match flow:

`WAITING_FOR_PLAYERS → LOBBY_READY → MODE_SELECTED → ROUND_STARTED → WAITING_FOR_SUBMISSIONS → REVEAL → NEXT_ROUND → MATCH_COMPLETE`

- Both players must be Ready before mode selection.
- Reveal happens only after **both** submissions, or an explicit timeout rule (OPEN DECISION: timeout length and behavior — propose options in Milestone 4; default is no auto-reveal timeout, only leave/disconnect handling).
- `NEXT_ROUND` is always manual (never auto-advances on a timer).
- After the final round → `MATCH_COMPLETE`.

## 10. End-of-match summary

- Show both nicknames, final scores, rounds played.
- Mode-specific highlights only (e.g. "Matches synced: 7/10"). No intimate personal analytics.
- Actions: **Rematch**, **Change Mode**, **Leave Room**.
- Do not retain intimate answers permanently by default.
