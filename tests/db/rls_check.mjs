// Run from the repo root:  npm i --no-save @electric-sql/pglite && node tests/db/rls_check.mjs
// Loads supabase/migrations/001_init.sql into PGlite (real Postgres in WebAssembly) with a small
// stand-in for Supabase's auth schema and roles, then tries what an attacker or a careless client
// would try. Every line must print PASS. Roadmap O2 asks for the two attacks marked [O2].
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { PGlite } = require('@electric-sql/pglite');
const db = new PGlite();
const A = '11111111-1111-1111-1111-111111111111', B = '22222222-2222-2222-2222-222222222222', ADM = '33333333-3333-3333-3333-333333333333';
let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
async function as(who, sql, params) {
  await db.exec('reset role; set session authorization postgres');
  await db.query(`select set_config('request.jwt.claim.sub', $1, false)`, [who === 'anon' ? '' : who]);
  // Like Supabase: the API logs in as "authenticator", which may only become anon or authenticated.
  await db.exec(`set session authorization authenticator; set role ${who === 'anon' ? 'anon' : 'authenticated'}`);
  try { const r = await db.query(sql, params); return { rows: r.rows, n: r.affectedRows ?? r.rows.length }; }
  catch (e) { return { err: e.message }; }
  finally { await db.exec('reset role; set session authorization postgres'); }
}
const home = (o = {}) => ({ type: 'room', agr: 'room', title: 'Sunny room near Griffith', area: 'Sunnybank', rent: 250, bond: 1000, adv_weeks: 2,
  decl_fixed_price: true, decl_bond_rta: true, decl_sublet_ok: true, decl_true: true, ...o });
const ins = h => { const k = Object.keys(h); return [`insert into public.homes(${k.join(',')}) values (${k.map((_, i) => '$' + (i + 1)).join(',')}) returning id,status,verified`, Object.values(h)]; };

// Supabase stand-in
await db.exec(`
  create schema auth; create table auth.users(id uuid primary key, email text, email_confirmed_at timestamptz);
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  create role anon nologin; create role authenticated nologin;
  create role authenticator noinherit login; grant anon, authenticated to authenticator;
  grant usage on schema public, auth to anon, authenticated;
  grant execute on function auth.uid() to anon, authenticated;
  alter default privileges in schema public grant all on tables to anon, authenticated;
  alter default privileges in schema public grant execute on functions to anon, authenticated;`);
for (const f of ['001_init.sql', '002_lock_functions.sql', '003_lister_name.sql', '004_admin_emails.sql', '005_contact_reveal_limit.sql', '006_owner_alerts_report_guard.sql', '007_wanted.sql', '008_post_limit_qa_close.sql', '009_audit_fixes.sql', '010_contact_insert_review.sql', '011_revoke_extra_grants.sql', '012_room_details.sql', '013_ask_shared.sql', '014_client_errors.sql', '015_client_errors_cap.sql'])
  await db.exec(readFileSync(new URL('../../supabase/migrations/' + f, import.meta.url), 'utf8'));
await db.exec(`insert into auth.users(id) values ('${A}'),('${B}'),('${ADM}'); update public.profiles set is_admin = true where id = '${ADM}';`);
ok((await db.query('select count(*)::int c from public.suburbs')).rows[0].c === 53, '53 suburbs loaded from js/suburbs.js');
let r = await as(A, `select public.guard_listing()`);
ok(!!r.err, 'nobody can call the guard functions directly');
r = await as(A, `select public.is_admin()`);
ok(!!r.err, 'is_admin() is not reachable through the public API schema');

// Posting
r = await as('anon', ...ins(home()));
ok(!!r.err, 'signed-out visitor cannot post a room');
r = await as(A, ...ins(home({ status: 'published', verified: true, verified_at: '2026-11-18' })));
ok(!r.err && r.rows[0].status === 'pending' && r.rows[0].verified === false, 'a new room is forced to pending and unverified, whatever the client sends');
const h1 = r.rows[0]?.id;
r = await as(A, ...ins(home({ bond: 1500 })));
ok(/qld_bond_max_4_weeks/.test(r.err || ''), '[O2] bond of 6 weeks is rejected by the database');
r = await as(A, ...ins(home({ adv_weeks: 3 })));
ok(/qld_rent_in_advance/.test(r.err || ''), '3 weeks rent in advance on a room is rejected');
r = await as(A, ...ins(home({ role: 'head', owner_consent: false })));
ok(/sublet_needs_owner_consent/.test(r.err || ''), 'sub-letting without the owner\'s consent is rejected');
r = await as(A, ...ins(home({ decl_bond_rta: false })));
ok(/all_declarations_true/.test(r.err || ''), 'a room with a declaration left unticked is rejected');
r = await as(A, ...ins(home({ area: 'Gold Coast' })));
ok(!!r.err, 'a suburb outside Loka\'s coverage list is rejected');
r = await as(A, ...ins(home({ owner: B })));
ok(!!r.err, 'nobody can post a room in someone else\'s name');

