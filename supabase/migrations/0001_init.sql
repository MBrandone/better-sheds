-- Better Sheds — initial schema
-- Run with the Supabase CLI (`supabase db push`) or paste into the SQL editor.
--
-- No login: anyone with the app URL can use it. The browser never talks to the
-- database directly; the Next.js server does, with the secret key. RLS is
-- enabled with NO policies, so the public (publishable) key can read nothing.

-- ---------------------------------------------------------------------------
-- People — bandmates, identified by a name they pick on first visit.
-- The chosen person id is remembered on the device (localStorage).
-- ---------------------------------------------------------------------------
create table public.people (
  id         uuid primary key default gen_random_uuid(),
  name       text not null unique check (length(trim(name)) between 1 and 40),
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Repertoire
-- ---------------------------------------------------------------------------
create table public.songs (
  id          uuid primary key default gen_random_uuid(),
  title       text not null unique check (length(trim(title)) between 1 and 120),
  notes       text,
  archived    boolean not null default false,
  created_by  uuid references public.people (id) on delete set null,
  created_at  timestamptz not null default now()
);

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
-- Listens — how much of a recording each person has actually heard.
-- A recording counts as "listened" once heard_seconds >= 90 % of its duration;
-- only then may that person comment on it as a whole.
-- ---------------------------------------------------------------------------
create table public.listens (
  recording_id     uuid not null references public.recordings (id) on delete cascade,
  person_id        uuid not null references public.people (id) on delete cascade,
  heard_seconds    numeric(8, 2) not null default 0,
  completed_at     timestamptz,          -- set once the 90 % threshold is reached
  last_listened_at timestamptz not null default now(),
  primary key (recording_id, person_id)
);

-- ---------------------------------------------------------------------------
-- Comments — whole-recording (timestamp_seconds is null) or time-anchored
-- ---------------------------------------------------------------------------
create table public.comments (
  id                uuid primary key default gen_random_uuid(),
  recording_id      uuid not null references public.recordings (id) on delete cascade,
  author_id         uuid not null references public.people (id) on delete cascade,
  parent_id         uuid references public.comments (id) on delete cascade,
  body              text not null check (length(body) between 1 and 4000),
  timestamp_seconds numeric(8, 2) check (timestamp_seconds is null or timestamp_seconds >= 0),
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create index comments_recording_idx on public.comments (recording_id, timestamp_seconds nulls first);

-- Rule: a comment on the WHOLE recording requires having listened to it.
-- Comments at a moment (timestamp_seconds set) are always allowed.
-- A reply follows its parent: replying to a whole-recording comment also requires listening.
-- Enforced here as well as in the app, so it can't be bypassed.
create or replace function public.check_listened_before_comment()
returns trigger
language plpgsql
as $$
declare
  v_is_whole boolean;
begin
  if new.parent_id is null then
    v_is_whole := new.timestamp_seconds is null;
  else
    select p.timestamp_seconds is null into v_is_whole
    from public.comments p where p.id = new.parent_id;
  end if;

  if v_is_whole and not exists (
    select 1 from public.listens
    where recording_id = new.recording_id
      and person_id = new.author_id
      and completed_at is not null
  ) then
    raise exception 'Listen to the whole recording before commenting on it as a whole'
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create trigger comments_require_listen
  before insert on public.comments
  for each row execute function public.check_listened_before_comment();

-- ---------------------------------------------------------------------------
-- Lock the tables to the public key (server uses the secret key, which bypasses RLS)
-- ---------------------------------------------------------------------------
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
