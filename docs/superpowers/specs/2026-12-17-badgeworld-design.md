# Badgeworld — Design

*Status: complete — awaiting user approval.*
*Source spec: [Badgeworld Specification.md](../../../Badgeworld%20Specification.md)*

---

## 1. The idea, and why

A child brushes their teeth, tidies their room, reads a book. Then a parent and child open an iPad together and *collect a badge* — a small ceremony with an animation that makes the effort feel seen. Enough small badges become a bigger badge. Enough badges become a real-world reward: an ice cream, a trip, a toy.

Badgeworld is that ceremony, made configurable. A parent sets up categories, badges and rewards; the child watches progress grow and never sees it shrink.

**Success looks like:** the child *asks* to open Badgeworld; the parent can award a badge in under five seconds; nobody ever has to argue about what reward is owed.

## 2. Goals, non-goals, anti-goals

**Goals**
- Fast, joyful badge collection with escalating animations (L1 → L2 → L3).
- Automatic roll-ups and reward unlocks — the parent never does arithmetic.
- A clear record of rewards earned, due and delivered.
- Fully configurable through a passcode-protected admin tool, including Claude-generated icons and animations.

**Non-goals**
- Multiple children (one child only; nothing should make adding more *impossible*, but it is not built).
- Multiple parent accounts, email login, notifications.
- Offline mode / PWA install (nice later, not now).
- Native app.

**Anti-goals — failure even if it technically works**
- A progress bar that goes backwards. Ever.
- A child getting into the parent view by guessing or tapping around.
- Animations that feel like a dev build: janky, generic, or slow to start.
- Admin so fiddly the parent stops configuring new challenges.

## 3. Constraints

- Hosted on **Vercel**. All data in **Neon Postgres** — no browser storage or file storage for app data.
- Primary device: **iPad** (Safari), landscape and portrait. Parent may also use a phone.
- One app, **two entry points**: child view and parent view.
- Parent passcode is a **5-digit number**.
- Claude API key lives in Vercel environment variables, never in the browser.

## 4. Approaches considered

| Approach | Trade-off | Verdict |
|---|---|---|
| **Next.js (App Router) on Vercel** | Pages, server actions and API routes in one codebase; first-class on Vercel | **Chosen** (user confirmed) |
| SvelteKit on Vercel | Fine, but a less natural fit for Vercel tooling | Rejected |
| Static SPA + separate serverless functions | Splits one small app into two codebases for no gain | Rejected |
| Browser/file storage instead of a DB | Can't sync devices; fragile | Rejected by user — Neon |

## 5. Domain rules (decided)

These are the heart of the system. All of them were decided with the user.

### 5.1 Badges and levels
- Every badge belongs to one **category** and has a **level** (1, 2 or 3).
- Badge attributes: icon (**image + colour**), name, "how you earn this" description, animation (from the library), type (**daily** with a per-day cap, **perennial**, or **once**: one time only, for special occasions, added 2026-12-21), level. Rewards likewise have an icon with image + colour (user decision, spec updated 2026-12-17).
- **Colour** *(spec overrides design)*: the design gives each *category* a colour; the spec requires a colour per *badge* and per *reward*. Badges and rewards each store their own colour; a new badge defaults to its category's colour, so the design's "colour shows category" look is the default but not a constraint.
- Each category configures its roll-up counts (L1→L2, L2→L3), as on the design's "Categories and levels" screen.
- **Roll-up badges** *(my call, following the design)*: each category automatically owns one Level 2 and one Level 3 "level-up" badge (e.g. "Bedtime Level 2", star silhouette, category colour). These are what roll-ups award. They're ordinary badges flagged `is_rollup`, editable (name, icon, colour, animation) but created and archived with the category. Directly-awarded L2s (like "Smooth bedtime") are separate badges.

### 5.2 Roll-ups consume badges
- When the number of *unconsumed* L1 awards in a category reaches the L1→L2 count, the oldest N are marked **consumed** and the category's Level 2 roll-up badge is awarded automatically.
- Copy fix: the design's Levels panel says "Earned badges are never used up". Per the user's decision, they *are* used up for levelling, but keep counting toward rewards. Copy becomes: "Level 1 badges are swapped for a Level 2 when you have enough — they still count toward rewards."
- Same for L2 → L3. A roll-up can cascade (one L1 award can produce an L2 and then an L3).
- L2 badges can also be awarded **directly** by the parent for a significant achievement. Direct L2s count toward L3 roll-ups like any other L2.

