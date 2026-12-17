# Badgeworld Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build Badgeworld, a hosted Next.js app where a parent awards badges on an iPad or phone and a child collects them with celebrations, watches progress toward rewards, and the parent configures everything (including Claude-generated icons and animations) behind a passcode.

**Architecture:** One Next.js App Router app with two entry points: the child view at `/` (device-paired) and the parent view at `/parent` (passcode session). All rules (roll-ups, daily limits, reward counting) live in pure functions under `src/domain/`. DB-backed services under `src/server/` run them inside single Postgres transactions. Pages call services through server actions. The child view polls a version number to stay in sync.

**Tech Stack:** Next.js (App Router, TypeScript), Neon Postgres via `@neondatabase/serverless` + Drizzle ORM, PGlite for tests and keyless local dev, Tailwind CSS, Motion, canvas-confetti, Zod, jose, isomorphic-dompurify, `@date-fns/tz`, `@anthropic-ai/sdk`, Vitest, Playwright.

**Spec:** [docs/superpowers/specs/2026-12-17-badgeworld-design.md](docs/superpowers/specs/2026-12-17-badgeworld-design.md). Read it before any task. It is the source of every rule below. Visual source: `design/Badgeworld screens.html`. Where a screen conflicts with the spec, **the spec wins**.

## Global Constraints

- Hosting: Vercel. Production data: Neon Postgres only. No browser storage or file storage for app data.
- Local dev and tests may use PGlite (`DATABASE_URL` unset and `NODE_ENV !== 'production'`). Production without `DATABASE_URL` must throw at startup.
- Secrets only in env: `DATABASE_URL`, `ANTHROPIC_API_KEY`, `SESSION_SECRET`. Never in client bundles.
- Passcode: exactly 5 digits (`/^\d{5}$/`), stored as a scrypt hash.
- Claude model: `claude-opus-5-5`, adaptive thinking, structured outputs, `fallbacks: "default"` with beta `server-side-fallback-2026-07-01`. Before writing SDK code, read the claude-api skill's `typescript/claude-api/README.md`. Never guess SDK calls.
- Progress shown to the child never goes backwards. The child sees only **collected** awards and **celebrated** unlocks.
- All awards count toward rewards, roll-up awards included.
- Fonts: Baloo 2 (600/700/800) and Nunito (600/700/800) via `next/font/google`. Text never below 13px.
- Touch targets at least 44px. Honour `prefers-reduced-motion` by stopping looping animation, but celebrations still appear.
- Copy uses the child's name from settings, never "he"/"his".
- Commit after every task with the house format: `[feat|fix|refactor|test|docs|chore]: summary` + a blank line + the reason, ending with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Never commit with failing tests.
- After each stage, append an entry to `.claude/DEVELOPER_LOGS.md` (what changed, why, technical choices). Write it in a short-story style.

## Review Focus

1. **Undo after a later roll-up consumed the event's badges.** Event A (uncollected) awards an L1. Event B's roll-up then consumes it. Undo of A must be refused with a clear reason. It must not corrupt B. *Test: Task 2.3.*
2. **Two devices award at the same instant**, for example a double-tap, or a phone and the iPad together. The daily cap and roll-up thresholds must hold, with no double roll-up. Awards serialise on a row lock. *Test: Task 2.2.*
3. **Config edited after awards exist.** Lowering a roll-up count or a reward's required count triggers roll-ups and unlocks straight away. Nothing ever re-locks. A badge's level can't change once it has awards. *Test: Tasks 2.4, 8.1.*
4. **Day boundary in the household timezone.** 23:59 and 00:01 local time are different days, and a DST change doesn't break the daily cap. *Test: Task 1.2.*
5. **Hostile or broken generated SVG.** Scripts, event handlers, external hrefs, a wrong viewBox or more than 20 KB is sanitised or rejected. Claude timeouts and refusals show a friendly retryable message. *Test: Tasks 9.1, 9.2.*

---

## File Structure

```
src/
  app/
    layout.tsx, globals.css            fonts, tokens, plastic/badge CSS recipes
    setup/page.tsx                     first-run passcode setup
    pair/page.tsx                      device pairing (passcode pad)
    (child)/layout.tsx                 device guard, nav, LivePoller, CollectOverlay
    (child)/page.tsx                   Progress
    (child)/badges/page.tsx            My badges
    (child)/rewards/page.tsx           Rewards
    parent/login/page.tsx              passcode pad → session
    parent/(authed)/layout.tsx         session guard, parent nav, idle lock
    parent/(authed)/page.tsx           Award a badge
    parent/(authed)/log/page.tsx       Rewards and log
    parent/(authed)/admin/badges/page.tsx
    parent/(authed)/admin/categories/page.tsx
    parent/(authed)/admin/rewards/page.tsx
    parent/actions.ts                  parent server actions (award, undo, deliver)
    parent/(authed)/admin/actions.ts   admin server actions
    (child)/actions.ts                 collectAward, celebrateUnlock
    api/state/route.ts                 GET { version } for polling
    api/generate/icon/route.ts
    api/generate/animation/route.ts
  middleware.ts                        cookie signature checks, redirects
  db/schema.ts, db/client.ts, db/seed.ts
  domain/                              pure, no I/O
    types.ts, rollup.ts, rewards.ts, daily.ts, colour.ts, copy.ts
  server/
    errors.ts, version.ts, awards.ts, collect.ts, reconcile.ts
    queries/child.ts, queries/parent.ts, queries/admin.ts
    admin/schemas.ts, admin/badges.ts, admin/categories.ts, admin/rewards.ts
  auth/passcode.ts, auth/session.ts, auth/device.ts
  celebration/recipe.ts, celebration/prebuilt.ts, celebration/sound.ts,
    celebration/Celebration.tsx, celebration/effects/*.tsx
  generation/claude.ts, generation/prompts.ts, generation/sanitize-svg.ts
  components/badge/Badge.tsx, components/badge/icons.ts,
    components/ui/{PlasticButton,Panel,ProgressBar,NightSky,PasscodePad,Pill}.tsx,
    components/admin/{ColourPicker,IconField,AnimationField}.tsx
scripts/reset-passcode.ts
tests/helpers/test-db.ts, tests/domain/*, tests/server/*, tests/auth/*,
  tests/generation/*, tests/e2e/*
```

