# Real or AI? Daily

**Spot the machine in 5 quick rounds every day — built natively for Reddit Interactive Posts on Devvit Web.**

> Built for **Reddit’s Game of the Day Hackathon 2026** (`@devvit/web@0.15.6`).

## What Is Real or AI? Daily?

Every day at `00:00 UTC`, a fresh 5-round editorial edition drops inside your subreddit’s interactive post. Each edition presents five bite-sized specimens drawn from four categories:

1. **Ad Copy** — billboards, transit ads, podcast reads, and sponsored feed blurbs
2. **Headline** — local news briefs, tech wires, and culture essays
3. **Product Claim** — packaging backs, hangtags, care labels, and spec sheets
4. **Human-vs-AI Trap** — deliberate curveballs (robotic human corporate memos vs. try-hard AI Reddit slang)

For each specimen, you stamp your verdict: **HUMAN (Real Copy)** or **AI (Synthetic)**. Immediately after you guess, the card reveals:
- Whether you nailed it or got fooled
- The **Forensic Tell** — a crisp 1–2 sentence breakdown of the exact giveaway
- The **Live Community Split** — what percentage of Redditors in your subreddit spotted it

Finish all 5 rounds to earn your edition rank, extend your UTC daily streak, see the subreddit’s Daily & All-Time leaderboards, and post a **spoiler-free Wordle-style result card** straight into the post’s comments with one tap.

## How to Play

1. Open the interactive post in the subreddit feed (shows today’s Issue #, live player count, community average, and your current streak).
2. Tap **Play Issue #N** to launch the focused 5-round proof sheet.
3. Read each specimen and tap **HUMAN** (`1` / `R`) or **AI** (`2` / `A`).
4. Review the forensic tell and live community vote split, then tap **Next Specimen** (`Enter` / `Space`).
5. On the Final Verdict card:
   - Tap **Post Score to Comments** to drop your spoiler-free grid (`🟩🟩🟥🟩🟩`) into the Reddit thread (guarded to once per day per user).
   - Tap **Copy Spoiler-Free Grid** to share anywhere.
   - Switch to **Ranks** for Today’s speed-tiebroken standings & All-Time career totals.
   - Switch to **Archive** to play past UTC editions in **Practice Mode** (never alters your official daily streak or leaderboard).

## Key Features

- **40 Handcrafted UTC Daily Editions (200 Unique Specimens):** Dedicated editions covering `2026-12-01` through `2027-01-09` (covering launch, submission, judging, and New Year’s) plus a deterministic FNV-1a daily generator so new balanced editions continue forever.
- **Zero-Leak Server-Side Anti-Cheat:** The entire puzzle bank lives strictly in `src/server/puzzles/` (never bundled into `dist/client`). The client receives prompts without answers or explanations; `POST /api/guess` validates and reveals each round server-side.
- **Subreddit-Scoped Devvit Redis Persistence:**
  - Per-user daily runs & idempotent replay protection
  - UTC streak tracking (consecutive UTC days increment; missed days reset cleanly)
  - Live per-item community vote histograms (`real` vs `ai`)
  - Sorted-set Daily Leaderboard (score primary, completion speed tie-breaker) and All-Time Leaderboard
  - Once-per-day Redis guard on comment sharing
- **Native Devvit Web 0.15.6 Integration:**
  - Dual post entrypoints (`default` inline splash card + `game` expanded full experience)
  - Moderator menu action (**Create Real or AI? Daily Post**)
  - Automatic initial post creation on subreddit install (`onAppInstall` trigger)
  - Zero external paid API keys required — 100% self-contained with Devvit Redis

## Architecture

```text
devvit.json                       # Devvit Web 0.15.6 manifest (post, server, permissions, menu, triggers)
vite.config.ts                    # Vite + React + Tailwind CSS v4 + @devvit/start/vite
src/
  shared/
    types.ts                      # Shared API & game contracts (zero answers/explanations leaked)
    dates.ts                      # UTC edition calendar, issue numbering, yesterday/archive helpers
    share.ts                      # Spoiler-free Wordle grid formatter & player titles
  server/
    index.ts                      # Pure Devvit Web server entry (@devvit/web/server + Hono)
    standalone.ts                 # Standalone web preview & Coolify server (MemoryRedisStore)
    app.ts                        # Shared Hono router (/api/* + /internal/*)
    core/gameService.ts           # Anti-cheat grading, streaks, community splits, leaderboards
    store/redisStore.ts           # RedisStore interface + Devvit adapter + in-memory/file store
    puzzles/                      # Server-only 40 UTC daily puzzles (200 unique items)
  client/
    splash.html / splash.tsx      # Inline Reddit post preview card
    game.html / game.tsx          # Expanded 5-round editorial game, verdict, leaderboard & archive
    components/                   # SpecimenCard, ResultsPanel, LeaderboardPanel, ArchivePanel
    lib/                          # Typed API client & Devvit WebView bridge
tests/                            # Vitest unit & full API integration test suite
```

## Local Development & Preview

### Prerequisites
- Node.js `>= 22.12.0`
- npm `>= 10`

### Install, Typecheck, Test & Build
```bash
npm install
npm run typecheck
npm test
npm run build
```

### Run Standalone Web Preview (No Reddit Login Needed)
```bash
npm run preview:web
# Opens on http://localhost:3000
# Pass ?user=alice or ?user=bob in the URL to simulate multiple Redditors on the leaderboard
```

### Run on Reddit with Devvit CLI
```bash
npx devvit login
npx devvit upload
npx devvit playtest <your-test-subreddit>
```

## Originality & Data Declaration

All source code, UI design, server logic, tests, and all **200 handcrafted puzzle items across 40 UTC daily editions** were newly created from scratch specifically for **Reddit’s Game of the Day Hackathon 2026**. All brands, publications, products, and usernames featured in specimens are 100% fictional, with zero third-party proprietary datasets or paid API dependencies.

## License

MIT — Copyright (c) 2026 Osama Romoh. See [LICENSE](./LICENSE).