### 5.3 Daily limits
- A daily badge can be awarded at most *x* times per calendar day, in the household's timezone (configured in settings; midnight reset).
- Missed days don't matter — there are no streaks.
- Limits apply to manual awards only; roll-up awards are never blocked.

### 5.4 Rewards count badges earned since they were added
- **Progress never goes backwards.** A reward counts *every award made since the reward was added* that matches its target, including consumed ones.
- **New rewards start at 0** (user decision, 2026-12-17): badges earned before a reward existed don't count toward it. The start (`counts_from`) is set when the reward is created and kept when it's edited. Rewards that existed before this rule count everything.
- A reward's target is either a **specific badge** ("5 × Toothbrushing") or a **category** ("10 × any Chores badge"), optionally filtered to a single level ("5 × Level 1 Chores badges").
- **Automatic level-up badges count** (user decision, 2026-12-17): every award counts toward matching rewards, whether the parent gave it or a roll-up produced it. Example from the user: 50 Level 1 badges → 10 automatic Level 2s, which unlocks a "5 × Level 2" reward. Consequence for "any level" rewards: 5 Level 1s plus the Level 2 they roll into count as 6.
- A reward is **repeatable** or **one-off** (per-reward switch). Repeatable: unlocks again every *N* matching badges. One-off: unlocks once, then shows as complete.
- Unlock lifecycle: **locked → unlocked (due) → delivered**. The parent marks delivery.

### 5.5 Undo *(my call)*
Mis-taps will happen. Every award is recorded as an **award event** that groups the manual award with any roll-ups and reward unlocks it triggered. The design's award log shows Undo on every row; I narrow that: Undo appears only on events the child **hasn't collected yet** (other rows show "Collected"). The design's own caption — "Undo is for mis-taps. Badges are never taken away." — is exactly this rule. Undo removes the whole event atomically (restoring any consumed badges). Because uncollected awards are invisible to the child (§5.6), undo never makes anything the child has seen disappear — undo is a correction, not a penalty. Once collected, an award is permanent.

### 5.6 The child sees only what they've collected *(my call)*
Uncollected awards are held back from the child view entirely: the progress board, collection and rewards shelf are computed from **collected** awards only. The bar moves *at* the collect moment, as part of the reveal. The server still records roll-ups and reward unlocks at award time (so the parent view is always accurate); the child view simply plays them in order when the child collects.

## 6. Data model *(my call — builder may refine names)*

```
settings        (single row) child_name, timezone, passcode_hash, state_version,
                failed_attempts, locked_until
categories      id, name, colour, sort_order, l1_to_l2_count, l2_to_l3_count, archived_at
badges          id, category_id, level, name, description, icon_svg, icon_prompt, colour,
                animation_id, kind ('daily'|'perennial'|'once'), daily_limit, is_rollup,
                sort_order, archived_at
animations      id, name, level_hint, source ('prebuilt'|'generated'), prompt,
                recipe (jsonb), created_at
level_celebrations  level (2|3), animation_id      -- design's "Level-up celebrations"
paired_devices  id, label, token_hash, created_at, last_seen_at, revoked_at
award_events    id, created_at, note (nullable), undone_at
awards          id, event_id, badge_id, awarded_at, origin ('manual'|'rollup'),
                consumed_by_award_id (nullable), collected_at (nullable)
rewards         id, name, description, icon_svg, icon_prompt, colour, target_type ('badge'|'category'),
                target_badge_id, target_category_id, level_filter, required_count,
                repeatable, sort_order, archived_at
reward_unlocks  id, reward_id, event_id, sequence_no, unlocked_at,
                celebrated_at (nullable), delivered_at (nullable)
```

- **Count** for a reward = count of non-undone awards matching its target, awarded at or after its `counts_from`.
- Unlocks owed = `repeatable ? floor(count / required) : min(1, floor(count / required))`. Missing `reward_unlocks` rows are created inside the award transaction.
- Badges, categories and rewards are **archived, never hard-deleted** once they have awards, so history stays intact.
- Changing a reward's `required_count` re-evaluates unlocks immediately (it can unlock, never re-lock).
- `state_version` is bumped on every mutation so the child view can poll cheaply.
- All award logic runs in **one database transaction** (award → roll-up cascade → reward unlocks → bump version).

