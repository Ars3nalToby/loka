// Launch-blocker pass (3 Dec 2026). Two statements on the live site had stopped being true once real
// accounts opened: the privacy page still said "Draft ... before Loka opens real accounts", and About told
// everyone "What you type stays on this phone" although posts go to the shared database. There was also no
// terms of use page. These checks keep that from coming back.
import { test } from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
const more = fs.readFileSync('js/more.js', 'utf8'), app = fs.readFileSync('js/app.js', 'utf8'), auth = fs.readFileSync('js/auth.js', 'utf8');

test('privacy page no longer calls itself a draft for before accounts open', () => {
  assert.doesNotMatch(more, /before Loka opens real accounts/);
});
test('"stays on this phone" is only said when the live database is off', () => {
  const i = more.indexOf('What you type stays on this phone');
  assert.ok(i > 0);
  assert.match(more.slice(Math.max(0, i - 400), i), /DB\.on\?/);
});
test('terms of use page exists, is reachable from Me and from the sign-in checkbox', () => {
  assert.match(more, /function termsHtml\(\)/);
  assert.match(app, /tab==='terms'\)h\+=/);
  assert.match(app, /data-v="terms"/);
  assert.match(auth, /data-v="terms"/);
});
test('terms cover the things that keep Loka out of trouble', () => {
  const T = more.slice(more.indexOf('function termsHtml'), more.indexOf('function followHtml'));
  for (const s of ['not a real estate agent', 'Do not copy ads, photos or contact details', 'with their permission',
    'Australian Consumer Law', 'Queensland law applies', 'with or without an account'])
    assert.ok(T.includes(s), 'missing: ' + s);
});
test('privacy page tells people without an account how to get their details removed', () => {
  assert.match(more, /Information about other people/);
  assert.match(more, /even if you have no account/);
});