// Self-promotion
r = await as(A, `update public.homes set verified = true, verified_at = current_date where id = $1`, [h1]);
ok(/only an admin can verify/.test(r.err || ''), '[O2] the owner cannot mark their own room verified');
r = await as(A, `update public.homes set status = 'published' where id = $1`, [h1]);
ok(/only an admin can publish/.test(r.err || ''), 'the owner cannot publish their own room');
r = await as(A, `update public.profiles set is_admin = true where id = $1`, [A]);
ok(/only an admin/.test(r.err || ''), 'nobody can make themselves an admin');
r = await as(A, `select set_config('role', 'postgres', false)`);
ok(!!r.err, 'a signed-in user cannot switch to the database owner role');
r = await as(A, `update public.homes set owner = $2 where id = $1`, [h1, B]);
ok(!!r.err, 'an owner cannot hand a room to someone else');

// Visibility before and after review
r = await as('anon', `select id from public.homes`);
ok(r.rows.length === 0, 'a pending room is invisible to the public');
// Like the app: the contact goes in right after the room, while it is still pending (010 sends a
// published room back to review if a contact is added later).
await as(A, `insert into public.home_contacts(home_id, contact) values ($1, 'wechat: amy_bne')`, [h1]);
r = await as(ADM, `update public.homes set status = 'published' where id = $1`, [h1]);
ok(!r.err && r.n === 1, 'an admin can publish');
r = await as('anon', `select id from public.homes`);
ok(r.rows.length === 1, 'the published room is visible to the public');
r = await as('anon', `select contact from public.home_contacts`);
ok(!!r.err || r.rows.length === 0, 'signed-out visitors cannot read contact details');
r = await as(B, `select contact from public.home_contacts`);
ok(!!r.err || r.rows.length === 0, '[005] a signed-in user cannot bulk-read other people\'s contacts');
r = await as(B, `select public.reveal_contact('homes', $1) c`, [h1]);
ok(r.rows?.[0]?.c === 'wechat: amy_bne', '[005] a signed-in user can reveal one published contact');
r = await as('anon', `select public.reveal_contact('homes', $1) c`, [h1]);
ok(!!r.err, '[005] a signed-out visitor cannot reveal a contact');
r = await as(A, `select contact from public.home_contacts where home_id = $1`, [h1]);
ok(r.rows?.length === 1, '[005] the owner can still read their own contact');
r = await as(B, `select * from private.contact_views`);
ok(!!r.err, '[005] nobody using the app can read who viewed which contact');
r = await as(B, `update public.homes set rent = 10 where id = $1`, [h1]);
ok(r.n === 0 || !!r.err, 'another user cannot edit someone else\'s room');
r = await as(B, `delete from public.homes where id = $1`, [h1]);
ok(r.n === 0 || !!r.err, 'another user cannot delete someone else\'s room');
r = await as(A, `update public.homes set rent = 260 where id = $1 returning status`, [h1]);
ok(r.rows?.[0]?.status === 'pending', 'an owner\'s edit sends a published room back for review');

// Rate limit (A already has 1 room today)
await as(A, ...ins(home())); await as(A, ...ins(home()));
r = await as(A, ...ins(home()));
ok(/limit: 3 new homes per day/.test(r.err || ''), 'a 4th room in 24 hours is refused');

// Reports
await as(ADM, `update public.homes set status = 'published' where id = $1`, [h1]);
r = await as('anon', `insert into public.reports(kind,item,why) values ('homes',$1,'scam')`, [h1]);
ok(!!r.err, 'signed-out visitors cannot send reports');
for (const u of [A, B, ADM]) await as(u, `insert into public.reports(kind,item,why) values ('homes',$1,'looks like a scam')`, [h1]);
r = await as('anon', `select id from public.homes where id = $1`, [h1]);
ok(r.rows.length === 0, 'three reports hide the room from the public until an admin looks');
r = await as(B, `update public.reports set open = false`);
ok(!!r.err || r.n === 0, 'a reporter cannot close reports');

// Jobs share the same guards
r = await as(A, `insert into public.jobs(title,area,pay,decl_award_pay,decl_no_cash_only,decl_true,status) values ('Kitchen hand','Sunnybank',34,true,true,true,'published') returning status`);
ok(r.rows?.[0]?.status === 'pending', 'a new job is forced to pending');

// Admin by confirmed email (004)
await db.exec(`reset role; set session authorization postgres; select current_user; insert into private.admin_emails values ('boss@example.com')`);
const BOSS = '44444444-4444-4444-4444-444444444444';
await db.exec(`insert into auth.users(id, email) values ('${BOSS}', 'Boss@Example.com')`);
ok((await db.query(`select is_admin from public.profiles where id = $1`, [BOSS])).rows[0].is_admin === false, 'an admin email is NOT admin before it is confirmed');
await db.exec(`update auth.users set email_confirmed_at = now() where id = '${BOSS}'`);
ok((await db.query(`select is_admin from public.profiles where id = $1`, [BOSS])).rows[0].is_admin === true, 'it becomes admin once the email is confirmed');
r = await as(A, `select * from private.admin_emails`);
ok(!!r.err, 'nobody using the app can read the admin list');

