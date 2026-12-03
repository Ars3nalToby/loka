-- 011 · Take away table rights the app never needs (launch-blocker pass, 3 Dec 2026)
--
-- Supabase gives anon and authenticated TRUNCATE, TRIGGER and REFERENCES on every public table by
-- default. Row-level security does not cover TRUNCATE: a role holding it can empty a whole table.
-- The REST API cannot send TRUNCATE today, so this was not exploitable, but one future SQL function or
-- API change could make it so. Loka's app only ever selects, inserts, updates and deletes (RLS decides
-- which rows), so remove the rest, now and for tables created later.
-- Tests: tests/db/rls_check.mjs [011].

revoke truncate, trigger, references on all tables in schema public from anon, authenticated;
alter default privileges in schema public revoke truncate, trigger, references on tables from anon, authenticated;
