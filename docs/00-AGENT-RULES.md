# 00 — AGENT RULES (READ THIS FIRST, EVERY SESSION)

Project: **Between Us** — a private, real-time, two-player couples game played on two separate phones in the browser.
Tagline: *Two phones. One connection. Zero boredom.*
Stack: Next.js + TypeScript, Tailwind CSS, Supabase (Postgres + Realtime + RLS), Vercel.
Type of project: personal project, solo developer. NOT a commercial launch.

## 1. Files in this spec (read order)

| File | Purpose |
|---|---|
| `00-AGENT-RULES.md` | This file. Rules, precedence, resolved conflicts. |
| `01-PRODUCT-REQUIREMENTS.md` | What we are building, for whom, MVP scope and exclusions. |
| `02-GAME-MODES-AND-SCORING.md` | Exact rules of every mode, scoring, state machine, prompt bank. |
| `03-ARCHITECTURE-AND-DATA-MODEL.md` | Stack, modules, tables, realtime flow, folder layout. |
| `04-SECURITY-PRIVACY-SAFETY.md` | Room security, RLS, privacy, After Dark consent model. |
| `05-DESIGN-SYSTEM.md` | Colors, fonts, components, every screen. Visual source of truth. |
| `06-MILESTONES-AND-TESTING.md` | Build order, acceptance criteria, test checklist, release checklist. |

## 2. Source-of-truth precedence (when files disagree)

1. **Safety / privacy / consent** → `04` always wins, over everything.
2. **Visuals, copy tone, layout, components** → `05` wins.
3. **Gameplay rules and scoring** → `02` wins.
4. **Technical structure, data, realtime** → `03` wins.
5. **Scope (what is in/out of MVP)** → `01` wins.

If you find a conflict not listed in section 4, STOP and ask the user. Do not pick silently.

## 3. Anti-hallucination rules (non-negotiable)

1. **Do not invent requirements.** If something is not in these files, it is not required. If you think it is needed, ask the user first.
2. **Do not invent features, screens, tables, columns, endpoints, libraries or env vars** beyond what is specified. Items marked `(ADDED)` or `DEFAULT` in these files are approved gap-fillers; anything else needs approval.
3. **Anything marked `OPEN DECISION`**: propose 1–2 options with a recommendation, then wait for the user's answer before building it.
4. **Never guess library APIs or versions.** Check the installed package's real docs/types before using an API (Next.js App Router, Supabase JS client, Supabase Realtime, Tailwind). Do not pin versions from memory — install current stable versions and record them in the README.
5. **Never fake completion.** Do not claim something works unless you ran it. Report what you ran and the actual result. Say "not tested" when it was not.
6. **One milestone at a time** (see `06`). Do not start a milestone until the previous one's "Done when" criteria pass and the user says go.
7. **Do not add features while a milestone is incomplete.** No "nice extras".
8. **Never connect a database in Milestone 1.** Use mock data only.
9. **Do not write After Dark prompt content** beyond the tiny labeled placeholder set allowed in `02` section 8. The user writes/approves real content.
10. **Secrets**: never commit `.env*` files with real values; provide `.env.example`. Service-role key is server-only and must never appear in a client bundle.
11. **When unsure, ask.** One short, specific question beats a wrong assumption.

## 4. Resolved conflicts between the source documents

The product blueprint (PDF) and the design system (MD) were written separately. Decisions:

| Topic | Blueprint says | Design system says | DECISION |
|---|---|---|---|
| Palette | plum/burgundy, blush pink, coral, cream | Crimson `#790B13` + Ivory `#FFF0DC`, no pinks | **Design system wins.** No blush/coral. |
| Typography | Sans UI; display type only for branding | Cormorant Garamond headings/prompts + Plus Jakarta Sans UI | **Design system wins.** |
| Round count | Default 10, host may choose shorter | Selector 5 / 10 / 15 | **5 / 10 / 15, default 10.** |
| Know Me answers | Avoid free text in MVP | 4 option pills | **Multiple choice only (4 options).** No free text. |
| Emoji reaction bar (😂😳🔥❤️) | Chat/extras out of scope | Shown on Reveal screen | **NOT in MVP.** Do not build unless user approves. If approved later: fixed 4 emojis, ephemeral Realtime broadcast, never stored, no free text. |
| "Same Room / Long Distance" toggle | Not mentioned (long-distance couples are an audience) | Segmented pill on Create Room | **Render it; store in `rooms.settings.play_style`. No gameplay behavior difference in MVP.** |
| QR code on room code card | Not mentioned | "Optional expandable" | **Skip in MVP.** Copy Code + Share Link only. |
| "Reference Image 1 / 2" | — | Mentioned in the design file | **Ignore.** The images are not provided; use the written specs only. |
| Share Link | "copy/share" | `SHARE LINK` button | Link = join page with code prefilled (e.g. `/join?code=ABC123`). Use Web Share API where available, else copy to clipboard. |
| Truth or Dare partner confirmation | "may be required" | "when required" | **DEFAULT: required** (config flag `requirePartnerConfirmation`, default `true`). |

## 5. Working method for every task

1. Restate the milestone goal and list the files you will create/change.
2. Build only that scope.
3. Run lint, type-check and the app. Fix errors.
4. Report: what was built, how to run it, what you tested, what is not done, any open questions.
5. Wait for the user before the next milestone.

## 6. Global DO / DON'T

- DO keep UI, game rules, data access and prompt content in separate modules.
- DO treat the server/database as the only authority for turns, submissions, reveal and scores.
- DO make every screen work at 320–430px width with zero horizontal scroll.
- DON'T trust any ID, points, role or permission sent by the browser.
- DON'T expose unrevealed answers to the other player — ever, including in network responses.
- DON'T add accounts, chat, media uploads, payments, ads, AI-generated prompts, or public matchmaking.
- DON'T penalize skipping, mismatch, refusal or leaving.
