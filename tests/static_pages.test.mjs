// Audit 5 Dec 2026 (SEO): Google could only see "/", and /privacy and /terms were 404. These checks keep the
// plain pages that search engines read in place and in step with the app.
import { test } from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { render } from '../tools/legal-pages.mjs';
const idx = fs.readFileSync('index.html', 'utf8');

test('privacy.html and terms.html match the app text (run node tools/legal-pages.mjs after editing js/more.js)', () => {
  for (const k of ['privacy', 'terms']) assert.equal(fs.readFileSync(k + '.html', 'utf8'), render(k), k + '.html is out of date');
});
test('static legal pages are bilingual, link home and carry no scripts', () => {
  for (const k of ['privacy', 'terms']) {
    const h = fs.readFileSync(k + '.html', 'utf8');
    assert.match(h, /lang="zh-Hans"/); assert.match(h, /href="\/"/); assert.doesNotMatch(h, /<script/i);
    assert.match(h, new RegExp(`rel="canonical" href="https://lokabne.au/${k}"`));
    assert.doesNotMatch(h, /data-a=/, 'in-app buttons left in ' + k);
  }
});
test('robots.txt allows crawling and names the sitemap; the live sitemap is served by api/page.js', () => {
  const r = fs.readFileSync('robots.txt', 'utf8'), v = JSON.parse(fs.readFileSync('vercel.json', 'utf8'));
  assert.match(r, /User-agent: \*/); assert.doesNotMatch(r, /Disallow: \/\s*$/m); assert.match(r, /Sitemap: https:\/\/lokabne\.au\/sitemap\.xml/);
  // A static sitemap.xml file would win over the rewrite on Vercel and hide every room from Google.
  assert.ok(!fs.existsSync('sitemap.xml'), 'remove the static sitemap.xml');
  assert.ok(v.rewrites.some(x => x.source === '/sitemap.xml' && x.destination === '/api/page?k=sitemap'));
  assert.ok(fs.existsSync('llms.txt'));
});
test('index.html: home JSON-LD is valid JSON with Organization and WebSite, title under 60 characters', () => {
  const m = idx.match(/<script type="application\/ld\+json">([^<]+)<\/script>/); assert.ok(m, 'no JSON-LD');
  const g = JSON.parse(m[1])['@graph'].map(x => x['@type']); assert.deepEqual(g, ['Organization', 'WebSite']);
  const title = idx.match(/<title>([^<]+)<\/title>/)[1].replace(/&amp;/g, '&'); assert.ok(title.length <= 60, title);
  const d = idx.match(/<meta name="description" content="([^"]+)"/)[1]; assert.ok(d.length >= 100 && d.length <= 170, d.length);
});
test('index.html: canonical, og:url, no noindex, crawlable text in both languages', () => {
  assert.match(idx, /<link rel="canonical" href="https:\/\/lokabne\.au\/">/);
  assert.match(idx, /property="og:url" content="https:\/\/lokabne\.au\/"/);
  assert.doesNotMatch(idx, /noindex/);
  const ns = idx.slice(idx.indexOf('<noscript>'), idx.indexOf('</noscript>'));
  assert.match(ns, /<h1>/); assert.match(ns, /招租/); assert.match(ns, /href="\/privacy"/); assert.match(ns, /href="\/terms"/);
});
test('a branded 404 page exists and is not indexed', () => {
  const h = fs.readFileSync('404.html', 'utf8'); assert.match(h, /noindex/); assert.match(h, /href="\/"/); assert.doesNotMatch(h, /<script/i);
});
test('fonts are self-hosted: no Google Fonts anywhere, every font file exists', () => {
  const csp = JSON.parse(fs.readFileSync('vercel.json', 'utf8')).headers[0].headers[0].value;
  assert.doesNotMatch(idx + csp, /fonts\.(googleapis|gstatic)\.com/);
  const css = fs.readFileSync('css/fonts.css', 'utf8'), urls = [...css.matchAll(/url\(\.\.\/fonts\/([^)]+)\)/g)].map(m => m[1]);
  assert.ok(urls.length > 50);
  for (const u of urls) assert.ok(fs.existsSync('fonts/' + u), 'missing fonts/' + u);
  for (const f of ['Nunito', 'Noto Sans SC', 'Bagel Fat One']) assert.match(css, new RegExp(`font-family: '${f}'`));
});
