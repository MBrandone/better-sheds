# Tech stack

The goals are TypeScript end to end, mainstream tools, as few services as possible, and €0/month.

| Layer | Choice | Why |
|---|---|---|
| Framework | **Next.js (App Router) + React + TypeScript** | The most common full-stack TS framework. UI and server code (Server Components, Server Actions) run on Node.js in one repo. |
| Styling | **Tailwind CSS** | Fast, mobile-first, no design system needed up front. |
| Mobile | **Web app that can be added to the home screen** (web manifest + Media Session API) | One codebase for desktop and phone, with no App Store. |
| Database | **Supabase Postgres** | Real Postgres. The "listen before commenting on the whole recording" rule is enforced by a trigger. |
| Audio storage | **Supabase Storage** (private bucket) | Same service as the database: one account, one dashboard, one key. The phone uploads directly to Supabase with a signed upload URL, so files don't go through our server. Playback uses short-lived signed URLs. |
| Access | **None (shared URL)** | The browser never talks to the database. The Next.js server does, with the secret key. The tables have row-level security enabled and no public policies, so the public key alone can't read anything. |
| Waveform | **wavesurfer.js** + Regions plugin | The standard open-source waveform player. Comment markers are regions. |
| Hosting | **Vercel (Hobby)** | Zero-config Next.js hosting, free for personal use. |
| CI | **GitHub Actions** | Lint and build on every push. |

Not used, on purpose: login or single sign-on, live updates (Realtime), email or push notifications.

## Is Supabase Storage enough? Free-tier budget

Supabase Free plan quotas (check [supabase.com/pricing](https://supabase.com/pricing) for current values). They are **shared by every project in your Supabase organization**.

| Quota | Free | What it means for us |
|---|---|---|
| File storage | **1 GB** | The real limit, see below. |
| Max file size | 50 MB per upload | One song recorded on a phone: 2–10 MB in compressed formats. Fine. |
| Egress (downloads) | 5 GB/month (+ 5 GB cached) | One 4 MB recording × 5 bandmates × 2 plays = 40 MB. That allows about 125 recordings listened to per month. Fine. |
| Database | 500 MB | Text only (comments, songs). Practically unlimited for us. |

**Storage estimate.** A phone recording of one song (about 4 min):

| Format | Size per song | Recordings in 1 GB |
|---|---|---|
| iPhone Voice Memos, "Compressed" (default, AAC) | ~2 MB | ~500 |
| Android recorder (AAC 128 kbps) | ~4 MB | ~250 |
| iPhone "Lossless" or WAV | ~25–40 MB | ~25–40 ⚠️ |

At **5 songs recorded per week**, 1 GB lasts **about 1 to 2 years** with compressed recordings. With WAV or lossless files it lasts **about 2 months**, so the app should tell users to keep the phone's recorder on "compressed". Converting files in the browser before upload is a v2 option.

**What happens when the 1 GB is full.** Supabase emails a warning and starts a grace period. If usage stays over the quota after that, the project is restricted: requests fail and the app stops working until the next billing cycle. **No data is deleted.** At that point there are two options:
1. Delete old recordings by hand. Restricted projects can still delete files.
2. Upgrade to Supabase Pro (about $25/month, 100 GB included).

Storage is measured as an *average over the billing period*, so a short spike doesn't trigger restrictions by itself.

**Other gotcha: pausing.** A free project is **paused after 7 days without any requests**, and must then be restored by hand from the dashboard. Weekly rehearsals usually keep it awake. If not, a daily scheduled GitHub Action that requests the app avoids it (a v1 polish task).

## Alternatives considered

| Option | Why not (for now) |
|---|---|
| Cloudflare R2 for audio | 10 GB free and free downloads, but it's a second service with its own keys and needs a payment card on file. Worth switching to only if 1 GB becomes too small. Only `src/lib/storage.ts` would change. |
| Supabase Auth | The app is shared by URL, so a name picker is enough. |
| Firebase | Cloud Storage now requires a billing account. NoSQL fits relational data (song → recording → comment) less well. |
| React Native / Expo | A second codebase and app-store friction. The web app covers the needs (upload a file, play audio, comment). |
