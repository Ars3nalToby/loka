# Loka security

Reviewed 18 Nov 2026 (Claude Opus 5.5). Re-run the checks below after any big change.

## What protects the site today

| Layer | Where | What it stops |
| --- | --- | --- |
| Output escaping | `esc()` in `js/ui.js`, used on every user string in every template | Script injection (XSS) through listing text, names, contacts, search |
| Input validation | `cleanData()` in `js/validate.js`, run on load | Bad or hostile records crashing the page or carrying unsafe ids; enums, numbers and lengths forced into range |
| Content Security Policy | `vercel.json` | Any script not served from Loka's own domain; inline scripts; framing; plugins; form posts elsewhere. `script-src 'self'` with no `unsafe-inline` or `unsafe-eval` |
| Other headers | `vercel.json` | HSTS (HTTPS only), nosniff, no framing (clickjacking), strict referrer, camera/mic/location off, COOP same-origin |
| Service worker | `sw.js` | Only Loka's own files are cached or answered; other sites' requests pass through untouched |
| Accounts | `js/auth.js`, Supabase | Codes instead of passwords, PKCE for Google, optional authenticator-app 2FA |
| No secrets in the repo | checked over full git history | Leaked keys |

## How it was tested (18 Nov 2026)

- **Injection test:** six attack payloads planted in every text field of every record, every tab and
  panel opened in English and Chinese: 0 executed, 0 injected elements.
- **CSP test:** every screen, share image, download, QR, squad poster and the full sign-in flow run
  under the real headers: 0 violations.
- **Robustness:** hostile values in enum fields previously crashed the page (fixed, now tested in
  `tests/validate.test.mjs`).
- **Lint:** ESLint over all scripts in load order (`no-undef`, `no-redeclare`, `no-unused-vars`).

## Check the live headers

Open https://securityheaders.com and enter the site address. It should show the CSP, HSTS,
X-Frame-Options, X-Content-Type-Options, Referrer-Policy and Permissions-Policy headers.

## Still to do (needs the shared database, task O2 onwards)

- Row-level security on every table; never trust the browser: repeat `cleanData`-style checks and the
  Qld rules as database constraints.
- Rate limits and CAPTCHA on sign-up, posting and reports (Supabase supports CAPTCHA).
- `/.well-known/security.txt` once `BRAND.contact` exists.
- Photo uploads: re-encode in the browser (strips location data), size limits, image types only.

## Running the checks

```
node --test                       # 33 unit tests
npx eslint@9 <scripts in index.html order>   # see HANDOFF.md for the one-liner
```

## /api/live (added 18 Nov 2026)
- Only three fixed upstream URLs; the request can choose a key (`events`, `transit`, `weather`) and nothing else. No user input reaches a URL (no SSRF). Unknown keys, `__proto__`, and non-GET methods are refused.
- Upstream text is reduced to plain text and length-capped; links kept only if https and on the source's own domain. The browser re-checks links (`safeUrl`) and escapes all text (`esc`). Tested with script-injection fixtures: nothing executes, no `javascript:` links render.
- 8 s timeout, 3 MB cap, edge cache (`s-maxage`) so upstreams see a handful of requests per hour; errors return 502 with `no-store`.
- CSP unchanged: the browser only talks to its own origin for live data.


## Contact harvesting limit (21 Nov 2026, migration 005)
- Other people's contacts are read only through `public.reveal_contact(kind, id)`, one listing at a time.
- 20 different listings per account per 24 hours; re-opening one already seen is free; owner and admins unlimited.
- Who viewed which contact is stored in `private.contact_views`, which the API cannot read.
- Tested offline in tests/db/rls_check.mjs (bulk read refused, 21st refused, unpublished never revealed).

## Weekly maintenance 24 Nov 2026 (migration 008, written, NOT applied live yet)
- Gap: the 3-posts-a-day limit counted rows still in the table, so deleting your own posts reset it
  (insert → delete → insert without end; floods the review queue and owner alert feed). 008 logs every
  app-user post in `private.post_log` (unreadable by the app) and counts that too.
- Gap: `questions` / `answers` (Ask board, not used by the app yet) accepted unlimited unmoderated,
  publicly readable posts from any signed-in account through the API. 008 makes inserting admin-only
  until a moderated Ask board exists.
