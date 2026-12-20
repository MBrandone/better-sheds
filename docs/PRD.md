# Rehearsal Room — Product Requirements Document

| | |
|---|---|
| **Status** | Draft v0.1 |
| **Last updated** | 2026-12-20 |
| **Platform** | Web app, mobile-first, installable as a PWA (iOS & Android home screen) |

---

## 1. Problem

Our band records rehearsals on our phones, but almost nobody listens back. The recordings stay on one person's phone, get lost in a WhatsApp thread, or are shared as a Google Drive link that has no context. When someone does listen and hears a problem ("the bridge drags", "harmonies are off at the second chorus"), that feedback is lost or arrives as a vague message that nobody can match to the exact moment.

As a result we repeat the same mistakes from one rehearsal to the next, and we can't tell whether a song is improving.

## 2. Goal

Make listening back to rehearsals a **habit** for every band member by making it:

1. **Effortless to share.** Upload a phone recording in under 30 seconds and file it under a song.
2. **Effortless to give precise feedback.** Comment on the whole take or on an exact moment, while listening.
3. **Easy to follow progress.** See every version of a song by date and compare them.

### Success metrics (for our band, first 2 months)

| Metric | Target |
|---|---|
| Rehearsals with at least one recording uploaded | ≥ 80 % |
| Band members who listen to each new recording within 7 days | ≥ 3 out of 4 |
| Comments per recording | ≥ 3 |
| Time from "stop recording" to "uploaded and filed" | < 1 min |

## 3. Users

The app is for one small, private group: a band of roughly 3–6 people, all equal.

- **Persona: "The organiser"** (the one who records). Has the phone recording and wants to share it fast, usually on the way home from rehearsal.
- **Persona: "The listener"** (everyone). Listens on headphones on the train or at home and wants to say "here, at 2:13" without writing an essay.

An **admin** role only exists to manage the band (rename it, remove members, reset the invite link).

## 4. Scope

### 4.1 MVP (v1)

#### A. Accounts & band
- A1. Sign in with a magic link (email) or Google. No passwords.
- A2. Create a band. The creator becomes the admin.
- A3. Invite bandmates with a shareable invite link or code.
- A4. Users can belong to multiple bands (side projects) and switch between them.

#### B. Repertoire (songs)
- B1. List of songs in the band's repertoire, with title and optional notes (key, tempo, lyrics link).
- B2. Any member can add, rename, or archive a song.
- B3. Each song shows the count of its recordings and the date of the latest one.

#### C. Recordings
- C1. Upload an audio file from the phone (Voice Memos `.m4a`, Android `.m4a`/`.amr`/`.3gp`, `.mp3`, `.wav`), using the native file picker / share sheet.
- C2. When uploading, the user **must pick a song** (or create one inline) and a **date** (defaults to today, editable). An optional label is available (e.g. "new intro", "slower").
- C3. The upload shows progress and survives a flaky mobile connection, with a retry if it fails.
- C4. A song page lists all its recordings **newest first, grouped by date**, showing the uploader, duration, comment count, and whether *I* have listened to it.
- C5. "Inbox" home view: recordings I haven't listened to yet, across all songs.
- C6. The uploader can delete their own recording.

#### D. Listening
- D1. Waveform player with play/pause, ±10 s skip, and tap-or-drag-to-seek. Large touch targets.
- D2. Playback keeps going when the phone screen locks (standard `<audio>` / Media Session API, with title and band on the lock screen).
- D3. The app records that a member listened to a recording (started, and how far they got) to power the "not listened yet" indicator.

#### E. Comments (core feature)
- E1. Add a comment **on the whole recording**.
- E2. Add a comment **at a specific moment**. The timestamp is captured when the user starts typing, so it doesn't drift while they write.
- E3. Time-anchored comments appear as **markers on the waveform**. Tapping a marker or a comment's timestamp jumps playback there.
- E4. Comments show the author, the time, and (for timed comments) the moment in the track, sorted by position in the track.
- E5. New comments from bandmates appear live without a page reload.
- E6. Authors can edit or delete their own comments.
- E7. Reply to a comment (one level of threading).

