-- Rehearsal Room — initial schema
-- Run with the Supabase CLI (`supabase db push`) or paste into the SQL editor.

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------
-- Profiles (1:1 with auth.users)
-- ---------------------------------------------------------------------------
create table public.profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  display_name text not null,
  avatar_url   text,
  created_at   timestamptz not null default now()
);

-- Create a profile automatically when a user signs up.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'display_name', split_part(new.email, '@', 1)));
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Bands & membership
-- ---------------------------------------------------------------------------
create table public.bands (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  invite_code text not null unique default encode(gen_random_bytes(6), 'hex'),
  created_by  uuid not null references auth.users (id),
  created_at  timestamptz not null default now()
);

create type public.band_role as enum ('admin', 'member');

create table public.band_members (
  band_id   uuid not null references public.bands (id) on delete cascade,
  user_id   uuid not null references auth.users (id) on delete cascade,
  role      public.band_role not null default 'member',
  joined_at timestamptz not null default now(),
  primary key (band_id, user_id)
);

create index band_members_user_idx on public.band_members (user_id);

-- Security-definer helper so RLS policies don't recurse on band_members.
create or replace function public.is_band_member(p_band_id uuid)
returns boolean
language sql
stable
security definer set search_path = public
as $$
  select exists (
    select 1 from public.band_members
    where band_id = p_band_id and user_id = auth.uid()
  );
$$;

-- Creating a band makes the creator its admin.
create or replace function public.handle_new_band()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.band_members (band_id, user_id, role)
  values (new.id, new.created_by, 'admin');
  return new;
end;
$$;

create trigger on_band_created
  after insert on public.bands
  for each row execute function public.handle_new_band();

-- Join a band with its invite code.
create or replace function public.join_band(p_invite_code text)
returns uuid
language plpgsql
security definer set search_path = public
as $$
declare
  v_band_id uuid;
begin
  select id into v_band_id from public.bands where invite_code = p_invite_code;
  if v_band_id is null then
    raise exception 'Invalid invite code';
  end if;
  insert into public.band_members (band_id, user_id)
  values (v_band_id, auth.uid())
  on conflict do nothing;
  return v_band_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- Repertoire
-- ---------------------------------------------------------------------------
create table public.songs (
  id          uuid primary key default gen_random_uuid(),
  band_id     uuid not null references public.bands (id) on delete cascade,
  title       text not null,
  notes       text,
  archived    boolean not null default false,
  created_by  uuid references auth.users (id) on delete set null,
  created_at  timestamptz not null default now(),
  unique (band_id, title)
);

-- ---------------------------------------------------------------------------
-- Recordings (audio lives in object storage; this is the metadata)
-- ---------------------------------------------------------------------------
create table public.recordings (
  id               uuid primary key default gen_random_uuid(),
  band_id          uuid not null references public.bands (id) on delete cascade,
  song_id          uuid not null references public.songs (id) on delete cascade,
  uploaded_by      uuid references auth.users (id) on delete set null,
  recorded_on      date not null default current_date,
  label            text,               -- e.g. "slower tempo", "new bridge"
  storage_key      text not null unique,
  mime_type        text not null,
  size_bytes       bigint not null,
  duration_seconds numeric(8, 2),
  created_at       timestamptz not null default now()
);

create index recordings_song_idx on public.recordings (song_id, recorded_on desc);
create index recordings_band_idx on public.recordings (band_id, recorded_on desc);

-- ---------------------------------------------------------------------------
-- Comments — whole-recording (timestamp_seconds is null) or time-anchored
-- ---------------------------------------------------------------------------
create table public.comments (
  id                uuid primary key default gen_random_uuid(),
  recording_id      uuid not null references public.recordings (id) on delete cascade,
  author_id         uuid references auth.users (id) on delete set null,
  parent_id         uuid references public.comments (id) on delete cascade,
  body              text not null check (length(body) between 1 and 4000),
  timestamp_seconds numeric(8, 2) check (timestamp_seconds is null or timestamp_seconds >= 0),
  resolved          boolean not null default false,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create index comments_recording_idx on public.comments (recording_id, timestamp_seconds nulls first);

-- ---------------------------------------------------------------------------
-- Listens — who has listened to what (drives "not yet listened" nudges)
-- ---------------------------------------------------------------------------
create table public.listens (
  recording_id      uuid not null references public.recordings (id) on delete cascade,
  user_id           uuid not null references auth.users (id) on delete cascade,
  first_listened_at timestamptz not null default now(),
  last_listened_at  timestamptz not null default now(),
  max_position      numeric(8, 2) not null default 0,
  completed         boolean not null default false,
  primary key (recording_id, user_id)
);

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------
alter table public.profiles     enable row level security;
alter table public.bands        enable row level security;
alter table public.band_members enable row level security;
alter table public.songs        enable row level security;
alter table public.recordings   enable row level security;
alter table public.comments     enable row level security;
alter table public.listens      enable row level security;

-- Profiles: anyone signed in who shares a band with you can see you.
create policy "profiles readable by bandmates" on public.profiles for select using (
  id = auth.uid() or exists (
    select 1 from public.band_members me
    join public.band_members them on them.band_id = me.band_id
    where me.user_id = auth.uid() and them.user_id = profiles.id
  )
);
create policy "profiles self update" on public.profiles for update using (id = auth.uid());

-- Bands
create policy "bands readable by members" on public.bands for select using (public.is_band_member(id));
create policy "bands creatable" on public.bands for insert with check (created_by = auth.uid());
create policy "bands updatable by admins" on public.bands for update using (
  exists (select 1 from public.band_members where band_members.band_id = bands.id and band_members.user_id = auth.uid() and role = 'admin')
);

-- Band members
create policy "members readable by members" on public.band_members for select using (public.is_band_member(band_id));
create policy "members can leave" on public.band_members for delete using (user_id = auth.uid());

-- Songs
create policy "songs readable by members" on public.songs for select using (public.is_band_member(band_id));
create policy "songs writable by members" on public.songs for insert with check (public.is_band_member(band_id));
create policy "songs updatable by members" on public.songs for update using (public.is_band_member(band_id));

-- Recordings
create policy "recordings readable by members" on public.recordings for select using (public.is_band_member(band_id));
create policy "recordings insertable by members" on public.recordings for insert with check (
  public.is_band_member(band_id) and uploaded_by = auth.uid()
);
create policy "recordings updatable by uploader" on public.recordings for update using (uploaded_by = auth.uid());
create policy "recordings deletable by uploader" on public.recordings for delete using (uploaded_by = auth.uid());

-- Comments
create policy "comments readable by members" on public.comments for select using (
  exists (select 1 from public.recordings r where r.id = recording_id and public.is_band_member(r.band_id))
);
create policy "comments insertable by members" on public.comments for insert with check (
  author_id = auth.uid() and exists (
    select 1 from public.recordings r where r.id = recording_id and public.is_band_member(r.band_id)
  )
);
create policy "comments updatable by author" on public.comments for update using (author_id = auth.uid());
create policy "comments deletable by author" on public.comments for delete using (author_id = auth.uid());

-- Listens
create policy "listens readable by members" on public.listens for select using (
  exists (select 1 from public.recordings r where r.id = recording_id and public.is_band_member(r.band_id))
);
create policy "listens own upsert" on public.listens for insert with check (user_id = auth.uid());
create policy "listens own update" on public.listens for update using (user_id = auth.uid());

-- Realtime: push new comments to bandmates listening at the same time.
alter publication supabase_realtime add table public.comments;
