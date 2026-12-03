# Run from the repo root: python3 tests/e2e/nav_layer_check.py   (Playwright; CHROME=path if needed)
# Bug 3 Dec 2026 (owner, laptop, dark mode): cards sliding in on load painted over the bottom navigation, because
# nav had no z-index. Checks, light and dark, phone and laptop sizes, during the first second of the entrance
# animation and after scrolling: every point along the nav bar belongs to the nav, not to a card under it.
import subprocess,time,os,sys
HERE=os.path.dirname(os.path.abspath(__file__));ROOT=os.path.dirname(os.path.dirname(HERE))
from playwright.sync_api import sync_playwright
bad=[]
srv=subprocess.Popen([sys.executable,os.path.join(HERE,'fixture_server.py'),'8351',ROOT],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(1)
PROBE="""()=>{const n=document.getElementById('nav')||document.querySelector('nav');const r=n.getBoundingClientRect(),out=[];
 for(let i=1;i<10;i++){const x=r.left+r.width*i/10,y=r.top+r.height/2,e=document.elementFromPoint(x,y);if(e&&!n.contains(e)&&!e.closest('.sheet,.toast,.upd'))out.push((e.className||e.tagName)+'')}return out}"""
try:
 with sync_playwright() as p:
  b=p.chromium.launch(executable_path=os.environ.get('CHROME') or None)
  for w,h in [(390,844),(390,700),(952,931),(952,760),(1280,700)]:
   for dark in [False,True]:
    pg=b.new_page(viewport={'width':w,'height':h})
    if dark:pg.add_init_script("try{localStorage.setItem('loka-theme','dark')}catch(e){};document.documentElement&&(document.documentElement.dataset.theme='dark')")
    pg.goto('http://localhost:8351/');pg.wait_for_selector('#nav button')
    if dark:pg.evaluate("document.documentElement.dataset.theme='dark'")
    for tb in ['home','homes','jobs','me']:
     pg.evaluate(f"tab='{tb}';render();scrollTo(0,0)")
     for k in range(6):
      hit=pg.evaluate(PROBE)
      if hit:bad.append(f'{w}px {"dark" if dark else "light"} {tb} t={k*0.15:.2f}s: {hit[:3]}');break
      time.sleep(.15)
     # scroll down in small steps so every card passes behind the nav bar at least once
     H=pg.evaluate("document.documentElement.scrollHeight")
     for y in range(0,min(H,6000),70):
      pg.evaluate(f"scrollTo(0,{y});document.querySelectorAll('.rv').forEach(e=>e.classList.add('seen'))")
      hit=pg.evaluate(PROBE)
      if hit:bad.append(f'{w}px {"dark" if dark else "light"} {tb} scrolled {y}px: {hit[:3]}');break
finally: srv.kill()
for x in bad[:20]:print('ISSUE',x)
print('NAV LAYER CHECK',len(bad));sys.exit(1 if bad else 0)
