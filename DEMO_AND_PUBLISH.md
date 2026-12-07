# Demo Video Script & Devvit Publish Checklist

**Hackathon:** Reddit’s Game of the Day Hackathon 2026 (`https://redditgameofday2026.devpost.com/`)  
**Deadline:** **Tue 8 Dec 2026 @ 6:00 PM PST** = **Wed 9 Dec 2026 @ 06:00 Dubai (GST)** / **05:00 Amman**  
**Prizes:** $35,000 cash total — Best Daily Game ($15,000), Best Ported ($6,000), 10× Honorable Mentions ($1,000), 6× Devvit Helpers ($500), 5× Feedback Awards ($200)  
**Judging Criteria (weighted equally):** Delightful UX · Polish · Reddit-y · Daily Content

---

## Important Official Rules Verified on Devpost

1. **DO NOT run `devvit publish` before the hackathon ends!**  
   Reddit’s official Devpost page explicitly states: *"Please do not submit your app for publishing... Once uploaded to Devvit, the app can remain private to qualify for the hackathon. This means you should be uploading and playtesting your app, not publishing it."*
2. **Demo video must be under 1 minute!**  
   Official rules: *"should be less than one (1) minute. Judges are not required to watch beyond one minute."* (Keep the recording ~50–55 seconds.)
3. **Demo post must be accessible to judges:**  
   Create a **public test subreddit** (e.g. `r/realoraidaily_demo`), or if private, install `https://developers.reddit.com/apps/devvit-dev-bot` so Reddit admins can automatically join and score your demo post.

---

## 2-Minute Devvit Upload & Demo Post Checklist (`u/osamaromoh`)

Run from inside `builds/15-real-or-ai-daily/` (or your cloned `osamaa/real-or-ai-daily` repo):

```bash
# 1. Install & verify clean build
npm install
npm run typecheck
npm test
npm run build

# 2. Authenticate with Reddit developer account (u/osamaromoh)
npx devvit login

# 3. Upload private hackathon build (creates https://developers.reddit.com/apps/real-or-ai-daily)
#    Note: if slug "real-or-ai-daily" is already taken globally on Reddit,
#    update "name" in devvit.json (3-20 chars, lowercase + hyphens, e.g. "real-or-ai-game") and re-run build + upload.
npx devvit upload

# 4. Install on your public test subreddit & launch interactive post
#    First create a public subreddit like r/realoraidaily_demo on reddit.com if you don't have one.
npx devvit install r/<your-test-subreddit> real-or-ai-daily
```

**Verify inside your test subreddit (30 seconds):**
1. Open `https://www.reddit.com/r/<your-test-subreddit>/` — the `onAppInstall` trigger automatically creates today’s **Real or AI? Daily** interactive post. (Or click the subreddit `...` Mod Menu → **Create Real or AI? Daily Post**.)
2. Confirm the inline splash card renders cleanly inside the post with Issue #, player count, and **Play Issue #N**.
3. Click **Play Issue #N**, complete all 5 rounds, click **Post Score to Comments**, and verify your spoiler-free Wordle grid (`🟩🟩🟥🟩🟩`) appears in the thread comments!
4. Copy these two URLs for Devpost:
   - **App listing URL:** `https://developers.reddit.com/apps/real-or-ai-daily` (or your chosen `devvit.json` name)
   - **Public Demo Post URL:** `https://www.reddit.com/r/<your-test-subreddit>/comments/<post-id>/...`

*(Optional bonus shot at $200 Feedback Award: fill out the Devvit Developer Satisfaction Survey linked on the Devpost Rules tab after uploading!)*

---

## 55-Second Demo Video Script (Strictly Under 1-Minute Official Cap)

Record screen + voiceover at 1080p (or mobile vertical/desktop Reddit post view) showing the live Reddit interactive post:

- **0:00–0:08 — Hook & Inline Splash (Delightful UX + Polish):**  
  *Visual:* Scroll into the subreddit feed where the **Real or AI? Daily** newsprint splash card sits cleanly inline.  
  *Voiceover:* "Everyone thinks they can spot AI slop—until they try **Real or AI? Daily**, a 60-second daily forensic game built natively for Reddit Interactive Posts."

- **0:08–0:26 — Core Gameplay Loop & Instant Reveal (Delightful UX + Daily Content):**  
  *Visual:* Tap **Play Issue #7**. Show Round 1 (Ad Copy) → click **HUMAN** → tilted rubber-stamp verdict snaps in with the **Forensic Tell** and **Live Community Split** bar. Tap Next → quickly answer Round 2 (Headline) and Round 5 (Human-vs-AI Trap).  
  *Voiceover:* "Every day at UTC midnight, five handcrafted specimens drop—ads, headlines, product claims, and sneaky human-vs-AI traps. Stamp Human or AI to uncover the exact forensic tell and see what percentage of your subreddit got fooled."

- **0:26–0:42 — Community Share, Streaks & Leaderboards (Reddit-y):**  
  *Visual:* Land on Final Verdict card (`4/5 · Copy Desk Veteran · 🔥 1d streak`). Tap **Post Score to Comments** → show confirmation. Switch to **Ranks** tab showing Today & All-Time subreddit standings.  
  *Voiceover:* "Finish all five rounds to extend your daily streak, climb your subreddit’s daily speed-tiebroken leaderboard, and drop a spoiler-free grid straight into the post’s comments with one tap."

