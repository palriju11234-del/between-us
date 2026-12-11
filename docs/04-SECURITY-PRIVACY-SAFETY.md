# 04 — SECURITY, PRIVACY & AFTER DARK SAFEGUARDS

This file overrides every other file on safety, privacy and consent conflicts.

## 1. Room security

- Unpredictable room codes (cryptographically secure random). Rate-limit join attempts.
- Validate every action against the caller's **active room membership**.
- Never trust player IDs, room IDs, points, roles or permissions sent by the browser.
- Use Supabase **Row Level Security (RLS)** on all tables.
- Service-role key lives on the server only. It must never appear in client bundles or the repo.
- A player must never be able to read the other player's unrevealed answer (check network responses, not just the UI).
- Reject: invalid codes, expired rooms, full rooms (a third player), actions from non-members, actions out of turn.
- Expire abandoned rooms and delete temporary data per the retention policy.

## 2. Privacy principles

- No account required in MVP; temporary room sessions only.
- Do not collect legal names, precise location, or contact lists.
- Do not store intimate answers in permanent profiles. No permanent answer history.
- No media uploads in MVP.
- The app must explain, in plain language, what data is stored and when it is deleted.
- Provide **Leave Room** and local session-clearing behavior.
- Store the minimum player information needed for a temporary session.

## 3. After Dark (18+) access and consent model

Built only in Milestone 5, and only after sync, answer privacy, skip controls and age/consent gating are reliable.

1. **Age gate:** each player independently confirms they are 18+.
2. **Independent opt-in:** each player opts in on their own device. One player can never opt in the other.
3. **Intensity agreement:** each picks a tier (Temptation / Desire / Unfiltered). If they differ, the **lower tier** is used. UI shows only `Intensity set to: [Agreed Tier]` — never reveals who chose lower.
4. **Always-visible controls:** `Skip`, `Change Level`, `Exit Mode` reachable in one tap at any time.
5. **No penalty** for refusal, skip, level change or withdrawing consent. Exit copy is neutral (e.g. "Returned to mode selection").
6. **Never require** intimate photos, videos, recordings, or proof of any act. No challenge requires sexual activity, physical contact, disclosure or media sharing.
7. After Dark prompts are kept separate from standard content (separate intensity values / filtering). Standard modes must never serve After Dark prompts.
8. The mode is never enabled by default and never offered to a room until both players have passed steps 1–3.
9. If either player withdraws consent or exits, the mode stops for both immediately.
10. Consent state is enforced **server-side**; UI gating alone is not sufficient.

## 4. Prompt-bank review

Exclude coercion, threats, blackmail, non-consensual scenarios, exploitation, minors, intoxication-based pressure, unsafe instructions, and requests to share intimate media. Prompts must be voluntary, clearly worded and easy to decline.

## 5. RLS expectations (ADDED, to implement in Milestone 5; design earlier migrations to allow it)

- Players can read only rows belonging to their own room.
- `submissions`: no client read before the round is revealed; client writes go through server-side logic, not direct inserts.
- `score_events`, `rounds`, `rooms`: client read-only (scoped to own room); all writes via server.
- Service role used only in server code.

## 6. Disclaimer

This is a product-safety outline, not legal certification. If released publicly later, review privacy, age-assurance and online-safety obligations in the target regions. Do not describe the app as legally compliant.