---

## Stage 0: Foundation
Goal: A repo that builds, has the schema migrated, and runs Vitest against an in-memory Postgres.
Success Criteria: `npm run build`, `npm test` and `npm run lint` pass. A test can insert and read every table through `createTestDb()`.
Status: Not Started

### Task 0.1: Scaffold, git, tooling

**Files:** Create the Next.js app at the repo root (keep `design/`, `docs/` and `Badgeworld Specification.md`), plus `.gitignore` (include `.env*`, `.data/`), `vitest.config.ts`, `.claude/DEVELOPER_LOGS.md`, `README.md`.

- [ ] `git init`. Commit the existing spec, design and docs as `docs: initial specification and design`.
- [ ] Run `npx create-next-app@latest . --ts --tailwind --eslint --app --src-dir --import-alias "@/*" --use-npm`. Install the runtime deps from Tech Stack, plus `vitest @electric-sql/pglite drizzle-kit @playwright/test tsx` as dev deps.
- [ ] Add the scripts `test` (`vitest run`), `test:e2e` (`playwright test`), `db:generate` (`drizzle-kit generate`), `db:migrate`, `seed` (`tsx src/db/seed.ts`) and `reset-passcode` (`tsx scripts/reset-passcode.ts`).
- [ ] Verify that `npm run build` and `npm run lint` pass. Commit: `chore: scaffold Next.js app with test tooling`.

### Task 0.2: Schema, DB client, test DB

**Files:** Create `src/db/schema.ts`, `src/db/client.ts`, `drizzle.config.ts`, `drizzle/` (generated), `tests/helpers/test-db.ts`, `tests/server/schema.test.ts`.

**Interfaces:**
- Produces: `schema` tables exactly as in spec §6. Column additions: `awards.collected_at`, `reward_unlocks.celebrated_at`, `reward_unlocks.delivered_at`, `award_events.note`, `badges.is_rollup`, `badges.icon_prompt`, `rewards.icon_prompt`, `animations.prompt`, plus the `level_celebrations` and `paired_devices` tables. `settings` is a single row with `id = 1`. Its fields are `child_name text`, `timezone text`, `passcode_hash text null`, `state_version integer default 0`, `failed_attempts integer default 0` and `locked_until timestamptz null`. IDs are `uuid` with default `gen_random_uuid()`. Enums are Postgres enums: `level` 1|2|3 as smallint with a check, `badge_kind`, `award_origin`, `reward_target_type`, `animation_source`.
- Produces: `type Db = PgDatabase<PgQueryResultHKT, typeof schema>` and `getDb(): Db`. It uses Neon `Pool` + `drizzle-orm/neon-serverless` when `DATABASE_URL` is set. Otherwise, outside production, it uses PGlite persisted at `.data/pglite`, migrating on first use. In production it throws `Error('DATABASE_URL is required in production')`.
- Produces: `createTestDb(): Promise<Db>`, a fresh in-memory PGlite with migrations applied.

- [ ] Write `schema.test.ts`. `it('round-trips a category, badge, award event, award, reward and unlock')` inserts one of each and asserts the read-back fields. `it('settings row defaults')` expects `state_version === 0` and `passcode_hash === null` after `ensureSettings(db)`.
- [ ] Run `npm test`. Expected: FAIL (no schema).
- [ ] Implement the schema, client and test DB. Add `ensureSettings(db: Db): Promise<Settings>` in `src/db/client.ts`, which inserts the row with `id = 1` if it's missing. Run `npm run db:generate`.
- [ ] Run `npm test`. Expected: PASS. Commit: `feat: database schema with Neon and PGlite drivers`.

---

## Stage 1: Domain rules (pure)
Goal: Every rule in spec §5 is a tested pure function.
Success Criteria: `tests/domain/*` pass with no DB.
Status: Not Started

### Task 1.1: Roll-up planning and reward maths

**Files:** Create `src/domain/types.ts`, `src/domain/rollup.ts`, `src/domain/rewards.ts`, `tests/domain/rollup.test.ts`, `tests/domain/rewards.test.ts`.

**Interfaces (Produces):**
```ts
type Level = 1 | 2 | 3;
type RewardTarget =
  | { type: 'badge'; badgeId: string }
  | { type: 'category'; categoryId: string; level: Level | null };
type CountableAward = { badgeId: string; categoryId: string; level: Level };
planRollup(unconsumed: { id: string; awardedAt: Date }[], threshold: number | null): string[] | null
countMatching(awards: CountableAward[], target: RewardTarget): number
unlocksOwed(count: number, required: number, repeatable: boolean): number
rewardProgress(count: number, required: number, repeatable: boolean):
  { current: number; required: number; toGo: number; complete: boolean }
```

- [ ] Write the tests:
  - `planRollup` returns the ids of the **oldest** `threshold` awards when `unconsumed.length >= threshold`. It returns `null` when below threshold or when the threshold is `null`. With 7 unconsumed and a threshold of 5, it returns exactly the 5 oldest.
  - `countMatching`: a badge target counts only that badge. A category target with `level: null` counts every level in the category. A category target with `level: 2` counts only L2s.
  - `unlocksOwed(10, 5, true) === 2`, `unlocksOwed(10, 5, false) === 1`, `unlocksOwed(4, 5, true) === 0`.
  - `rewardProgress(7, 5, true)` → `{current: 2, required: 5, toGo: 3, complete: false}`. `rewardProgress(7, 5, false)` → `{current: 5, toGo: 0, complete: true}`.
  - The user's example: fifty L1 awards plus ten roll-up L2 awards, run through `countMatching` with `{type: 'category', level: 2}`, gives 10. `unlocksOwed(10, 5, false) === 1`.
- [ ] Run. Expected: FAIL. Implement. Run. Expected: PASS. Commit: `feat: roll-up and reward counting rules`.

### Task 1.2: Daily limits, colours, copy