## 7. Screens and flows

### 7.1 Child view (`/`)
- **Progress board** (the "reward tracker"): one card per category showing badges earned, the next roll-up, and progress bars for each reward with "x to go".
- **Badge collection**: the child's earned badges, grouped by category and level.
- **Rewards shelf**: rewards unlocked and waiting ("due"), and those already delivered.
- **Collect moment** *(my proposal, reflecting "open the app together and collect a badge")*: newly awarded badges arrive as a glowing "badge waiting" the child taps to open. Tapping plays the badge's animation; any roll-up plays next with its bigger animation; any reward unlock plays last with the biggest fanfare. Sets `collected_at` / `celebrated_at`.
- **Sync**: polls a lightweight endpoint (~every 4 s, only while visible) returning `state_version`; refetches on change. Awards made on a phone appear on the iPad without a refresh.
- A discreet parent button opens the passcode pad.

### 7.2 Parent view (`/parent`)
- **Passcode pad** → session.
- **Award screen** (the main job, optimised for speed): badges grouped by category, big tap targets, daily badges show "1 of 1 today" and disable when capped. Award → confirmation toast with **Undo**.
- **Rewards due**: list of unlocked-but-undelivered rewards with a "Delivered" action.
- **History**: recent award events; undo on the latest.
- **Lock** button: returns to child view immediately.
- Link into **Admin**.

### 7.3 Admin (`/parent/admin/...`)
- **Categories**: CRUD, ordering, roll-up badge selection and counts.
- **Badges**: CRUD per category, level, kind/daily limit, icon image + colour, animation picker with live preview.
- **Rewards**: CRUD, icon image + colour, target (badge/category + optional level), required count, repeatable.
- **Animations library**: prebuilt + generated, with preview.
- **Settings**: child name, timezone, change passcode.
- **Generate with Claude** buttons beside every icon and animation field (§8).

## 8. Icons and animations

### 8.1 Animations are declarative recipes *(my call)*
Letting a model write arbitrary JavaScript that runs on a child's iPad is a security and quality risk. Instead, every animation — prebuilt or generated — is a **JSON recipe** interpreted by our own animation engine:

- badge entrance (e.g. drop-in, spin-reveal, zoom-burst) with timing/easing
- background effect from a fixed set of engines (confetti, starburst, fireworks, sparkles, balloons, rays) with parameters: colours, density, duration, spread
- optional text banner ("LEVEL 2!")
- intensity tier (1–3) that scales everything

The engine is built once, polished, and is where the visual design will matter most. Starter library: **~6–8 prebuilt recipes** spanning the three levels, with L3 recipes layering several effects.

### 8.2 Icons are SVG, colour is separate
- **Image and colour are independent fields** *(my call on how)*. The badge/reward colour drives the badge's frame/background and tints the icon; generated SVGs are drawn to be recoloured (using `currentColor` and a fixed light/dark accent) so changing a badge's colour never requires regenerating its image.
- Colour picker in admin: a curated swatch palette from the look-and-feel design (so every badge looks good), plus a custom colour option. Contrast against the icon is checked automatically.
- Animation recipes default their particle colours to the badge's colour, so a green badge bursts green.
- Generated as self-contained SVG, **sanitised server-side** (strip scripts, event handlers, external references) before saving to Neon and again on render.
- An **emoji fallback** is allowed for any icon so the parent can configure quickly and generate later.

### 8.3 Claude generation
- Server route uses the official Anthropic TypeScript SDK, model **`claude-opus-5-5`**, with **structured outputs** for recipes (schema-validated JSON) and SVG returned in a schema field.
- The prompt includes the badge/reward name and description plus a **style guide derived from the look-and-feel design** so generated assets match the app.
- Flow: Generate → preview → regenerate or Save. Saved assets are stored and never regenerated automatically.
- Errors (timeouts, refusals, invalid SVG) surface as a friendly message with a retry; logged server-side with context.
- Server-side refusal fallback enabled (`fallbacks: "default"`).

## 9. Security