// Contact harvesting limit (005): 20 different listings per 24 h, repeats free
await db.exec(`reset role; set session authorization postgres`);
const ids = (await db.query(`insert into public.homes(owner,type,agr,title,area,rent,bond,adv_weeks,decl_fixed_price,decl_bond_rta,decl_sublet_ok,decl_true,status)
  select '${ADM}','room','room','Room '||g,'Sunnybank',250,1000,2,true,true,true,true,'published' from generate_series(1,21) g returning id`)).rows.map(x => x.id);
for (const id of ids) await db.query(`insert into public.home_contacts values ($1, 'tel 0400 000 000')`, [id]);
await db.exec(`delete from private.contact_views`);
let got = 0;
for (const id of ids.slice(0, 20)) { const q = await as(B, `select public.reveal_contact('homes', $1) c`, [id]); if (q.rows?.[0]?.c) got++; }
ok(got === 20, '[005] 20 different contacts in a day are allowed');
r = await as(B, `select public.reveal_contact('homes', $1) c`, [ids[20]]);
ok(/contact_limit/.test(r.err || ''), '[005] the 21st different contact in 24 hours is refused');
r = await as(B, `select public.reveal_contact('homes', $1) c`, [ids[0]]);
ok(r.rows?.[0]?.c === 'tel 0400 000 000', '[005] re-opening a contact already seen still works');
r = await as(B, `select public.reveal_contact('homes', $1) c`, [h1]);
await db.exec(`reset role; set session authorization postgres; update public.homes set status = 'pending' where id = '${h1}'`);
r = await as(B, `select public.reveal_contact('homes', $1) c`, [h1]);
ok(r.rows?.[0]?.c == null, '[005] a contact of a listing that is not published is never revealed');

// Owner alerts + report rules (006). Copied back from the live database 23 Nov 2026.
await db.exec(`reset role; set session authorization postgres`);
const C = 'c0000000-0000-4000-8000-00000000000c', D = 'd0000000-0000-4000-8000-00000000000d', E = 'e0000000-0000-4000-8000-00000000000e';
await db.exec(`insert into auth.users(id) values ('${C}'),('${D}'),('${E}')`);
const h6 = (await db.query(`insert into public.homes(owner,type,agr,title,area,rent,bond,adv_weeks,decl_fixed_price,decl_bond_rta,decl_sublet_ok,decl_true,status)
  values ('${A}','room','room','Room six','Sunnybank',250,1000,2,true,true,true,true,'published') returning id`)).rows[0].id;
ok((await db.query(`select count(*)::int c from private.owner_alerts where kind = 'new_home' and item = $1`, [h6])).rows[0].c === 1, '[006] a new room puts an alert in the owner\'s feed');
r = await as(A, `select * from private.owner_alerts`);
ok(!!r.err, '[006] nobody using the app can read the owner\'s alert feed');
for (const u of [C, D, E]) await as(u, `insert into public.reports(kind,item,why) values ('homes',$1,'fake')`, [h6]);
r = await as('anon', `select id from public.homes where id = $1`, [h6]);
ok(r.rows.length === 1, '[006] three brand-new accounts cannot gang up to hide a real room');
await db.exec(`reset role; set session authorization postgres; update public.profiles set created_at = now() - interval '4 days' where id in ('${C}','${D}','${E}'); delete from public.reports where item = '${h6}'`);
for (const u of [C, D, E]) await as(u, `insert into public.reports(kind,item,why) values ('homes',$1,'fake')`, [h6]);
r = await as('anon', `select id from public.homes where id = $1`, [h6]);
ok(r.rows.length === 0, '[006] three established accounts reporting a room hides it until an admin looks');
for (let i = 0; i < 10; i++) await as(E, `insert into public.reports(kind,item,why) values ('homes',$1,'spam')`, [ids[i]]);
r = await as(E, `insert into public.reports(kind,item,why) values ('homes',$1,'spam')`, [ids[11]]);
ok(/limit: 10 reports per day/.test(r.err || ''), '[006] an 11th report in 24 hours is refused');
r = await as(C, `insert into public.reports(kind,item,why,reporter) values ('homes',$1,'looks fake',$2) returning reporter`, [ids[12], A]);
ok(r.rows?.[0]?.reporter === C, '[006] a report is always filed under the real sender, not a name they type');

