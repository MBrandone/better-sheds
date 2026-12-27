# Better Sheds 🎸

A mobile-first web app that helps a band **listen back to rehearsal recordings** and leave **time-stamped feedback** for each other.

- Upload a phone recording and file it under a song from the repertoire
- See every version of a song by date
- Comment on an exact moment at any time (markers on the waveform), or on the whole take, at any time
- No login: share the URL with your bandmates

📄 **[Product requirements](docs/PRD.md)** · 🧱 **[Tech stack & free-tier plan](docs/TECH_STACK.md)**

## Status

The **MVP (PRD section 4.1)** works, with all data **kept in the server's memory** (`src/lib/store.ts`): it is lost on restart, and each server instance has its own copy. Supabase isn't wired in yet.

- `/<band>` (e.g. `/final-girl`): "Who are you?" (pick or add your name, then your instrument), **To listen**, songs, ＋ New song, ＋ Upload (a modal: file, song with search, recently used first, or create; date, label, progress and retry)
- `/<band>/songs/<id>`: notes, rename, archive, every version newest first (uploader, duration, comments, listened)
- `/<band>/recordings/<id>`: waveform player with lock-screen controls, comments at a moment or on the whole take, replies, edit/delete your own, delete the recording if you uploaded it
- Backend-free demo at **`/demo`** on a bundled sample song (an original, generated instrumental)

## Getting started

```bash
npm install
npm run dev          # http://localhost:3000/final-girl (or /demo)
```

No setup is needed: the app runs in memory. To prepare the Supabase backend for later:

1. **Supabase**: create a free project at supabase.com, then run `supabase/migrations/0001_init.sql` in the SQL editor (or `npx supabase db push`). This creates the tables and the private `recordings` storage bucket.
2. Copy `.env.example` to `.env.local` and fill in the project URL, publishable key and secret key (Project Settings → API Keys).

## Project layout

```
docs/                      PRD and tech stack
supabase/migrations/       SQL schema + RLS policies
src/app/                   Next.js routes (App Router)
src/components/            UI components (RecordingReview = player + comments)
src/lib/supabase/          Supabase clients (server with secret key / browser for uploads only)
src/lib/storage.ts         Signed upload & playback URLs for Supabase Storage
src/lib/instruments.ts     Instruments a bandmate can pick (icons in src/components/InstrumentIcon.tsx)
```

## Scripts

| Command | |
|---|---|
| `npm run dev` | Dev server |
| `npm run build` | Production build |
| `npm run lint` | ESLint |
