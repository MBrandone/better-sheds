# Rehearsal Room 🎸

A mobile-first web app that helps a band **listen back to rehearsal recordings** and leave **time-stamped feedback** for each other.

- Upload a phone recording and file it under a song from the repertoire
- See every version of a song by date
- Comment on the whole take or on an exact moment; comments show as markers on the waveform

📄 **[Product requirements](docs/PRD.md)** · 🧱 **[Tech stack & free-tier plan](docs/TECH_STACK.md)**

## Status

Milestone **M0 — Foundations**:
- Next.js + TypeScript + Tailwind app (installable PWA manifest)
- Database schema with row-level security: `supabase/migrations/0001_init.sql`
- Waveform player with time-anchored comments: `src/components/RecordingReview.tsx`
- Backend-free demo at **`/demo`**: pick any audio file and try commenting

## Getting started

```bash
npm install
npm run dev          # http://localhost:3000, then open /demo
```

The `/demo` page needs no backend. For the full app:

1. **Supabase**: create a free project at supabase.com, then run `supabase/migrations/0001_init.sql` in the SQL editor (or `npx supabase db push`). Enable the Email and Google providers under Authentication.
2. **Cloudflare R2**: create a bucket `recordings`, create an API token with Object Read & Write, and add a CORS rule that allows `PUT` and `GET` from your app's origin.
3. Copy `.env.example` to `.env.local` and fill in the values.

## Project layout

```
docs/                      PRD and tech stack
supabase/migrations/       SQL schema + RLS policies
src/app/                   Next.js routes (App Router)
src/components/            UI components (RecordingReview = player + comments)
src/lib/supabase/          Supabase clients (browser / server)
src/lib/storage/r2.ts      Presigned upload/download URLs for Cloudflare R2
```

## Scripts

| Command | |
|---|---|
| `npm run dev` | Dev server |
| `npm run build` | Production build |
| `npm run lint` | ESLint |