// Wanted posts 求租 (007)
await db.exec(`reset role; set session authorization postgres; delete from private.contact_views where viewer = '${D}'`);
const want = (o = {}) => ({ budget: 280, zones: '{south}', stay: '6', campus: 'gu-nathan', note: 'Griffith student, quiet, non-smoker', decl_true: true, decl_contact_ok: true, ...o });
const insW = w => { const k = Object.keys(w); return [`insert into public.wanted(${k.join(',')}) values (${k.map((_, i) => '$' + (i + 1)).join(',')}) returning id,status,expires_at`, Object.values(w)]; };
r = await as('anon', ...insW(want()));
ok(!!r.err, '[007] a signed-out visitor cannot post a wanted ad');
r = await as(A, ...insW(want({ status: 'published', expires_at: '2099-01-01' })));
const w1 = r.rows?.[0]?.id;
ok(!r.err && r.rows[0].status === 'pending' && new Date(r.rows[0].expires_at) < new Date(Date.now() + 31 * 864e5), '[007] a new wanted ad is forced to pending and expires within 30 days, whatever the client sends');
r = await as(A, ...insW(want({ zones: '{goldcoast}' })));
ok(!!r.err, '[007] a side of town outside Loka\'s coverage is rejected');
r = await as(A, ...insW(want({ decl_contact_ok: false })));
ok(/wanted_declarations_true/.test(r.err || ''), '[007] a wanted ad without both declarations is rejected');
r = await as(A, ...insW(want({ note: 'call me 0412 345 678' })));
ok(/wanted_note_no_contact/.test(r.err || ''), '[007] a phone number in the public note is rejected (it belongs in the protected contact)');
r = await as(A, ...insW(want({ note: '加我微信 abc123' })));
ok(/wanted_note_no_contact/.test(r.err || ''), '[007] a WeChat ID in the public note is rejected');
r = await as(A, ...insW(want({ budget: 10 })));
ok(!!r.err, '[007] an impossible budget is rejected');
await as(A, `insert into public.wanted_contacts(wanted_id, contact) values ($1, 'wx: student_bne')`, [w1]);
r = await as('anon', `select id from public.wanted`);
ok(r.rows.length === 0, '[007] a pending wanted ad is invisible to the public');
r = await as(A, `update public.wanted set status = 'published' where id = $1`, [w1]);
ok(/only an admin can publish/.test(r.err || ''), '[007] the renter cannot publish their own ad');
r = await as(ADM, `update public.wanted set status = 'published' where id = $1`, [w1]);
ok(!r.err && r.n === 1, '[007] an admin can publish a wanted ad');
r = await as('anon', `select id from public.wanted`);
ok(r.rows.length === 1, '[007] the published ad is visible to everyone');
r = await as('anon', `select contact from public.wanted_contacts`);
ok(!!r.err || r.rows.length === 0, '[007] signed-out visitors cannot read the renter\'s contact');
r = await as(D, `select contact from public.wanted_contacts`);
ok(!!r.err || r.rows.length === 0, '[007] a signed-in user cannot bulk-read renters\' contacts');
r = await as(D, `select public.reveal_contact('wanted', $1) c`, [w1]);
ok(r.rows?.[0]?.c === 'wx: student_bne', '[007] a signed-in lister can reveal one renter contact (counted in the daily 20)');
r = await as(B, `select public.reveal_contact('wanted', $1) c`, [w1]);
ok(/contact_limit/.test(r.err || ''), '[007] wanted contacts share the same 20-a-day limit as rooms and jobs');
r = await as(B, `update public.wanted set budget = 900 where id = $1`, [w1]);
ok(r.n === 0 || !!r.err, '[007] another user cannot edit someone else\'s wanted ad');
r = await as(A, `update public.wanted set expires_at = '2099-01-01' where id = $1 returning status, expires_at`, [w1]);
ok(r.rows?.[0]?.status === 'pending' && new Date(r.rows[0].expires_at) < new Date(Date.now() + 31 * 864e5), '[007] renewing only ever gives 30 days from now, and goes back for review');
await db.exec(`reset role; set session authorization postgres; update public.wanted set status = 'published', expires_at = now() - interval '1 day' where id = '${w1}'`);
r = await as('anon', `select id from public.wanted`);
ok(r.rows.length === 0, '[007] an expired wanted ad disappears from public view');
r = await as(C, `select public.reveal_contact('wanted', $1) c`, [w1]);
ok(r.rows?.[0]?.c == null, '[007] the contact on an expired ad is never revealed');
await db.exec(`reset role; set session authorization postgres; update public.wanted set expires_at = now() + interval '5 days' where id = '${w1}'`);
r = await as(C, `insert into public.reports(kind,item,why) values ('wanted',$1,'fake renter')`, [w1]);
ok(!r.err, '[007] a wanted ad can be reported');
ok((await db.query(`select count(*)::int c from private.owner_alerts where kind = 'new_wanted' and item = $1`, [w1])).rows[0].c === 1, '[007] a new wanted ad puts an alert in the owner\'s feed');
await as(A, ...insW(want())); await as(A, ...insW(want()));
r = await as(A, ...insW(want()));
ok(/limit: 3 new wanted per day/.test(r.err || ''), '[007] a 4th wanted ad in 24 hours is refused');

// [008] Daily posting limit cannot be reset by deleting, and the unused Ask tables are closed
r = await as(A, `delete from public.homes where owner = $1 returning id`, [A]);
ok(r.n >= 3, '[008] setup: owner deleted their own rooms');
r = await as(A, ...ins(home()));
ok(/limit: 3 new homes per day/.test(r.err || ''), '[008] deleting your rooms does not reset the 3-a-day posting limit');
r = await as(A, `delete from public.wanted where owner = $1`, [A]);
r = await as(A, ...insW(want()));
ok(/limit: 3 new wanted per day/.test(r.err || ''), '[008] deleting your wanted ads does not reset the 3-a-day limit');
r = await as(B, `insert into public.questions(owner, area, body) values ($1, 'Sunnybank', 'spam spam') returning id`, [B]);
ok(!r.err, '[008→013] a signed-in user may now ask as themselves (Ask opened by 013, guarded below)');
r = await as(ADM, `insert into public.questions(owner, area, body) values ($1, 'Sunnybank', 'admin seed') returning id`, [ADM]);
ok(!r.err, '[008] an admin can still add a question');
const q1 = r.rows?.[0]?.id;
r = await as(B, `insert into public.answers(owner, question, body) values ($1, $2, 'spam') returning id`, [B, q1]);
ok(!r.err, '[008→013] a signed-in user may now answer as themselves (guarded below)');
r = await as(B, `select * from private.post_log`);
ok(!!r.err, '[008] nobody using the app can read the posting log');

