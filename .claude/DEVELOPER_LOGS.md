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

## 2026-12-17 — The grown-up screens (Stage 5)

The award screen's job is to make a parent confident *before* they tap. So every card says whether today's allowance is used ("Daily · earned today" greys it out), and the detail panel forecasts the consequence in plain words: "This will be Sam's 5th Bedtime badge. It unlocks Movie night pick." That forecast is honest about level-ups — it imagines the award, then imagines the Level 2 it would trigger, and only then asks which rewards tip over. A reward that only a level-up can unlock is still promised correctly.

Mis-taps get two safety nets. A toast with Undo appears straight after every award, and the log keeps Undo on each row for as long as it is still fair — until the child collects, a reward is delivered, or a later level-up has used the badge. Rather than answer "can this be undone?" with four queries per row, the rules now run in bulk for the whole page; `canUndo` is a thin wrapper over the same function, so there is one rulebook.

On a phone the detail panel becomes a bottom sheet; on the iPad it sits beside the grid as the design shows. The parent view locks itself after fifteen quiet minutes, matching the server session, because an iPad gets handed back to a child.

Every parent button is a server action that re-checks the grown-up cookie itself — an action is a public endpoint, whatever page rendered it — and any failure arrives as a sentence, never a stack trace. Times are shown in the household's timezone, not the server's ("Today, 19:05"), which the tests pin with a Sydney-versus-London case.

## 2026-12-17 — The child's world (Stage 6)

The child's screens obey one rule: nothing changes until it has been collected. Every number on the night-sky screens is computed from collected awards only, so when a parent taps Award on their phone the iPad doesn't quietly tick up a counter — it waits for the reveal. The level totals count every badge ever collected, so they never go backwards; the "3 more for a Level 2" hint counts a used-up badge as still waiting until its level-up has itself been collected, which keeps the story consistent from the child's side.

Live sync is deliberately humble. Every four seconds the iPad asks the server for one integer, the state version that every change bumps, and only refreshes the page when it moves. It rests while the screen is hidden and checks at once when the iPad wakes. No websockets, nothing to keep alive on Vercel, and an award shows up on the iPad in about two seconds.

Running it for real exposed a nasty dev-only bug. Next bundles pages and route handlers separately, so the "cached" database connection was really two connections — two PGlite instances on the same folder, one seeing stale data and, eventually, corrupting it. The connection now lives on `globalThis`, one per process. (Neon in production was never affected, but sharing its pool is better there too.)

## 2026-12-17 — The collect moment (Stage 7)

This is the moment the whole app exists for, so it got the most care. Each celebration is a recipe — an entrance, up to three effects, an optional banner and a sound — validated by a strict schema. That choice pays off twice: seven built-in recipes escalate from a gentle Level 1 starburst to Level 3 fireworks, and later Claude can invent new ones without ever being able to ship code to a child's iPad, only new settings of the same knobs.

The overlay plays whatever is waiting, one moment at a time and in the order it happened: the badge, the level-up it caused (with a "LEVEL 2!" banner and confetti), then any reward on a Sunshine-yellow screen. Each tap saves just that item, idempotently, so a double tap or a dropped connection can't collect twice; a failed save keeps the child on the same screen with a gentle "try again". The overlay remembers what it has handled by id, so a background refresh mid-sequence can't replay anything.

Sounds are synthesised with the Web Audio API: a two-note chime, a pop, a drum roll, a little fanfare. No audio files. They play from the tap itself because iPads only allow sound after a gesture, and if audio can't start they simply stay silent. With "reduce motion" switched on, the badge and words appear still, with no particles and nothing looping, and every button still works.

## 2026-12-17 — The admin tool (Stage 8)

The admin is where a parent can do real damage without meaning to, so its rules live in the services and the forms simply mirror them. A badge that has been earned keeps its level and category, because history depends on them; the editor greys out both selects and says why, rather than letting a parent type a change the server will refuse. Level-up badges belong to their category: you can recolour or rename them, but not move or delete them. Every refusal comes back as a sentence a parent can act on: "Give the badge a name." or "There's already a category called Chores."

