# 01 — PRODUCT REQUIREMENTS

## 1. Overview

**Between Us** is a private, real-time multiplayer game for exactly two partners on separate phones. One player creates a room, shares a short join code, and the other joins. They play question, prediction, choice and challenge modes designed to create laughter, flirtation and connection.

It is **not** a dating platform, public social network, chat app or video-calling app. Core value: a quick, low-friction shared activity for two people who already know each other.

Tone: bold, playful, flirty, grown-up. Overall product is adult-oriented; the explicit mode (After Dark) is strictly 18+ and opt-in.

## 2. Goals

- Start a game in under a minute.
- Keep both players synchronized throughout a match.
- Keep answers private until the agreed reveal moment.
- Offer genuinely different game formats.
- Keep adult/erotic content in a separate, optional 18+ mode.
- Keep v1.0 small enough for a solo developer.

## 3. Audience

- Dating couples (including newer relationships).
- Married couples wanting to break routine.
- Long-distance couples playing from separate locations.

## 4. Experience principles

| Principle | Meaning |
|---|---|
| Private by default | Invite-only rooms; no public matchmaking. |
| Mutual participation | Both players submit/confirm before reveal or transition. |
| Playful, not pressuring | Skip always available, never punished. |
| Easy to understand | Each mode explains its rules before play. |
| Mobile-first | Large tap targets, short copy, responsive. |
| Respectful adult play | Erotic content isolated behind age and consent gates. |

## 5. User journey

1. Player 1 opens Home → taps **Create Room**.
2. Player 1 gets a 6-character code and shares it privately.
3. Player 2 enters the code, picks nickname + avatar.
4. Both appear in the lobby and tap **Ready**.
5. Host selects a mode and round count.
6. Server coordinates prompts, submissions, reveals and scores.
7. At the end both see results and can Rematch, Change Mode, or Leave.

## 6. Room constraints

- Exactly **two** active player slots. A third join attempt is rejected.
- Room code is unique among active rooms. Join attempts are rate-limited.
- Rooms expire after a configurable inactivity period (see `03` for default).
- Refresh/reconnect resumes the active session where possible.
- If a player leaves, the other sees a clear status and a next-step option.

## 7. MVP scope (v1.0 must-haves)

- Create private room + short unique code.
- Join from second phone using the code.
- Two-player sessions with nickname and **preset** avatar.
- Lobby presence + Ready status.
- Host selects mode and round count.
- Realtime sync of prompt, round, submission and reveal.
- Answers hidden until both have submitted.
- Implement Truth or Dare, How Well Do You Know Me?, This or That.
- Server-side scoring and duplicate-action protection.
- Refresh/reconnect, timeout, leave and room-expiry handling.
- Results, rematch and leave-room flows.
- Responsive mobile browser support.
- After Dark (18+) — built **last**, only in Milestone 5, after privacy/sync/skip/age-gate are reliable. It is a safety dependency, not a visual toggle.

## 8. Explicitly OUT of scope

- Mandatory accounts or social login.
- Public matchmaking, profiles, global leaderboards.
- Voice/video calling or chat (free-text messaging between players).
- AI-generated prompts or relationship profiling.
- Photo/audio/video uploads (especially intimate media).
- Payments, subscriptions, ads, monetization.
- Group rooms and permanent answer history.
- Dare Me, Baby mode (Phase 2).
- Emoji reaction bar, QR code (see `00` resolved conflicts).

## 9. Success criteria

| Area | Acceptance target |
|---|---|
| Room creation | Host creates a room and receives a unique join code. |
| Joining | Second player joins from another device. |
| Synchronization | Both devices show the same mode, round and reveal state. |
| Answer privacy | Unrevealed answers are not visible to the other player. |
| Completion | Players can finish a match and rematch. |
| Mobile usability | Core screens work on common mobile browsers. |

## 10. Future enhancements (NOT commitments — do not build)

Dare Me, Baby; Daily Couple Challenge + streaks; unlockable prompt packs; optional voice/photo responses (needs consent, secure storage, retention limits, deletion); installable PWA; optional accounts; more languages and local prompt packs.