// Audit fixes (009), 25 Nov 2026
const F = 'f0000000-0000-4000-8000-00000000000f', G = '0a000000-0000-4000-8000-0000000000aa', H = '0b000000-0000-4000-8000-0000000000bb', P = '0c000000-0000-4000-8000-0000000000cc';
await db.exec(`reset role; set session authorization postgres; insert into auth.users(id) values ('${F}'),('${G}'),('${H}'),('${P}')`);
r = await as(F, `update public.profiles set created_at = now() - interval '30 days' where id = $1`, [F]);
ok(/account age cannot change/.test(r.err || ''), '[009] an account cannot make itself look older');
const h9 = (await db.query(`insert into public.homes(owner,type,agr,title,area,rent,bond,adv_weeks,decl_fixed_price,decl_bond_rta,decl_sublet_ok,decl_true,status)
  values ('${A}','room','room','Room nine','Sunnybank',250,1000,2,true,true,true,true,'published') returning id`)).rows[0].id;
for (const u of [F, G, H]) { await as(u, `update public.profiles set created_at = now() - interval '9 days' where id = $1`, [u]); await as(u, `insert into public.reports(kind,item,why) values ('homes',$1,'fake')`, [h9]); }
r = await as('anon', `select id from public.homes where id = $1`, [h9]);
ok(r.rows.length === 1, '[009] three new accounts that tried to backdate themselves still cannot hide a room');
let back = 0;
for (let i = 0; i < 5; i++) { const q = await as(P, ...ins(home({ title: 'Backdated ' + i, created_at: '2020-01-01T00:00:00Z' }))); if (!q.err) back++; }
ok(back === 3, '[009] backdating created_at does not get around the 3-a-day limit');
r = await as(P, `select min(created_at) > now() - interval '1 hour' as fresh from public.homes where owner = $1`, [P]);
ok(r.rows?.[0]?.fresh === true, '[009] the database, not the phone, sets created_at on a new post');
await db.exec(`reset role; set session authorization postgres; delete from public.homes where owner = '${P}'; delete from private.post_log where owner = '${P}'`);
r = await as(P, ...ins(home({ title: 'Future', created_at: '2030-01-01T00:00:00Z' })));
r = await as(P, `select created_at < now() + interval '1 minute' as ok from public.homes where owner = $1`, [P]);
ok(r.rows?.[0]?.ok === true, '[009] a future date cannot pin a room to the top');
await db.query(`insert into public.home_contacts values ($1, 'wechat: amy_bne')`, [h9]).catch(() => {});
r = await as(A, `update public.home_contacts set contact = 'wechat: scammer_88' where home_id = $1`, [h9]);
ok(!r.err && r.n === 1, '[009] setup: owner edited their contact');
r = await db.query(`select status from public.homes where id = $1`, [h9]);
ok(r.rows[0].status === 'pending', '[009] changing the contact on a published room sends it back to review');
r = await as(G, ...ins(home({ title: 'Fixed room', agr: 'fixed', adv_weeks: 4 })));
ok(/qld_rent_in_advance/.test(r.err || ''), '[009] a room on a fixed term cannot ask 4 weeks in advance (rooming: 2 weeks)');
r = await as(B, ...ins(home({ title: 'Fixed unit', type: 'unit', agr: 'fixed', adv_weeks: 4 })));
ok(!r.err, '[009] a whole place on a fixed term may ask 4 weeks in advance');
r = await as(B, `insert into public.jobs(title,area,pay,casual,decl_award_pay,decl_no_cash_only,decl_true) values ('Kitchen hand','Sunnybank',30,true,true,true,true)`);
ok(/fw_min_wage_2026/.test(r.err || ''), '[009] a casual job under $33.05/h is refused');
r = await as(B, `insert into public.jobs(title,area,pay,casual,decl_award_pay,decl_no_cash_only,decl_true) values ('Shop assistant','Sunnybank',26.44,false,true,true,true)`);
ok(!r.err, '[009] a permanent job at the national minimum is allowed');

// [010] A published room must not end up with a contact nobody reviewed. 009 only watched UPDATE/DELETE
// on the contact row of the room it now points at, so: move room 10's contact onto room 11 (11 goes to
// review, 10 stays published with no contact), then INSERT a new contact for room 10 — never reviewed.
const pub = async t => (await db.query(`insert into public.homes(owner,type,agr,title,area,rent,bond,adv_weeks,decl_fixed_price,decl_bond_rta,decl_sublet_ok,decl_true,status)
  values ('${A}','room','room',$1,'Sunnybank',250,1000,2,true,true,true,true,'published') returning id`, [t])).rows[0].id;
