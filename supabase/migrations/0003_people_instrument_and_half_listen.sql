-- The instrument each person plays, shown as a small picture next to their name.
alter table public.people
  add column instrument text
  check (instrument in ('drums', 'bass', 'guitar', 'guitar-voice', 'synth', 'synth-voice'));

-- A recording now counts as listened once playback reaches half of it.
-- listens.heard_seconds holds how far playback got; completed_at is set once it passes 50 %.
comment on column public.listens.completed_at is 'Set once playback reached 50 % of the recording';
