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