const h10 = await pub('Room ten'), h11 = await pub('Room eleven');
await db.query(`insert into public.home_contacts values ($1, 'wechat: amy_ten')`, [h10]);
r = await as(A, `update public.home_contacts set home_id = $2 where home_id = $1`, [h10, h11]);
ok(!r.err && r.n === 1, '[010] setup: owner moved a contact from one room to another');
r = await db.query(`select status from public.homes where id = $1`, [h10]);
ok(r.rows[0].status === 'pending', '[010] the room a contact was moved away from goes back to review');
await db.query(`update public.homes set status = 'published' where id = $1`, [h10]);
r = await as(A, `insert into public.home_contacts values ($1, 'wechat: scammer_99')`, [h10]);
ok(!r.err, '[010] setup: owner added a contact to a published room');
r = await db.query(`select status from public.homes where id = $1`, [h10]);
ok(r.rows[0].status === 'pending', '[010] adding a contact to a published room sends it back to review');
const Q = '10101010-1010-1010-1010-101010101010';
await db.query(`insert into auth.users(id) values ($1)`, [Q]);
r = await as(Q, ...ins(home({ title: 'Fresh room', owner: Q })));
const h12 = r.rows?.[0]?.id;
r = await as(Q, `insert into public.home_contacts values ($1, 'wechat: amy_new')`, [h12]);
ok(!r.err, '[010] a lister can still add the contact to a brand-new room');

// [011] RLS does not cover TRUNCATE: a signed-in or signed-out role holding it could empty a table.
for (const who of ['anon', A]) {
  r = await as(who, `truncate public.homes`);
  ok(/permission denied/.test(r.err || ''), `[011] ${who === 'anon' ? 'a visitor' : 'a signed-in user'} cannot empty the rooms table`);
}
r = await db.query(`select count(*)::int c from information_schema.role_table_grants where table_schema='public' and grantee in ('anon','authenticated') and privilege_type in ('TRUNCATE','TRIGGER','REFERENCES')`);
ok(r.rows[0].c === 0, '[011] no table gives the app roles TRUNCATE, TRIGGER or REFERENCES');
await db.exec(`create table public.zz_later(id int)`);
r = await db.query(`select count(*)::int c from information_schema.role_table_grants where table_name='zz_later' and grantee in ('anon','authenticated') and privilege_type='TRUNCATE'`);
ok(r.rows[0].c === 0, '[011] tables added later do not get TRUNCATE either');
await db.exec(`drop table public.zz_later`);

// [012] Room details (roadmap S2): optional facts, each limited to sane values; no contacts in the new text.
// A fresh lister, so the 3-posts-a-day limit from earlier tests does not get in the way.
const R12 = '12121212-1212-1212-1212-121212121212';
await db.query(`insert into auth.users(id) values ($1)`, [R12]);
r = await as(R12, ...ins(home({ avail_from: '2026-12-20', min_stay: 6, room_kind: 'master', bath: 'shared', bath_share: 2, people: 4,
  lister_lives: false, couples_ok: true, parking: true, aircon: true, cooking: true, langs: ['mandarin', 'english'],
  walk_min: 5, walk_stop: 'Sunnybank busway', inspection: 'Sat 10.30-11.00 or video call' })));
ok(!r.err && r.rows[0].status === 'pending', '[012] a room with every detail filled in is accepted (and still pending)');
const hRoomDet = r.rows?.[0]?.id;
r = await as(R12, ...ins(home()));
ok(!r.err, '[012] a room with no details at all is still accepted (old rooms stay valid)');
for (const [o, c, m] of [
  [{ min_stay: 2 }, 'room_min_stay_values', 'a minimum stay outside none/3/6/12 months'],
  [{ room_kind: 'castle' }, 'room_kind_values', 'an unknown room type'],
  [{ bath: 'own', bath_share: 3 }, 'room_bath_values', 'an own bathroom "shared with 3"'],
  [{ bath: 'shared', bath_share: 40 }, 'room_bath_values', 'a bathroom shared with 40'],
  [{ people: 0 }, 'room_people_range', '0 people in the home'],
  [{ langs: ['mandarin', 'klingon'] }, 'room_langs_values', 'a language outside the list'],
  [{ walk_min: 300 }, 'room_walk_range', 'a 300-minute walk'],
  [{ avail_from: '1999-01-01' }, 'room_avail_from_sane', 'an available-from date in 1999'],
  [{ inspection: 'x'.repeat(141) }, 'room_inspection_len', 'an inspection note over 140 characters'],
  [{ inspection: 'Text me 0412 345 678' }, 'room_text_no_contact', 'a phone number in the inspection note'],
  [{ inspection: 'email me a@b.co' }, 'room_text_no_contact', 'an email in the inspection note'],
  [{ walk_stop: '加微信 abc123' }, 'room_text_no_contact', 'a WeChat ID in the bus-stop field'],
]) { r = await as(R12, ...ins(home(o))); ok(new RegExp(c).test(r.err || ''), `[012] ${m} is rejected`); }
r = await as(B, `update public.homes set people = 9 where id = $1`, [hRoomDet]);
ok(!r.err && r.n === 0, '[012] another user cannot change a room\'s details');


