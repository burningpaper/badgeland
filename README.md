# Badgeworld

Badgeworld is a badge-and-reward world for one small person and their grown-ups.

A grown-up taps **Award** on their phone. A few seconds later the iPad on the kitchen counter lights up: *You earned a badge!* The child taps **Collect**, the badge spins in with a chime, and if it was the fifth Bedtime badge it turns into a shiny Level 2 badge with confetti. If that was enough for Movie night, the screen goes Sunshine yellow: *Reward unlocked!*

Everything else in the app exists to make that moment reliable, and to make it easy for a grown-up to shape the world behind it.

---

## How it fits together

It's one Next.js app with two front doors.

- **The child's iPad** (`/`, `/badges`, `/rewards`): a night-sky world showing progress, the badge collection and rewards. The iPad is *paired* once with the grown-up passcode and stays paired. It never sees anything until it has been collected, so nothing on screen changes behind the child's back.
- **The grown-up view** (`/parent`, behind a 5-digit passcode): award badges, undo mistakes, see rewards that are due, and mark them delivered. The **Admin tool** inside it is where badges, categories, level-up counts, rewards, the child's name and timezone, the passcode and paired iPads are managed. It locks itself after 15 quiet minutes, because iPads get handed back to children.

The pieces behind those doors:

| Piece | Where | What it does |
|---|---|---|
| Domain rules | `src/domain/` | Pure functions: daily limits in the household's timezone, level-up roll-ups, reward counting. No database, no React. |
| Services | `src/server/` | Award, undo, collect, reconcile, admin saves. Each one is a transaction that bumps a state version. |
| Read models | `src/server/queries/` | What each screen needs, computed in one place. |
| Live sync | `/api/state` + `LivePoller` | The iPad asks for one number every four seconds and only refreshes when it changes. There are no websockets to keep alive on Vercel. |
| Celebrations | `src/celebration/` | A celebration is *data*: an entrance, up to three effects, a banner and a sound, checked against a schema. |
| Generation | `src/generation/` | Claude draws icons and designs celebrations, in admin only. Everything it returns is sanitised or validated before it can be saved. |
| Data | `src/db/` | Postgres via Drizzle: Neon in production, [PGlite](https://pglite.dev) (Postgres compiled to WebAssembly) on your laptop. |

A few rules shape everything else:

- **Level 1 badges are swapped for a Level 2** when there are enough, but the used-up badges still count toward rewards. Progress never goes backwards.
- **A new reward starts at zero.** It counts only badges earned from the moment it's added, so adding a reward never pays out straight away.
- **Daily badges are capped per day** in the household's timezone. A missed day doesn't matter.
- **One-time-only badges are for special occasions.** Once given, they leave the award screen for good, unless that award is undone.
- **Deleting archives.** Anything a child has earned stays in their collection.
- **Nothing is generated at award time.** Claude is only called when a grown-up presses Generate in admin, and the result is stored.

`.claude/DEVELOPER_LOGS.md` tells the story of each stage: what was built, why, and what went wrong along the way.

---

## Running it locally

You need Node 22+.

```bash
npm install
cp .env.example .env.local
```

In `.env.local`, set `SESSION_SECRET` to 32 or more random characters (`openssl rand -base64 48` makes a good one). Leave `DATABASE_URL` empty: without it, Badgeworld uses a local PGlite database in `.data/pglite` and migrates it automatically.

```bash
npm run seed   # optional: the sample world (Bedtime, Mornings, Kindness)
npm run dev
```

Open http://localhost:3000. The first visit shows the setup screen: enter the child's name and choose a grown-up code. That browser becomes both the first paired device and a signed-in grown-up. To try the child's side in another browser, open `/pair` and enter the code.

Set `ANTHROPIC_API_KEY` to turn on the Generate buttons. Without it they explain politely that a key is needed, and everything else works.

> PGlite allows one process at a time. Stop `npm run dev` before running scripts like `npm run seed` against the local database.

### Environment variables

| Variable | Needed | What it's for |
|---|---|---|
| `DATABASE_URL` | Production | Neon connection string. Production refuses to start without it. |
| `SESSION_SECRET` | Always | Signs the grown-up and device cookies. 32+ random characters. Changing it signs everyone out and unpairs every iPad. |
| `ANTHROPIC_API_KEY` | Optional | Turns on icon and celebration generation (Claude Opus 5.5). |
| `BADGEWORLD_E2E` | **Never in a deployment** | Only the end-to-end tests set this. It enables a route that wipes the database. |

---

## Tests

```bash
npm test             # unit and service tests (Vitest), each on a fresh in-memory Postgres
npm run lint
npm run build
npm run test:e2e     # journeys on iPad landscape and portrait in WebKit
```

The end-to-end suite starts its own dev server on port 3400 with a throwaway database in `.data/e2e-pglite`. It walks through:

- first-run setup and pairing
- the fifth Bedtime badge levelling up and unlocking a reward, through to delivery
- undo, before and after collecting
- a grown-up building a reward in admin
- passcode lockout
- the collect moment with reduced motion

The first time, install the browser with `npx playwright install webkit`.

---

## Deploying to Vercel and Neon

1. **Create the database.** In [Neon](https://neon.tech), create a project and copy its pooled connection string.
2. **Create the tables.** From your machine:
   ```bash
   DATABASE_URL="postgres://…" npm run db:migrate
   ```
   Optionally add the sample world with `DATABASE_URL="postgres://…" npm run seed`.
3. **Create the Vercel project** from this repository. Under *Settings → Environment Variables*, add:
   - `DATABASE_URL`: the Neon connection string
   - `SESSION_SECRET`: a fresh 32+ character random string (don't reuse your local one)
   - `ANTHROPIC_API_KEY`: if you want generation
4. **Deploy**, then open the site. The first visit is the setup screen: name the child and choose the grown-up code.
5. **Pair the iPad.** On the iPad, open the site in Safari, enter the grown-up code, then *Share → Add to Home Screen* so it opens like an app.

After a schema change, run `npm run db:migrate` against Neon again before deploying.

Icon and celebration generation can take up to a minute. The generate routes allow 120 seconds; if your Vercel plan caps functions lower, a slow generation shows a friendly "try again" message rather than breaking anything.

### Forgot the passcode?

```bash
DATABASE_URL="postgres://…" npm run reset-passcode
```

This clears the code and any lockout. (The lockout after repeated wrong codes is shared by every keypad in the house, so a child mashing the pairing screen can lock the grown-ups out for a while too; this also clears it.) The next visit shows the setup screen so you can choose a new one. Badges, rewards and paired iPads are untouched. Run it only when you can open the site straight away: until a new code is set, whoever visits first chooses it.
