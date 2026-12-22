# Better Sheds — Product Requirements Document

| | |
|---|---|
| **Status** | Draft v0.3 |
| **Last updated** | 2026-12-22 |
| **Platform** | Web app, mobile-first, can be added to the phone's home screen (iOS & Android) |

**Changes in v0.3:** comments at a moment are allowed at any time. Only comments on the whole recording require a full listen.
**Changes in v0.2:** no login (access by URL), audio stored in Supabase Storage, no live updates, no notifications or emails, no archiving, one recording = one song.

---

## 1. Problem

Our band records songs during rehearsals on our phones, but almost nobody listens back. The recordings stay on one person's phone, get lost in a WhatsApp thread, or are shared as a Google Drive link with no context. When someone does listen and hears a problem ("the bridge drags", "harmonies are off at the second chorus"), that feedback is lost or arrives as a vague message nobody can match to the exact moment.

As a result we repeat the same mistakes from one rehearsal to the next, and we can't tell whether a song is improving.

## 2. Goal

Make listening back to rehearsals a **habit** for every band member by making it:

1. **Effortless to share.** Upload the phone recording of a song in under 30 seconds and file it under that song.
2. **Worth listening to.** Feedback on a take as a whole only comes from people who actually listened to all of it.
3. **Precise.** Comment on the whole take or on an exact moment.
4. **Easy to follow progress.** See every version of a song by date.

### Success metrics (for our band, first 2 months)

| Metric | Target |
|---|---|
| Songs rehearsed that get at least one recording uploaded | ≥ 80 % |
| Band members who fully listen to each new recording within 7 days | ≥ 3 out of 4 |
| Comments per recording | ≥ 3 |
| Time from "stop recording" to "uploaded and filed" | < 1 min |

## 3. Users

One small group: a band of about 3–6 people, all equal. There are no roles and no admin.

- **"The recorder."** Recorded a song on their phone at rehearsal and wants to share it fast, often on the way home.
- **"The listener"** (everyone). Listens on headphones on the train or at home and wants to say "here, at 2:13" without writing an essay.

## 4. Scope

### 4.1 MVP (v1)

#### A. Repertoire (songs)
- A1. List of the band's songs, with title and optional notes (key, tempo, lyrics link).
- A2. Anyone can add, rename or archive a song.
- A3. Each song shows the number of recordings and the date of the latest one.

#### B. Recordings
- B1. **One recording = one song.** Upload an audio file from the phone (Voice Memos `.m4a`, Android `.m4a`/`.amr`/`.3gp`, `.mp3`, `.wav`) with the native file picker.
- B2. On upload, the user **must pick the song** (or create one inline) and a **date** (defaults to today, editable). An optional label is available (e.g. "new intro", "slower").
- B3. The upload shows progress, and the user can retry if it fails. Maximum 50 MB per file (the Free plan limit). A compressed phone recording of one song is about 2–10 MB.
- B4. A song page lists all its recordings **newest first**, showing the date, uploader, duration, comment count and whether *I* have listened to it.
- B5. The home page shows **"To listen"**: recordings I haven't listened to yet, across all songs.
- B6. The person who uploaded a recording can delete it.

#### C. Listening
- C1. Waveform player with play/pause, ±10 s skip, and tap or drag to seek. Large touch targets.
- C2. Playback continues with the phone screen locked (standard audio element and Media Session API).
- C3. The app tracks **how much of the recording each person has actually heard**. Skipping ahead doesn't count, and replaying the same part doesn't count twice.
- C4. A recording counts as **listened** once the person has heard **≥ 90 %** of it. That is saved, so it stays true on later visits from the same person.
- C5. Recordings that I haven't listened to show as "To listen" (B5), even if I left moment comments on them.

#### D. Comments (core feature)
- D1. Comment **at a specific moment**, **at any time**, even during the first listen. The timestamp is captured when the user starts typing, so it doesn't drift while they write. This is the default type of comment.
- D2. Comment **on the whole recording**, **only once you have listened to it** (rule C4). Until then, the "whole recording" option is locked and a progress bar shows: "Listen to the whole recording to comment on it as a whole (63 % heard)". The rule is also enforced in the database.
- D4. Time-anchored comments appear as **markers on the waveform**. Tapping a marker or a comment's timestamp jumps playback there.
- D5. Comments show the author, when they were posted, and (for timed comments) the moment in the track, sorted by position in the track.
- D6. Authors can edit or delete their own comments.
- D7. Reply to a comment (one level). A reply follows its parent: replying to a moment comment is always possible, and replying to a whole-recording comment requires a full listen.
- D8. **No live updates:** new recordings and comments appear when the page is reloaded (pull to refresh).