**Files:** Create `src/domain/daily.ts`, `src/domain/colour.ts`, `src/domain/copy.ts`, and their tests in `tests/domain/`.

**Interfaces (Produces):**
```ts
localDayRange(now: Date, timeZone: string): { start: Date; end: Date }
dailyStatus(kind: 'daily' | 'perennial', dailyLimit: number | null, todayCount: number):
  { label: string; disabled: boolean }
PLASTIC: Record<'fire'|'sunshine'|'rocket'|'dino'|'digger'|'galaxy'|'locked',
  { name: string; highlight: string; base: string; shadow: string }>
plasticTriple(baseHex: string): { highlight: string; base: string; shadow: string }
awardForecast(childName: string, categoryName: string, nthInCategory: number,
  unlockedRewardNames: string[]): string
```

- [ ] Write the tests:
  - In `Europe/London`, `2026-12-17T23:59` and `2026-12-18T00:01` local fall in different `localDayRange`s. On the spring-forward day (`2027-03-28`) the range is 23 hours long.
  - `dailyStatus('daily', 1, 0)` → `{label: 'Daily · 0 of 1 today', disabled: false}`. `dailyStatus('daily', 1, 1)` → `{label: 'Daily · earned today', disabled: true}`. `dailyStatus('daily', 3, 1)` → `'Daily · 1 of 3 today'`. `dailyStatus('perennial', null, 9)` → `{label: 'Anytime', disabled: false}`.
  - `PLASTIC` hex values must equal spec §10.2 verbatim. `plasticTriple('#7B3FF2')` returns the Galaxy triple exactly. A custom `'#00A0A0'` returns a highlight lighter than the base and a shadow darker than it, all valid `#RRGGBB`.
  - `awardForecast('Sam', 'Bedtime', 5, ['Movie night pick'])` === `"This will be Sam's 5th Bedtime badge. It unlocks Movie night pick."`. With no rewards, the second sentence is omitted. Ordinals 1st, 2nd, 3rd, 11th, 12th, 13th, 21st and 22nd must be correct.
- [ ] Run. FAIL. Implement (use `@date-fns/tz`; derive custom colours by HSL lightness, highlight ×1.35 and shadow ×0.7, clamped). Run. PASS. Commit: `feat: daily limits, plastic colours and forecast copy`.

---

## Stage 2: Award engine (DB)
Goal: Awarding, roll-up cascade, unlocks, undo, collect, deliver and reconcile all happen in single transactions.
Success Criteria: `tests/server/*` pass on PGlite, including Review Focus 1–3.
Status: Not Started

### Task 2.1: Seed data and fixtures

**Files:** Create `src/db/seed.ts`, `src/server/version.ts`, `src/server/errors.ts`, `tests/helpers/fixtures.ts`.

**Interfaces (Produces):**
- `seedDemo(db: Db): Promise<SeedIds>` creates the design's sample world: the Bedtime (galaxy), Mornings (rocket) and Kindness (dino) categories with roll-up counts of 5/4, 5/4 and 4/3; the 8 sample badges from the design; the auto roll-up badges; and the 5 sample rewards. `animation_id` stays null for now; Task 7.1 extends `seedDemo` to insert `PREBUILT` and the `level_celebrations` rows and assign them. `npm run seed` calls it.
- `createCategoryWithRollups(tx, input: { name: string; colour: string; l1ToL2: number | null; l2ToL3: number | null }): Promise<{ categoryId: string; l2BadgeId: string; l3BadgeId: string }>` creates "{name} Level 2" and "{name} Level 3" with `is_rollup = true`, a star icon and the category colour. It lives in `src/server/admin/categories.ts`. Create the file now with just this function.
- `bumpVersion(tx): Promise<number>` and `getVersion(db): Promise<number>`.
- Error classes: `DailyLimitReachedError`, `BadgeArchivedError`, `UndoNotAllowedError(reason: 'collected' | 'consumed-by-later-event' | 'delivered' | 'not-latest')`, `NotFoundError`, `ValidationError`.

- [ ] Write the test: `seedDemo` creates 3 categories, 8 + 6 badges and 5 rewards, and every roll-up badge has `is_rollup` set. Run (FAIL), implement, run (PASS). Commit: `feat: demo seed data matching the design`.

### Task 2.2: `awardBadge`

**Files:** Create `src/server/awards.ts` and `tests/server/award.test.ts`.

**Interfaces (Produces):**
```ts
awardBadge(db: Db, input: { badgeId: string; note?: string; now?: Date }): Promise<{
  eventId: string;
  awards: { id: string; badgeId: string; origin: 'manual' | 'rollup' }[];
  unlocks: { id: string; rewardId: string; sequenceNo: number }[];
}>
```
The algorithm runs in one transaction, in this order:
1. Lock `settings` with `SELECT … FOR UPDATE`.
2. Load the badge. Throw if it's archived.
3. For a daily badge, count today's non-undone manual awards of it in `localDayRange(now, settings.timezone)`. Throw `DailyLimitReachedError` if at the limit.
4. Insert the event and the manual award.
5. Cascade the roll-up. Count unconsumed, non-undone L1s in the category, and if `planRollup` returns ids, set `consumed_by_award_id` and insert the category's L2 roll-up award. Repeat for L2→L3.
6. For each non-archived reward, compute `countMatching` over all non-undone awards and insert unlock rows up to `unlocksOwed`, with sequential `sequence_no` and this `event_id`.
7. Call `bumpVersion`.

- [ ] Write the tests:
  - The 5th Bedtime L1 (threshold 5) creates 1 roll-up L2 award, consumes exactly the 5 oldest L1s, and `awards.length === 2`.
  - A cascade: with 3 unconsumed L2s and L2→L3 = 4, the award that triggers the 4th L2 also creates an L3. `awards.length === 3`.
  - Daily cap: a second award of a `daily_limit = 1` badge on the same local day throws `DailyLimitReachedError`. On the next local day it succeeds.
  - Roll-up awards count toward rewards: a "5 × any level in Bedtime" reward with 4 L1s already awarded unlocks on the 5th award (count reaches 6 with the roll-up L2). `unlocks.length === 1`.
  - Repeatable rewards unlock again at 10. One-off rewards never create a second unlock.
  - **Review Focus 2:** `Promise.all` of two `awardBadge` calls for the same daily badge (limit 1) leaves exactly one award, and the other call rejects with `DailyLimitReachedError`.
  - Every award bumps `state_version` by 1.
