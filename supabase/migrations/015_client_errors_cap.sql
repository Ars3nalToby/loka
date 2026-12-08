-- 015 · Error reports: a hard ceiling on the table (weekly maintenance, 8 Dec 2026, Claude Opus 5.5)
--
-- Gap in 014: log_client_error() is open to signed-out visitors (it has to be: errors happen before sign-in)
-- and kept at most 300 NEW rows an hour, but rows live for 30 days. A stranger with a short script could
-- therefore keep about 300 × 24 × 30 ≈ 216,000 junk rows (roughly 200 MB with the index). On the Free plan
-- the whole database is 500 MB, and a full database goes read-only: nobody could post or sign up.
-- Fix: the table never holds more than 2,000 reports (about 2 MB). When it is full, the oldest 100 go, so a
-- real error after a flood is still recorded. Everything else in 014 is unchanged (scrubbing, the hourly
-- cap, admins-only reading, 30-day expiry).
-- Tests: tests/db/rls_check.mjs [015] (failed before this file, pass with it).

create or replace function public.log_client_error(p_msg text, p_src text default null, p_page text default null,
  p_ver text default null, p_ua text default null)
returns void language plpgsql security definer set search_path = pg_catalog, pg_temp as $$
declare m text := private.scrub(p_msg, 300); v text := private.scrub(p_ver, 20); hit bigint;
begin
  if length(trim(m)) = 0 then return; end if;
  -- the same error again within an hour: count it, no new row
  update private.client_errors set n = n + 1, last_at = now()
    where id = (select id from private.client_errors
                where msg = m and ver is not distinct from v and last_at > now() - interval '1 hour'
                order by id desc limit 1)
    returning id into hit;
  if hit is not null then return; end if;
  if (select count(*) from private.client_errors where at > now() - interval '1 hour') >= 300 then return; end if;
  -- hard ceiling: never more than 2,000 rows; when full, the oldest make room
  if (select count(*) from private.client_errors) >= 2000 then
    delete from private.client_errors where id in
      (select id from private.client_errors order by last_at, id
       limit (select count(*) from private.client_errors) - 1900);
  end if;
  insert into private.client_errors(msg, src, page, ver, ua, signed_in)
    values (m, private.scrub(regexp_replace(coalesce(p_src, ''), '[?#].*$', ''), 200), private.scrub(p_page, 40), v,
            private.scrub(p_ua, 160), auth.uid() is not null);
  if random() < 0.05 then delete from private.client_errors where last_at < now() - interval '30 days'; end if;
end $$;
revoke all on function public.log_client_error(text, text, text, text, text) from public;
grant execute on function public.log_client_error(text, text, text, text, text) to anon, authenticated;