- Passcode stored as a **hash** (e.g. scrypt/argon2) in `settings`; first-run setup screen sets it. Never in client code.
- Parent session: signed, `httpOnly`, `secure` cookie. **Idle timeout ~15 minutes** on a shared iPad, plus manual Lock.
- **Rate limiting**: after 5 wrong attempts, lock the pad for 1 minute, escalating. (A determined child with 100,000 combinations and infinite time is the realistic threat.)
- All mutations are server actions that re-check the session. Input validated with a schema library (e.g. Zod).
- **Child view device pairing** (user approved 2026-12-17): the child view requires a one-time pairing. The parent enters the passcode once on a device; a long-lived signed `httpOnly` device cookie then unlocks the child view there. Child routes and the polling endpoint check it. Settings lists paired devices with a "forget" action.
- Secrets (`DATABASE_URL`, `ANTHROPIC_API_KEY`, `SESSION_SECRET`) only in Vercel env vars.
- **Forgotten passcode** *(my call)*: no in-app recovery flow. A one-off `npm run reset-passcode` script (run locally against the Neon DB) clears the hash, and the app returns to first-run passcode setup.

## 10. Visual design

**Source of truth:** [design/Badgeworld screens.html](../../../design/Badgeworld%20screens.html) (Claude Design export, 12 screens at 1180×820 iPad landscape, plus a "Design notes" page written for the coding agent). **Where a screen conflicts with the spec, the spec wins** (user instruction).