That last one was found by running the screens, not by thinking about them. A test run left a category behind, the next run made a second "Chores", and the badge editor's category menu suddenly had two identical choices. Live category names are now unique (case-insensitive), and archiving one frees its name.

"Delete" never deletes. Badges, rewards and categories are archived after a confirm dialog that says exactly what happens: the thing leaves the award screen, but anything already earned stays in the child's collection and keeps counting. Archiving a category takes its badges and the rewards that count them along with it. The child's badge shelf now shows earned badges even from archived categories, so nothing a child won ever disappears.

The Levels panel answers the question a parent actually has: how long will this take? It reads the last fortnight's pace for the category you're editing and says, "At about 2 Bedtime badges a day, the first Level 2 lands in 3 days and the first Level 3 in about 2 weeks." The sentence updates as you type a new count. Saving reconciles at once, so if you lower a count that's already met, the level-up is made there and then.

Colour is chosen from the six plastic swatches or any custom colour, with a gentle warning on Sunshine yellow because every icon is a white silhouette. Until Claude generation arrives in Stage 9, icons come from the starter set and celebrations from the seven prebuilt recipes. Preview plays the real celebration, with its sound, on the night sky.

One layout trap is worth remembering. The editor panels slide in with a CSS animation that leaves a `transform` behind, and a transformed ancestor quietly turns `position: fixed` into "fixed to this box". The Preview modal was squeezed into the editor column. Modals now render into `<body>` through a portal.

The grown-up passcode is typed twice before it changes, because a typo there would lock the grown-ups out. Paired iPads are listed with when they were paired and last seen, and Forget revokes one on the spot; that iPad's next poll gets a 401 and it needs the passcode again.

## 2026-12-17 — Claude draws the icons (Stage 9)

Icons and celebrations can now be made to order. A parent types "a ringed planet with stars", taps Generate, and Claude Opus 5.5 draws a white silhouette that drops straight into the badge preview; "Try again" asks for another take. Celebrations work the same way: "sleepy stars, soft chime" becomes a recipe that shows up as "New: Sleepy stars, soft chime" and can be previewed at once. Nothing is stored until the parent presses Save, and nothing is ever generated when a badge is awarded. The child's iPad only plays what is already in the database.

We trust Claude, and we check anyway. Requests use structured outputs, so the reply is JSON in a known shape. Even so, every icon goes through the SVG sanitiser and every recipe through the same schema the prebuilt ones obey. That sanitiser is the single door into the database for any icon, typed or generated. It lets through only white shapes on the 100×100 grid, and it refuses rather than "fixes" anything else: a 24×24 drawing is rejected, not rescaled, because a silent rescale is how odd-looking badges sneak in. The level decides the recipe's intensity, whatever came back.

Failures are expected and kept calm. A refusal, a malformed reply, a busy API and a missing key each have their own kind and their own sentence ("Claude is busy right now. Try again in a moment."). Each is logged with what the parent asked for, so a bad prompt can be traced later. Server-side `fallbacks: "default"` lets the API retry a declined request on another model before we ever see a refusal.

Live generation has not been tried yet: there is no API key in this environment. Every path up to the API call is tested with a fake client, and the "no key" path was checked in a real browser.

## 2026-12-17 — Proven on an iPad, ready to deploy (Stage 10)

The journeys that matter now run end to end in WebKit, the engine inside every iPad, in landscape and portrait:

- a first-run setup and pairing
- the fifth Bedtime badge rolling into a Level 2 and unlocking Movie night, through to the grown-up marking it delivered
- undo before and after the child collects
- a grown-up building a reward in admin and watching it unlock
- passcode lockout
- the collect moment with reduced motion switched on

Each journey starts from a known world. The dev server holds PGlite's single connection, so the tests can't write to the database directly; instead a reset route loads one of three scenarios. That route answers 404 unless `BADGEWORLD_E2E=1` outside production, and it loads its own code only once past that check.

