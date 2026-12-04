# Run from the repo root: python3 tests/e2e/back_button_check.py   (Playwright; CHROME=path if needed)
# Audit 5 Dec 2026: the phone's Back button closed the home-screen app from any screen. Back must now close an
# open sheet first, then step back through tabs, keep the address clean, and survive a reload.
import subprocess,time,os,sys
HERE=os.path.dirname(os.path.abspath(__file__));ROOT=os.path.dirname(os.path.dirname(HERE))
from playwright.sync_api import sync_playwright
srv=subprocess.Popen([sys.executable,os.path.join(HERE,'fixture_server.py'),'8351',ROOT],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(1)
bad=[];errs=[]
def st(pg):return pg.evaluate("()=>({tab,sheet:document.getElementById('sheet').classList.contains('on'),len:history.length,url:location.pathname+location.search+location.hash})")
def click(pg,sel):pg.click(sel);time.sleep(.25)
def back(pg):pg.go_back(wait_until='commit');time.sleep(.35)
try:
 with sync_playwright() as p:
  b=p.chromium.launch(executable_path=os.environ.get('CHROME') or None)
  pg=b.new_page(viewport={'width':390,'height':800});pg.on('pageerror',lambda e:errs.append(str(e)))
  pg.goto('http://localhost:8351/');pg.wait_for_selector('#nav button');time.sleep(.6)
  start=st(pg)['len']
  click(pg,'#nav [data-v="homes"]');click(pg,'#nav [data-v="jobs"]')
  if st(pg)['tab']!='jobs':bad.append('tab bar did not open Jobs')
  back(pg);s=st(pg)
  if s['tab']!='homes':bad.append(f'Back from Jobs should show Rooms, got {s}')
  back(pg);s=st(pg)
  if s['tab']!='home':bad.append(f'Back from Rooms should show Home, got {s}')
  pg.evaluate("history.forward()");time.sleep(.35)
  if st(pg)['tab']!='homes':bad.append('Forward should return to Rooms')
  # A sheet: Back closes it and stays on the tab
  pg.evaluate("homeDetail&&S.homes.length?homeDetail(S.homes[0].id):openSheet('<div class=tt>Test</div>')");time.sleep(.3)
  if not st(pg)['sheet']:bad.append('sheet did not open')
  back(pg);s=st(pg)
  if s['sheet'] or s['tab']!='homes':bad.append(f'Back with a sheet open should only close the sheet, got {s}')
  # ✕ closes the sheet and removes its entry: one Back then goes to the previous tab
  pg.evaluate("openSheet('<div class=tt>Test</div>')");time.sleep(.3)
  click(pg,'#sheetIn [data-a="close"]');s=st(pg)
  if s['sheet']:bad.append('✕ did not close the sheet')
  back(pg);s=st(pg)
  if s['tab']!='home':bad.append(f'after ✕, one Back should reach Home, got {s}')
  # A tab link inside a sheet re-uses the sheet entry (no double Back)
  click(pg,'#nav [data-v="me"]');pg.evaluate("openSheet('<div class=tt>T</div><button data-a=\"tab\" data-v=\"terms\">x</button>')");time.sleep(.3)
  click(pg,'#sheetIn [data-v="terms"]');s=st(pg)
  if s['sheet'] or s['tab']!='terms':bad.append(f'tab link in a sheet should close it and open Terms, got {s}')
  back(pg);s=st(pg)
  if s['tab']!='me':bad.append(f'one Back from Terms (opened in a sheet) should reach Me, got {s}')
  # Deep link replaces, never stacks, and the address is cleaned
  pg.goto('http://localhost:8351/#/go/jobs');pg.wait_for_selector('#nav button');time.sleep(.6);s=st(pg)
  if s['tab']!='jobs' or '#' in s['url']:bad.append(f'deep link should open Jobs with a clean address, got {s}')
  # Reload keeps the tab
  click(pg,'#nav [data-v="ask"]');pg.reload();pg.wait_for_selector('#nav button');time.sleep(.6)
  if st(pg)['tab']!='ask':bad.append('reload should keep the Ask tab')
  # Address never changes while moving around
  if st(pg)['url']!='/':bad.append(f"address should stay '/', got {st(pg)['url']}")
  b.close()
finally:srv.terminate()
for x in bad:print('ISSUE',x)
print('errors',errs)
print('BACK BUTTON OK' if not bad and not errs else 'BACK BUTTON FAILED');sys.exit(1 if bad or errs else 0)
