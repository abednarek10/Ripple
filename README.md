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

## Deploy on Vercel

1. **Import the repo** in Vercel (New Project → this GitHub repo). Framework: Next.js. No build settings to change.
2. **Storage** (Project → Storage):
   - Create a **Neon Postgres** database and connect it. This adds `DATABASE_URL`. Tables are created automatically on first use.
   - Create a **Blob** store and connect it. This adds `BLOB_READ_WRITE_TOKEN`.
3. **Environment variables** (Project → Settings → Environment Variables). See `.env.example` for the full list.
   - `APP_PASSCODE`: what you type to log in.
   - `AUTH_SECRET`, `CRON_SECRET`, `INGEST_TOKEN`: long random strings (`openssl rand -hex 32`).
   - `ANTHROPIC_API_KEY`: from console.anthropic.com.
   - `OPENAI_API_KEY`: for voice-memo transcription only.
   - `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`: run `npx web-push generate-vapid-keys` once and paste both. `VAPID_SUBJECT`: `mailto:` plus your email.
   - Optional: `TYPEFULLY_API_KEY`, `BEEHIIV_API_KEY`, `BEEHIIV_PUBLICATION_ID`.
4. **Redeploy** so the variables take effect.
5. **On your iPhone:** open the site in Safari → Share → **Add to Home Screen**. Open Ripple from the Home Screen, log in, then Profile → ••• → **Turn on notifications**. (iOS only allows web push for Home Screen apps.)

### Daily prompts

`vercel.json` runs `/api/cron/prompts` at 12:00, 13:00, 17:00 and 18:00 UTC, which covers 7 AM and 12 PM Central in both CST and CDT. Each prompt is sent once per day. On Vercel's Hobby plan a cron job can fire any time within its hour, so a notification may arrive up to ~59 minutes late.

### iOS Shortcut for the Content Inbox album

Profile → ••• → *iOS Shortcut* shows the exact steps and URL. In short: **Find Photos** (Album is *Content Inbox*) → **Repeat with Each** → **Get Contents of URL** (POST to `/api/ingest`, Form body with a File field `file`, header `Authorization: Bearer <INGEST_TOKEN>`). You can also select screenshots by hand from the + tab.

### Integration notes

- **Typefully:** uses Typefully's drafts API with `next-free-slot` scheduling. If Typefully has changed its API, only `lib/integrations/typefully.ts` needs updating.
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