One build warning taught a lesson. Letting an environment variable choose the local database folder made Turbopack trace the whole project into the server bundle, because it could no longer see which files a dynamic path might touch. The variable now names only a plain folder inside `.data`, which keeps the trace small and rules out path tricks.

The polish pass:

- Every page has one main landmark and a heading. The admin screens got visually hidden ones.
- Contrast was measured against the colour tokens, not eyeballed. Two pairs fell short: Rocket-blue button text below large size, and pale placeholders. Both were fixed.
- New empty states say what to do next ("Add your first category", "Your first badge is waiting to be earned!").
- Error pages log the error's digest and offer Try again in the house style: a gentle night-sky "Oops! Something wobbled." for the child, and a calm "your badges and rewards are safe" for grown-ups.

The kitchen-sink page is gone. The README now tells the whole story, from `npm install` to an iPad on the home screen.

## 2026-12-17 — A second pair of eyes (final review)

A fresh reviewer read the whole branch cold. It found no data-corrupting bugs. The award engine's row lock and the undo rules held up. It did find ten things a real family would trip over. All ten are now fixed, each with a failing test first.

The most important was a Next.js subtlety. Layouts don't re-run when you navigate within the app, so the signed-in check in the grown-up layout could be skipped. Picture an iPad asleep on the grown-up screen. The session expires, the child wakes it and taps "Rewards and log", and the page renders anyway. Every protected page now gets its database handle through `parentDb()` or `deviceDb()`, which check access first. A structural test fails if a page ever reaches for the database without one.

The rest, in short:

- **Settings.** The child's name and the household timezone can now be changed in admin. Setup had guessed the timezone from whichever browser ran it, and it decides when each day starts.
- **Passcode change.** It now asks for the current code, so a child on an unlocked screen can't lock the grown-ups out.
- **Neon connections.** The pool now has an error listener. Without one, a connection dropped by Neon's auto-suspend would have crashed the server.
- **Polling.** Each poll is now two plain reads. "Last seen" is written at most hourly, and the version check no longer upserts.
- **Archiving.** Archiving a badge also archives rewards that need exactly that badge. Otherwise the child would stare at a goal that can never pay out.
- **Finished rewards.** A one-off reward that has already unlocked stays finished, even if its count is later raised.
- **Undo.** Undoing a mis-tapped award now frees the badge's level and category for editing again.
- **Generation timeout.** Claude calls give up after 100 seconds with no retries. A slow reply now gets the friendly "try again" instead of a bare platform timeout.

Checking those fixes on an iPad-sized WebKit screen turned up a bug no unit test could. The timezone list differed between Node and Safari, so React threw away the server's HTML and rebuilt the form. The list now comes from the server. Safari also drew every dropdown shorter than the fields beside it, so they now get our own chevron.

## 2026-12-17 — New rewards start at zero

The final review raised a question only the family could answer. Say Sam already has twenty Bedtime badges, and a grown-up adds "Park trip for 5 Bedtime badges". Should it unlock on the spot, maybe four times over? The answer was no: a reward counts badges from when it's added.

Each reward now carries a `counts_from` moment, set when it's created and kept when it's edited. Renaming a reward or tweaking its count doesn't wipe the progress the child can already see. The domain rule is one comparison inside `countMatching`, and its new third argument is required. That made the type checker walk me to all six places that count rewards, so none could be missed:
- creating unlocks
- trimming unlocks after an undo
- the child's progress bars
- the child's "next reward" line
- the grown-up's "Coming up" list
- the "this award will unlock…" forecast

The migration needed one careful line. A plain `DEFAULT now()` would have reset every existing reward to zero, sending progress bars backwards, which is the one thing Badgeworld promises never happens. So rewards that existed before this change are backfilled to count from the start of time. A test runs the real migration SQL against Postgres to prove it.

Grown-ups see the rule where it matters. Under "Unlocks when…", a new reward reads "Only badges earned from now on count toward it", and an existing one says when it started counting.

