-- 010 · A contact nobody reviewed cannot sit on a published listing (weekly maintenance, 1 Dec 2026)
--
-- Gap in 009: the "changed contact goes back to review" trigger ran only AFTER UPDATE OR DELETE, and only
-- looked at the listing the row points to AFTER the change. A lister could:
--   1. move the reviewed contact of published room A onto their own room B
--      (update home_contacts set home_id = B where home_id = A) → only B went to review;
--   2. room A is still published, now with no contact;
--   3. insert a new contact for room A (a scam WeChat, say) → no trigger, nobody reviews it.
-- Same for jobs and 求租 wanted posts. Fix: also fire on INSERT, and on UPDATE send BOTH the old and the
-- new listing back to review. A brand-new listing is already 'pending', so the normal posting flow is
-- unchanged. Admins and the server (is_trusted) are not affected.
-- Tests: tests/db/rls_check.mjs [010] (failed before this file, pass with it).

create or replace function private.contact_changed() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare tbl text; col text; ids uuid[];
begin
  if public.is_trusted() then return coalesce(new, old); end if;
  tbl := case tg_table_name when 'home_contacts' then 'homes' when 'job_contacts' then 'jobs' else 'wanted' end;
  col := case tg_table_name when 'home_contacts' then 'home_id' when 'job_contacts' then 'job_id' else 'wanted_id' end;
  -- read the key through jsonb: plpgsql resolves new.<col> even in a CASE branch that is not taken
  ids := array_remove(array[
    case when tg_op in ('UPDATE', 'DELETE') then (to_jsonb(old) ->> col)::uuid end,
    case when tg_op in ('UPDATE', 'INSERT') then (to_jsonb(new) ->> col)::uuid end], null);
  execute format('update public.%I set status = ''pending'' where id = any($1) and status = ''published''', tbl) using ids;
  return coalesce(new, old);
end $$;
revoke execute on function private.contact_changed() from public, anon, authenticated;

drop trigger if exists zz_contact_home on public.home_contacts;
create trigger zz_contact_home after insert or update or delete on public.home_contacts for each row execute function private.contact_changed();
drop trigger if exists zz_contact_job on public.job_contacts;
create trigger zz_contact_job after insert or update or delete on public.job_contacts for each row execute function private.contact_changed();
drop trigger if exists zz_contact_wanted on public.wanted_contacts;
create trigger zz_contact_wanted after insert or update or delete on public.wanted_contacts for each row execute function private.contact_changed();
