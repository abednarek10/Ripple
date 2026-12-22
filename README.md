# Ripple

A personal accountability and companionship app for a 60-day daily posting streak on X, backed by a weekly newsletter (**Compound Interests**), LinkedIn post, YouTube video and Instagram post. It looks and feels like Instagram, and it learns your voice as you use it.

## What it does

- **Capture.** Record voice memos (prompted at 7 AM and 12 PM Central by push notification), jot quick notes, and pull in your weekly screenshots. Every screenshot asks for one line of *why it caught your eye*.
- **Analyze.** Claude reads each screenshot (source, text, key idea, pillar, angles). Voice memos are transcribed with Whisper and turned into ideas, a best line, and a short reflection back to you.
- **Learn who you are.** After every memo, note and screenshot "why", Ripple updates a brand profile: your core belief, what you push back on, themes, takes, voice, signature phrases, stories and the words you could own. See it on Profile → the last tab. You can edit it.
- **Sunday pipeline** (the clapperboard tab): Process the week → pick one main idea → draft the newsletter in your voice (Intro, The Ledger, The Experiment, The Rabbit Hole) → cut it into a YouTube outline, a LinkedIn post, 7 tweets and an Instagram carousel → ship.
- **Ship.** Queue the week's tweets in Typefully, create the issue as a Beehiiv draft, and use one-tap "Post on X" / "Post on LinkedIn" links. Instagram and YouTube get copy buttons.
- **Streak.** A 60-day calendar you mark off yourself, checkpoint reviews on days 14, 30, 45 and 60, and an evergreen buffer of spare tweets for bad weeks. Home shows today's post.
- **Talk to Ripple** (paper-plane icon): a direct-message chat that knows your profile and recent material.

## How Ripple learns (the two-way loop)

Ripple keeps a set of **lessons** about you: your voice, preferences, things to avoid, habits and goals. Every prompt it writes gets those lessons plus your brand profile and a summary of your recent behavior. Lessons override the generic copywriting heuristics.

**What it learns from**
- **Your edits.** When you change a draft, newsletter or cut piece, Ripple compares it with what it wrote and pulls out what you changed.
- **Ratings.** Thumbs up/down (with a reason) on briefs, drafts, reflections, prompts, reviews and chat replies.
- **What you do.** It tracks when you capture, which pillars you neglect, which suggestions you act on or dismiss, and what you post.
- **What you tell it.** Type into *Activity → Learned → Teach Ripple*, or tell it in chat.

**How it pushes back**
- **For you:** every morning it writes 3 suggestions (a post, a prompt, a nudge, a stretch or an idea), each with a "why now". Doing or dismissing one teaches it too.
- **Coach:** every Sunday it writes a letter. The letter says what it learned and what you won, where you're coasting, and what it will change, then scores you 1–10 on six skills against last week. It sets a challenge and ends with one question to answer by memo.
- **Push me:** ask for a blunt critique of any draft, including a stronger hook.

**You stay in control:** *Activity → Learned* lists every lesson and where it came from. Edit one, mark it *Wrong* (retire it) or delete it. Corrections are lessons too.

## Radar: learning from what's catching on

The search tab is **Radar**. Every Saturday at about 5 AM Chicago time (or daily, if you choose), Ripple scans public signals in your space, starting with X. It looks for **outliers**: posts that beat what their author usually gets, or what an account that size usually gets. Raw likes don't count on their own.