## 2026-12-17 — First contact with production

The first real setup on Vercel failed twice, for two different reasons, and both had been foreseen on paper.

First, `SESSION_SECRET` was missing. Setup got as far as saving the passcode, the child's name and the celebrations, then failed while signing the device token. Setup isn't one transaction (a deferred minor from the final review). That left a paired device whose token was never signed, a harmless dead row the family can forget.

Second, every admin save crashed: "Failed to load external module jsdom… ERR_REQUIRE_ESM". This was the reviewer's Important #5 coming true. The SVG cleaner used isomorphic-dompurify, which needs jsdom on the server, and jsdom's dependency chain would not load on Vercel's runtime. My laptop runs Node 25, which takes it in its stride, so local tests could never see it.

The fix removed the dependency rather than tuning the bundler. The allowlist rebuild was always the real guarantee: the output contains only our own tags and attributes, with every value escaped. So the cleaner now reads markup with a small tokenizer and drops anything off-list together with its contents. A seeded fuzz test throws 3,000 hostile combinations at it and requires every result to match the allowlisted grammar exactly or be refused.

Then came the live walkthrough against production with the family's passcode. Everything was named "Zz Test", every award was undone before collection so the child never saw it, and everything was archived afterwards. 18 of 18 checks passed:
- an award reached the paired iPad in 1.3 seconds
- Claude drew an icon in 43 seconds on Vercel
- the counts-from rule showed up in the reward editor

## 2026-12-17 — One bar per reward

The first real reward exposed a lie in the Progress screen. A parent made "Extra piece of chocolate: 5 toothbrush badges" and then looked at the Bedtime card. It showed a single bar under the word "Bedtime", saying "4 more badges to go". The bar was about one badge, but the card was about a whole category. Once a second reward came along, the card could only ever show one of them, and nothing said which badges actually counted.

Now every category card lists each reward that's linked to it as its own slim bar, labelled in the reward's own terms: "2 of 5 Tidy room badges", "0 of 3 Level 1 Bedtime badges". Rewards are sorted nearest first, at most three to a card. Any beyond that become a "+N more rewards on the Rewards page" link, so a busy category can't push everything else off the screen. A card with nothing to work toward says so instead of showing an empty bar.

The cards no longer stretch either. The panel had been told to grow to the height of its grid row, which is why a single-reward card stood half a screen tall next to "Latest badges".

The query does the counting (`rewardsFor` in `child.ts`), using the same `badgeCount` copy as the Rewards page, so both screens describe a reward the same way.

## 2026-12-21 — Clearing the clock on the home screen

Added to an iPhone home screen, Badgeworld opened full screen and the title slid straight under the clock. That was half by design: the app asks for a see-through status bar (`black-translucent`) and edge-to-edge layout (`viewport-fit=cover`), so the night sky can fill the whole glass. The missing half was getting the content back out of the way.

Every full-screen wrapper now adds the device's safe-area insets to its own padding: the child and parent layouts, the passcode screens, the collect and reward moments, the error pages, the admin dialog and the parent's bottom sheet. The insets live in four CSS variables (`--safe-top` and friends) so there's one place to read them, and so a test browser can fake an iPhone by overriding them.

The clock is always white in this mode, which disappears against the light parent pages. A fixed night-blue band now sits behind the status bar, the height of the top inset. Over the night sky it's invisible; on the light pages it reads as a header strip. Scrolled content slides under it the way it would in a native app. In an ordinary browser tab every inset is 0, so nothing changes there.

## 2026-12-21 — One time only, and rewards that have been handed over

**A third badge type.** Some moments only happen once: a first day of school, a first lost tooth. Badges were either daily (capped per day) or anytime, so a special-occasion badge sat on the award screen forever, ready to be tapped by mistake. Now there's a third type, "One time only".

