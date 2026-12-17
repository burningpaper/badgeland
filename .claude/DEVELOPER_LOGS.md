# Badgeworld — Developer Logs

A running diary of how Badgeworld got built: what changed, why, and the choices behind it.

## 2026-12-17 — Foundations and the rulebook (Stages 0–1)

The first surprise was Next.js itself: version 16.5 arrived with Cache Components switched on and `middleware.ts` renamed to `proxy.ts`. Badgeworld is the opposite of a cacheable site — every screen is one family's live data behind a cookie — so Cache Components went off on day one rather than wrapping every page in Suspense to please it.

The database question had a tidy answer. Production is Neon, but nothing in the build should wait for an account to exist, so tests and local development run on PGlite: genuine Postgres compiled to WebAssembly. The same migrations, the same SQL, no Docker, no keys. Every test gets its own fresh in-memory database in about a tenth of a second.

Then the rules, written as pure functions before any screen exists. Levelling up takes the *oldest* unconsumed badges first. Rewards count every badge ever earned — including the automatic level-ups and the badges those level-ups used up — which is what makes "the progress bar never goes backwards" true by construction rather than by care. Daily limits use the household's calendar day, so a 23:59 toothbrushing and a 00:01 one are different days, and the spring-forward Sunday is correctly 23 hours long.
