// Loka · api/page.js: plain HTML pages that Google, WeChat, WhatsApp and Threads can read.
//
// Why this exists (9 Dec 2026): everything inside the app lives after a "#" (lokabne.au/#/room/abc).
// Search engines ignore the part after "#", and link previews only see the home page. So Google knew
// three pages (/, /privacy, /terms) and a shared room always showed the generic Loka card.
// This one function serves real addresses (rewrites in vercel.json):
//   /room/<uuid>        one published room: title, price, Queensland facts, Open in Loka button
//   /suburbs            every covered suburb by zone, with live room counts
//   /suburbs/<slug>     one suburb: its live rooms, the Queensland basics, Post a 求租 request
//   /sitemap.xml        static pages + /suburbs + suburbs with rooms + every published room
//
// Rules for this file:
//   • Reads only with the PUBLIC publishable key, so row-level security decides what is visible
//     (published, not hidden by reports). Contact tables are never queried.
//   • Request input never goes into a URL as-is: the room id must be a UUID, the suburb slug must
//     match a suburb in js/suburbs.js, k must be one of four words. No SSRF, no injection.
//   • Every database value is HTML-escaped; JSON-LD escapes "<" as \u003c.
//   • Pages with nothing to show (empty suburb, database down) say noindex, follow (no "soft 404").
//   • Suburb Chinese names, postcodes and campus lists in js/suburbs.js are not yet checked by the
//     owner, so this file shows only the English suburb name and the zone.
'use strict';
const fs = require('fs');
const path = require('path');

const SITE = 'https://lokabne.au';
const SUPA = 'https://ksnjvgfptqhtydcmmqwm.supabase.co';
const PUBLISHABLE = 'sb_publishable_JIlgPYIVzeFqupY1WANZxw_J9gomZjO'; // public by design (also in js/config.js)
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ROOM_COLS = 'id,type,agr,title,area,rent,bond,adv_weeks,bills,furnished,chinese_ok,note,verified,verified_at,created_at,updated_at,avail_from';

// js/suburbs.js is a browser script: "const SUBURB_DATA={...JSON...};". Read the JSON part.
function loadSuburbs() {
  const src = fs.readFileSync(path.join(__dirname, '..', 'js', 'suburbs.js'), 'utf8');
  const a = src.indexOf('{', src.indexOf('const SUBURB_DATA=')), b = src.indexOf('\nconst ZONE=');
  return JSON.parse(src.slice(a, src.lastIndexOf('}', b) + 1));
}
const DATA = loadSuburbs();
const slug = n => n.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const BY_SLUG = Object.fromEntries(DATA.suburbs.map(s => [slug(s.name), s]));
const ZONES = Object.entries(DATA.zones).sort((a, b) => a[1].order - b[1].order);

const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ld = o => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`;
const money = n => { const v = Number(n); return Number.isInteger(v) ? String(v) : v.toFixed(2); };
const clip = (s, n) => { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s; };
// Titles may be written "English · 中文" (see ttl() in js/ui.js). Pages show the whole title.
const TYPE = { room: ['Room', '单间'], unit: ['Whole place', '整租'], student: ['Student housing', '学生公寓'] };

async function rest(fetchFn, q, timeoutMs = 6000) {
  const ac = new AbortController(); const tm = setTimeout(() => ac.abort(), timeoutMs);
  try {
    const r = await fetchFn(`${SUPA}/rest/v1/${q}`, { headers: { apikey: PUBLISHABLE, Authorization: `Bearer ${PUBLISHABLE}` }, signal: ac.signal });
    if (!r.ok) throw new Error('supabase ' + r.status);
    return await r.json();
  } finally { clearTimeout(tm); }
}
const published = 'status=eq.published&hidden_by_reports=eq.false';

// ───────── Shared page frame ─────────
function page({ title, desc, canon, noindex, og, body, schema }) {
  return `<!DOCTYPE html>
