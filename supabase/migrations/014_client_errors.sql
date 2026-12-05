-- 014 · App error reports (audit 5 Dec 2026, Claude Opus 5.5)
--
-- Before this, when Loka broke on someone's phone nobody ever found out: errors only went to that phone's
-- console. Now js/errors.js sends a short report through public.log_client_error(), and an admin reads them
-- through public.client_errors_recent(). Free, no extra service (Sentry etc.), stays in the Sydney database.
--
-- Safety rules:
--  • Reports go into private.client_errors, which the API cannot read or write directly. The only way in
--    is log_client_error(); the only way out is client_errors_recent(), which refuses everyone but admins.
--  • Every field is cut to a fixed length, and anything that looks like an email address, a phone number
--    or a long number is blanked out before it is stored. The app also strips them before sending.
--  • Flood limits: the same message from the same version within an hour only adds to a counter, and at
--    most 300 new rows an hour are kept; past that, reports are dropped silently. A stranger can therefore
--    fill the table with at most 300 rows an hour (about 100 kB) and can never read anything back.
--  • Reports older than 30 days are deleted.
-- Tests: tests/db/rls_check.mjs [014].

create schema if not exists private;

create table if not exists private.client_errors(
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  last_at timestamptz not null default now(),
  n int not null default 1,
  msg text not null,
  src text,
  page text,
  ver text,
  ua text,
  signed_in boolean not null default false
);
create index if not exists client_errors_at on private.client_errors(at);
create index if not exists client_errors_dedupe on private.client_errors(ver, msg, last_at);
revoke all on private.client_errors from public, anon, authenticated;
-- Row Level Security on with no policies: a second lock. The two functions below run as the table owner, which
-- RLS does not apply to, so they still work. (Supabase's SQL Editor offers this when the table is created.)
alter table private.client_errors enable row level security;

create or replace function private.scrub(s text, max int) returns text
language sql immutable set search_path = pg_catalog, pg_temp as $$
  select left(
    regexp_replace(
      regexp_replace(
        regexp_replace(coalesce(s, ''), '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}', '[email]', 'g'),
        '\+?\d[\d\s().-]{6,}\d', '[number]', 'g'),
      '[[:cntrl:]]', ' ', 'g'),
    max)
$$;
revoke all on function private.scrub(text, int) from public, anon, authenticated;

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
  insert into private.client_errors(msg, src, page, ver, ua, signed_in)
    values (m, private.scrub(regexp_replace(coalesce(p_src, ''), '[?#].*$', ''), 200), private.scrub(p_page, 40), v,
            private.scrub(p_ua, 160), auth.uid() is not null);
  if random() < 0.05 then delete from private.client_errors where last_at < now() - interval '30 days'; end if;
end $$;
revoke all on function public.log_client_error(text, text, text, text, text) from public;
grant execute on function public.log_client_error(text, text, text, text, text) to anon, authenticated;

-- Admins only: the latest reports, newest first.
create or replace function public.client_errors_recent(p_days int default 7)
returns table(at timestamptz, last_at timestamptz, n int, msg text, src text, page text, ver text, ua text, signed_in boolean)
language plpgsql stable security definer set search_path = pg_catalog, pg_temp as $$
begin
  if not private.is_admin() then raise exception 'admins only'; end if;
  return query select e.at, e.last_at, e.n, e.msg, e.src, e.page, e.ver, e.ua, e.signed_in from private.client_errors e
    where e.last_at > now() - make_interval(days => least(greatest(coalesce(p_days, 7), 1), 30))
    order by e.last_at desc limit 100;
end $$;
revoke all on function public.client_errors_recent(int) from public, anon;
grant execute on function public.client_errors_recent(int) to authenticated;