### 10.1 The look in one paragraph
Glossy "toy plastic". The child view is a dark night-sky (#141A44 with two tiled dot layers) holding chunky navy panels; badges are glossy 3-D buttons with a raised face, a gloss highlight and a hard drop-shadow lip. The parent and admin views are a calm light UI (#F5F6FB ground, white cards, ink #1B1F4B) with the same badge rendering and yellow "plastic" primary buttons.

### 10.2 Tokens (from the Design notes page)
- **Fonts:** Baloo 2 (headings, names, buttons, big numbers; 800 for titles 44px and celebrations 64–72px, 700 for names/buttons 19–27px; titles have a hard `0 4px 1px` shadow in the colour's shadow shade). Nunito (everything small; 700 body 15–17px, 800 labels; small-caps labels 13–15px, `.05em`; never below 13px). Load via `next/font/google`.
- **Plastic colours** (highlight / base / shadow): Fire Engine `#FF7A6E #E8212E #A30F1E`, Sunshine `#FFE680 #FFC914 #C98A00`, Rocket Blue `#6DB3FF #1A7BFF #0B48B8`, Dino Green `#6FE58C #1FB34A #0E7A2E`, Digger Orange `#FFB070 #FF7A1A #C24E00`, Galaxy Purple `#B592FF #7B3FF2 #4A1FB0`, Locked Grey `#8C93B5 #5B628A #3A4066` (reserved for unearned badges).
- **Child (dark):** ground `#141A44`, panel `#1E2757`, panel edge / progress track `#0C1030`, text `#FFFFFF`, soft text `#C5CCF5`, outline `#4A5096`.
- **Parent/admin (light):** ground `#F5F6FB`, card `#FFFFFF`, ink `#1B1F4B`, soft ink `#555B85`, line `#C9CDE6`, selection blue `#3D4AD9`.
- **Radii:** panels 28px, parent cards 16–20px, buttons/pills 999px. Touch targets ≥ 44px.
- **CSS recipes** for badge (`.b` / `.f`), plastic surface (`.sw`), panel, progress bar and night sky are given verbatim on the Design notes page — port them as-is into a `Badge` component and CSS utilities.

### 10.3 Badge rendering rules
- **Shape shows level:** L1 round (`50%`), L2 rounded square (`28%`), L3 shield (`50% 50% 50% 50% / 38% 38% 62% 62%`).
- **Colour** is the badge's own colour (§5.1), rendered as a plastic triple. Swatch picker offers the six plastic colours; a custom colour is allowed and its highlight/shadow are derived (HSL lighten/darken to match the swatch ratios). Warn when white icon on Sunshine (low contrast).
- **Icons are solid white silhouettes on a 100×100 viewBox**, filling 66% of the face. This is the contract for Claude-generated SVG: single-colour white fill, no strokes or gradients, 100×100 viewBox. The design ships ten example silhouettes (rocket, train, car, dino, planet, star, moon, heart, lock, gift) — use them as the seed icon set.
- **Unearned badges** render Locked Grey with a padlock silhouette.

### 10.4 Screens (all present in the design)
| Screen | Notes / adjustments |
|---|---|
| Child · Progress | Level totals row (L1/L2/L3 counts only; levels are per category, so a single "n more for a Level 2" line would mislead), category cards with progress bar + next reward, "Latest badges" panel. Nav: Progress · My badges · Rewards · Grown-ups. |
| Child · My badges | Grid with category filter pills; earned badges show `×n` count; unearned show locked. |
| Child · Rewards | "Working toward" cards with bar and "n to go"; "Earned" list — due rewards in Sunshine ("Ready! Ask a grown-up"), delivered with a green tick. |
| Child · Collect a badge | Full-screen: category · level eyebrow, "You earned a badge!", big badge with sunburst rays, name, description, **Collect** button, "n more for a Level 2". This is the §7.1 collect moment. |
| Child · Reward unlocked | Full-screen Sunshine background with confetti, "Reward unlocked!", reward badge, **Hooray!** button. |
| Parent · Passcode | 5-dot keypad, Clear/Delete, "Back to Badgeworld". Also used for device pairing. |
| Parent · Award a badge | Badge grid with category filter; daily status ("Daily · 0 of 1 today" / "earned today", disabled when capped; "Anytime"); right-hand detail panel with how-you-earn, **optional note for the log**, and a forecast line ("This will be {name}'s 5th Bedtime badge. It unlocks Movie night pick."). |
| Parent · Rewards and log | Rewards due with **Mark delivered**; Coming up progress list; Award log with Undo (narrowed per §5.5). |
| Admin · Badges | List + editor: name, category, level, how-you-earn, daily/anytime, **icon described → Generate / Try again**, animation select + "Describe the celebration" → Generate / Preview. **Add a colour picker** (spec). |
| Admin · Categories and levels | Categories with colour + rename/delete; per-category roll-up counts; forecast hint; **Level-up celebrations** (L2, L3) with Generate/Preview; passcode change. Fix the "never used up" copy (§5.2). Add a paired-devices list. |
| Admin · Rewards | List + editor: name, how-you-earn, "Unlocks when he has earned [n] [badges of any level ▾] [in Bedtime ▾]", "Earn it again every n badges" (repeatable), icon describe/generate. **Add colour picker** (spec) and a **specific-badge** option in the target dropdown. |

Screens not in the design (first-run passcode setup, paired devices, settings, empty states, errors) follow the same tokens.

### 10.5 Motion
- Design keyframes: `bw-spin` (sunburst rotation), `bw-bob` (gentle float). Celebrations escalate by level per §8.1.
- Celebration descriptions in the design mention sounds ("soft chime", "drum roll", "fanfare"). *My call:* recipes may name a sound from a small built-in set, synthesised with the Web Audio API (no audio files). Sound plays only after the child's tap (Collect), which also satisfies iPad Safari's autoplay rule.
- `prefers-reduced-motion`: stop all looping animation (design rule); the celebration still appears, statically.

### 10.6 Layout
Designed for iPad landscape (1180×820). Must also work in iPad portrait (grids reflow to fewer columns) and on a phone for the parent view (single column; award detail becomes a bottom sheet).

## 11. Technical stack *(my calls unless noted)*

- **Next.js (App Router), TypeScript** — user confirmed.
- **Neon Postgres** via the Neon serverless driver — user confirmed. **Drizzle ORM** for schema + migrations.
- Styling: Tailwind CSS with the §10.2 tokens as theme values; the badge/plastic recipes as hand-written CSS.
- Animation: Motion (Framer Motion) for UI and badge entrances; canvas-based particle effects for confetti/fireworks.
- Validation: Zod. SVG sanitising: DOMPurify (server-side via isomorphic build).
- Tests: **Vitest** for domain logic (roll-ups, daily limits, reward math, undo) against a real Postgres; **Playwright** for key flows at iPad viewport.

## 12. Left to the builder

- Exact table/column names, indexes, migration layout.
- Polling interval tuning and endpoint shape.
- Session library choice.
- Component structure and file layout (must be readable to a newcomer in a minute).
- The specific starter animation recipes (within the visual direction once it exists).
- Test database strategy (Neon branch vs. local Postgres in Docker).