#### F. Notifications (lightweight)
- F1. Email digest: "2 new recordings and 5 comments in *Band name* since yesterday" (daily, opt-out).

### 4.2 Later (v2+, not in MVP)
- Resolve / "fixed it" state on comments, plus a per-song list of open issues.
- **Range comments** (from 1:10 to 1:32) and loop a range for practice.
- Compare two versions of the same song side by side.
- Record directly in the app (MediaRecorder) instead of uploading.
- Web push notifications (supported by iOS PWAs since 16.4).
- Reactions (🔥 👍) on recordings and comments.
- Voice comments.
- Setlists and per-song practice status ("ready to play live").
- Auto-split a full rehearsal recording into songs.
- Playback speed and pitch-preserving slow-down for learning parts.

### 4.3 Out of scope
- Multitrack recording, mixing, or DAW features.
- Public sharing or a social network. Everything is private to the band.
- Native App Store / Play Store apps (the PWA covers it; revisit only if needed).

## 5. Key user flows

**Upload after rehearsal (phone)**
1. Open the app from the home screen and tap **＋ Upload**.
2. Pick the file from Voice Memos or Files.
3. Choose the song (with search, recent songs first) or tap "New song". The date defaults to today.
4. Tap **Upload**. A progress bar shows, then the user lands on the recording page. Bandmates see it in their inbox.

**Listen and give feedback**
1. Open the app and see the inbox: "3 new recordings".
2. Tap a recording, see the waveform and existing comment markers, and press Play.
3. Hear a problem and start typing. The comment is stamped at 2:13 and posted.
4. Tap a bandmate's marker at 3:40 to hear what they meant.

**Track a song's progress**
1. Open Songs, then *Song title*, to see versions: Dec 18, Dec 11, Nov 27, and so on.
2. Open an older version and its comments to check whether the issue is still there.

## 6. Non-functional requirements

| Area | Requirement |
|---|---|
| Mobile | Mobile-first layout, ≥ 44 px touch targets, works on iOS Safari 16.4+ and Chrome Android. Installable PWA. |
| Performance | Recording page interactive in < 2 s on 4G. Playback starts streaming before the full file downloads. |
| File size | Up to 200 MB per file (≈ 3 h of phone AAC). |
| Privacy | All data is private to band members, enforced in the database (row-level security) and with time-limited signed URLs for audio. |
| Cost | €0/month for one band at expected volume (see the tech stack doc). |
| Languages | English UI first, ready for i18n (French next). |

## 7. Data model (summary)

`profiles` · `bands` · `band_members(role)` · `songs` · `recordings(song, recorded_on, storage_key, duration)` · `comments(recording, author, body, timestamp_seconds | null, parent_id)` · `listens(recording, user, max_position, completed)`

The full SQL with security policies is in `supabase/migrations/0001_init.sql`.

## 8. Open questions

1. Does anyone record a full rehearsal as **one long file**? If so, we need either per-song trimming on upload or "chapters" in v1.
2. Do we need to support recordings that cover **several songs** (a medley or a set run-through)?
3. Should a whole-recording comment be allowed without listening first?
4. Email digest or push notifications first? (Push on iOS requires installing the PWA.)
5. Should audio be kept forever, or should recordings older than N months be archived to stay within the free tier?

## 9. Milestones

| # | Milestone | Content |
|---|---|---|
| M0 | Foundations ✅ | Repo, Next.js app, DB schema, waveform player with comments (local demo) |
| M1 | Auth & band | Supabase auth, create/join band, invite link |
| M2 | Songs & upload | Repertoire CRUD, upload to R2 via presigned URL, song page with versions |
| M3 | Listen & comment | Recording page wired to DB, realtime comments, listen tracking, inbox |
| M4 | Polish & ship | PWA install, lock-screen controls, email digest, deploy to Vercel, onboard the band |