| Source | What it gives Ripple | Needs |
|---|---|---|
| Claude web scan | X discourse, LinkedIn, Instagram, YouTube and newsletter trends, with links | Web search enabled for your org in the Claude Console |
| X API | Topic search ranked by engagement vs. follower count; posts from accounts you watch that beat their own median; **your own post stats** | `X_BEARER_TOKEN` (X's paid read tiers) |
| YouTube Data API | Last week's videos with outsized views vs. subscribers; your own video stats | `YOUTUBE_API_KEY` (free) |
| Hacker News | Early warning on business/tech discourse | nothing |
| Beehiiv | Open and click rates on your issues | `BEEHIIV_API_KEY` |
| You | Paste any post you see blowing up; your eye gets extra weight | nothing |
| LinkedIn / Instagram stats | No public API, so you paste your numbers in *Radar → Your results* | nothing |

Each scan produces:
- **the pulse**;
- **conversations** worth joining, each with *your* angle, plus the ones to stay out of;
- **formats** and **hooks** behind the outliers;
- what's **overdone**;
- **post this next** drafts, which also appear on your home screen as "Catching on" suggestions.

**The recursive loop.** Formats go into a library. Ripple tags each of your posts with the format it used and scores it against *your* median on that platform. Formats that work for you rise; ones that flop, or that you mark "Not me", fall away. What your numbers show becomes lessons ("What your numbers say" in *Activity → Learned*). Those lessons, plus the latest market summary, go into every prompt: suggestions, the newsletter cut, the coach letter and critiques. Your identity outranks the trend: Ripple will tell you when a trend is a trap.

A scan takes 1–3 minutes, and the cron route allows up to 300 seconds.

## Costs (budget mode)

Hosting is free on Vercel Hobby, Neon's free Postgres tier and Blob's free tier. You pay only for Claude, and you choose how much in *Profile → ••• → AI quality*:

| Mode | Quick reads, prompts, learning | In your voice (brief, cuts, suggestions, chat) | Newsletter, coach letter, radar report | Rough cost |
|---|---|---|---|---|
| **Budget** (default) | Haiku 5.5 | Sonnet 5.5 | Sonnet 5.5 | ≈ $3–6/mo |
| Balanced | Haiku 5.5 | Sonnet 5.5 | Opus 5.5 | ≈ $6–12/mo |
| Best | Sonnet 5.5 | Opus 5.5 | Opus 5.5 | ≈ $25–45/mo |

- If Haiku declines a request, Ripple retries it on Sonnet automatically.
- **Radar** scans weekly by default (Saturday, before your Sunday processing), which costs under $1 a month. Switch to daily in *Radar → Sources*.
- **Voice memos** are transcribed for free on your phone (Safari's built-in speech recognition). `OPENAI_API_KEY` is optional: when it's set, Whisper is used instead, and the phone's transcript becomes the backup.

## Deploy on Vercel

1. **Import the repo** in Vercel (New Project → this GitHub repo). Framework: Next.js. No build settings to change.
2. **Storage** (Project → Storage):
   - Create a **Neon Postgres** database and connect it. This adds `DATABASE_URL`. Tables are created automatically on first use.
   - Create a **Blob** store (Public access) and connect it. New stores add `BLOB_STORE_ID` and sign in with Vercel OIDC; older ones add `BLOB_READ_WRITE_TOKEN`. Ripple works with either.
3. **Environment variables** (Project → Settings → Environment Variables). See `.env.example` for the full list.
   - `APP_PASSCODE`: what you type to log in.
   - `AUTH_SECRET`, `CRON_SECRET`, `INGEST_TOKEN`: long random strings (`openssl rand -hex 32`).
   - `ANTHROPIC_API_KEY`: from console.anthropic.com.
   - `OPENAI_API_KEY` (optional): Whisper transcription. Without it, your phone transcribes memos for free.
   - `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`: run `npx web-push generate-vapid-keys` once and paste both. `VAPID_SUBJECT`: `mailto:` plus your email.
   - Optional: `TYPEFULLY_API_KEY`, `BEEHIIV_API_KEY`, `BEEHIIV_PUBLICATION_ID`.
4. **Redeploy** so the variables take effect.
5. **On your iPhone:** open the site in Safari → Share → **Add to Home Screen**. Open Ripple from the Home Screen, log in, then Profile → ••• → **Turn on notifications**. (iOS only allows web push for Home Screen apps.)

### Daily prompts

`vercel.json` runs `/api/cron/prompts` at 12:00, 13:00, 17:00 and 18:00 UTC, which covers 7 AM and 12 PM Central in both CST and CDT. Each prompt is sent once per day. On Vercel's Hobby plan a cron job can fire any time within its hour, so a notification may arrive up to ~59 minutes late.

### iOS Shortcut for the Content Inbox album

Profile → ••• → *iOS Shortcut* shows the exact steps and URL. In short: **Find Photos** (Album is *Content Inbox*) → **Repeat with Each** → **Get Contents of URL** (POST to `/api/ingest`, Form body with a File field `file`, header `Authorization: Bearer <INGEST_TOKEN>`). You can also select screenshots by hand from the + tab.

### Integration notes

- **Typefully:** uses Typefully API v2 (key from Typefully → Settings → API; v1 keys don't work). *Queue the week* puts the X thread and each tweet into your next free queue slots to publish automatically, so set your Typefully queue to one slot a day. The LinkedIn post goes in as a draft for you to time. Ripple finds your Typefully account by itself; set `TYPEFULLY_SOCIAL_SET_ID` only if you have several.
- **Beehiiv:** creating posts through Beehiiv's API isn't available on every plan. If Beehiiv refuses, use **Copy issue** on the Ship step and paste it into Beehiiv's editor.
- **Media privacy:** screenshots and voice memos are stored in Vercel Blob as public files with unguessable random URLs. Anyone with a file's exact URL could open it.

## Local development

```bash
npm install
cp .env.example .env.local   # fill in at least DATABASE_URL, AUTH_SECRET, APP_PASSCODE, ANTHROPIC_API_KEY
npm run dev
```

## Where things live

- `lib/playbook.ts`: pillars, newsletter format, pipeline, streak rules and the copywriting/virality heuristics Ripple writes by. Edit this to change how Ripple thinks.
- `lib/ai.ts`: every Claude call and its output schema.
- `lib/profile.ts`: the "who you are" brand profile.
- `app/(app)/*`: the screens. `app/api/*`: the API.
