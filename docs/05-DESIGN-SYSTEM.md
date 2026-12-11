> **PREFACE (added by project owner's spec split):**
> - This file is the **visual source of truth** and wins over the blueprint on palette, typography, components and screen layout (see `00-AGENT-RULES.md` section 4 for resolved conflicts).
> - Ignore all mentions of "Reference Image 1 / 2" — those images are not provided. Use the written specs only.
> - Screen 8's **Floating Reaction Bar** is **NOT in the MVP**. Do not build it.
> - Screen 2's **optional QR code** is **NOT in the MVP**.
> - Screen 2's `Same Room` / `Long Distance` toggle is stored in `rooms.settings.play_style` and has no gameplay effect in MVP.
> - Screen 8 "Dual Answer Comparison" for Know Me shows the subject's answer vs. the guesser's prediction.
> - Safety wording in section 6 is governed by `04-SECURITY-PRIVACY-SAFETY.md`.
> - Do not build any screen before its milestone in `06-MILESTONES-AND-TESTING.md`.

---

# BETWEEN US — Visual Design System & UI Implementation Spec (v1.0)

> **Instructions for Agentic AI:** Use this document as the single source of truth for all UI, styling, typography, layout, color tokens, and motion in the **Between Us** Next.js + Tailwind CSS application. Do not deviate from the palette, typography pairing, or dark-editorial glassmorphic aesthetic defined below.

---

## 1. Aesthetic Direction & Core Concept

**Between Us** blends two distinct visual references into a cohesive **Dark Editorial Romantic Luxury** mobile-first web app:

1. **Structural & Material Inspiration (Editorial Luxury Glassmorphism):**
   - Tall, refined serif display typography with tight leading and generous whitespace.
   - Uppercase, widely tracked micro-labels (`0.2em` tracking) paired with clean light sans-serif body copy.
   - **Liquid-glass pill buttons** with specular top-edge highlights, soft inner depth, and directional arrows (`↗` / `→`).
   - **Numbered glassmorphic cards** (`01`, `02`, `03`, `04`) with razor-thin `1px` luminous hairline borders and subtle backdrop blur.
   - Atmospheric dark cinematic canvas with soft radial glow pools, subtle vignette, and fine film grain.

2. **Color Palette Inspiration (Deep Crimson Burgundy & Warm Ivory Cream):**
   - Anchored strictly on **Deep Crimson Burgundy (`#790B13`)** and **Warm Ivory Cream (`#FFF0DC`)**.
   - Avoids childish Valentine's pinks, bright neon reds, or generic SaaS purple gradients.
   - Feels like a candlelit lounge, velvet cinema, or luxury editorial magazine—bold, intimate, playful, and grown-up.

---

## 2. Color Palette & Design Tokens

Use these exact CSS variables in `app/globals.css` (compatible with Tailwind CSS v4 `@theme` or Tailwind v3 `tailwind.config.ts`).

### Core Palette
| Token | Hex / Value | Usage |
|---|---|---|
| `--bg-void` | `#160305` | Deepest velvet-burgundy page canvas (prevents harsh pure `#000000`) |
| `--bg-surface` | `#260509` | Elevated card base & modal surfaces |
| `--brand-crimson` | `#790B13` | **Primary Brand Color** — atmospheric radial spotlights, active states, primary accents, ivory-button text |
| `--brand-crimson-bright` | `#96111B` | Hover state for crimson surfaces & subtle active borders |
| `--brand-ivory` | `#FFF0DC` | **Primary Ink & High-Contrast CTA** — Display headlines, primary solid pill background, active icons |
| `--text-secondary` | `rgba(255, 240, 220, 0.74)` | Body copy, prompt descriptions, subtitles |
| `--text-muted` | `rgba(255, 240, 220, 0.48)` | Micro-labels, round counters, `01/02/03` card indices, placeholders |
| `--glass-fill` | `rgba(42, 6, 11, 0.48)` | Translucent glassmorphic cards & pills |
| `--glass-fill-hover` | `rgba(121, 11, 19, 0.36)` | Hovered/selected glass cards |
| `--border-hairline` | `rgba(255, 240, 220, 0.16)` | Default `1px` glass card and divider borders |
| `--border-luminous` | `rgba(255, 240, 220, 0.42)` | Active/focused/selected borders & specular top edge |
| `--accent-champagne` | `#E8C594` | Match celebration glow, Ready indicator, subtle score highlights |
| `--after-dark-void` | `#0E0204` | Deeper obsidian-burgundy canvas exclusively for **After Dark (18+)** mode |

### `app/globals.css` Starter
```css
@import "tailwindcss";

:root {
  --bg-void: #160305;
  --bg-surface: #260509;
  --brand-crimson: #790B13;
  --brand-crimson-bright: #96111B;
  --brand-ivory: #FFF0DC;
  --text-secondary: rgba(255, 240, 220, 0.74);
  --text-muted: rgba(255, 240, 220, 0.48);
  --glass-fill: rgba(42, 6, 11, 0.48);
  --glass-border: rgba(255, 240, 220, 0.16);
  --glass-border-strong: rgba(255, 240, 220, 0.42);
  --accent-champagne: #E8C594;
}

html, body {
  background-color: var(--bg-void);
  color: var(--brand-ivory);
  min-height: 100dvh;
  overflow-x: hidden;
  -webkit-font-smoothing: antialiased;
}

/* Atmospheric dark-crimson ambient backdrop */
.bg-editorial-crimson {
  background-color: var(--bg-void);
  background-image:
    radial-gradient(ellipse 85% 55% at 50% -10%, rgba(121, 11, 19, 0.78) 0%, rgba(121, 11, 19, 0.22) 48%, transparent 78%),
    radial-gradient(circle at 85% 85%, rgba(121, 11, 19, 0.35) 0%, transparent 55%),
    radial-gradient(circle at 15% 70%, rgba(255, 240, 220, 0.04) 0%, transparent 45%);
}

/* Subtle editorial film grain overlay (apply to a fixed pointer-events-none div) */
.film-grain {
  background-image: url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='0.045'/%3E%3C/svg%3E");
}

/* Liquid-glass pill button (Reference Image 1) */
.btn-liquid-glass {
  background: linear-gradient(180deg, rgba(255, 240, 220, 0.14) 0%, rgba(42, 6, 11, 0.58) 55%, rgba(22, 3, 5, 0.78) 100%);
  border: 1px solid rgba(255, 240, 220, 0.32);
  box-shadow:
    inset 0 1px 1px rgba(255, 240, 220, 0.45),
    inset 0 -2px 6px rgba(121, 11, 19, 0.45),
    0 10px 28px rgba(0, 0, 0, 0.48);
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
}

/* Editorial Glass Card (Reference Image 1 numbered cards) */
.card-editorial-glass {
  background: linear-gradient(165deg, rgba(121, 11, 19, 0.22) 0%, rgba(30, 4, 8, 0.68) 60%, rgba(22, 3, 5, 0.85) 100%);
  border: 1px solid rgba(255, 240, 220, 0.18);
  box-shadow:
    inset 0 1px 0 rgba(255, 240, 220, 0.22),
    0 16px 40px rgba(0, 0, 0, 0.42);
  backdrop-filter: blur(18px);
  -webkit-backdrop-filter: blur(18px);
}
```

---

## 3. Typography System (`next/font/google`)

Load two Google Fonts in `app/layout.tsx`:
- **Display Serif:** `Cormorant_Garamond` (`weights: ['300', '400', '500', '600']`, `style: ['normal', 'italic']`) — variable `--font-serif`.
- **UI Sans-Serif:** `Plus_Jakarta_Sans` (`weights: ['300', '400', '500', '600']`) — variable `--font-sans`.

### Type Scale & Hierarchy
| Role | Font | Tailwind Classes | Example |
|---|---|---|---|
| **Hero Title** | Cormorant Garamond | `font-serif font-light text-5xl sm:text-6xl leading-[0.98] tracking-[-0.02em] text-[#FFF0DC]` | *Between Us.* |
| **Screen Heading** | Cormorant Garamond | `font-serif font-normal text-3xl sm:text-4xl leading-[1.08] text-[#FFF0DC]` | *Choose Tonight's Mood* |
| **Prompt Question** | Cormorant Garamond | `font-serif font-normal text-2xl sm:text-3xl leading-[1.22] text-[#FFF0DC]` | *"What was your first unfiltered impression of me?"* |
| **Card Title** | Cormorant Garamond | `font-serif font-normal text-xl text-[#FFF0DC]` | *Truth or Dare* |
| **Micro-Label / Eyebrow** | Plus Jakarta Sans | `font-sans font-medium text-[11px] uppercase tracking-[0.22em] text-[#FFF0DC]/60` | `ROUND 03 OF 10` / `PRIVATE TWO-PLAYER GAME` |
| **Body Copy** | Plus Jakarta Sans | `font-sans font-light text-sm sm:text-base leading-relaxed text-[#FFF0DC]/75` | *Two phones. One connection. Zero boredom.* |
| **Button Label** | Plus Jakarta Sans | `font-sans font-medium text-xs uppercase tracking-[0.18em]` | `CREATE A ROOM ↗` |
| **Room Code** | Plus Jakarta Sans | `font-sans font-semibold text-3xl tracking-[0.35em] text-[#FFF0DC]` | `A7K 9P2` |

---

## 4. Core Component Specifications

### A. Buttons (44px+ minimum touch height)
1. **Primary CTA (Ivory Pill — Reference Image 2):**
   - `h-12 px-7 rounded-full bg-[#FFF0DC] text-[#790B13] font-sans font-semibold text-xs uppercase tracking-[0.18em] flex items-center justify-center gap-3 shadow-[0_8px_24px_rgba(121,11,19,0.5)] active:scale-[0.98] transition`
   - Includes a circular mini-badge arrow (`w-6 h-6 rounded-full bg-[#790B13] text-[#FFF0DC] flex items-center justify-center`) or clean `→` icon.
2. **Secondary CTA (Liquid-Glass Pill — Reference Image 1):**
   - Uses `.btn-liquid-glass` + `h-12 px-7 rounded-full text-[#FFF0DC] font-sans font-medium text-xs uppercase tracking-[0.18em] flex items-center justify-center gap-3 hover:border-[#FFF0DC]/60 active:scale-[0.98] transition`
   - Includes a subtle `↗` arrow on the right.
3. **Ghost / Skip Action:**
   - `text-xs uppercase tracking-[0.18em] text-[#FFF0DC]/55 hover:text-[#FFF0DC] py-3 px-4 transition`
   - Never styled red or punitive—skip is always safe and calm.
4. **Circular Glass Icon Button:**
   - `w-11 h-11 rounded-full card-editorial-glass flex items-center justify-center text-[#FFF0DC]/85 hover:border-[#FFF0DC]/50 transition`

### B. Numbered Mode Cards (Reference Image 1: `01`, `02`, `03`)
- Layout: Vertical stack on narrow phones (`grid-cols-1 gap-4`) or 2-column grid on larger viewports.
- Structure inside `.card-editorial-glass rounded-2xl p-5`:
  - **Top Row:** Number index (`01`, `02`, `03`, `04` in `text-xs tracking-[0.2em] text-[#FFF0DC]/55`) on the left, subtle `↗` arrow on the right.
  - **Title:** Large Cormorant Garamond title (`text-2xl font-serif text-[#FFF0DC] mt-2`).
  - **Visual Strip / Mood Accent:** Subtle dark crimson gradient vignette or minimal line-art motif (no stock clip art or cartoon hearts).
  - **Footer Micro-copy:** 3-word editorial tagline in italic or muted sans (e.g., *Bold. Playful. Spontaneous.* / *Private. Synced. Unfiltered.*).

### C. Option / Answer Pills (Know Me & This or That)
- Unselected: `.card-editorial-glass rounded-2xl p-4 text-left text-sm sm:text-base text-[#FFF0DC]/90 hover:border-[#FFF0DC]/40 transition`
- Selected (Locked In): `bg-[#790B13]/85 border border-[#FFF0DC]/75 shadow-[0_0_24px_rgba(121,11,19,0.65)] text-[#FFF0DC]`
- After Submit (Waiting for Partner): Selected card stays highlighted with a soft pulsing ivory dot + status text `"Answer locked. Waiting for [Partner]…"`.

### D. Mobile Viewport & Safe Area Rules
- Constrain main app shell to `max-w-md mx-auto min-h-[100dvh] px-5 py-6 flex flex-col justify-between relative`.
- Use `100dvh` (never `100vh`) so iOS Safari and mobile Chrome bottom bars never obscure primary Submit / Next / Skip buttons.
- Zero horizontal scrolling at `320px`–`430px` widths.

---

## 5. Screen-by-Screen Design Blueprint

### Screen 1: Home
- **Top Bar:** Minimalist centered wordmark `BETWEEN US` (`tracking-[0.28em] text-[11px] uppercase`) + right-side circular `?` (How to Play) glass button.
- **Hero Centerpiece:**
  - Eyebrow: `TWO PHONES · ONE CONNECTION`
  - Large stacked Cormorant Garamond Display Title:
    `Between`
    `Us.` *(with italic emphasis on "Us.")*
  - Subtitle: *"Play together. Laugh a little. Get closer."*
  - Soft glowing `#790B13` radial halo behind the headline.
- **Bottom Action Stack:**
  - Primary Ivory Pill: `CREATE A ROOM →`
  - Secondary Liquid-Glass Pill: `JOIN A ROOM ↗`
  - Footer notice: `Private invite-only rooms · No account needed`

### Screen 2: Create Room
- **Top Bar:** Circular Back button + step micro-label `HOST A ROOM`.
- **Main Glass Card:**
  - Heading: *Set your stage.*
  - Nickname input: Minimalist bottom-bordered or dark glass input (`bg-[#160305]/60 border border-[#FFF0DC]/20 rounded-xl h-12 px-4 text-[#FFF0DC]`).
  - Preset Avatar selector: 6–8 minimal monogram/abstract-icon circular chips in `#FFF0DC` / `#790B13`.
  - Setting toggle: `Same Room` vs `Long Distance` segmented glass pill.
- **After Creation (Room Code Card):**
  - Centered large 6-character code (`A7K 9P2`) inside a luminous hairline-bordered panel.
  - One-tap buttons: `COPY CODE` (liquid glass) + `SHARE LINK` (ivory pill) + optional expandable QR code for in-person scanning.

### Screen 3: Join Room
- **Main Glass Card:**
  - Heading: *Enter the room.*
  - 6-character uppercase room code input (auto-uppercased, wide tracking) + Nickname input + Avatar picker.
  - Clear inline validation states (e.g., *"Room not found or expired"* in warm soft rose `#F4A6A6`, never harsh neon red).
  - Primary Ivory Pill: `JOIN ROOM →`.

### Screen 4: Lobby
- **Header:** Room code pill (tappable to copy) + `WAITING FOR BOTH PLAYERS`.
- **Two-Player Split Showcase:**
  - Two side-by-side editorial glass cards (Player 1 & Player 2).
  - Connected state: luminous border + `#E8C594` champagne dot + `READY` badge.
  - Empty slot: dashed `border-[#FFF0DC]/20` hairline card with subtle breathing animation (`Waiting for partner to join…`).
- **Host Controls (bottom sheet/card):** Round count selector (`5` / `10` / `15` rounds as glass pills).
- **Bottom CTA:** `I'M READY →` (toggles to `READY ✓`; once both are ready, host sees `CHOOSE A MODE →`).

### Screen 5: Mode Selection
- **Header:** Eyebrow `SELECT YOUR EXPERIENCE` + Serif heading *How are we playing tonight?*
- **Numbered Glass Cards (Reference Image 1 layout):**
  - `01` — **Truth or Dare** `↗` — *Alternating turns · Bold. Playful. Spontaneous.*
  - `02` — **How Well Do You Know Me?** `↗` — *Simultaneous · Predict each other's mind.*
  - `03` — **This or That** `↗` — *Simultaneous · Quick choices. Instant sparks.*
- **Separated Divider + 18+ Card:**
  - Thin hairline divider with `ADULTS ONLY · 18+` label.
  - `04` — **After Dark** `↗` — Darker `#0E0204` glass card with subtle deep crimson inner glow and a crisp `18+ OPT-IN` pill badge. Never mixed into the standard cards.

### Screen 6: Mode Rules (Pre-Match Sheet)
- Compact centered glass card showing:
  - Mode number & serif title.
  - 3 concise bullet rules (max 1 line each).
  - Scoring badge (`+10 pts per match / completion · Zero penalty for skipping`).
  - Bottom CTA: `START MATCH →`.

### Screen 7: Gameplay
- **Top HUD:**
  - Thin progress bar (`h-[2px] bg-[#FFF0DC]/15` with `#FFF0DC` fill).
  - Left: `ROUND 04 / 10` · Center: Mode label · Right: Compact score pill (`You 20 · Alex 30`).
- **Center Prompt Card (Hero Focal Point):**
  - `.card-editorial-glass rounded-3xl p-7 min-h-[220px] flex flex-col justify-center text-center`
  - Eyebrow badge inside card (e.g., `TRUTH`, `DARE`, `ABOUT ALEX`, or `CHOOSE PRIVATELY`).
  - Prompt text in `Cormorant Garamond text-2xl sm:text-3xl text-[#FFF0DC]`.
- **Interactive Area (Mode-specific):**
  - *Truth or Dare:* Active player chooses `TRUTH` / `DARE` glass cards, then `COMPLETED ✓` or `SKIP`. Partner sees live prompt + confirmation button when required.
  - *Know Me:* 4 stacked editorial option pills.
  - *This or That:* 2 large side-by-side or stacked high-contrast choice cards.
- **Partner Presence Footer:** Subtle status line (`Alex is choosing…` or `Alex locked in ✓`) + unobtrusive `Skip` button.

### Screen 8: Reveal Screen (Simultaneous Payoff)
- **Animation:** Smooth 300ms card flip / scale-in (`respect prefers-reduced-motion`).
- **Dual Answer Comparison:**
  - Two stacked or side-by-side glass cards showing **Player 1's Answer** and **Player 2's Answer**.
  - **Match / Correct Prediction State:** Luminous `#E8C594` champagne-ivory border glow + editorial serif callout (*"A Perfect Match."* or *"Spot On. +10"*).
  - **Mismatch State:** Warm, playful neutral styling (*"Different Wavelengths."* — zero penalty, invites conversation).
- **Floating Reaction Bar:** 4 compact circular glass buttons (`😂`, `😳`, `🔥`, `❤️`) that float an ephemeral reaction bubble to the partner's screen.
- **Bottom CTA:** Manual pacing — `NEXT ROUND →` (never auto-advances on a timer).

### Screen 9: Results Screen
- **Celebration Header:** Eyebrow `MATCH COMPLETE` + Serif heading (*"What a Round."* / *"Tied to Perfection."*).
- **Scoreboard Glass Card:** Both avatars, nicknames, final points, and 2–3 fun highlights (e.g., *Matches synced: 7/10*).
- **Action Stack:**
  - Primary Ivory Pill: `REMATCH →`
  - Secondary Liquid-Glass Pill: `CHANGE MODE ↗`
  - Ghost link: `Leave Room`

---

## 6. After Dark (18+) Visual & Safety Specification

When both players opt into **After Dark**, apply a subtle atmospheric theme shift (`data-theme="after-dark"`):
- Canvas deepens from `#160305` to `#0E0204` with a richer, slower-breathing `#790B13` crimson radial aura.
- **Consent Gate Screen:**
  - Independent 18+ confirmation checkbox + opt-in button (neither player can opt in for the other).
  - **Tier Selection Cards:** `01 Temptation`, `02 Desire`, `03 Unfiltered`.
  - **Anonymous Tier Resolution:** Display only `"Intensity set to: [Agreed Tier]"` (never reveal who selected the lower tier).
- **Persistent Safety Bar (Always Visible):**
  - Compact top/bottom bar with `Skip`, `Change Level`, and `Exit Mode` always reachable in one tap with zero penalty and neutral exit copy (`"Returned to mode selection"`).

---

## 7. Strict Guardrails for Agentic AI

- **DO** use `Cormorant Garamond` for all display headings and prompt questions, and `Plus Jakarta Sans` for UI labels, buttons, and body text.
- **DO** keep `#790B13` (Deep Crimson Burgundy) and `#FFF0DC` (Warm Ivory Cream) as the unmistakable visual signature on every screen.
- **DO** maintain WCAG AA contrast (`#FFF0DC` on `#160305` / `#260509` / `#790B13` exceeds 7:1; `#790B13` on `#FFF0DC` exceeds 7:1).
- **DO** respect `prefers-reduced-motion` on all card flips, glows, and transitions.
- **DON'T** add pink hearts, cupid icons, bright neon gradients, or white light-mode backgrounds.
- **DON'T** clutter gameplay screens—one prompt card, clear tap targets, and generous breathing room.
- **DON'T** trust client state for scoring, turn order, or unrevealed answers; UI must only render sanitized server state.