// [013] Ask board shared (owner's middle path, 4 Dec 2026): signed-in only, live at once, no links or contacts,
// 5 questions / 20 answers a day, reports still hide, only admins edit.
const Q1 = '13131313-1313-1313-1313-131313131313', Q2 = '13131313-1313-1313-1313-131313131314';
await db.query(`insert into auth.users(id) values ($1),($2)`, [Q1, Q2]);
const insQ = (o = {}) => { const q = { body: 'Sunnybank to UQ without a car: what works?', area: 'Sunnybank', by_name: 'Lin', ...o };
  const k = Object.keys(q); return [`insert into public.questions(${k.join(',')}) values (${k.map((_, i) => '$' + (i + 1)).join(',')}) returning id,hidden_by_reports,owner`, Object.values(q)]; };
const insA = (qid, o = {}) => { const a = { question: qid, body: 'Bus 111 to the city, then the 412.', by_name: 'Sam', ...o };
  const k = Object.keys(a); return [`insert into public.answers(${k.join(',')}) values (${k.map((_, i) => '$' + (i + 1)).join(',')}) returning id`, Object.values(a)]; };
r = await as('anon', ...insQ());
ok(!!r.err, '[013] a signed-out visitor cannot ask');
r = await as(Q2, ...insQ({ hidden_by_reports: true }));
ok(!r.err && r.rows[0].hidden_by_reports === false, '[013] the client cannot choose to post a question hidden (forced visible)');
r = await as(Q1, ...insQ({ owner: Q2 }));
ok(!!r.err, '[013] nobody can ask as someone else');
r = await as(Q1, ...insQ({ created_at: '2020-01-01' }));
ok(!r.err && r.rows[0].owner === Q1, '[013] a signed-in user can ask, and it is live at once');
const aq1 = r.rows?.[0]?.id;
r = await db.query(`select created_at > now() - interval '1 minute' ok from public.questions where id = $1`, [aq1]);
ok(r.rows[0]?.ok === true, '[013] the client cannot back-date a question');
r = await as('anon', `select id, body, by_name from public.questions`);
ok(r.rows.some(x => x.id === aq1), '[013] a signed-out visitor can read live questions');
for (const [body, m] of [
  ['Call me on 0412 345 678 for rooms', 'a phone number'],
  ['Email rooms@scam.com for details', 'an email'],
  ['Add 微信 roomking for cheap rooms', 'a WeChat mention'],
  ['wx: roomking88 cheap rooms here', 'a WeChat ID'],
  ['Cheap rooms at https://bit.ly/xyz', 'a link'],
  ['Cheap rooms at www.roomdeal.net', 'a www address'],
  ['Cheap rooms on roomdeal.com.au now', 'a bare web address'],
]) { r = await as(Q1, ...insQ({ body })); ok(/ask_text_no_contact/.test(r.err || ''), `[013] ${m} in a question is rejected`); }
r = await as(Q1, ...insQ({ by_name: 'call 0412345678' }));
ok(/ask_name_plain/.test(r.err || ''), '[013] a phone number in the display name is rejected');
r = await as(Q2, ...insA(aq1));
ok(!r.err, '[013] another signed-in user can answer, live at once');
const aa1 = r.rows?.[0]?.id;
r = await as(Q2, ...insA(aq1, { body: 'DM me at room@deal.com' }));
ok(/ask_text_no_contact/.test(r.err || ''), '[013] an email in an answer is rejected');
r = await as('anon', `select id from public.answers where question = $1`, [aq1]);
ok(r.rows.length === 1, '[013] a signed-out visitor can read the answer');
r = await as(Q2, `update public.questions set body = 'changed by someone else' where id = $1`, [aq1]);
ok(!r.err && r.n === 0, '[013] another user cannot edit a question');
r = await as(Q1, `update public.questions set body = 'edited after answers came in' where id = $1`, [aq1]);
ok(r.n === 0 || !!r.err, '[013] the asker cannot quietly rewrite a question after people answered');
r = await as(Q2, `delete from public.questions where id = $1`, [aq1]);
ok(!r.err && r.n === 0, '[013] another user cannot delete a question');
// daily limits, and deleting your own posts does not reset them
let made = 1;
for (let i = 0; i < 6; i++) { r = await as(Q1, ...insQ({ body: 'Question number ' + i + ' about buses' })); if (!r.err) made++; }
ok(made === 5 && /ask_limit/.test(r.err || ''), '[013] at most 5 questions per account per day');
await as(Q1, `delete from public.questions where owner = $1 and id <> $2`, [Q1, aq1]);
r = await as(Q1, ...insQ({ body: 'One more after deleting the others' }));
ok(/ask_limit/.test(r.err || ''), '[013] deleting your own questions does not reset the daily limit');
let ans = 1;
for (let i = 0; i < 21; i++) { r = await as(Q2, ...insA(aq1, { body: 'Answer ' + i })); if (!r.err) ans++; }
ok(ans === 20 && /ask_limit/.test(r.err || ''), '[013] at most 20 answers per account per day');
// reports: three hide the question and its answers; then nobody can answer it
r = await as(ADM, `insert into public.reports(kind,item,why) values ('questions',$1,'scam')`, [aq1]);
ok(!r.err, '[013] setup: an admin reports the question');
r = await as('anon', `select id from public.questions where id = $1`, [aq1]);
ok(r.rows.length === 0, '[013] a report that hides a question (006 rules) hides it from the public');
r = await as('anon', `select id from public.answers where id = $1`, [aa1]);
ok(r.rows.length === 0, '[013] answers under a hidden question are hidden too');
r = await as(D, ...insA(aq1, { body: 'still answering' }));
ok(!!r.err, '[013] nobody can answer a hidden question');
r = await as(ADM, `update public.questions set hidden_by_reports = false where id = $1`, [aq1]);
ok(!r.err && r.n === 1, '[013] an admin can bring a reported question back');
r = await as(ADM, `delete from public.answers where id = $1`, [aa1]);
ok(!r.err && r.n === 1, '[013] an admin can delete an answer');
r = await as(A, `select private.guard_ask()`);
ok(!!r.err, '[013] nobody can call the Ask guard directly');

