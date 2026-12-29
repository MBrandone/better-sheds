-- Better Sheds — schema
-- Run with the Supabase CLI (`supabase db push`) or paste into the SQL editor.
--
-- No login: anyone with the app URL can use it. The browser never talks to the
-- database directly; the Next.js server does, with the secret key. RLS is
-- enabled with NO policies, so the public (publishable) key can read nothing.

-- ---------------------------------------------------------------------------
-- Bands — the app serves one band per URL (/<band-slug>)
-- ---------------------------------------------------------------------------
create table public.bands (
  id         uuid primary key default gen_random_uuid(),
  slug       text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name       text not null check (length(trim(name)) between 1 and 80),
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- People — bandmates, identified by a name they pick on first visit.
-- The chosen person id is remembered on the device (cookie).
-- ---------------------------------------------------------------------------
create table public.people (
  id         uuid primary key default gen_random_uuid(),
  band_id    uuid not null references public.bands (id) on delete cascade,
  name       text not null check (length(trim(name)) between 1 and 40),
  -- The instrument they play, shown as a small picture next to their name.
  instrument text check (instrument in ('drums', 'bass', 'guitar', 'guitar-voice', 'synth', 'synth-voice')),
  created_at timestamptz not null default now()
);

create unique index people_band_name_key on public.people (band_id, lower(name));

-- ---------------------------------------------------------------------------
-- Repertoire. Titles are unique per band among songs that aren't archived;
-- adding the title of an archived song brings that song back (done by the app).
-- ---------------------------------------------------------------------------
create table public.songs (
  id          uuid primary key default gen_random_uuid(),
  band_id     uuid not null references public.bands (id) on delete cascade,
  title       text not null check (length(trim(title)) between 1 and 120),
  notes       text,
  archived    boolean not null default false,
  created_by  uuid references public.people (id) on delete set null,
  created_at  timestamptz not null default now()
);

create unique index songs_band_title_key on public.songs (band_id, lower(title)) where not archived;
create index songs_band_idx on public.songs (band_id);

-- ---------------------------------------------------------------------------
-- Recordings — one recording = one song (audio lives in Supabase Storage)
-- ---------------------------------------------------------------------------
create table public.recordings (
  id               uuid primary key default gen_random_uuid(),
  song_id          uuid not null references public.songs (id) on delete cascade,
  uploaded_by      uuid references public.people (id) on delete set null,
  recorded_on      date not null default current_date,
  label            text,               -- e.g. "slower tempo", "new bridge"
  storage_path     text not null unique,
  mime_type        text not null,
  size_bytes       bigint not null check (size_bytes > 0),
  duration_seconds numeric(8, 2),
  created_at       timestamptz not null default now()
);

create index recordings_song_idx on public.recordings (song_id, recorded_on desc, created_at desc);

-- ---------------------------------------------------------------------------
-- Listens — who has listened to what.
-- A row is written once playback reaches 50 % of the recording.
-- ---------------------------------------------------------------------------
create table public.listens (
  recording_id     uuid not null references public.recordings (id) on delete cascade,
  person_id        uuid not null references public.people (id) on delete cascade,
  heard_seconds    numeric(8, 2) not null default 0, -- how far playback had got
  completed_at     timestamptz,                      -- when playback passed 50 %
  last_listened_at timestamptz not null default now(),
  primary key (recording_id, person_id)
);

create index listens_person_idx on public.listens (person_id);

-- ---------------------------------------------------------------------------
-- Comments — whole-recording (timestamp_seconds is null) or time-anchored.
-- Replies (parent_id set) are one level deep, checked by the app.
-- ---------------------------------------------------------------------------
create table public.comments (
  id                uuid primary key default gen_random_uuid(),
  recording_id      uuid not null references public.recordings (id) on delete cascade,
  author_id         uuid not null references public.people (id) on delete cascade,
  parent_id         uuid references public.comments (id) on delete cascade,
  body              text not null check (length(body) between 1 and 4000),
  timestamp_seconds numeric(8, 2) check (timestamp_seconds is null or timestamp_seconds >= 0),
  created_at        timestamptz not null default now(),
  edited_at         timestamptz          -- null until the author edits it
);

create index comments_recording_idx on public.comments (recording_id, timestamp_seconds nulls first);

-- ---------------------------------------------------------------------------
-- Only the server touches the database, with the secret key (service_role).
-- New Supabase projects grant the Data API roles nothing on new tables: grant service_role alone,
-- anon and authenticated get nothing.
-- ---------------------------------------------------------------------------
grant select, insert, update, delete on public.bands      to service_role;
grant select, insert, update, delete on public.people     to service_role;
grant select, insert, update, delete on public.songs      to service_role;
grant select, insert, update, delete on public.recordings to service_role;
grant select, insert, update, delete on public.listens    to service_role;
grant select, insert, update, delete on public.comments   to service_role;

-- ---------------------------------------------------------------------------
-- Lock the tables to the public key (server uses the secret key, which bypasses RLS)
-- ---------------------------------------------------------------------------
alter table public.bands      enable row level security;
alter table public.people     enable row level security;
alter table public.songs      enable row level security;
alter table public.recordings enable row level security;
alter table public.listens    enable row level security;
alter table public.comments   enable row level security;

-- ---------------------------------------------------------------------------
-- Private audio bucket. 50 MB is the Free plan's max upload size.
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'recordings',
  'recordings',
  false,
  52428800,
  array['audio/mp4', 'audio/x-m4a', 'audio/aac', 'audio/mpeg', 'audio/wav', 'audio/x-wav',
        'audio/ogg', 'audio/webm', 'audio/amr', 'audio/3gpp']
)
on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- Seed: Final Girl, its members and repertoire
-- ---------------------------------------------------------------------------
insert into public.bands (slug, name) values ('final-girl', 'Final Girl');

insert into public.people (band_id, name)
select b.id, m.name
from public.bands b,
     unnest(array['Brandone', 'Kaveh', 'Alesia', 'Théo', 'Pierre-Olivier']) as m(name)
where b.slug = 'final-girl';

insert into public.songs (band_id, title)
select b.id, s.title
from public.bands b,
     unnest(array['UFO', 'Ready to love', 'Supernova', 'Bay', 'Empty Shell', 'Sure it was fun',
                  'City Stars', 'Ride With You', 'No Control', 'Stay', 'Pebble in your shoe']) as s(title)
where b.slug = 'final-girl';