- [ ] Run (FAIL), implement, run (PASS). Commit: `feat: award engine with roll-up cascade and reward unlocks`.

### Task 2.3: Undo, collect, celebrate, deliver

**Files:** Create `src/server/collect.ts`, add `undoEvent` to `src/server/awards.ts`, and create `tests/server/undo-collect.test.ts`.

**Interfaces (Produces):**
```ts
undoEvent(db: Db, eventId: string): Promise<void>
canUndo(db: Db, eventId: string): Promise<{ ok: true } | { ok: false; reason: UndoReason }>
collectAward(db: Db, awardId: string, now?: Date): Promise<void>   // idempotent
celebrateUnlock(db: Db, unlockId: string, now?: Date): Promise<void> // idempotent
markDelivered(db: Db, unlockId: string, now?: Date): Promise<void>
```
Undo is allowed only when all of these hold: no award in the event has `collected_at`; no unlock in the event has `delivered_at`; and no award in the event is consumed by an award belonging to a different, non-undone event. Undo sets `undone_at` on the event, clears `consumed_by_award_id` on L1s consumed by this event's roll-ups, deletes the event's unlocks, and bumps the version.

- [ ] Write the tests:
  - Undo of the 5th-L1 event restores the 5 consumed L1s to unconsumed, and the roll-up L2 no longer counts.
  - After `collectAward`, `canUndo` gives `{ok: false, reason: 'collected'}`.
  - **Review Focus 1:** Event A awards an L1 that isn't collected. Event B's roll-up consumes A's L1. `canUndo(A)` gives `'consumed-by-later-event'`. Undoing B is still allowed, and afterwards A becomes undoable.
  - `markDelivered` on an unlock makes its event non-undoable (`'delivered'`).
  - Calling `collectAward` twice keeps the first `collected_at`.
- [ ] Run (FAIL), implement, run (PASS). Commit: `feat: undo, collect and deliver`.

### Task 2.4: Reconcile after config changes

**Files:** Create `src/server/reconcile.ts` and `tests/server/reconcile.test.ts`.

**Interfaces (Produces):** `reconcile(db: Db, now?: Date): Promise<{ eventId: string | null }>`. In one transaction, it runs the roll-up cascade for every category and the unlock top-up for every reward, using the same code paths as `awardBadge` (extract `runRollups(tx, categoryId, eventId)` and `topUpUnlocks(tx, eventId)` from Task 2.2). It creates an event only if something happened.

- [ ] Write the tests (**Review Focus 3**):
  - Lowering Bedtime L1→L2 from 5 to 3 with 4 unconsumed L1s produces one roll-up L2 that consumes the 3 oldest.
  - Lowering a reward's `required_count` below the current count creates its unlock.
  - Raising `required_count` never deletes an existing unlock.
  - With nothing to do it returns `{eventId: null}` and the version doesn't change.
- [ ] Run (FAIL), implement, run (PASS). Commit: `feat: reconcile roll-ups and unlocks after config edits`.

---

## Stage 3: Auth
Goal: First-run passcode setup, a parent session with idle lock, rate limiting, device pairing and a reset script.
Success Criteria: `tests/auth/*` pass. Unpaired devices are redirected to `/pair`, and `/parent/*` without a session goes to `/parent/login`.
Status: Not Started

### Task 3.1: Passcode and lockout

**Files:** Create `src/auth/passcode.ts`, `scripts/reset-passcode.ts` and `tests/auth/passcode.test.ts`.

**Interfaces (Produces):**
```ts
isValidPasscode(code: string): boolean                       // /^\d{5}$/
hashPasscode(code: string): Promise<string>                  // scrypt, random salt, "scrypt$salt$hash"
verifyPasscode(code: string, stored: string): Promise<boolean> // timingSafeEqual
lockoutMs(failedAttempts: number): number   // <5 → 0; 5 → 60_000; doubles each further failure; cap 3_600_000
attemptPasscode(db: Db, code: string, now?: Date):
  Promise<{ ok: true } | { ok: false; reason: 'wrong' | 'locked' | 'not-set'; lockedUntil: Date | null }>
setPasscode(db: Db, code: string): Promise<void>  // throws ValidationError if invalid
```

- [ ] Write the tests:
  - `isValidPasscode` rejects `'1234'`, `'123456'`, `'12a45'` and `' 12345'`.
  - The hash round-trips, and a different code fails.
  - `lockoutMs(4) === 0`, `lockoutMs(5) === 60000`, `lockoutMs(6) === 120000`, `lockoutMs(20) === 3600000`.
  - Five wrong attempts make the sixth return `'locked'` even with the correct code until `lockedUntil` has passed. Success resets `failed_attempts` to 0.
  - With no passcode set, the result is `'not-set'`.
- [ ] Run (FAIL), implement, run (PASS). `reset-passcode.ts` sets `passcode_hash = null`, using `getDb()`. Commit: `feat: passcode hashing and lockout`.

### Task 3.2: Sessions, pairing, middleware

**Files:** Create `src/auth/session.ts`, `src/auth/device.ts`, `src/middleware.ts` and `tests/auth/session.test.ts`.