// [014] App error reports: anyone can send one, nobody but an admin can read them, floods are capped.
r = await as('anon', `select public.log_client_error('TypeError: x is undefined at me@example.com 0412 345 678', 'https://lokabne.au/js/app.js?v=1#x', 'homes', 'loka-v55', 'Mozilla/5.0')`);
ok(!r.err, '[014] a signed-out visitor can send an error report');
r = await as('anon', `select * from private.client_errors`);
ok(!!r.err, '[014] the API cannot read the error table directly');
r = await as('anon', `insert into private.client_errors(msg) values ('x')`);
ok(!!r.err, '[014] the API cannot write the error table directly');
r = await as('anon', `select * from public.client_errors_recent()`);
ok(!!r.err, '[014] a signed-out visitor cannot read error reports');
r = await as(A, `select * from public.client_errors_recent()`);
ok(/admins only/.test(r.err || ''), '[014] a signed-in non-admin cannot read error reports');
r = await as(ADM, `select * from public.client_errors_recent()`);
ok(!r.err && r.rows.length === 1, '[014] an admin can read error reports');
const e0 = r.rows[0] || {};
ok(!/example\.com|0412/.test(e0.msg || '') && /\[email\]/.test(e0.msg || '') && /\[number\]/.test(e0.msg || ''), '[014] emails and phone numbers are blanked before storing');
ok(e0.src === 'https://lokabne.au/js/app.js', '[014] the query string and #part of the file address are dropped');
for (let i = 0; i < 5; i++) await as('anon', `select public.log_client_error('TypeError: x is undefined at me@example.com 0412 345 678', null, 'homes', 'loka-v55', null)`);
r = await as(ADM, `select n from public.client_errors_recent()`);
ok(r.rows.length === 1 && r.rows[0].n === 6, '[014] the same error again only adds to its counter');
await as('anon', `select public.log_client_error(repeat('A', 5000), repeat('B', 5000), repeat('C', 500), repeat('D', 500), repeat('E', 5000))`);
r = await as(ADM, `select length(msg) m, length(src) s, length(page) p, length(ver) v, length(ua) u from public.client_errors_recent() order by last_at desc limit 1`);
ok(r.rows[0] && r.rows[0].m <= 300 && r.rows[0].s <= 200 && r.rows[0].p <= 40 && r.rows[0].v <= 20 && r.rows[0].u <= 160, '[014] every field is cut to its limit');
for (let i = 0; i < 320; i++) await as('anon', `select public.log_client_error('flood ' || $1::text)`, [String(i)]);
const cnt = (await db.query(`select count(*)::int c from private.client_errors`)).rows[0].c;
ok(cnt <= 300, `[014] at most 300 new reports an hour are kept (kept ${cnt})`);
r = await as('anon', `select private.scrub('x', 5)`);
ok(!!r.err, '[014] nobody can call the scrub helper directly');

// [015] The 300-an-hour cap alone let a stranger keep 300 × 24 × 30 ≈ 216,000 junk rows (~200 MB with the
// index) for 30 days: close to the Free plan's 500 MB database limit, and the admin view (newest 100) buried.
// Simulate a month-long flood (rows older than an hour, so the hourly cap does not stop them), then send more.
await db.exec(`update private.client_errors set at = now() - interval '2 hours', last_at = now() - interval '2 hours'`);
await db.exec(`insert into private.client_errors(msg, at, last_at) select 'old flood ' || g, now() - interval '2 hours', now() - interval '2 hours' from generate_series(1, 2100) g`);
r = await as('anon', `select public.log_client_error('TypeError: real bug after a flood', null, 'homes', 'loka-v56', null)`);
const tot = (await db.query(`select count(*)::int c from private.client_errors`)).rows[0].c;
ok(!r.err && tot <= 2000, `[015] the error table never holds more than 2,000 reports in total (holds ${tot})`);
r = await as(ADM, `select msg from public.client_errors_recent() where msg like '%real bug after a flood%'`);
ok(r.rows && r.rows.length === 1, '[015] a real error sent after a flood is still kept (oldest reports make room)');

console.log(fails ? `\n${fails} FAILED` : '\nAll database checks passed.');
process.exit(fails ? 1 : 0);