- Known, not fixed (needs owner settings): no CAPTCHA on sign-in, so anyone can make Loka send code
  emails to any address and use up the 30/hour SMTP cap / Resend's 100/day. Supabase Auth → Bot and
  Abuse Protection (Turnstile) is the fix when it becomes a problem.
- Tested offline: tests/db/rls_check.mjs [008] checks (4 failed before 008, all pass after).

## Weekly maintenance 1 Dec 2026 (migration 010, written, NOT applied live yet)
- Gap in 009: "a changed contact goes back to review" fired only on UPDATE/DELETE and only for the
  listing the contact row points to afterwards. A lister could move the reviewed contact of published
  room A onto their own room B (only B went to review), then INSERT a new, never-reviewed contact for
  room A, which stayed published. Same for jobs and 求租 wanted posts.
- 010 fires the trigger on INSERT too, and on UPDATE sends both the old and the new listing back to
  review. The app's normal flow (contact added right after a new, still-pending post) is unchanged.
- Tested offline: tests/db/rls_check.mjs [010] (2 attack checks failed before 010, all 91 pass after).
- Live state 1 Dec: RLS on all 11 public tables; only reveal_contact callable by signed-in users;
  009 objects present live but 009 is not listed in supabase_migrations (applied in the SQL Editor).
- Defence in depth, not urgent: anon/authenticated still hold Supabase's default TRUNCATE/TRIGGER/
  REFERENCES table grants. The REST API cannot issue TRUNCATE, so not exploitable today.

## Launch-blocker pass 3 Dec 2026 (migrations 010 + 011, both APPLIED LIVE)
- 010 applied: adding or moving a contact on a published listing sends it back to review.
- 011: anon/authenticated lose TRUNCATE, TRIGGER, REFERENCES on all public tables and future ones. Closes the
  "defence in depth" item from 1 Dec.
- Live after: RLS on all 11 tables, 0 extra grants, advisor only reveal_contact (intended) and leaked-password
  protection (moot: no passwords, sign-in is by code).
- Still open: CAPTCHA on sign-in (see 24 Nov note). Terms of use page added; privacy and terms not lawyer-reviewed.

## Robot check 3 Dec 2026
- Turnstile built into sign-in (docs/AUTH.md). Site key live 3 Dec; owner enabled CAPTCHA in Supabase 3 Dec.

## Audit 5 Dec 2026 (migration 014, applied live 5 Dec)
- App error reports: `public.log_client_error()` (anon + authenticated may call) writes to `private.client_errors`, which the API cannot read or write. Fields length-capped; emails, phone numbers and long numbers blanked in the browser and again in the database; same message within an hour only bumps a counter; at most 300 new rows an hour; rows expire after 30 days. Read only through `public.client_errors_recent()`, admins only. The Supabase advisor will list log_client_error as a SECURITY DEFINER function callable by signed-out users: intended.
- `/api/live` refuses any query parameter other than `k`, so the edge cache cannot be skipped with made-up parameters.
- Fonts self-hosted: CSP no longer allows fonts.googleapis.com / fonts.gstatic.com.
- Tested offline: tests/db/rls_check.mjs [014] (12 checks), tests/errors.test.mjs, tests/live.test.mjs.

## Maintenance 8 Dec 2026 (migration 015, written, NOT applied live yet)
- Gap found in 014: the 300-an-hour cap alone let a signed-out stranger keep ~216,000 junk error rows for 30 days (~200 MB with the index; the Free plan database is 500 MB and goes read-only when full). 015 adds a hard ceiling: `private.client_errors` never holds more than 2,000 rows; when full the oldest make room, so a real error after a flood is still recorded. Everything else in 014 is unchanged. Tests: rls_check [015] (failed before, pass with 015). The app does not depend on 015.
- Rotating area (week 50: database policies vs rls_check): live RLS on every public table; policies, triggers and grants match the repo. Live function bodies match the migration files (only comments and Windows line endings differ, from SQL Editor applies). Column UPDATE grants for `authenticated` are table-wide by design; every protected column is guarded by a BEFORE trigger (guard_listing, guard_profile, guard_ask, guard_report), all present and enabled live.