#### E. Access (kept deliberately minimal)
- E1. **There is no login.** The app is shared by sending its URL to bandmates.
- E2. On first visit, the app asks **"Who are you?"**. You pick your name from the list or add it. The choice is remembered on that device, and you can change it at any time. This name is used for uploads, comments and listen tracking.
- E3. There is no password, single sign-on or account management.

### 4.2 Later (v2+, not in MVP)
- Mark a comment as "fixed", plus a per-song list of open issues.
- **Range comments** (from 1:10 to 1:32) and loop a range for practice.
- Compare two versions of the same song side by side.
- Record directly in the app instead of uploading.
- Compress audio in the browser before upload, to save storage.
- Playback speed control with pitch kept, for learning parts.
- A shared band passcode, if the URL ever needs protecting (see section 6).

### 4.3 Out of scope
- **Notifications of any kind** (email, push).
- **Live updates.**
- **Archiving or automatic deletion of audio.**
- Splitting a full-rehearsal recording into songs. Users upload one song at a time.
- Login, accounts, single sign-on.
- Multitrack recording, mixing or DAW features. Public sharing.
- Native App Store / Play Store apps.

## 5. Key user flows

**Upload after rehearsal (phone)**
1. Open the app from the home screen and tap **＋ Upload**.
2. Pick the file from Voice Memos or Files.
3. Choose the song (with search, recently used songs first) or tap "New song". The date defaults to today.
4. Tap **Upload**. A progress bar shows, then the user lands on the recording page.

**Listen, then give feedback**
1. Open the app and see "To listen: 3 recordings".
2. Tap a recording. The waveform shows the band's existing comment markers. Press Play.
3. Hear a problem and start typing: the comment is stamped "at 2:13" and posted, without stopping the listen.
4. Keep listening to the end. At 90 % heard, the "whole recording" option unlocks: "Great energy, but we rushed the last chorus."

**Track a song's progress**
1. Open Songs, then *Song title*, to see versions: Dec 18, Dec 11, Nov 27, and so on.
2. Open an older version and its comments to see whether the issue is still there.

## 6. Non-functional requirements

| Area | Requirement |
|---|---|
| Mobile | Mobile-first layout, touch targets of at least 44 px, works on iOS Safari 16.4+ and Chrome on Android. Can be added to the home screen. |
| Performance | Recording page usable in under 2 s on 4G. Playback starts streaming before the whole file has downloaded. |
| Privacy | Access is by URL only, which is an accepted risk: anyone who gets the link can listen, upload and comment. The URL is not published anywhere and the app is not indexed by search engines (`noindex`). The database and audio files can't be reached directly. All access goes through the app's server, and audio is served with short-lived signed URLs. |
| Cost | €0/month on free tiers (see `docs/TECH_STACK.md`). |
| Languages | English UI first, ready to translate (French next). |

## 7. Data model (summary)

`people(name)` · `songs(title)` · `recordings(song, recorded_on, storage_path, duration)` · `listens(recording, person, heard_seconds, completed_at)` · `comments(recording, author, body, timestamp_seconds | null, parent_id)`

The full SQL, including the "listen before commenting on the whole recording" rule, is in `supabase/migrations/0001_init.sql`.

## 8. Open questions

1. **Should bandmates' comments be hidden until you have listened?** This would make your opinion independent of theirs. Today they are visible from the start.
2. Is a 90 % threshold right, or should it be 100 %? Phone recordings often end with a few seconds of noise.

## 9. Milestones

| # | Milestone | Content |
|---|---|---|
| M0 | Foundations ✅ | Repo, Next.js app, DB schema, waveform player with comments and the listen rule for whole-recording comments (demo page, no backend) |
| M1 | Songs & upload | "Who are you?" picker, repertoire, upload to Supabase Storage, song page with versions |
| M2 | Listen & comment | Recording page connected to the DB, listen tracking saved, comments saved, "To listen" home page |
| M3 | Polish & ship | Lock-screen controls, home-screen install, deploy to Vercel, onboard the band |
