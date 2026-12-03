# Run from the repo root: python3 tests/e2e/captcha_check.py   (Playwright; CHROME=path if needed)
# Robot check (Cloudflare Turnstile). A stand-in window.turnstile replaces Cloudflare's script, and the Supabase
# calls are captured instead of sent. Checks: with no site key nothing changes; with a key the widget renders,
# sending a code waits for a token, the token goes to signInWithOtp as options.captchaToken and is used once;
# vercel.json allows challenges.cloudflare.com for scripts and frames only.
import subprocess,time,os,sys,json
HERE=os.path.dirname(os.path.abspath(__file__));ROOT=os.path.dirname(os.path.dirname(HERE))
from playwright.sync_api import sync_playwright
bad=[]
csp=[h['value'] for r in json.load(open(os.path.join(ROOT,'vercel.json')))['headers'] for h in r['headers'] if h['key']=='Content-Security-Policy'][0]
d={x.split()[0]:x.split()[1:] for x in csp.split(';') if x.strip()}
if 'https://challenges.cloudflare.com' not in d.get('script-src',[]):bad.append('CSP script-src lacks challenges.cloudflare.com')
if d.get('frame-src')!=['https://challenges.cloudflare.com']:bad.append('CSP frame-src should allow only challenges.cloudflare.com: %s'%d.get('frame-src'))
if "'unsafe-inline'" in d.get('script-src',[]):bad.append('CSP script-src must not allow unsafe-inline')
srv=subprocess.Popen([sys.executable,os.path.join(HERE,'fixture_server.py'),'8347',ROOT],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(1)
STUB="""window.__calls=[];window.turnstile={render(el,o){el.innerHTML='<i>widget</i>';window.__cb=o.callback;return 7},reset(){window.__reset=(window.__reset||0)+1}};
sb.auth.signInWithOtp=async q=>{__calls.push(q);return{error:null}};sb.auth.verifyOtp=async q=>{__calls.push(q);return{error:null}};"""
try:
 with sync_playwright() as p:
  b=p.chromium.launch(executable_path=os.environ.get('CHROME') or None)
  pg=b.new_page(viewport={'width':390,'height':844});errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
  pg.goto('http://localhost:8347/');pg.wait_for_selector('#nav button');time.sleep(1)
  if not pg.evaluate("typeof sb!=='undefined'&&!!sb&&authReady()"):bad.append('sign-in not ready on localhost; cannot test')
  else:
   # 1. no site key: no widget, no script, code is sent without a token
   pg.evaluate(STUB+"AUTH.captcha='';authSheet()");time.sleep(.3)
   if pg.query_selector('#au_cap') or pg.query_selector('#cf-ts'):bad.append('widget shown with no site key')
   pg.check('#au_ok');pg.fill('#au_email','a@example.com');pg.evaluate("authAct('au_email')");time.sleep(.4)
   c=pg.evaluate("__calls");
   if len(c)!=1 or c[0]['options'].get('captchaToken'):bad.append('no-key send wrong: %s'%c)
   # 2. with a site key: widget renders; send waits for a token
   pg.evaluate("closeSheet();__calls.length=0;AUTH.captcha='1x00000000000000000000AA';authSheet()");time.sleep(.3)
   if not pg.query_selector('#au_cap i'):bad.append('widget not rendered with a site key')
   if pg.evaluate("(()=>{const c=document.getElementById('au_cap'),b=document.querySelector('[data-a=au_email]');return !(c&&b&&(c.compareDocumentPosition(b)&Node.DOCUMENT_POSITION_FOLLOWING))})()"):bad.append('widget must sit above the send button')
   if pg.evaluate("document.querySelectorAll('#au_cap').length")!=1:bad.append('more than one widget box')
   pg.check('#au_ok');pg.fill('#au_email','a@example.com');pg.evaluate("authAct('au_email')");time.sleep(.4)
   if pg.evaluate("__calls.length"):bad.append('code sent before the robot check passed')
   pg.evaluate("__cb('tok-123')");pg.evaluate("authAct('au_email')");time.sleep(.4)
   c=pg.evaluate("__calls")
   if len(c)!=1 or c[0]['options'].get('captchaToken')!='tok-123':bad.append('token not passed to signInWithOtp: %s'%c)
   if not pg.evaluate("window.__reset"):bad.append('widget not reset after a token was used')
   if pg.evaluate("capTok"):bad.append('token kept after use (tokens work once)')
   # 3. code step: fresh token goes to verifyOtp when there is one
   time.sleep(.3);pg.evaluate("__cb('tok-456')");pg.fill('#au_code','123456');pg.evaluate("authAct('au_verify')");time.sleep(.4)
   c=pg.evaluate("__calls")
   if len(c)!=2 or (c[1].get('options') or {}).get('captchaToken')!='tok-456':bad.append('verify step token wrong: %s'%c)
   # 2b. widget error (e.g. invalid site key, 3 Dec 2026): sending must not be blocked forever
   pg.evaluate("closeSheet();__calls.length=0;window.turnstile.render=(el,o)=>{o['error-callback']('110100');return 8};authSheet()");time.sleep(.3)
   pg.check('#au_ok');pg.fill('#au_email','b@example.com');pg.evaluate("authAct('au_email')");time.sleep(.4)
   if pg.evaluate("__calls.length")!=1:bad.append('a broken widget blocked sign-in (must fail open; Supabase is the gate)')
  if errs:bad.append('page errors: %s'%errs)
finally: srv.kill()
for x in bad:print('ISSUE',x)
print('CAPTCHA CHECK',len(bad));sys.exit(1 if bad else 0)
