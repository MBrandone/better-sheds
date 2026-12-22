# Better Sheds 🎸

A mobile-first web app that helps a band **listen back to rehearsal recordings** and leave **time-stamped feedback** for each other.

- Upload a phone recording and file it under a song from the repertoire
- See every version of a song by date
- Comment on an exact moment at any time (markers on the waveform), or on the whole take once you've listened to it
- No login: share the URL with your bandmates

📄 **[Product requirements](docs/PRD.md)** · 🧱 **[Tech stack & free-tier plan](docs/TECH_STACK.md)**

## Status

Milestone **M0 — Foundations**:
- Next.js + TypeScript + Tailwind app (installable PWA manifest)
- Database schema (with the listen rule for whole-take comments) and the private audio bucket: `supabase/migrations/0001_init.sql`
- Waveform player with time-anchored comments; whole-take comments unlock after a full listen: `src/components/RecordingReview.tsx`
- Backend-free demo at **`/demo`**: opens on a bundled sample song (an original, generated instrumental) with example comments; you can also try your own file

## Getting started

```bash
npm install
npm run dev          # http://localhost:3000, then open /demo
```

The `/demo` page needs no backend. For the full app:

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
src/lib/listening.ts       "Has this person really heard the recording?" tracking
```

## Scripts

| Command | |
|---|---|
| `npm run dev` | Dev server |
| `npm run build` | Production build |
| `npm run lint` | ESLint |
