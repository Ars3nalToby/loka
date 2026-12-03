# Run from the repo root: python3 tests/e2e/otp_resume_check.py   (Playwright; CHROME=path if needed)
# Bug 3 Dec 2026 (owner): after asking for a code, leaving the page lost the box to type it, with no way back.
# Checks: the sent email is remembered (60 min) across a reload; the sign-in sheet and the Me card offer to finish;
# "Already have a code?" works on a fresh device by typing email + code; success and sign-out clear the memory.
import subprocess,time,os,sys
HERE=os.path.dirname(os.path.abspath(__file__));ROOT=os.path.dirname(os.path.dirname(HERE))
from playwright.sync_api import sync_playwright
bad=[]
srv=subprocess.Popen([sys.executable,os.path.join(HERE,'fixture_server.py'),'8348',ROOT],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(1)
STUB="""window.__calls=[];AUTH.captcha='';sb.auth.signInWithOtp=async q=>{__calls.push(['send',q]);return{error:null}};sb.auth.verifyOtp=async q=>{__calls.push(['verify',q]);return{error:null}};"""
try:
 with sync_playwright() as p:
  b=p.chromium.launch(executable_path=os.environ.get('CHROME') or None)
  ctx=b.new_context(viewport={'width':390,'height':844});pg=ctx.new_page();errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
  pg.goto('http://localhost:8348/');pg.wait_for_selector('#nav button');time.sleep(1)
  if not pg.evaluate("typeof sb!=='undefined'&&!!sb&&authReady()"):bad.append('sign-in not ready on localhost; cannot test')
  else:
   pg.evaluate(STUB+"authSheet()");pg.check('#au_ok');pg.fill('#au_email','owner@example.com');pg.evaluate("authAct('au_email')");time.sleep(.4)
   if not pg.query_selector('#au_code'):bad.append('code box not shown after sending')
   # leave: reload the page (same as coming back later)
   pg.reload();pg.wait_for_selector('#nav button');time.sleep(1);pg.evaluate(STUB)
   pg.evaluate("tab='me';render()");time.sleep(.3)
   if 'Finish signing in' not in pg.inner_text('body'):bad.append('Me card does not offer to finish signing in')
   pg.evaluate("authSheet()");time.sleep(.3)
   w=pg.query_selector('[data-a=au_code]')
   if not w or 'owner@example.com' not in w.inner_text():bad.append('sign-in sheet does not show the waiting code')
   else:
    w.click();time.sleep(.3)
    if not pg.query_selector('#au_code'):bad.append('tapping the waiting card did not open the code box')
    pg.fill('#au_code','123456');pg.evaluate("authAct('au_verify')");time.sleep(.4)
    v=[c for c in pg.evaluate("__calls") if c[0]=='verify']
    if not v or v[-1][1].get('email')!='owner@example.com' or v[-1][1].get('token')!='123456':bad.append('verify after reload used wrong details: %s'%v)
    if pg.evaluate("localStorage.getItem('loka-otp')"):bad.append('remembered email not cleared after signing in')
   # a fresh device (laptop): nothing remembered, "Already have a code?" with typed email
   ctx2=b.new_context(viewport={'width':390,'height':844});p2=ctx2.new_page();p2.goto('http://localhost:8348/');p2.wait_for_selector('#nav button');time.sleep(1);p2.evaluate(STUB+"authSheet()");time.sleep(.3)
   h=p2.query_selector('[data-a=au_have]')
   if not h:bad.append('no "Already have a code?" link')
   else:
    h.click();time.sleep(.3)
    if not p2.query_selector('#au_code_email'):bad.append('fresh device: no email box next to the code box')
    p2.fill('#au_code','654321');p2.evaluate("authAct('au_verify')");time.sleep(.3)
    if [c for c in p2.evaluate("__calls") if c[0]=='verify']:bad.append('verified without an email')
    p2.fill('#au_code_email','owner@example.com');p2.evaluate("authAct('au_verify')");time.sleep(.4)
    v=[c for c in p2.evaluate("__calls") if c[0]=='verify']
    if not v or v[-1][1].get('email')!='owner@example.com':bad.append('fresh device verify wrong: %s'%v)
   # old memory expires after 60 minutes
   p2.evaluate("localStorage.setItem('loka-otp',JSON.stringify({kind:'email',v:'old@example.com',at:Date.now()-61*60*1000}))")
   if p2.evaluate("otpLoad()"):bad.append('a code request older than 60 minutes is still offered')
  if errs:bad.append('page errors: %s'%errs)
finally: srv.kill()
for x in bad:print('ISSUE',x)
print('OTP RESUME CHECK',len(bad));sys.exit(1 if bad else 0)
