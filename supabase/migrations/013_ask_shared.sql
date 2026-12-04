-- Loka · 013: the Ask board becomes shared (owner's decision, 4 Dec 2026).
--
-- Until now questions and answers lived only in the asker's own browser, so nobody else ever saw them.
-- The owner chose the middle path:
--   • only signed-in accounts can ask or answer;
--   • questions and answers go live at once (no review queue), because a slow answer kills a Q&A board;
--   • the database refuses links, phone numbers, emails and WeChat IDs in the text, so a scam cannot
--     use Ask as a free advert or a way to pull people off Loka;
--   • at most 5 questions and 20 answers per account per day (counted in private.post_log, which the
--     app cannot read or delete, so deleting your own posts does not reset the count);
--   • anyone signed in can report; three open reports hide the post until an admin looks (001 after_report).
-- Rooms and jobs keep their review queue: that is where the money and the scams are.
--
-- The app checks for questions.by_name to know this file is live. Until it is, Ask stays "opening soon".

-- The short public name ("Asked by …"), like homes/jobs/wanted.by_name. Profiles stay private.
alter table public.questions add column if not exists by_name text not null default '' check (char_length(by_name) <= 40);
alter table public.answers   add column if not exists by_name text not null default '' check (char_length(by_name) <= 40);

-- No contact details or links in public text. Same idea as 007 wanted_note_no_contact, plus links.
alter table public.questions drop constraint if exists ask_text_no_contact;
alter table public.questions add constraint ask_text_no_contact check (
  body !~ '@' and body !~ '(\d[\s.-]*){8,}' and body !~* '(微信|wechat|\mwx\s*[:：]|\mvx\s*[:：])'
  and body !~* '(https?://|www\.|[a-z0-9-]+\.(com|net|org|au|cn|io|me|co|xyz|top|app|link|ly|info|biz)\M)');
alter table public.answers drop constraint if exists ask_text_no_contact;
alter table public.answers add constraint ask_text_no_contact check (
  body !~ '@' and body !~ '(\d[\s.-]*){8,}' and body !~* '(微信|wechat|\mwx\s*[:：]|\mvx\s*[:：])'
  and body !~* '(https?://|www\.|[a-z0-9-]+\.(com|net|org|au|cn|io|me|co|xyz|top|app|link|ly|info|biz)\M)');
alter table public.questions drop constraint if exists ask_name_plain;
alter table public.questions add constraint ask_name_plain check (by_name !~ '@' and by_name !~ '(\d[\s.-]*){8,}' and by_name !~* '(https?://|www\.)');
alter table public.answers drop constraint if exists ask_name_plain;
alter table public.answers add constraint ask_name_plain check (by_name !~ '@' and by_name !~ '(\d[\s.-]*){8,}' and by_name !~* '(https?://|www\.)');

create index if not exists questions_created on public.questions(created_at desc);
create index if not exists answers_question on public.answers(question, created_at);

-- Who may post, how often, and what the client may not set.
create or replace function private.guard_ask() returns trigger
language plpgsql security definer set search_path = public as $$
declare recent int; logged int; cap int := case when tg_table_name = 'questions' then 5 else 20 end;
begin
  -- Called from another trigger (three reports hide the post, 001 after_report): let it through.
  if pg_trigger_depth() > 1 then return new; end if;
  if public.is_trusted() then return new; end if;
  if tg_op = 'INSERT' then
    if auth.uid() is null or new.owner is distinct from auth.uid() then raise exception 'you can only post as yourself'; end if;
    if tg_table_name = 'answers' then
      -- Separate statement: a questions row has no "question" field, so it must not be read there.
      if not exists (select 1 from public.questions q where q.id = (to_jsonb(new) ->> 'question')::uuid and not q.hidden_by_reports) then
        raise exception 'that question is not open';
      end if;
    end if;
    execute format('select count(*) from public.%I where owner = $1 and created_at > now() - interval ''24 hours''', tg_table_name)
      into recent using auth.uid();
    select count(*) into logged from private.post_log
      where owner = auth.uid() and tbl = tg_table_name and at > now() - interval '24 hours';
    if greatest(recent, logged) >= cap then raise exception 'ask_limit: % new % per day', cap, tg_table_name; end if;
    delete from private.post_log where owner = auth.uid() and at < now() - interval '2 days';
    insert into private.post_log(owner, tbl) values (auth.uid(), tg_table_name);
    new.hidden_by_reports := false;
    new.created_at := now();
    return new;
  end if;
  -- Updates: only an admin (policy qa_admin_update); a non-admin never gets here, but refuse anyway.
  raise exception 'only an admin can change a question or answer';
end $$;
revoke execute on function private.guard_ask() from public, anon, authenticated;
drop trigger if exists guard_questions on public.questions;
create trigger guard_questions before insert or update on public.questions for each row execute function private.guard_ask();
drop trigger if exists guard_answers on public.answers;
create trigger guard_answers before insert or update on public.answers for each row execute function private.guard_ask();

-- 008 made inserting admin-only while the board was a demo. Signed-in accounts may now post as themselves.
drop policy if exists questions_insert on public.questions;
create policy questions_insert on public.questions for insert to authenticated
  with check (owner = auth.uid() and not hidden_by_reports);
drop policy if exists answers_insert on public.answers;
create policy answers_insert on public.answers for insert to authenticated
  with check (owner = auth.uid() and not hidden_by_reports);

-- Answers under a hidden question are hidden too (except from their owner and admins).
drop policy if exists answers_read on public.answers;
create policy answers_read on public.answers for select using (
  ((not hidden_by_reports) and exists (select 1 from public.questions q where q.id = question and not q.hidden_by_reports))
  or owner = auth.uid() or private.is_admin());
