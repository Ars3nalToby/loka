// Room details (js/roomfacts.js, roadmap S2). The form check must agree with supabase/migrations/012_room_details.sql,
// "not said" must never show as "No", cards show at most three facts, and filters leave out rooms that did not say.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const fields = {};
const el = (id) => (id in fields ? { value: String(fields[id]), checked: fields[id] === true, disabled: false } : null);
const ctx = vm.createContext({
  t: (en) => en, esc: (s) => String(s).replace(/</g, '&lt;'), hf: {}, Date,
  document: { getElementById: el }, val: (id) => { const e = el(id); return e ? e.value.trim() : ''; },
});
vm.runInContext(readFileSync(new URL('../js/roomfacts.js', import.meta.url), 'utf8'), ctx);
const run = (c) => vm.runInContext(c, ctx);
const read = (f) => { for (const k of Object.keys(fields)) delete fields[k]; Object.assign(fields, f); return run('rdRead()'); };
const sql = readFileSync(new URL('../supabase/migrations/012_room_details.sql', import.meta.url), 'utf8');

test('an empty form is fine and sends nulls, not "No"', () => {
  const r = read({});
  assert.equal(r.err, '');
  const row = JSON.parse(JSON.stringify(run(`rdRow(${JSON.stringify(r.d)})`)));
  for (const k of ['avail_from', 'min_stay', 'room_kind', 'bath', 'people', 'lister_lives', 'couples_ok', 'parking', 'aircon', 'cooking', 'walk_min'])
    assert.equal(row[k], null, k);
  assert.deepEqual(row.langs, []);
});
test('a full form becomes the database row', () => {
  const r = read({ rd_av: 'now', rd_kind: 'master', rd_stay: '6', rd_bath: 'shared', rd_bshare: '2', rd_people: '4', rd_lives: '0', rd_couples: '1',
    rd_parking: '0', rd_l_mandarin: true, rd_l_english: true, rd_walk: '5', rd_stop: 'Sunnybank busway', rd_insp: 'Sat 10.30-11.00' });
  assert.equal(r.err, '');
  const row = run(`rdRow(${JSON.stringify(r.d)})`);
  assert.equal(row.room_kind, 'master'); assert.equal(row.min_stay, 6); assert.equal(row.bath_share, 2); assert.equal(row.lister_lives, false);
  assert.equal(row.couples_ok, true); assert.equal(row.parking, false); assert.equal(row.aircon, null);
  assert.deepEqual([...row.langs], ['mandarin', 'english']); assert.match(row.avail_from, /^\d{4}-\d{2}-\d{2}$/);
});
test('an own bathroom never carries a share count (database rule room_bath_values)', () => {
  const r = read({ rd_bath: 'own', rd_bshare: '3' });
  assert.equal(run(`rdRow(${JSON.stringify(r.d)})`).bath_share, null);
});
test('refused like the database: ranges and contact details', () => {
  for (const f of [{ rd_bath: 'shared', rd_bshare: '40' }, { rd_people: '0' }, { rd_people: '25' }, { rd_walk: '300' },
    { rd_av: 'date', rd_date: '1999-01-01' }, { rd_av: 'date' }, { rd_insp: 'call 0412 345 678' }, { rd_insp: 'a@b.co' }, { rd_stop: '加微信 abc' }])
    assert.notEqual(read(f).err, '', JSON.stringify(f));
  assert.equal(read({ rd_insp: 'Sat 10.30-11.00, Sun 2pm' }).err, '', 'inspection times are not phone numbers');
});
test('the form only offers values the database accepts', () => {
  for (const k of Object.keys(run('RD_KIND'))) assert.ok(sql.includes(`'${k}'`), 'room kind ' + k);
  for (const k of Object.keys(run('RD_LANG'))) assert.ok(sql.includes(`'${k}'`), 'language ' + k);
  for (const s of run('RD_STAY')) assert.ok(new RegExp(`min_stay in \\([^)]*\\b${s[0]}\\b`).test(sql), 'stay ' + s[0]);
  for (const c of run('RD_COLS').split(',')) assert.ok(sql.includes('add column if not exists ' + c), 'column ' + c);
});
test('cards show at most three facts; the table hides what was not said', () => {
  const h = { rent: 250, bond: 0, bills: true, zh: true, avail: '2026-01-01', bath: 'own', stay: 0, couples: true };
  assert.ok(run(`rdFacts(${JSON.stringify(h)})`).length > 3);
  assert.equal(run(`rdFacts(${JSON.stringify(h)})`)[0][0], 'Available now');
  const bare = run(`rdTable(${JSON.stringify({ rent: 250, bond: 1000, bills: false })})`);
  assert.equal(bare, '');
  const some = run(`rdTable(${JSON.stringify({ lives: false, parking: null, inspect: '<b>x</b>' })})`);
  assert.ok(some.includes('Lister lives there') && some.includes('>No<'));
  assert.ok(!some.includes('Parking'), 'parking was not said, so it is not shown');
  assert.ok(!some.includes('<b>x'), 'lister text is escaped');
});
test('filters leave out rooms that did not say', () => {
  ctx.hf = { by: -1, own: true }; assert.equal(run(`rdPass({bath:'own'})`), true); assert.equal(run(`rdPass({})`), false);
  ctx.hf = { by: -1, away: true }; assert.equal(run(`rdPass({lives:false})`), true); assert.equal(run(`rdPass({lives:null})`), false);
  ctx.hf = { by: 0 }; assert.equal(run(`rdPass({avail:'2026-01-01'})`), true); assert.equal(run(`rdPass({avail:'2099-01-01'})`), false); assert.equal(run(`rdPass({})`), false);
  ctx.hf = { by: -1 }; assert.equal(run(`rdPass({})`), true);
});

