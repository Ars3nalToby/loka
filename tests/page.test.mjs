// api/page.js: crawlable pages for rooms and suburbs, and the live sitemap (9 Dec 2026).
// Runs the handler with a fake Supabase, so no network is needed.
import { test } from 'node:test'; import assert from 'node:assert/strict'; import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { handler, BY_SLUG } = require('../api/page.js')._test;
const ID = '3f2b8c1e-9a4d-4e2b-8f1a-0c9d8e7f6a5b';
const ROOM = { id: ID, type: 'room', agr: 'room', title: 'Sunny room <script>alert(1)</script> · 阳光单间', area: 'Sunnybank', rent: 250, bond: 1000, adv_weeks: 2,
  bills: true, furnished: true, chinese_ok: true, note: 'Near the plaza.\n</script><img src=x onerror=alert(1)>', verified: false, verified_at: null,
  created_at: '2026-12-01T00:00:00Z', updated_at: '2026-12-05T00:00:00Z', avail_from: '2026-12-20' };
function fakeFetch(rows, log = []) {
  return async (url, opts) => { log.push({ url, opts }); if (rows === 'down') return { ok: false, status: 500 };
    const u = new URL(url); const p = u.pathname.split('/').pop();
    let out = rows.filter(r => u.search.includes('id=eq.') ? u.search.includes(r.id) : true);
    const area = u.searchParams.get('area'); if (area) out = out.filter(r => 'eq.' + r.area === area);
    return { ok: true, status: 200, json: async () => p === 'homes' ? out : [] }; };
}
async function get(query, rows) {
  const res = { statusCode: 200, h: {}, body: '', setHeader(k, v) { this.h[k.toLowerCase()] = v; }, end(b) { this.body = b || ''; } };
  await handler({ method: 'GET', query }, res, fakeFetch(rows)); return res;
}
const jsonld = html => [...html.matchAll(/<script type="application\/ld\+json">([^<]*)<\/script>/g)].map(m => JSON.parse(m[1]));

test('room page: indexable, canonical, price in title, escaped text, RealEstateListing + breadcrumbs', async () => {
  const r = await get({ k: 'room', id: ID }, [ROOM]);
  assert.equal(r.statusCode, 200);
  assert.match(r.body, new RegExp(`<link rel="canonical" href="https://lokabne.au/room/${ID}">`));
  assert.doesNotMatch(r.body, /noindex/);
  const title = r.body.match(/<title>([^<]+)<\/title>/)[1]; assert.ok(title.length <= 60, title); assert.match(title, /\$250\/wk/);
  const d = r.body.match(/<meta name="description" content="([^"]+)"/)[1]; assert.ok(d.length <= 160);
  assert.doesNotMatch(r.body, /<script>alert|<img src=x/); // HTML injection blocked
  const [listing, crumbs] = jsonld(r.body);
  assert.equal(listing['@type'], 'RealEstateListing'); assert.equal(listing.offers.priceCurrency, 'AUD'); assert.equal(listing.offers.price, 250);
  assert.equal(listing.contentLocation.address.addressRegion, 'QLD');
  assert.equal(crumbs['@type'], 'BreadcrumbList');
  assert.match(r.body, new RegExp(`href="/#/room/${ID}"`)); // Open in Loka
  assert.match(r.body, /href="\/suburbs\/sunnybank"/);
});
test('JSON-LD cannot be broken out of with </script>', async () => {
  const r = await get({ k: 'room', id: ID }, [{ ...ROOM, note: '</script><script>alert(1)</script>' }]);
  const blocks = r.body.split('<script type="application/ld+json">').slice(1).map(b => b.slice(0, b.indexOf('</script>')));
  for (const b of blocks) assert.doesNotThrow(() => JSON.parse(b));
  assert.doesNotMatch(r.body, /<script>alert/);
});
test('contact tables are never queried; only the publishable key is used', async () => {
  const log = []; const res = { setHeader() {}, end() {} };
  await handler({ method: 'GET', query: { k: 'room', id: ID } }, res, fakeFetch([ROOM], log));
  await handler({ method: 'GET', query: { k: 'sitemap' } }, res, fakeFetch([ROOM], log));
  for (const { url, opts } of log) { assert.doesNotMatch(url, /contacts/); assert.match(opts.headers.apikey, /^sb_publishable_/); assert.match(url, /status=eq\.published/); }
});
test('bad room ids are 404 + noindex and never reach the database', async () => {
  for (const id of ['abc', '../../rest/v1/home_contacts', ID + '&select=*']) {
    const log = []; const res = { statusCode: 200, setHeader() {}, end(b) { this.body = b; } };
    await handler({ method: 'GET', query: { k: 'room', id } }, res, fakeFetch([ROOM], log));
    assert.equal(res.statusCode, 404); assert.match(res.body, /noindex/); assert.equal(log.length, 0);
  }
});
test('a removed or unknown room is 404 + noindex', async () => {
  const r = await get({ k: 'room', id: ID }, []); assert.equal(r.statusCode, 404); assert.match(r.body, /noindex, follow/);
});
test('suburb with rooms is indexable; empty suburb is noindex (no soft 404) but still useful', async () => {
  const a = await get({ k: 'suburb', s: 'sunnybank' }, [ROOM]);
  assert.equal(a.statusCode, 200); assert.doesNotMatch(a.body, /noindex/); assert.match(a.body, new RegExp(`/room/${ID}`));
  const b = await get({ k: 'suburb', s: 'st-lucia' }, [ROOM]);
  assert.equal(b.statusCode, 200); assert.match(b.body, /noindex, follow/); assert.match(b.body, /#\/go\/wanted/); assert.match(b.body, /RTA/);
  const c = await get({ k: 'suburb', s: 'nowhere' }, [ROOM]); assert.equal(c.statusCode, 404);
});
test('database down: suburb page says noindex, room page is 503 (Google retries later)', async () => {
  const a = await get({ k: 'suburb', s: 'sunnybank' }, 'down'); assert.match(a.body, /noindex/);
  const b = await get({ k: 'room', id: ID }, 'down'); assert.equal(b.statusCode, 503);
});
test('sitemap: static pages, /suburbs, suburbs with rooms only, every room', async () => {
  const r = await get({ k: 'sitemap' }, [ROOM]);
  for (const u of ['https://lokabne.au/', 'https://lokabne.au/suburbs', 'https://lokabne.au/privacy', 'https://lokabne.au/terms',
    'https://lokabne.au/suburbs/sunnybank', `https://lokabne.au/room/${ID}`]) assert.ok(r.body.includes(`<loc>${u}</loc>`), u);
  assert.ok(!r.body.includes('/suburbs/st-lucia'));
  assert.match(r.body, /<lastmod>2026-12-05<\/lastmod>/);
  const down = await get({ k: 'sitemap' }, 'down'); assert.ok(down.body.includes('<loc>https://lokabne.au/</loc>'));
});
test('every suburb has a slug; suburbs index lists them all', async () => {
  assert.equal(Object.keys(BY_SLUG).length, 53);
  const r = await get({ k: 'suburbs' }, [ROOM]);
  for (const s of Object.keys(BY_SLUG)) assert.ok(r.body.includes(`/suburbs/${s}"`), s);
});
test('only GET and HEAD', async () => {
  const res = { setHeader() {}, end() {} }; await handler({ method: 'POST', query: {} }, res, fakeFetch([])); assert.equal(res.statusCode, 405);
});
