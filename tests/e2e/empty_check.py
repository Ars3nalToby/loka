# Run from the repo root: python3 tests/e2e/empty_check.py   (Playwright; CHROME=path if needed)
# Owner's rule (2 Dec 2026): the live site shows no fake or sample data. ?nosample makes localhost behave like
# lokabne.au. Checks every tab in English and 中文 for: sample people/listings, "Sample"/"Demo build" wording,
# Infinity/NaN/undefined from empty lists, page errors. Also loads a phone that saved the old samples before
# 3 Dec 2026 and checks they are gone while the visitor's own post stays.
import subprocess,time,os,sys,re,json
HERE=os.path.dirname(os.path.abspath(__file__));ROOT=os.path.dirname(os.path.dirname(HERE))
from playwright.sync_api import sync_playwright
srv=subprocess.Popen([sys.executable,os.path.join(HERE,'fixture_server.py'),'8346',ROOT],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(1)
U='http://localhost:8346/?nosample'
TABS=['home','homes','jobs','today','landed','guides','rights','play','help','earn','tools','guide','ask','me','about','privacy','terms','check','admin','wanted']
FAKE=['Kelvin','Priya','Wendy','Hannah','Marcus','阿杰','Hotpot table','火锅拼桌','Bubble tea shop','Sunny room near UQ','Demo build','Sample leaderboard','Sample questions','示例问题','sample listings','Reset demo data','0 need players','Google, email or mobile','sign-in link']
bad=[];errs=[]
try:
 with sync_playwright() as p:
  b=p.chromium.launch(executable_path=os.environ.get('CHROME') or None)
  for lang in ['en','zh']:
   pg=b.new_page(viewport={'width':390,'height':844});pg.on('pageerror',lambda e:errs.append(str(e)))
   pg.goto(U);pg.wait_for_selector('#nav button');time.sleep(1)
   for tb in TABS:
    pg.evaluate(f"S.lang='{lang}';tab='{tb}';render();scrollTo(0,0)");time.sleep(.25)
    txt=pg.inner_text('body')
    for m in re.findall(r'.{0,30}(?:Infinity|NaN|undefined|\[object).{0,20}',txt):bad.append(f'{lang}/{tb}: {m!r}')
    for f in FAKE:
     if f in txt:bad.append(f'{lang}/{tb}: sample text {f!r}')
    # 4 Dec 2026: Ask, Squads and Favours saved posts only on the poster's own phone, so nobody else saw them.
    # Until a board is shared through the database, no post button for it may be visible on the live site.
    vis=pg.evaluate("[...document.querySelectorAll('[data-a]')].filter(e=>SOON.has(e.dataset.a)&&e.offsetParent).map(e=>e.dataset.a)")
    if vis:bad.append(f'{lang}/{tb}: post button for an unshared board is visible: {vis}')
  # a phone that saved the old demo data, plus one squad the visitor made
  pg=b.new_page();pg.goto('http://localhost:8346/');pg.wait_for_selector('#nav button');time.sleep(.5)
  pg.evaluate("S.squads.push({...S.squads[0],id:'mine1',title:'My own squad',host:'me'});save()")
  pg.goto(U);pg.wait_for_selector('#nav button');time.sleep(.8)
  r=pg.evaluate("({h:S.homes.length,j:S.jobs.length,q:S.qa.length,sc:S.scouts.length,t:S.tasks.length,sq:S.squads.map(x=>x.id)})")
  if r['h'] or r['j'] or r['q'] or r['sc'] or r['t'] or r['sq']!=['mine1']:bad.append('old saved samples not cleared: '+json.dumps(r))
  # localhost without ?nosample keeps the demo (the other audits rely on it)
  pg2=b.new_page();pg2.goto('http://localhost:8346/');pg2.wait_for_selector('#nav button')
  if pg2.evaluate("NO_SAMPLES"):bad.append('localhost demo mode lost')
finally: srv.kill()
for x in bad+errs:print('ISSUE',x)
print('EMPTY CHECK',len(bad)+len(errs));sys.exit(1 if bad or errs else 0)
