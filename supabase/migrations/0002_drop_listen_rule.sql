-- Comments on the whole recording no longer require a full listen.
-- Listens are still tracked (for "To listen"), they just don't gate comments.
drop trigger if exists comments_require_listen on public.comments;
drop function if exists public.check_listened_before_comment();