The rule lives where the daily cap lives: inside the award transaction, behind the household lock. Two parents tapping at the same instant still produce exactly one award; a test races two awards to prove it. The award screen leaves the badge out once it has a standing award. Undo is for mis-taps, so an undone award doesn't count, and the badge comes back.

The database change is one line, `ALTER TYPE badge_kind ADD VALUE 'once'`. It went to Neon before the code, which is safe because the old code never reads the new value. In the editor, the new choice explains itself in one line: "For special occasions. It leaves the award screen once it's been given."

**Delivered rewards.** The question was whether rewards that have been handed over grey out and drop to the bottom of the child's Rewards screen. Half true. They did sort below the ones still waiting for a grown-up (now pinned by a test), but they were drawn as a bright green tick badge on a full-colour card. Now they show the reward's own badge in grey, dimmed, with "✓ You got this today". The bright yellow "Ready! Ask a grown-up" cards above are clearly the ones still to come.

## 2026-12-21 — One badge, one reward

A one-time-only badge is earned once, ever, so a reward for "3 First lost tooth badges" could never unlock. The family's rule: it's one to one. That's now enforced from both directions.

- **Saving a reward** for a one-time-only badge refuses any count but 1, with a message that says why.
- **Switching a badge** to one time only is refused while a live reward still needs more than 1 of it. The message names the reward, so the fix is obvious.
- **In the reward editor**, picking a one-time-only badge sets "How many" to 1 and locks it, and hides "Earn it again", which could never happen. A line explains that the reward unlocks the moment the badge is earned.

The usual "only badges earned from now on count" line stays visible for these rewards too. If the badge has already been given, a new reward for it will never unlock, and the parent should be able to see that before they save.

## 2026-12-21 — A badge for the home screen

Save Badgeworld to an iPhone home screen and it used to show a blurry screenshot of whatever page was open. Now it has an icon: one Sunshine yellow, level-one badge with a white star, sitting on the night-sky navy the app opens to. The icon follows the badges' own recipe: the plastic lip, the gloss, the drop-shadowed silhouette.

There is one master, `src/app/icon.svg`, drawn by hand. Browsers use it directly. iOS insists on a PNG, Android reads PNGs from a manifest, and old tab strips ask for an `.ico`. So `npm run icons` opens headless WebKit (already installed for the iPad tests), paints the SVG at 180, 192, 512 and 16/32/48 px, and writes `apple-icon.png`, `public/icons/*.png` and a PNG-packed `favicon.ico`. That replaces the default Next.js favicon from the scaffold. The outputs are committed, so Vercel never needs a browser. Next.js picks up `icon.svg`, `apple-icon.png`, `favicon.ico` and the new `manifest.ts` by file name and writes the `<link>` tags itself.

The square is full-bleed on purpose, because iOS and Android cut their own corners. The badge sits inside the central 80% circle, so the 512px image doubles as Android's maskable icon.

## 2026-12-22 — Which box is which, on a phone

The Levels grid has two boxes per category: Level 1 badges for a Level 2, and Level 2 badges for a Level 3. On an iPad those headings sit above the columns. On a phone the heading row was hidden, because each category name takes a line of its own and the columns no longer line up under it. Nothing took its place, so the second box was a mystery number. A heading row at the top wouldn't help either: by the fifth category it has scrolled away. So on phones each box now carries its own short label ("Level 1s for a Level 2", "Level 2s for a Level 3"). The iPad layout is unchanged, and screen readers still get the full name from each input's aria-label.

## 2026-12-22 — The hint that pointed nowhere in particular

Under each level total on the Progress screen sat a line like "8 more for a Level 2". It looked like a promise about Ren's badges in general. But levels are set per category, and the line had quietly picked whichever category was closest to its next level-up, without saying which. A parent reading it couldn't tell which category it meant.

It's gone. The totals row is now just the counts: how many Level 1, 2 and 3 badges. Level-up hints survive in one place, the collect moment, where the category is obvious because it's the badge Ren just earned. `nextLevelCopy` was deleted with it, and `LevelTotal` lost its `next` field.
