-- Loka · 012_room_details.sql: the facts renters ask about before they message (roadmap S2).
-- Facebook room posts that get answers say: when it is free, the minimum stay, own or shared bathroom,
-- how many people live there, whether the lister lives there, couples, parking, air-con, cooking,
-- languages at home, minutes to the bus or train, and when you can inspect.
--
-- Every new column is optional (NULL = "not said"), so rooms posted before this migration stay valid
-- and the app can show only what the lister actually told us.
--
-- Deliberately NOT here: preferred gender or nationality. Whether a room lister may state such a
-- preference under the Anti-Discrimination Act 1991 (Qld) has not been checked (HANDOFF "Not yet checked").
--
-- The two new free-text fields (inspection, walk_stop) refuse phone numbers, emails and WeChat IDs,
-- like the wanted note (007): contacts stay behind sign-in and the daily reveal limit. The digit rule is
-- 9+ digits joined only by spaces or dashes, so times like "Sat 10.30-11.00" still pass.

alter table public.homes
  add column if not exists avail_from   date,
  add column if not exists min_stay     smallint,
  add column if not exists room_kind    text,
  add column if not exists bath         text,
  add column if not exists bath_share   smallint,
  add column if not exists people       smallint,
  add column if not exists lister_lives boolean,
  add column if not exists couples_ok   boolean,
  add column if not exists parking      boolean,
  add column if not exists aircon       boolean,
  add column if not exists cooking      boolean,
  add column if not exists langs        text[] not null default '{}',
  add column if not exists walk_min     smallint,
  add column if not exists walk_stop    text not null default '',
  add column if not exists inspection   text not null default '';

alter table public.homes drop constraint if exists room_avail_from_sane;
alter table public.homes add constraint room_avail_from_sane
  check (avail_from is null or avail_from between date '2026-01-01' and date '2030-12-31');
alter table public.homes drop constraint if exists room_min_stay_values;
alter table public.homes add constraint room_min_stay_values
  check (min_stay is null or min_stay in (0, 3, 6, 12));
alter table public.homes drop constraint if exists room_kind_values;
alter table public.homes add constraint room_kind_values
  check (room_kind is null or room_kind in ('single', 'double', 'master', 'second', 'studio'));
alter table public.homes drop constraint if exists room_bath_values;
alter table public.homes add constraint room_bath_values
  check ((bath is null and bath_share is null)
      or (bath = 'own' and bath_share is null)
      or (bath = 'shared' and (bath_share is null or bath_share between 1 and 12)));
alter table public.homes drop constraint if exists room_people_range;
alter table public.homes add constraint room_people_range
  check (people is null or people between 1 and 20);
alter table public.homes drop constraint if exists room_langs_values;
alter table public.homes add constraint room_langs_values
  check (langs <@ array['mandarin', 'cantonese', 'english', 'other']::text[] and cardinality(langs) <= 4);
alter table public.homes drop constraint if exists room_walk_range;
alter table public.homes add constraint room_walk_range
  check ((walk_min is null or walk_min between 1 and 60) and char_length(walk_stop) <= 80);
alter table public.homes drop constraint if exists room_inspection_len;
alter table public.homes add constraint room_inspection_len
  check (char_length(inspection) <= 140);
alter table public.homes drop constraint if exists room_text_no_contact;
alter table public.homes add constraint room_text_no_contact
  check ((inspection || ' ' || walk_stop) !~ '@'
     and (inspection || ' ' || walk_stop) !~ '(\d[\s-]*){9,}'
     and (inspection || ' ' || walk_stop) !~* '(微信|wechat|\mwx\s*[:：]|\mvx\s*[:：])');
