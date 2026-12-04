# Run from the repo root: python3 tests/e2e/admin_card_check.py   (Playwright; CHROME=path if needed)
# Owner, 4 Dec 2026: "I can't feel that I'm admin." An admin sees a card at the top of Me with what is waiting,
# and a red dot on the Me tab; nobody else sees either. Also checks the jelly press runs on release, and that
# nothing moves under Reduce Motion. Database state is a stand-in (the sandbox cannot reach Supabase).
import subprocess,time,os,sys
HERE=os.path.dirname(os.path.abspath(__file__));ROOT=os.path.dirname(os.path.dirname(HERE))
from playwright.sync_api import sync_playwright
srv=subprocess.Popen([sys.executable,os.path.join(HERE,'fixture_server.py'),'8347',ROOT],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(1)
bad=[];errs=[]
SET="""([admin,n])=>{DB.on=true;DB.admin=admin;ADREP=[];S.wanted=[];S.jobs=[];
 S.homes=Array.from({length:n},(_,i)=>({id:'p'+i,db:true,status:'pending',title:'Room '+i,area:'Sunnybank',rent:250,bond:1000,bills:true,type:'room',by:'A',checks:{},insp:{ok:0,bad:0}}));
 tab='me';render();scrollTo(0,0)}"""
try:
 with sync_playwright() as p:
  b=p.chromium.launch(executable_path=os.environ.get('CHROME') or None)
  for lang in ['en','zh']:
   for w in [320,390]:
    pg=b.new_page(viewport={'width':w,'height':800});pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto('http://localhost:8347/?nosample');pg.wait_for_selector('#nav button');time.sleep(.6)
    pg.evaluate(f"S.lang='{lang}'")
    pg.evaluate(SET,[True,2]);time.sleep(.3)
    r=pg.evaluate("""()=>{const c=document.querySelector('#app .admc');const first=c&&[...document.getElementById('app').children].indexOf(c);
      return {card:!!c,first,wait:c&&c.classList.contains('wait'),badge:c&&(c.querySelector('em')||{}).textContent,dot:!!document.querySelector('#nav .ndot'),
      over:c?c.scrollWidth>c.clientWidth+1||c.getBoundingClientRect().right>innerWidth:false}}""")
    tag=f'{lang}/{w}'
    if not r['card']:bad.append(tag+': admin card missing')
    elif r['first']>1:bad.append(tag+f": admin card is not at the top of Me (child {r['first']})")
    if r['card'] and (not r['wait'] or r['badge']!='2'):bad.append(tag+f': card should wiggle and show 2, got {r}')
    if not r['dot']:bad.append(tag+': no red dot on Me while something waits')
    if r['over']:bad.append(tag+': admin card overflows')
    pg.evaluate(SET,[True,0]);time.sleep(.2)
    r=pg.evaluate("()=>({wait:!!document.querySelector('.admc.wait'),dot:!!document.querySelector('#nav .ndot'),card:!!document.querySelector('.admc')})")
    if not r['card'] or r['wait'] or r['dot']:bad.append(tag+f': nothing waiting should mean a calm card and no dot, got {r}')
    pg.evaluate(SET,[False,2]);time.sleep(.2)
    r=pg.evaluate("()=>({card:!!document.querySelector('.admc'),dot:!!document.querySelector('#nav .ndot')})")
    if r['card'] or r['dot']:bad.append(tag+': a non-admin sees admin things')
    # jelly on release
    pg.evaluate(SET,[True,1]);time.sleep(.2)
    n=pg.evaluate("()=>{const c=document.querySelector('.admc');c.dispatchEvent(new PointerEvent('pointerup',{bubbles:true}));return c.getAnimations().filter(a=>a.effect&&a.effect.getKeyframes().some(k=>k.scale)).length}")
    if n<1:bad.append(tag+': no jelly animation on release')
    pg.close()
  ctx=b.new_context(reduced_motion='reduce',viewport={'width':390,'height':800});pg=ctx.new_page();pg.on('pageerror',lambda e:errs.append(str(e)))
  pg.goto('http://localhost:8347/?nosample');pg.wait_for_selector('#nav button');time.sleep(.5)
  pg.evaluate(SET,[True,1]);time.sleep(.2)
  n=pg.evaluate("()=>{const c=document.querySelector('.admc');c.dispatchEvent(new PointerEvent('pointerup',{bubbles:true}));return getComputedStyle(c).animationName!=='none'&&parseFloat(getComputedStyle(c).animationDuration)>.05?1:c.getAnimations().filter(a=>a.effect&&a.effect.getKeyframes().some(k=>k.scale)).length}")
  if n:bad.append('reduce motion: card still moves')
  b.close()
finally:srv.kill()
for x in bad:print('ISSUE',x)
for e in errs:print('ISSUE page error',e)
print('ISSUES',len(bad)+len(errs));sys.exit(1 if bad or errs else 0)