// Until the owner applies migration 012 on the live database, rooms must still load and posting must still work.
test('without migration 012 live: rooms still load, details hide, a post still goes through', async () => {
  const calls = [];
  const missing = { code: '42703', message: 'column homes.avail_from does not exist' };
  const q = (table) => {
    const st = { cols: '', row: null };
    const api = {
      select(c) { st.cols = c; return api; }, neq() { return api; }, order() { return api; },
      limit() { calls.push(['select', st.cols]); return Promise.resolve(st.cols.includes('avail_from') ? { error: missing } : { data: [] }); },
      insert(r) { st.row = r; return api; },
      single() { calls.push(['insert', Object.keys(st.row)]); return Promise.resolve('avail_from' in st.row ? { error: missing } : { data: { id: 'x1' } }); },
    };
    return api;
  };
  const c2 = vm.createContext({ t: (en) => en, console: { warn() {} }, sb: { from: q }, AUTHU: { id: 'u1' }, needSignIn: () => false, dbLoad: async () => {} });
  vm.runInContext(readFileSync(new URL('../js/db.js', import.meta.url), 'utf8') + ';' + readFileSync(new URL('../js/roomfacts.js', import.meta.url), 'utf8') + ';this.DBX=()=>DB;dbLoad=async()=>{}', c2);
  const h = await vm.runInContext('dbHomes()', c2);
  assert.ok(!h.error, 'rooms load with the older columns');
  assert.equal(vm.runInContext('DBX().detailOk', c2), false);
  vm.runInContext('DBX().detailOk=true', c2);
  const id = await vm.runInContext(`(async()=>{sb.from=(t)=>t==='home_contacts'?{insert:()=>Promise.resolve({})}:sbq(t);return dbCreateHome({title:'Room',avail_from:'2026-12-10',bath:'own',langs:[]},'wx: a')})()`, Object.assign(c2, { sbq: q }));
  assert.equal(id, 'x1');
  const ins = calls.filter((c) => c[0] === 'insert');
  assert.equal(ins.length, 2); assert.ok(!ins[1][1].includes('avail_from') && ins[1][1].includes('title'));
});
