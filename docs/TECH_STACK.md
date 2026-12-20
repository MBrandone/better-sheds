# Tech stack

The goals are TypeScript end to end, mainstream tools, and €0/month for one band.

| Layer | Choice | Why |
|---|---|---|
| Framework | **Next.js (App Router) + React + TypeScript** | The most common full-stack TS framework. It runs UI and server code (Server Actions, Route Handlers) on Node.js in one repo. |
| Styling | **Tailwind CSS** | Fast, mobile-first, no design system needed up front. |
| Mobile | **PWA** (web manifest, installable, Media Session API) | One codebase for desktop and phone, with no App Store review. iOS supports home-screen install and web push since 16.4. A Capacitor wrapper is possible later if store presence is needed. |
| Auth | **Supabase Auth** | Magic link and Google sign-in with a free tier of 50k monthly active users. |
| Database | **Supabase Postgres** | Real Postgres with Row Level Security (privacy per band, enforced in the DB) and **Realtime** for live comments. |
| Audio storage | **Cloudflare R2** | S3-compatible, **10 GB free**, and **zero egress fees**. Streaming audio is mostly egress, so this matters. Uploads go directly from the phone to R2 through presigned URLs, so Vercel's request-size limits don't apply. |
| Waveform | **wavesurfer.js** + Regions plugin | The standard open-source waveform player. Comment markers are regions. |
| Hosting | **Vercel (Hobby)** | Zero-config Next.js hosting with preview deploys per PR. |
| Email | **Resend** (free tier) | Daily digest. Supabase's built-in SMTP is too rate-limited for anything beyond auth emails. |
| CI | **GitHub Actions** | Lint, type-check and build on every PR. |

## Free-tier budget (check providers for current limits)

| Service | Free allowance | Our expected use (one band) |
|---|---|---|
| Supabase | 500 MB DB, 1 GB storage, 50k MAU | DB: a few MB of metadata and comments. Audio is not stored here. |
| Cloudflare R2 | 10 GB storage, 1M writes/month, 10M reads/month, egress free | Phone AAC is about 1 MB/min. A 2 h rehearsal per week is about 0.5 GB/month, so 10 GB lasts about 1.5 years. |
| Vercel Hobby | Personal and non-commercial use | Fine for a band's own app. |
| Resend | 3,000 emails/month (100/day) | About 5 people × 1 digest/day = ~150/month. |

**Known gotchas**
- Supabase **pauses free projects after 7 days of inactivity**. A weekly rehearsal keeps it awake. If not, a GitHub Actions cron pinging the API once a day avoids it.
- When R2 approaches 10 GB, the options are to transcode uploads to lower-bitrate Opus/AAC (about 50 % smaller) or archive old takes. Either is a v2 task.
- R2 needs a payment method on file to enable it, even on the free tier.

## Alternatives considered

| Option | Why not (for now) |
|---|---|
| Supabase Storage for audio | Simpler (one vendor), but only 1 GB free, which is about 8 weeks of rehearsals. Easy to start with if you want fewer accounts. The `storage/r2.ts` module is the only thing to swap. |
| Firebase | Free storage was reduced (Spark plan requires billing for Cloud Storage), NoSQL fits relational data (band → song → recording → comment) less well, and there's more vendor lock-in. |
| React Native / Expo | A second codebase plus app-store friction. A PWA covers the needs (upload a file, play audio, comment). |
| Neon + Auth.js + UploadThing | Viable all-free combo, but three services instead of one for auth/DB/realtime. |