<html lang="en-AU">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#F4F0E7">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
${canon ? `<link rel="canonical" href="${esc(canon)}">` : ''}
${noindex ? '<meta name="robots" content="noindex, follow">' : ''}
<link rel="icon" type="image/png" sizes="32x32" href="/icons/favicon-32.png">
<link rel="apple-touch-icon" href="/icons/icon-180.png">
<link rel="manifest" href="/manifest.webmanifest">
<meta property="og:type" content="${og && og.type || 'website'}">
<meta property="og:site_name" content="Loka · 布村生活站">
<meta property="og:locale" content="en_AU"><meta property="og:locale:alternate" content="zh_CN">
<meta property="og:title" content="${esc(og && og.title || title)}">
<meta property="og:description" content="${esc(desc)}">
${canon ? `<meta property="og:url" content="${esc(canon)}">` : ''}
<meta property="og:image" content="${SITE}/og.png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<link rel="stylesheet" href="/css/fonts.css">
<style>
:root{--bg:#F4F0E7;--ink:#191512;--mut:#6b625a;--green:#1F6F5C;--coral:#E2683C;--panel:#fffdf8}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:400 16px/1.55 Nunito,"Noto Sans SC",system-ui,sans-serif}
.w{max-width:560px;margin:0 auto;padding:calc(18px + env(safe-area-inset-top)) 18px calc(40px + env(safe-area-inset-bottom))}
.top{display:flex;justify-content:space-between;align-items:center;margin-bottom:14px}
.logo{font:400 26px "Bagel Fat One",Nunito,sans-serif;color:var(--green);text-decoration:none}
.crumb{font-size:13px;color:var(--mut);margin:0 0 10px}.crumb a{color:var(--mut)}
h1{font-weight:900;font-size:24px;line-height:1.25;margin:4px 0 6px}h2{font-weight:900;font-size:18px;margin:26px 0 8px}
.price{font-weight:900;font-size:30px;color:var(--green)}.price small{font-size:15px;color:var(--mut);font-weight:700}
.meta{color:var(--mut);font-size:14px}
.card{background:var(--panel);border-radius:16px;padding:14px 16px;margin:12px 0;box-shadow:0 1px 0 rgba(25,21,18,.06)}
.tags span{display:inline-block;background:#e9e3d6;border-radius:99px;padding:3px 10px;font-size:13px;margin:0 6px 6px 0}
.ok{background:#e2efe9;color:#174f42}.rules li{margin:4px 0}.zh{color:var(--mut)}
.btn{display:block;text-align:center;background:var(--green);color:#fff;font-weight:900;border-radius:14px;padding:14px;text-decoration:none;margin:10px 0}
.btn.alt{background:var(--panel);color:var(--ink);border:1px solid rgba(25,21,18,.14)}
.list{list-style:none;padding:0;margin:0}.list li{margin:0}.list a{display:flex;justify-content:space-between;gap:10px;padding:12px 0;border-bottom:1px solid rgba(25,21,18,.08);color:var(--ink);text-decoration:none}
.list b{font-weight:800}.n{color:var(--mut);white-space:nowrap}
.note{white-space:pre-line}footer{margin-top:34px;font-size:13px;color:var(--mut)}footer a{color:var(--mut)}
</style>
${(schema || []).map(ld).join('\n')}
</head>
<body><div class="w">
<div class="top"><a class="logo" href="/">Loka.</a><a class="meta" href="/">布村生活站</a></div>
${body}
<footer><p>Loka is a free notice board. It is not a real estate agent and never collects rent, bond or fees. · Loka 是免费信息板，不是中介，不代收租金、押金或费用。</p>
<p><a href="/">Home · 首页</a> · <a href="/suburbs">Suburbs · 区域</a> · <a href="/privacy">Privacy · 隐私</a> · <a href="/terms">Terms · 条款</a> · <a href="mailto:hello@lokabne.au">hello@lokabne.au</a></p></footer>
</div></body></html>`;
}

const crumbs = items => ({ '@context': 'https://schema.org', '@type': 'BreadcrumbList',
  itemListElement: items.map(([name, url], i) => ({ '@type': 'ListItem', position: i + 1, name, item: url })) });

// The Queensland basics. Same rules as js/rules.js and HANDOFF "Rules that must survive any rewrite".
const RULES_BOX = `<div class="card"><b>Queensland basics before you pay · 付钱前的昆州基本规定</b>
<ul class="rules">
<li>Bond is at most 4 weeks of rent, and it goes to the RTA (Residential Tenancies Authority), not into someone’s pocket. <span class="zh">押金最多 4 周房租，并且要交到 RTA（昆州租务管理局），不是交给个人。</span></li>
<li>Rent in advance: at most 2 weeks for a room. <span class="zh">预付房租：单间最多 2 周。</span></li>
<li>See the room in person before any money moves. <span class="zh">付任何钱之前，先亲自看房。</span></li>
</ul><p class="meta">Official source: <a href="https://www.rta.qld.gov.au/">rta.qld.gov.au</a> · 官方来源</p></div>`;

const WANTED_CTA = `<a class="btn" href="/#/go/wanted">Post a 求租 Wanted request · 发布求租</a>
<p class="meta">Tell landlords your budget and area. When a room fits, it shows up for you. · 告诉房东你的预算和区域，有合适的房间会显示给你。</p>`;

function roomRow(h) {
  return `<li><a href="/room/${esc(h.id)}"><span><b>${esc(clip(h.title, 70))}</b><br><span class="n">${esc((TYPE[h.type] || TYPE.room)[0])}${h.bills ? ' · bills incl. 包水电' : ''}</span></span><span class="n"><b>$${esc(money(h.rent))}</b>/wk</span></a></li>`;
}

// ───────── /room/<uuid> ─────────
async function roomPage(fetchFn, id) {
  if (!UUID.test(id || '')) return notFound();
  const rows = await rest(fetchFn, `homes?select=${ROOM_COLS}&id=eq.${id.toLowerCase()}&${published}&limit=1`);
  const h = rows && rows[0];
  if (!h) return notFound();
  const sub = DATA.suburbs.find(s => s.name === h.area);
  const ty = TYPE[h.type] || TYPE.room;
  const canon = `${SITE}/room/${h.id}`;
  const bondWeeks = Number(h.rent) > 0 ? Number(h.bond) / Number(h.rent) : 0;
  const desc = clip(`${ty[0]} in ${h.area}, Brisbane: $${money(h.rent)} a week, bond $${money(h.bond)}, ${h.bills ? 'bills included' : 'bills extra'}. Checked against Queensland rental rules. 布村租房，中文 OK。`, 160);
  const title = clip(`$${money(h.rent)}/wk ${ty[0].toLowerCase()} in ${h.area} · Loka`, 60);
  const tags = [ty.join(' · '), h.bills ? 'Bills included · 包水电网' : 'Bills extra · 水电另计', h.furnished ? 'Furnished · 带家具' : '', h.chinese_ok ? '中文 OK' : '',
    h.avail_from ? `Free from ${h.avail_from} · ${h.avail_from} 起可入住` : ''].filter(Boolean);
  const check = h.verified && h.verified_at
    ? `<div class="card ok"><b>✓ Loka verified on ${esc(h.verified_at)} · Loka 已核实</b><p class="meta">ID sighted, room seen live, right to let, terms within Queensland limits. Open in Loka to see exactly what was checked. · 已查看证件、视频看房、确认出租权、条款符合昆州规定。</p></div>`
    : `<div class="card"><b>Checked against Queensland rules at posting · 发布时已按昆州规定检查</b><p class="meta">Bond within 4 weeks, rent in advance within the limit, fixed weekly price. The lister has not done Loka’s in-person check yet. · 押金不超过 4 周、预付房租在上限内、固定周租。发布人尚未完成 Loka 线下核实。</p></div>`;
  const body = `<p class="crumb"><a href="/">Loka</a> › <a href="/suburbs">Suburbs</a> › ${sub ? `<a href="/suburbs/${slug(sub.name)}">${esc(sub.name)}</a>` : esc(h.area)}</p>
<div class="price">$${esc(money(h.rent))}<small> / week · 周</small></div>
<h1>${esc(h.title)}</h1>
<div class="meta">${esc(h.area)}, Brisbane QLD · bond $${esc(money(h.bond))} (${bondWeeks ? esc(bondWeeks.toFixed(1).replace(/\.0$/, '')) : 0} wk) · ${esc(String(Number(h.adv_weeks) || 0))} wk rent in advance</div>
<div class="tags" style="margin-top:10px">${tags.map(x => `<span>${esc(x)}</span>`).join('')}</div>
${check}
${h.note ? `<h2>About the room · 房间介绍</h2><div class="card note">${esc(h.note)}</div>` : ''}
<a class="btn" href="/#/room/${esc(h.id)}">Open in Loka to contact the lister · 在 Loka 打开并联系</a>
<p class="meta">Contact details show after a free sign-in, so scammers cannot copy them. · 免费登录后可看联系方式，防止骗子抓取。</p>
${RULES_BOX}
${sub ? `<a class="btn alt" href="/suburbs/${slug(sub.name)}">More rooms in ${esc(sub.name)} · 更多 ${esc(sub.name)} 房源</a>` : ''}`;
  const schema = [{
    '@context': 'https://schema.org', '@type': 'RealEstateListing', name: h.title, url: canon,
    description: clip(h.note || desc, 500), datePosted: String(h.created_at).slice(0, 10),
    contentLocation: { '@type': 'Place', address: { '@type': 'PostalAddress', addressLocality: h.area, addressRegion: 'QLD', addressCountry: 'AU' } },
    offers: { '@type': 'Offer', price: Number(h.rent), priceCurrency: 'AUD', availability: 'https://schema.org/InStock',
      ...(h.avail_from ? { availabilityStarts: h.avail_from } : {}),
      priceSpecification: { '@type': 'UnitPriceSpecification', price: Number(h.rent), priceCurrency: 'AUD', unitCode: 'WEE', unitText: 'per week' } }
  }, crumbs([['Loka', SITE + '/'], ['Suburbs', SITE + '/suburbs'], ...(sub ? [[sub.name, `${SITE}/suburbs/${slug(sub.name)}`]] : []), [h.title, canon]])];
  return { status: 200, html: page({ title, desc, canon, og: { type: 'article', title: `$${money(h.rent)}/wk · ${h.title} · ${h.area}` }, body, schema }) };
}

// ───────── /suburbs and /suburbs/<slug> ─────────
async function counts(fetchFn) {
  const rows = await rest(fetchFn, `homes?select=area&${published}&limit=2000`);
  const c = {}; for (const r of rows) c[r.area] = (c[r.area] || 0) + 1; return c;
}

async function suburbsIndex(fetchFn) {
  let c = {}, failed = false; try { c = await counts(fetchFn); } catch { failed = true; }
  const total = Object.values(c).reduce((a, b) => a + b, 0);
  const body = `<p class="crumb"><a href="/">Loka</a> › Suburbs</p>
<h1>Brisbane rooms by suburb · 布里斯班各区房源</h1>
<p>Loka covers Brisbane’s inner city and south side: ${DATA.suburbs.length} suburbs in four areas, from the CBD and UQ side to Sunnybank. ${failed ? '' : `${total} room${total === 1 ? '' : 's'} live right now.`}<br><span class="zh">Loka 覆盖布里斯班市中心和南区，共 ${DATA.suburbs.length} 个区，从市中心、UQ 一带到 Sunnybank。${failed ? '' : `目前有 ${total} 间房源在线。`}</span></p>
${ZONES.map(([k, z]) => `<h2>${esc(z.en)} · ${esc(z.zh)}</h2><ul class="list">${DATA.suburbs.filter(s => s.zone === k).map(s =>
  `<li><a href="/suburbs/${slug(s.name)}"><b>${esc(s.name)}</b><span class="n">${c[s.name] ? `${c[s.name]} room${c[s.name] === 1 ? '' : 's'}` : ''}</span></a></li>`).join('')}</ul>`).join('')}
${RULES_BOX}${WANTED_CTA}`;
  return { status: 200, html: page({ title: 'Brisbane rooms by suburb · Loka 布村生活站', canon: `${SITE}/suburbs`,
    desc: `Rooms for rent across ${DATA.suburbs.length} Brisbane suburbs, from the CBD and St Lucia to Sunnybank, checked against Queensland rental rules. 布里斯班各区租房。`,
    body, schema: [crumbs([['Loka', SITE + '/'], ['Suburbs', SITE + '/suburbs']])] }) };
}

async function suburbPage(fetchFn, s) {
  const sub = BY_SLUG[String(s || '').toLowerCase()];
  if (!sub) return notFound();
  let rooms = [], failed = false;
  try { rooms = await rest(fetchFn, `homes?select=id,type,title,rent,bills,created_at&area=eq.${encodeURIComponent(sub.name)}&${published}&order=created_at.desc&limit=50`); } catch { failed = true; }
  const z = DATA.zones[sub.zone];
  const canon = `${SITE}/suburbs/${slug(sub.name)}`;
  const near = DATA.suburbs.filter(x => x.zone === sub.zone && x.name !== sub.name);
  const list = rooms.length
    ? `<h2>Rooms in ${esc(sub.name)} now · 目前房源</h2><ul class="list">${rooms.map(roomRow).join('')}</ul>`
    : `<div class="card"><b>${failed ? 'Rooms could not load just now. Try again in a minute.' : `No rooms in ${esc(sub.name)} right now.`}</b><br><span class="zh">${failed ? '房源暂时无法加载，请稍后再试。' : `${esc(sub.name)} 目前暂无房源。`}</span>
<p class="meta">New rooms are checked by a person before they appear. Post what you need and landlords can find you. · 新房源上线前都经人工审核。发布你的需求，让房东来找你。</p></div>`;
  const desc = rooms.length
    ? `${rooms.length} room${rooms.length === 1 ? '' : 's'} for rent in ${sub.name}, Brisbane (${z.en}), from $${money(Math.min(...rooms.map(r => Number(r.rent))))} a week. Checked against Queensland rules. ${sub.name} 租房。`
    : `Looking for a room in ${sub.name}, Brisbane (${z.en})? Post a free Wanted request and see Queensland bond and rent rules. ${sub.name} 求租。`;
  const body = `<p class="crumb"><a href="/">Loka</a> › <a href="/suburbs">Suburbs</a> › ${esc(sub.name)}</p>
<h1>Rooms for rent in ${esc(sub.name)} · ${esc(sub.name)} 租房</h1>
<div class="meta">${esc(z.en)} · ${esc(z.zh)} · Brisbane QLD</div>
${list}
${rooms.length ? `<a class="btn" href="/#/go/homes">Browse all rooms in Loka · 在 Loka 看全部房源</a>` : WANTED_CTA}
${RULES_BOX}
${rooms.length ? WANTED_CTA : ''}
<h2>Nearby in ${esc(z.en)} · 附近区域</h2><ul class="list">${near.map(x => `<li><a href="/suburbs/${slug(x.name)}"><b>${esc(x.name)}</b><span class="n">›</span></a></li>`).join('')}</ul>`;
  return { status: 200, html: page({ title: clip(`Rooms for rent in ${sub.name}, Brisbane · Loka`, 60), desc: clip(desc, 160), canon,
    noindex: !rooms.length, body, schema: [crumbs([['Loka', SITE + '/'], ['Suburbs', SITE + '/suburbs'], [sub.name, canon]])] }) };
}

function notFound() {
  return { status: 404, html: page({ title: 'Not found · Loka', desc: 'This page is not on Loka, or the room has been taken down.', noindex: true,
    body: `<h1>Not here any more · 已下架或不存在</h1><p>This room may have been let or taken down. · 这间房可能已经租出或下架。</p><a class="btn" href="/#/go/homes">See rooms on Loka · 看 Loka 房源</a>${WANTED_CTA}` }) };
}

// ───────── /sitemap.xml ─────────
async function sitemap(fetchFn) {
  const urls = [[`${SITE}/`, null, 'daily', '1.0'], [`${SITE}/suburbs`, null, 'daily', '0.8'], [`${SITE}/privacy`, null, 'monthly', '0.3'], [`${SITE}/terms`, null, 'monthly', '0.3']];
  try {
    const rows = await rest(fetchFn, `homes?select=id,area,updated_at&${published}&order=updated_at.desc&limit=5000`);
    const areas = new Set(rows.map(r => r.area));
    for (const s of DATA.suburbs) if (areas.has(s.name)) urls.push([`${SITE}/suburbs/${slug(s.name)}`, null, 'daily', '0.7']);
    for (const r of rows) if (UUID.test(r.id)) urls.push([`${SITE}/room/${r.id}`, String(r.updated_at || '').slice(0, 10), 'weekly', '0.6']);
  } catch { /* database down: the static pages still make a valid sitemap */ }
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(([loc, mod, f, p]) =>
    `  <url><loc>${esc(loc)}</loc>${mod ? `<lastmod>${esc(mod)}</lastmod>` : ''}<changefreq>${f}</changefreq><priority>${p}</priority></url>`).join('\n')}\n</urlset>\n`;
}

async function handler(req, res, fetchFn = fetch) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.setHeader('Allow', 'GET, HEAD'); res.statusCode = 405; return res.end('method'); }
  const q = req.query || Object.fromEntries(new URL(req.url, SITE).searchParams);
  const k = String(q.k || '');
  try {
    if (k === 'sitemap') {
      res.setHeader('Content-Type', 'application/xml; charset=utf-8');
      res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=3600');
      return res.end(await sitemap(fetchFn));
    }
    const out = k === 'room' ? await roomPage(fetchFn, String(q.id || ''))
      : k === 'suburbs' ? await suburbsIndex(fetchFn)
      : k === 'suburb' ? await suburbPage(fetchFn, String(q.s || ''))
      : notFound();
    res.statusCode = out.status;
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    // A taken-down room must disappear within minutes.
    res.setHeader('Cache-Control', out.status === 200 ? 'public, s-maxage=300, stale-while-revalidate=300' : 'public, s-maxage=60');
    return res.end(out.html);
  } catch (e) {
    console.error('page error', k, e && e.message);
    res.statusCode = 503; res.setHeader('Content-Type', 'text/html; charset=utf-8'); res.setHeader('Retry-After', '60'); res.setHeader('Cache-Control', 'no-store');
    return res.end(page({ title: 'Loka is busy · 稍后再试', desc: 'Please try again in a minute.', noindex: true, body: '<h1>Please try again in a minute · 请稍后再试</h1><a class="btn" href="/">Open Loka · 打开 Loka</a>' }));
  }
}
module.exports = (req, res) => handler(req, res);
module.exports._test = { handler, slug, BY_SLUG, DATA, esc, ld, UUID };