- **0:42–0:55 — Practice Archive & Wrap (Daily Content + Polish):**  
  *Visual:* Tap **Archive** tab, open a past edition showing the Practice Mode banner, then cut back to the posted spoiler-free comment inside the Reddit thread.  
  *Voiceover:* "Want more after today’s five? Play back issues in Practice Mode without touching your official streak. Built 100% on Devvit Web and Redis—zero external API keys. Beat my score in the comments!"

---

## Ready-to-Paste Devpost Submission Form Copy

### Project Name
`Real or AI? Daily`

### Elevator Pitch / Tagline (under 200 chars)
`A 60-second daily forensic game on Reddit: 5 handcrafted ads, headlines & replies every UTC day. Stamp Human or AI, see how your subreddit voted, and post spoiler-free grids to the comments.`

### About the Project

#### Inspiration
Half the internet feels like AI-generated copy now—and the other half is real humans sounding accidentally robotic. We wanted a crisp, zero-friction daily ritual built specifically for Reddit threads: fast enough to finish in a minute, clever enough to spark debate in the comments (*"No way specimen #5 was real!"*), and visually crafted like a tactile newsroom proof sheet rather than generic dark-mode trivia.

#### What It Does
- **Fresh Daily 5-Round Editions (`00:00 UTC`):** 40 handcrafted UTC-dated editions (200 unique specimens across **Ad Copy**, **Headlines**, **Product Claims**, and **Human-vs-AI Traps**) plus a deterministic daily generator so new balanced editions continue indefinitely.
- **Forensic Tells & Live Subreddit Splits:** Every guess is graded server-side and immediately stamps the verdict with a 1–2 sentence breakdown of the exact linguistic tell plus a live bar showing how your subreddit voted.
- **Native Reddit Social Loop:** One-tap **Post Score to Comments** submits a spoiler-free Wordle-style emoji grid (`🟩🟩🟥🟩🟩`) directly to the post thread (guarded once per day in Redis), alongside a one-tap clipboard copy.
- **Daily Streaks & Subreddit Leaderboards:** Tracks current/best UTC streaks, category accuracy breakdown, a Today leaderboard (tie-broken by fastest completion time), and an All-Time subreddit leaderboard.
- **Practice Archive:** Judges and hooked players can tap **Archive** to play past UTC editions immediately without affecting their official daily streak or leaderboard standings.

#### How We Built It
Built from scratch on **Devvit Web (`@devvit/web@0.15.6` + `@devvit/start/vite`)**, **React 19**, **TypeScript**, **Tailwind CSS v4**, **Hono**, and **Devvit Redis**.
- **Anti-Cheat by Architecture:** All 200 puzzle items live strictly inside `src/server/puzzles/` and are enforced out of the client bundle at build time. The client never sees answers or explanations until `POST /api/guess` records the player’s verdict in Redis.
- **Dual Entrypoints:** An ultra-fast inline splash post (`splash.html`) shows today’s Issue #, live player count, community average, and streak, transitioning smoothly into the expanded game view (`game.html`) via `requestExpandedMode`.
- **Zero Paid API Keys:** 100% self-contained on Reddit’s Devvit runtime and Redis.

#### Challenges We Ran Into
- Balancing specimen difficulty so rounds feel genuinely fair and witty—real copy shouldn't just be sloppy, and AI copy shouldn't always rely on obvious buzzwords. Our **Human-vs-AI Trap** round specifically tests false positives (real corporate memos vs. synthetic Reddit slang).
- Ensuring clean tie-breaking on Redis sorted sets within IEEE-754 safe integer bounds while keeping leaderboard queries O(log N) and subreddit-isolated.

#### Accomplishments That We’re Proud Of
- Handcrafting 200 genuinely funny, distinct specimens across 40 UTC editions with zero filler.
- An editorial newsprint-and-ink visual identity that fits comfortably on 360px mobile screens and desktop modals with instant tactile feedback and full keyboard support.
- Comprehensive automated unit & integration test coverage across puzzle integrity, anti-cheat grading, streak transitions, leaderboards, and share guards.

#### What’s Next
- Community-submitted specimens (moderated via Devvit Forms so subreddits can run niche editions like *r/cooking* or *r/programming*).
- Weekly subreddit accuracy digest comments posted automatically via Devvit Scheduler.

### Built With (Tags)
`devvit`, `devvit-web`, `reddit`, `react`, `typescript`, `tailwindcss`, `hono`, `redis`, `vite`, `vitest`

### Links Checklist (Fill In Before Submitting)
- **App Listing (Required):** `https://developers.reddit.com/apps/real-or-ai-daily`
- **Test Subreddit (Required):** `https://www.reddit.com/r/<your-test-subreddit>/`
- **Playable Demo Post (Required):** `https://www.reddit.com/r/<your-test-subreddit>/comments/<post-id>/`
- **Public GitHub Repo (Optional, recommended):** `https://github.com/osamaa/real-or-ai-daily`
- **Demo Video (< 1 minute, Optional, recommended):** `<YouTube/Vimeo unlisted or public link>`
