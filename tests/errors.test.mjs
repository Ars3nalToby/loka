// Audit 5 Dec 2026: errors on visitors' phones were never seen. js/errors.js reports them (migration 014).
// These checks make sure a report never carries personal details and cannot flood.
import { test } from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import vm from 'node:vm';
function load(proto = 'https:') {
  const sent = [], L = {};
  const ctx = vm.createContext({
    location: { protocol: proto, origin: 'https://lokabne.au', href: 'https://lokabne.au/', host: 'lokabne.au', hostname: 'lokabne.au', search: '' },
    document: { documentElement: { classList: { add() {} } } }, navigator: { userAgent: 'Test me@x.com' }, matchMedia: () => ({ matches: false }),
    addEventListener: (k, f) => { L[k] = f }, fetch: (u, o) => { sent.push({ u, b: JSON.parse(o.body) }); return Promise.resolve({}) },
    URL, setTimeout, clearTimeout, Promise, tab: 'homes', window: {},
  });
  vm.runInContext(fs.readFileSync('js/config.js', 'utf8') + fs.readFileSync('js/errors.js', 'utf8'), ctx);
  return { ctx, sent, L, tick: () => new Promise(r => setTimeout(r, 10)) };
}
test('a code error is sent with file, line, tab and no personal details', async () => {
  const { sent, L, tick } = load();
  L.error({ target: undefined, error: { name: 'TypeError', message: 'x is undefined for jo@gmail.com 0412 345 678' }, filename: 'https://lokabne.au/js/app.js?v=3', lineno: 12, colno: 4 });
  await tick();
  assert.equal(sent.length, 1);
  assert.match(sent[0].u, /\/rest\/v1\/rpc\/log_client_error$/);
  const b = sent[0].b;
  assert.equal(b.p_msg, 'TypeError: x is undefined for [email] [number]');
  assert.equal(b.p_src, 'https://lokabne.au/js/app.js:12:4'); assert.equal(b.p_page, 'homes');
  assert.doesNotMatch(JSON.stringify(b), /gmail|0412|me@x/);
});
test('the same message is sent once, and at most 5 per visit', async () => {
  const { sent, L, tick } = load();
  for (let i = 0; i < 3; i++) L.error({ error: { name: 'Error', message: 'same' }, filename: 'https://lokabne.au/js/a.js' });
  for (let i = 0; i < 10; i++) L.error({ error: { name: 'Error', message: 'm' + i }, filename: 'https://lokabne.au/js/a.js' });
  await tick(); assert.equal(sent.length, 5);
});
test('other sites, extensions, "Script error." and network failures are not reported', async () => {
  const { sent, L, tick } = load();
  L.error({ message: 'Script error.', filename: '' });
  L.error({ error: { name: 'Error', message: 'boom' }, filename: 'https://evil.example/x.js' });
  L.error({ error: { name: 'Error', message: 'boom2' }, filename: 'chrome-extension://abc/x.js' });
  L.error({ target: {}, message: 'img failed' });
  L.unhandledrejection({ reason: new Error('Failed to fetch') });
  await tick(); assert.equal(sent.length, 0);
});
test('nothing is sent from localhost or plain http (tests and demos)', async () => {
  const { sent, L, tick } = load('http:');
  L.error({ error: { name: 'Error', message: 'boom' }, filename: '' }); await tick(); assert.equal(sent.length, 0);
});