**Interfaces (Produces):**
```ts
PARENT_COOKIE = 'bw_parent'; DEVICE_COOKIE = 'bw_device'
PARENT_IDLE_MS = 15 * 60_000; DEVICE_MAX_AGE_S = 400 * 24 * 3600
signParentSession(now?: Date): Promise<string>           // jose HS256, SESSION_SECRET, exp = now + idle
readParentSession(token: string | undefined, now?: Date): Promise<boolean>
pairDevice(db: Db, label: string): Promise<{ deviceId: string; token: string }> // token = signed {deviceId}; stores sha256(token)
verifyDevice(db: Db, token: string | undefined): Promise<boolean>              // signature + not revoked; updates last_seen_at
revokeDevice(db: Db, deviceId: string): Promise<void>
```
Guards live in server components, not middleware, because they need the DB. `(child)/layout.tsx` sends `passcode_hash` null → `/setup` and an invalid device → `/pair`. `parent/(authed)/layout.tsx` sends `passcode_hash` null → `/setup` and an invalid session → `/parent/login`. `middleware.ts` does one job: on each `/parent/*` request with a valid parent cookie, it re-signs the cookie with a fresh 15-minute expiry (sliding idle).

- [ ] Write the tests:
  - A parent token expires after 15 minutes of no refresh.
  - A tampered token returns false.
  - A paired device verifies, and after `revokeDevice` it fails.
  - Without `SESSION_SECRET`, signing throws.
