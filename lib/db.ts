import { neon, neonConfig, type NeonQueryFunction } from "@neondatabase/serverless";

let _sql: NeonQueryFunction<false, false> | null = null;
let _ready: Promise<void> | null = null;

function client() {
  if (!_sql) {
    const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
    if (!url) throw new Error("DATABASE_URL is not set. Connect a Neon Postgres database in Vercel → Storage.");
    // Local development only: point the driver at a Neon-compatible HTTP endpoint on your machine.
    if (process.env.NEON_LOCAL_ENDPOINT) neonConfig.fetchEndpoint = process.env.NEON_LOCAL_ENDPOINT;
    _sql = neon(url);
  }
  return _sql;
}

const SCHEMA = [
  `create table if not exists settings (key text primary key, value jsonb not null)`,
  `create table if not exists captures (
    id uuid primary key default gen_random_uuid(),
    kind text not null,
    created_at timestamptz not null default now(),
    week_key text not null,
    image_url text,
    audio_url text,
    transcript text,
    body text,
    prompt text,
    why text,
    thoughts text,
    tags text[] not null default '{}',
    pillar text,
    analysis jsonb,
    status text not null default 'inbox',
    starred boolean not null default false
  )`,
  `create index if not exists captures_week on captures (week_key, created_at desc)`,
  `create table if not exists profile_versions (
    id serial primary key,
    created_at timestamptz not null default now(),
    profile jsonb not null,
    source text
  )`,
  `create table if not exists issues (
    week_key text primary key,
    main_idea text,
    newsletter jsonb,
    pieces jsonb,
    scheduled jsonb,
    updated_at timestamptz not null default now()
  )`,
  `create table if not exists streak_days (day date primary key, done boolean not null default true, note text)`,
  `create table if not exists reviews (checkpoint int primary key, data jsonb not null, created_at timestamptz not null default now())`,
  `create table if not exists evergreen (id serial primary key, body text not null, used boolean not null default false, created_at timestamptz not null default now())`,
  `create table if not exists push_subscriptions (endpoint text primary key, sub jsonb not null, created_at timestamptz not null default now())`,
  `create table if not exists daily_prompts (
    day date not null,
    slot text not null,
    question text not null,
    sent boolean not null default false,
    answered_capture uuid,
    primary key (day, slot)
  )`,
  `create table if not exists messages (id serial primary key, role text not null, content text not null, created_at timestamptz not null default now())`,
  // ---- The learning loop ----
  // Lessons: what Ripple has learned about your voice, preferences and habits. Injected into every prompt.
  `create table if not exists lessons (
    id serial primary key,
    text text not null,
    kind text not null default 'preference',
    source text,
    weight int not null default 1,
    active boolean not null default true,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
  )`,
  // Feedback: your ratings, reasons and edits on anything Ripple made.
  `create table if not exists feedback (
    id serial primary key,
    target_type text not null,
    target_id text,
    rating int,
    reason text,
    original text,
    edited text,
    created_at timestamptz not null default now()
  )`,
  // Events: what you actually do, for spotting patterns.
  `create table if not exists events (id serial primary key, type text not null, data jsonb, created_at timestamptz not null default now())`,
  `create index if not exists events_type_time on events (type, created_at desc)`,
  // Suggestions: Ripple's proactive nudges, ideas and challenges, and how you responded.
  `create table if not exists suggestions (
    id serial primary key,
    kind text not null,
    title text not null,
    body text not null,
    action_url text,
    status text not null default 'new',
    response text,
    created_at timestamptz not null default now(),
    responded_at timestamptz
  )`,
  // Weekly coach letters, including skill scores over time.
  `create table if not exists coach_letters (week_key text primary key, letter jsonb not null, created_at timestamptz not null default now())`,
  `alter table issues add column if not exists originals jsonb`,
  // ---- Radar: what's catching on out there, and how your own posts perform ----
  // Public posts that are outperforming (outliers), from X, YouTube, Hacker News, the web, or added by you.
  `create table if not exists signals (
    id serial primary key,
    platform text not null,
    source text not null,
    external_id text not null,
    url text,
    author text,
    text text,
    metrics jsonb not null default '{}',
    score real not null default 0,
    query text,
    note text,
    posted_at timestamptz,
    created_at timestamptz not null default now(),
    unique (platform, external_id)
  )`,
  `create index if not exists signals_recent on signals (created_at desc)`,
  // One synthesized report per scan.
  `create table if not exists trend_reports (id serial primary key, report jsonb not null, sources jsonb not null default '{}', created_at timestamptz not null default now())`,
  // The format library: structures that work out there, scored by how they work for you.
  `create table if not exists formats (
    id serial primary key,
    name text not null,
    platform text not null,
    template text not null,
    why text,
    example_url text,
    momentum text not null default 'steady',
    evidence int not null default 1,
    status text not null default 'active',
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
  )`,
  `create unique index if not exists formats_name on formats (lower(name))`,
  // Your published posts and their numbers, synced or logged by hand.
  `create table if not exists my_posts (
    id serial primary key,
    platform text not null,
    external_id text,
    url text,
    text text,
    format text,
    pillar text,
    metrics jsonb not null default '{}',
    score real,
    source text not null default 'manual',
    posted_at timestamptz not null default now(),
    created_at timestamptz not null default now(),
    unique (platform, external_id)
  )`,
];

export async function db() {
  const sql = client();
  if (!_ready) {
    _ready = (async () => {
      for (const stmt of SCHEMA) await sql.query(stmt);
    })().catch((e) => {
      _ready = null;
      throw e;
    });
  }
  await _ready;
  return sql;
}

export async function getSetting<T>(key: string, fallback: T): Promise<T> {
  const sql = await db();
  const rows = await sql`select value from settings where key = ${key}`;
  return rows.length ? (rows[0].value as T) : fallback;
}

export async function setSetting(key: string, value: unknown) {
  const sql = await db();
  await sql`insert into settings (key, value) values (${key}, ${JSON.stringify(value)}::jsonb)
            on conflict (key) do update set value = excluded.value`;
}
