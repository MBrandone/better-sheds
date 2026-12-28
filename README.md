# Better Sheds 🎸

A mobile-first web app that helps a band **listen back to rehearsal recordings** and leave **time-stamped feedback** for each other.

- Upload a phone recording and file it under a song from the repertoire
- See every version of a song by date
- Comment on an exact moment at any time (markers on the waveform), or on the whole take, at any time
- No login: share the URL with your bandmates

📄 **[Product requirements](docs/PRD.md)** · 🧱 **[Tech stack & free-tier plan](docs/TECH_STACK.md)**

## Status

The **MVP (PRD section 4.1)** works. Data is kept in **Supabase** (Postgres for songs, comments and listens; a private Storage bucket for audio) when it is configured, and in the server's memory otherwise (local development only: lost on restart). On Vercel, the app refuses to start without Supabase.

- `/<band>` (e.g. `/final-girl`, seeded by the migration): "Who are you?" (pick or add your name, then your instrument), **To listen**, songs, ＋ New song, ＋ Upload (a modal: file, song with search, recently used first, or create; date, label, progress and retry)
- `/<band>/songs/<id>`: notes, rename, archive, every version newest first (uploader, duration, comments, listened)
- `/<band>/recordings/<id>`: waveform player with lock-screen controls, comments at a moment or on the whole take, replies, edit/delete your own, delete the recording if you uploaded it
- Backend-free demo at **`/demo`** on a bundled sample song (an original, generated instrumental)

## Getting started

```bash
npm install
npm run dev          # http://localhost:3000/final-girl (or /demo)
```

No setup is needed: without Supabase, the app runs in memory. To use Supabase (required on Vercel):

1. Create a free project at supabase.com, then apply the schema with `npm run db:push` (the first time, run `npx supabase login`; it asks for the database password). Or paste `supabase/migrations/0001_init.sql` into the SQL editor. This creates the tables, the private `recordings` storage bucket, and the Final Girl band with its members and songs.
2. Copy `.env.example` to `.env.local` and fill in `SUPABASE_URL` and `SUPABASE_SECRET_KEY` (Project Settings → API Keys). On Vercel, set the same two variables in the project's settings.

Uploads go straight from the phone to Supabase Storage with a signed upload URL, so they aren't limited by Vercel's request size. The browser never talks to the database.

## Project layout

```
docs/                      PRD and tech stack
supabase/migrations/       SQL schema + RLS policies
src/app/                   Next.js routes (App Router)
src/components/            UI components (RecordingReview = player + comments)
src/lib/store/             Data access: one interface, a Supabase and an in-memory implementation
src/lib/storage.ts         Audio files: signed upload & playback URLs (Supabase Storage, or memory)
src/lib/supabase/admin.ts  Server-side Supabase client (secret key)
src/lib/instruments.ts     Instruments a bandmate can pick (icons in src/components/InstrumentIcon.tsx)
```

## Scripts

| Command | |
|---|---|
| `npm run dev` | Dev server |
| `npm run build` | Production build |
| `npm run lint` | ESLint |
| `npm run db:push` | Apply new files in `supabase/migrations/` to the Supabase project (already applied ones are skipped) |