- [ ] Run (FAIL), implement, run (PASS). Build the `/setup` page (choose a 5-digit code twice; store the timezone from `Intl.DateTimeFormat().resolvedOptions().timeZone` and the child's name), `/pair` and `/parent/login` with the `PasscodePad` placeholder from Task 4.1, or plain inputs until then. Commit: `feat: parent sessions and device pairing`.

---

## Stage 4: Design system
Goal: The design's tokens and plastic components exist as reusable React components that match the screenshots.
Success Criteria: A `/dev/kitchen-sink` page (removed in Stage 10) shows badges at all three levels in every plastic colour, locked badges, buttons, pills, a progress bar, panels and the passcode pad on both themes. It's checked against the design visually with headless Chrome screenshots.
Status: Not Started

### Task 4.1: Tokens and components

**Files:** Modify `src/app/globals.css` and `src/app/layout.tsx`, and create `src/components/badge/*` and `src/components/ui/*`.

**Interfaces (Produces):**
```tsx
<Badge level={1|2|3} colour="#7B3FF2" iconSvg={string|null} locked?={boolean} size={number} />
  // CSS vars --a/--b/--c from plasticTriple(colour); --r by level per spec §10.3; --d = round(size/16)
  // locked → PLASTIC.locked + lock silhouette; iconSvg rendered from sanitised markup
SEED_ICONS: Record<'rocket'|'train'|'car'|'dino'|'planet'|'star'|'moon'|'heart'|'lock'|'gift', string> // 100×100 white SVG
<PlasticButton tone="sunshine"|"rocket"|"ghost" size="md"|"lg">   <Pill active>   <Panel theme="dark"|"light">
<ProgressBar value={0..1} colour={hex} />   <NightSky>   <PasscodePad onComplete={(code) => void} error?={string} />
```
- [ ] Port the CSS recipes from the design's Design notes page **verbatim** (`.b`, `.f`, `.f::before`, `.f::after`, `.f svg`, `.sw`, panel, progress, night sky, `bw-spin` and `bw-bob` keyframes, and the reduced-motion rule). Put the tokens from spec §10.2 into the Tailwind theme. To extract `SEED_ICONS`, take the `IC` map path data from `design/Badgeworld screens.html`; the unpacking method is in the memory notes.
- [ ] Build the kitchen-sink page. Screenshot it with headless Chrome at 1180×820 and compare it with the design screenshots. Fix any differences.
- [ ] Unit test `tests/components/badge.test.tsx` (Vitest + jsdom + Testing Library): a level-2 badge has `border-radius: 28%` in `--r`; a locked badge uses `#5B628A`; with `iconSvg = null` it renders the star fallback. Commit: `feat: plastic design system components`.

---

## Stage 5: Parent view
Goal: The Award a badge and Rewards and log screens work end to end against the DB.
Success Criteria: A parent can log in, award a badge with a note, see the forecast, undo before collection, mark a reward delivered and lock out. Daily-capped badges are disabled.
Status: Not Started

### Task 5.1: Parent queries and actions

**Files:** Create `src/server/queries/parent.ts`, `src/app/parent/actions.ts` and `tests/server/parent-queries.test.ts`.

**Interfaces (Produces):**
```ts
getAwardScreen(db, now?): Promise<{ childName: string; categories: { id; name; colour }[];
  badges: { id; name; description; level; colour; iconSvg; categoryId; categoryName;
            status: { label: string; disabled: boolean }; forecast: string }[] }>
getRewardsAndLog(db): Promise<{ due: UnlockView[]; delivered: UnlockView[];
  comingUp: { rewardId; name; count; required; label: string }[];  // "4 of 5 Bedtime badges"
  log: { eventId; badgeName; level; categoryName; colour; iconSvg; at: Date; note: string | null;
         direct: boolean; undo: { ok: true } | { ok: false; reason: UndoReason } }[] }>
// actions (each re-checks readParentSession, validates with zod, calls service, revalidatePath):
awardAction(badgeId: string, note?: string): Promise<ActionResult>
undoAction(eventId: string): Promise<ActionResult>
deliverAction(unlockId: string): Promise<ActionResult>
lockAction(): Promise<void>
type ActionResult = { ok: true } | { ok: false; message: string } // friendly copy, errors logged with context
```
- [ ] Write the tests: the forecast for the 5th Bedtime badge names the unlocking reward; a capped daily badge has `disabled: true`; the log shows newest first with undo eligibility; `comingUp` excludes complete one-off rewards. Run (FAIL), implement, run (PASS). Commit: `feat: parent queries and actions`.

### Task 5.2: Parent screens

**Files:** Create `src/app/parent/(authed)/layout.tsx`, `page.tsx` and `log/page.tsx`.

- [ ] Build them to match the design screenshots "Parent · Award a badge" and "Parent · Rewards due and award log". The nav has Award a badge · Rewards and log · Admin tool · Lock and exit, and a 'Grown-ups' tag. Filter pills come from categories. Selecting a badge opens the detail panel; on phone width it's a bottom sheet. The **Award badge** button shows a toast with **Undo**, and the caption reads "Then hand over the iPad so {name} can collect it." Log rows show Undo, or "Collected", depending on `undo`. A client-side idle timer locks after 15 minutes.
- [ ] Verify by running `npm run dev` with seed data: award, undo, award to the cap, deliver. Screenshot at 1180×820 and at 390×844. Commit: `feat: parent award and rewards screens`.

---

## Stage 6: Child view
Goal: The Progress, My badges and Rewards screens built from **collected** data only, with live sync.
Success Criteria: An award made in another browser shows as a pending collect within ~5s without a reload. Uncollected awards never change the child's numbers.
Status: Not Started

### Task 6.1: Child queries

**Files:** Create `src/server/queries/child.ts` and `tests/server/child-queries.test.ts`.

**Interfaces (Produces):**
```ts
getChildProgress(db): Promise<{ childName; levels: { level; count; next: string }[];
  categories: { id; name; colour; iconSvg; earned: number; nextReward: { name; colour; iconSvg; progress: number; toGoLabel: string } | null }[];
  latest: { badgeId; name; colour; level; iconSvg; when: string }[] }>
getChildBadges(db, categoryId?: string): Promise<{ id; name; description; level; colour; iconSvg; categoryName; times: number; locked: boolean }[]>
getChildRewards(db): Promise<{ toward: {...rewardProgress, name, description, colour, iconSvg}[];
  earned: { unlockId; name; colour; iconSvg; status: 'due' | 'delivered'; when: string }[] }>
getPendingCelebrations(db): Promise<Array<
  | { kind: 'badge'; awardId; name; description; level; colour; iconSvg; categoryName; recipe: Recipe; nextHint: string }
  | { kind: 'reward'; unlockId; name; description; colour; iconSvg; reasonLabel: string }>>
  // ordered by event, then manual → rollups by level → unlocks
```
`next` copy: "3 more for a Level 2". The L3 row says "The biggest of all" when the count is 0. `when` uses relative words: "Last night" (after 17:00 yesterday), "Yesterday", the weekday within 7 days, otherwise "9 Dec".

- [ ] Write the tests: an uncollected award changes none of `getChildProgress`, `getChildBadges` or `getChildRewards`, but appears in `getPendingCelebrations`. After `collectAward` it counts. An unlock appears in `earned` only after `celebrateUnlock`. Pending order for a 5th-L1 event that unlocks a reward is badge L1 → badge L2 → reward. Run (FAIL), implement, run (PASS). Commit: `feat: child queries from collected data`.

### Task 6.2: Child screens and live sync

**Files:** Create `src/app/(child)/layout.tsx`, `page.tsx`, `badges/page.tsx`, `rewards/page.tsx`, `src/app/api/state/route.ts` and `src/components/LivePoller.tsx`.

**Interfaces:** `GET /api/state` → `{ version: number }`, which requires a valid device cookie (401 otherwise) and sends `Cache-Control: no-store`. `<LivePoller intervalMs={4000} />` polls only while `document.visibilityState === 'visible'` and calls `router.refresh()` when the version changes.

- [ ] Build the screens to match "Child · Progress board", "Child · My badges" and "Child · Rewards" (night sky, nav pills, Grown-ups button → `/parent/login`). Portrait iPad reflows to 2 columns for badges and stacks the progress layout.
- [ ] Verify: pair a browser, award from a second browser session, and watch the version change trigger a refresh within 5s. Screenshot both orientations. Commit: `feat: child progress, badges and rewards screens with live sync`.

---

## Stage 7: Celebrations
Goal: The collect and reward-unlocked moments play recipe-driven, escalating animations with optional sound.
Success Criteria: The Collect, then roll-up, then reward sequence plays in order and marks each item collected or celebrated. With reduced motion, static versions still show and the buttons still work.
Status: Not Started

### Task 7.1: Recipe schema and prebuilt library

**Files:** Create `src/celebration/recipe.ts`, `src/celebration/prebuilt.ts` and `tests/celebration/recipe.test.ts`.

**Interfaces (Produces):**
```ts
RecipeSchema = z.object({
  entrance: z.enum(['pop','drop','spin','zoom-burst']),
  effects: z.array(z.object({ kind: z.enum(['rays','sparkles','confetti','fireworks','stars','balloons']),
    colours: z.array(z.string().regex(/^#[0-9A-Fa-f]{6}$/)).max(5).optional(),
    density: z.union([z.literal(1),z.literal(2),z.literal(3)]), durationMs: z.number().int().min(500).max(6000) })).min(1).max(3),
  banner: z.string().max(24).optional(),
  sound: z.enum(['none','chime','pop','drumroll','fanfare']),
  intensity: z.union([z.literal(1),z.literal(2),z.literal(3)]) })
type Recipe = z.infer<typeof RecipeSchema>
PREBUILT: { key: string; name: string; levelHint: 1|2|3; recipe: Recipe }[]
// 'starburst' L1 (rays+sparkles, chime) — matches design Collect screen
// 'twinkle' L1 (stars, pop); 'bubble-pop' L1 (balloons d1, pop)
// 'confetti-burst' L2 (confetti+rays, drumroll, banner 'LEVEL 2!'); 'spin-up' L2 (spin, sparkles+rays, drumroll)
// 'fireworks-finale' L3 (fireworks+confetti+rays, fanfare, banner 'LEVEL 3!'); 'grand-parade' L3 (balloons d3+confetti+stars, fanfare)
REWARD_RECIPE: Recipe  // Sunshine background confetti per "Child · Reward unlocked"
```
- [ ] Write the tests: every `PREBUILT` entry parses with `RecipeSchema`; an unknown effect kind fails; there are exactly 7 entries; and every level has at least 2. After `seedDemo`, the `animations` table has 7 prebuilt rows, `level_celebrations` maps 2 → confetti-burst and 3 → fireworks-finale, and every seeded badge has an `animation_id` (L1 badges → starburst). Run (FAIL), implement, run (PASS). Commit: `feat: celebration recipe schema and library`.

### Task 7.2: Engine, sound and collect overlay

**Files:** Create `src/celebration/Celebration.tsx`, `src/celebration/effects/*.tsx`, `src/celebration/sound.ts`, `src/components/CollectOverlay.tsx` and `src/app/(child)/actions.ts`.

**Interfaces (Produces):** `<Celebration recipe={Recipe} colour={hex} level={1|2|3} />` plays the entrance (Motion) and effects (CSS for rays, sparkles and stars; canvas-confetti for confetti and fireworks; CSS for balloons). Particle colours default to `plasticTriple(colour)` plus Sunshine. `playSound(name)` synthesises tones with the Web Audio API and does nothing for `'none'` or when the AudioContext can't start. `collectAwardAction(awardId)` and `celebrateUnlockAction(unlockId)` require a valid device and are idempotent. `<CollectOverlay items={PendingCelebration[]} />` shows full-screen. A badge item uses "Child · Collect a badge" with a **Collect** button, which plays the sound, calls the action and advances. A reward item uses "Child · Reward unlocked" with **Hooray!**. With reduced motion there are no loops or particles: the badge and text show statically.

- [ ] Write the test `tests/components/collect-overlay.test.tsx`: given [badge, badge, reward], clicking Collect, Collect, Hooray calls the actions in order with the right ids, then closes. Run (FAIL), implement, run (PASS).
- [ ] Verify visually with headless Chrome against the two design screenshots, then by hand in dev with sound on. Commit: `feat: celebration engine and collect flow`.

---

## Stage 8: Admin
Goal: Full configuration of badges, categories, levels and rewards, with the passcode change and paired devices.
Success Criteria: Every field in the design's three admin screens, plus the spec additions (colour on badges and rewards, specific-badge reward target, paired devices), saves and validates. Saves call `reconcile`.
Status: Not Started

### Task 8.1: Admin services and validation

**Files:** Create `src/server/admin/schemas.ts`, `badges.ts`, `categories.ts` (extending Task 2.1), `rewards.ts`, `src/server/queries/admin.ts` and `tests/server/admin.test.ts`.

**Interfaces (Produces):**
```ts
BadgeInput = z.object({ id: z.string().uuid().optional(), name: z.string().trim().min(1).max(40),
  description: z.string().trim().max(200), categoryId: z.string().uuid(), level: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  colour: hex, iconSvg: z.string().max(20_000).nullable(), iconPrompt: z.string().max(200).nullable(),
  animationId: z.string().uuid().nullable(), kind: z.enum(['daily','perennial']),
  dailyLimit: z.number().int().min(1).max(10).nullable() })  // dailyLimit required iff daily
CategoryInput: name 1–30, colour hex;  LevelsInput: per category l1ToL2, l2ToL3 int 1–50
RewardInput: name 1–40, description ≤200, colour, iconSvg, iconPrompt, requiredCount 1–500, repeatable,
  target: RewardTarget (badge target must reference a non-rollup or rollup badge; category target level null|1|2|3)
saveBadge(db, input): Promise<string>; archiveBadge(db, id)
saveCategory(db, input): Promise<string>; archiveCategory(db, id); saveLevels(db, input[])
saveReward(db, input): Promise<string>; archiveReward(db, id)
setLevelCelebration(db, level: 2|3, animationId: string)
saveGeneratedAnimation(db, { name, prompt, recipe }): Promise<string>
changePasscode(db, code), listDevices(db), revokeDevice (Task 3.2)
```
These rules come from spec §5, §6 and Review Focus 3. Changing the `level` of a badge that already has awards throws `ValidationError('Level can't change once a badge has been earned')`. Roll-up badges can't be archived directly. `archiveCategory` archives its badges and rewards. New badges default `colour` to the category colour. `saveLevels` and `saveReward` call `reconcile`. Archived rows disappear from admin lists and the award screen but remain in history and child collections.

- [ ] Write the tests: each validation rule above; a level change is blocked after an award; reconcile runs after lowering a count (assert the new roll-up exists); an archived badge still shows in `getChildBadges` once earned. Run (FAIL), implement, run (PASS). Commit: `feat: admin services with validation`.

### Task 8.2: Admin screens

**Files:** Create `src/app/parent/(authed)/admin/{badges,categories,rewards}/page.tsx`, `admin/actions.ts` and `src/components/admin/{ColourPicker,IconField,AnimationField}.tsx`.

- [ ] Build them to match "Admin · Badges", "Admin · Categories and levels" and "Admin · Rewards". Make the spec additions:
  - `ColourPicker` offers the 6 plastic swatches plus a custom colour, and warns "White icons are hard to see on yellow" for Sunshine. It goes on the badge, reward and category editors.
  - The reward target select lists "badges of any level", "Level 1/2/3 badges" and each individual badge.
  - The Levels copy reads "Level 1 badges are swapped for a Level 2 when you have enough. They still count toward rewards."
  - The forecast hint is "At about 2 {cat} badges a day, the first Level 2 lands in N days…".
  - A paired devices list with **Forget**.
  - Passcode change.
  - Delete buttons archive, after confirming with a dialog.
  - Until Stage 9, `IconField`/`AnimationField` offer seed icons and prebuilt recipes, with Preview using `<Celebration>`.
- [ ] Verify in dev: create a category (its roll-up badges appear), create a badge with a colour and icon, set levels, create a specific-badge reward, change the passcode, and forget a device. Commit: `feat: admin screens`.

---

## Stage 9: Claude generation
Goal: The Generate, Try again and Preview buttons produce white-silhouette SVG icons and validated recipes. They're stored once on save.
Success Criteria: Generation works with a real key. Tests cover sanitising and failure modes with a mocked client. Nothing is generated at award time.
Status: Not Started

### Task 9.1: SVG sanitiser

**Files:** Create `src/generation/sanitize-svg.ts` and `tests/generation/sanitize-svg.test.ts`.

**Interfaces (Produces):** `sanitizeIconSvg(raw: string): string` throws `InvalidSvgError`. Allowed tags: `svg, g, path, circle, ellipse, rect, polygon`. Allowed attributes: `viewBox, d, cx, cy, r, rx, ry, x, y, width, height, points, transform, fill-rule`. The output root is `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" fill="#fff">`. Strip `fill`/`stroke` on children. Reject input over 20 000 chars or with no drawable child. Use isomorphic-dompurify with an SVG allowlist, then normalise.

- [ ] Write the tests (**Review Focus 5**):
  - `<script>`, `onload=` and `<a href>` are removed.
  - `<image href="http://…">` and `<use href>` are removed.
  - A `viewBox="0 0 24 24"` input is rejected with `InvalidSvgError`. Don't try to rescale.
  - 20 001 chars is rejected.
  - A coloured fill on a child is stripped.
  - Each of the 10 `SEED_ICONS` passes through unchanged in meaning (still has its `d`).
- [ ] Run (FAIL), implement, run (PASS). Commit: `feat: generated SVG sanitiser`.

### Task 9.2: Claude client and routes

**Files:** Create `src/generation/claude.ts`, `src/generation/prompts.ts`, `src/app/api/generate/{icon,animation}/route.ts` and `tests/generation/claude.test.ts`.

**Interfaces (Produces):**
```ts
generateIcon(input: { name: string; description: string; prompt: string }, client?: Anthropic): Promise<{ svg: string }>
generateRecipe(input: { prompt: string; level: 1|2|3 }, client?: Anthropic): Promise<Recipe>
class GenerationError extends Error { kind: 'refused'|'invalid'|'unavailable'|'not-configured' }
// POST /api/generate/icon {name, description, prompt}  → 200 {svg} | 4xx/5xx {message}
// POST /api/generate/animation {prompt, level}         → 200 {recipe} | ... ; both require parent session
```
Read the claude-api skill's `typescript/claude-api/README.md` first. Use `claude-opus-5-5`, structured outputs (`output_config.format`, a JSON schema for `{svg: string}` and one derived from `RecipeSchema`), adaptive thinking, and `fallbacks: "default"`. Check `stop_reason === 'refusal'` before reading the content. The icon prompt states the §10.3 contract: a solid white silhouette, a 100×100 viewBox, no strokes, gradients or text, a simple chunky shape a 5-year-old recognises, and the 10 seed icons as style examples. The recipe prompt lists the allowed enums and the level's intensity expectations. Results pass through `sanitizeIconSvg` / `RecipeSchema.parse`, and a failure becomes `GenerationError('invalid')`. If `ANTHROPIC_API_KEY` is missing, the error is `'not-configured'`. Route messages: refused → "Claude couldn't draw that one. Try describing it differently."; invalid → "That didn't come out right. Try again."; unavailable → "Claude is busy right now. Try again in a moment."; not-configured → "Add an Anthropic API key to turn on generation." Log every failure with input and kind.

- [ ] Write the tests with a fake client: a valid response gives a sanitised svg; `stop_reason: 'refusal'` gives `'refused'`; malformed JSON or a recipe that fails the schema gives `'invalid'`; a thrown `APIConnectionError` gives `'unavailable'`. Run (FAIL), implement, run (PASS).
- [ ] Wire `IconField` (Generate / Try again → preview inside `<Badge>`, kept on Save) and `AnimationField` (Generate → saves as an `animations` row with `source = 'generated'` on Save; Preview plays it). Level-up celebrations on the Categories screen use the same field.
- [ ] Verify with a real key if one is present in `.env.local`. Otherwise record that live generation is untested and needs the key. Commit: `feat: Claude-generated icons and animations`.

---

## Stage 10: Hardening, e2e, deploy readiness
Goal: Proven end to end on iPad viewports, documented and ready for Vercel + Neon.
Success Criteria: `npm test`, `npm run test:e2e`, `npm run lint` and `npm run build` all pass. The README deploy steps are complete. The kitchen-sink page is removed. A whole-branch code review is done.
Status: Not Started

### Task 10.1: Playwright journeys

**Files:** Create `playwright.config.ts` (projects: iPad landscape 1180×820 and iPad portrait 820×1180 WebKit; webServer `npm run dev` with a fresh PGlite dir and a seed) and `tests/e2e/{setup-pair,award-collect,undo,admin-reward}.spec.ts`.

- [ ] Write the journeys:
  - **setup-pair:** first run shows `/setup`, set the passcode, pair, see Progress.
  - **award-collect:** log in as parent, award the 5th Bedtime badge, lock. The child sees Collect, Collect (Level 2), Hooray (reward), and the Rewards page shows it "Ready! Ask a grown-up". Parent marks it delivered, and the child sees "You got this…".
  - **undo:** award, undo (the child sees nothing pending). Award, collect, and the log shows "Collected" with no Undo.
  - **admin-reward:** create a specific-badge reward for 2 × "Kind words", award twice and collect, and the reward unlocks.
  - **lockout:** 5 wrong codes, then the keypad shows a wait message.
- [ ] Run `npm run test:e2e`. Expected: all pass in both projects. Commit: `test: end-to-end journeys on iPad viewports`.

### Task 10.2: Polish, docs, deploy prep

- [ ] Accessibility pass: semantic landmarks, button labels on icon-only controls, focus rings visible on both themes, contrast checked against the tokens. Reduced motion verified by emulating it in Playwright.
- [ ] Empty states: no categories yet (admin prompts "Add your first category"), nothing earned yet (child: "Your first badge is waiting to be earned!"), no rewards. Error boundary pages in the house style.
- [ ] README (story style): what Badgeworld is, how it fits together, local dev with PGlite, env vars, deploy (create a Neon project, set `DATABASE_URL`, `SESSION_SECRET` (32+ random bytes) and `ANTHROPIC_API_KEY` in Vercel, run `npm run db:migrate`, first visit → setup), and how to reset a passcode.
- [ ] Remove `/dev/kitchen-sink`. Run the full suite, lint and build. Request a whole-branch code review (superpowers:requesting-code-review) and fix the findings.
- [ ] Update `.claude/DEVELOPER_LOGS.md`. Mark all stages Complete. Per the house rules, delete `IMPLEMENTATION_PLAN.md` once the user confirms the build. Commit: `docs: README, developer log and deploy guide`.

**Needs the user (the only blocking inputs):** Neon `DATABASE_URL` and a Vercel project for deployment; `ANTHROPIC_API_KEY` for live generation. Everything before deployment runs without them.
