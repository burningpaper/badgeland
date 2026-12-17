# Badgeworld — Developer Logs

A running diary of how Badgeworld got built: what changed, why, and the choices behind it.

## 2026-12-17 — Foundations and the rulebook (Stages 0–1)

The first surprise was Next.js itself: version 16.5 arrived with Cache Components switched on and `middleware.ts` renamed to `proxy.ts`. Badgeworld is the opposite of a cacheable site — every screen is one family's live data behind a cookie — so Cache Components went off on day one rather than wrapping every page in Suspense to please it.

The database question had a tidy answer. Production is Neon, but nothing in the build should wait for an account to exist, so tests and local development run on PGlite: genuine Postgres compiled to WebAssembly. The same migrations, the same SQL, no Docker, no keys. Every test gets its own fresh in-memory database in about a tenth of a second.

Then the rules, written as pure functions before any screen exists. Levelling up takes the *oldest* unconsumed badges first. Rewards count every badge ever earned — including the automatic level-ups and the badges those level-ups used up — which is what makes "the progress bar never goes backwards" true by construction rather than by care. Daily limits use the household's calendar day, so a 23:59 toothbrushing and a 00:01 one are different days, and the spring-forward Sunday is correctly 23 hours long.

## 2026-12-17 — The award engine (Stage 2)

Everything a parent's tap causes now happens in one transaction, and every transaction starts by locking the single settings row. It's a blunt instrument — a household-wide mutex — and exactly right for a family app: it means a phone and an iPad tapping "Award" in the same instant can't both sneak under a once-a-day limit, and two awards can't both see "4 waiting" and each make a Level 2.

The design's most interesting tension surfaced in Undo. The design shows Undo on every row of the log; the spec's spirit says nothing the child has seen is ever taken away. The rule we landed on: undo works until the child collects. Building it exposed two traps the plan hadn't named. First, a badge can be quietly used up by a *later* level-up — undoing the earlier one would orphan the later Level 2 — so undo refuses until the later award is undone first. Second, a later reward unlock may have been counting the badge being removed. Those surplus unlocks are trimmed, newest first, but only if the child hasn't celebrated them yet. If they have, they stay. Progress never goes backwards.

Reconcile reuses the same level-up and unlock code so that lowering a threshold in admin takes effect immediately — and arrives on the child's iPad as something to collect, not as a silent number change.

## 2026-12-17 — Locks and keys (Stage 3)

A five-digit code is only 100,000 guesses, so the code alone is not the defence — the lockout is. After four wrong tries the keypad goes quiet for a minute, then two, then four, doubling to a ceiling of an hour. The counter lives in the database row, not the browser, so closing the tab doesn't reset it. The code itself is stored as an scrypt hash with its own salt and compared in constant time.

Two kinds of trust live in two cookies. The parent's session is short-lived (15 idle minutes, refreshed on every request by the proxy) because a parent hands the iPad back to a child. The device cookie lasts over a year because the iPad *is* the child's: it is paired once with the code, its token stored only as a hash, and it can be revoked from admin. Both are signed JWTs, httpOnly, and never readable from page scripts.

## 2026-12-17 — Plastic (Stage 4)

The design's badges are pure CSS — a shell, a raised face, a gloss and a white silhouette — so they were ported recipe for recipe rather than re-imagined. One `Badge` component paints any colour: a designed palette colour gets its hand-tuned highlight and shadow, and anything else gets a triple derived in HSL, so a parent's custom pink still looks like the same toy. Shape carries the level (circle, rounded square, shield), so a colour-blind child can still tell a Level 3 apart.

The keypad taught a small lesson. Its first draft read the digits from React state, and a fast double-tap could land before the re-render — the second digit was lost. Digits now live in a ref, updated synchronously, and a failed attempt resets the pad by remounting it with a new key instead of a fiddly "attempt" prop.

Two framework snags fell out of running the real thing. PGlite finds its WebAssembly beside its own files, which breaks once Next bundles it, so it is listed as a server-external package. And the production build tried to prerender the home page, reaching for a database at build time; pages now get the database through `requestDb()`, which calls `connection()` first so Next knows to wait for a real request.

First-run setup, parent sign-in and device pairing all now work end to end in a browser: name, code, confirm, cookies set, redirected.
