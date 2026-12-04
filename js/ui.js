// Loka · ui.js: Shared helpers: t() for English/中文, escaping, dates, artwork, icons, sheets, toast, copy.
// Classic script: shares global scope with the other js/ files. Load order is set in index.html.
// ───────── helpers ─────────
const t=(en,zh)=>S.lang==='zh'?zh:en;
// A lister may write a title in both languages, "English · 中文". Show the half that matches the reader's
// language (the lister's own words; nothing is translated). Any other title is shown exactly as written.
const CJK=/[\u3400-\u9fff]/;
function ttl(s){s=String(s||'');const p=s.split(' · ');if(p.length!==2)return s;const z=p.findIndex(x=>CJK.test(x));if(z<0||CJK.test(p[1-z]))return s;return S.lang==='zh'?p[z]:p[1-z]}
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const SPORT={bad:['🏸','Badminton','羽毛球'],run:['🏃','Run','跑步'],ride:['🚴','Ride','骑行'],social:['🍲','Social','饭局/社交']};
const LEVEL={easy:['Easy / social','养生'],mid:['Intermediate','中级'],hard:['Hard / fast','拉练']};
const lv=k=>LEVEL[k]||LEVEL.easy;
const sp=k=>SPORT[k]||SPORT.social;
function when(iso){const d=new Date(iso);const days=S.lang==='zh'?['周日','周一','周二','周三','周四','周五','周六']:['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
 let h=d.getHours(),m=d.getMinutes(),ap=h>=12?'pm':'am';h=h%12||12;return `${days[d.getDay()]} ${d.getDate()}/${d.getMonth()+1} · ${h}${m?':'+String(m).padStart(2,'0'):''}${ap}`}
const left=q=>q.cap-q.players.length;
function badge(q){const l=left(q);if(l<=0)return `<span class="badge b-full">${t('Full','已满')}${q.wait.length?' +'+q.wait.length:''}</span>`;
 if(l<=2)return `<span class="badge b-need">${t('Need '+l,q.cap+'缺'+l)}</span>`;return `<span class="badge b-open">${l} ${t('spots','空位')}</span>`}
function toast(m){const e=document.getElementById('toast');e.textContent=m;e.classList.add('on');setTimeout(()=>e.classList.remove('on'),1800)}
const inSquad=q=>S.me&&q.players.some(p=>p.n===S.me);
const inWait=q=>S.me&&q.wait.includes(S.me);


let LC='';
const HT={room:['🛏','Room','单间'],unit:['🏢','Whole place','整租'],student:['🎓','Student housing','学生公寓']};
const ht=k=>HT[k]||HT.room;
// art() now lives in js/art.js
const zone=a=>ZONE[a]||'other';const wk=j=>Math.round(j.pay*(j.hpw||15));
const ago=x=>x.ago==null||x.ago<1?t('just now','刚刚'):x.ago<24?x.ago+t('h ago','小时前'):Math.round(x.ago/24)+t('d ago','天前');

const isSaved=(k,id)=>S.saved[k].includes(id);
// ───────── trust, rules, community ─────────
const ROLE={owner:['Owner','业主'],head:['Tenant sub-letting','二房东（转租）'],agent:['Licensed agent','持牌中介']};
const IC={home:'<path d="M3 11l9-7 9 7v8a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',homes:'<path d="M3 19v-7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v7M3 16h18M6 10V6h12v4"/>',jobs:'<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2M3 13h18"/>',ask:'<path d="M20 12a8 8 0 0 1-11.8 7L4 20l1-4.2A8 8 0 1 1 20 12z"/>',me:'<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>'};
// ───────── Back button (5 Dec 2026) ─────────
// Tabs and sheets live in browser history without changing the address, so the phone's Back button
// (Android, and the browser's Back) closes an open sheet first, then goes to the previous tab, and only
// then leaves Loka. Before this, Back on any screen closed the home-screen app at once.
//  • A tab change pushes one history entry; a deep link (#/go/…, #/room/…) replaces instead (navMode).
//  • An open sheet has its own entry. Closing it with ✕ goes back one step; a tab change while it is open
//    re-uses that entry, so Back never has to be pressed twice.
//  • A reload keeps the tab the visitor was on.
const NAV_TABS=['home','homes','jobs','ask','me','play','help','earn','wanted','about','rights','today','landed','guides','check','privacy','terms','admin','guide','tools'];
let navTab=tab,navMode='',navIgnore=false,navClosePending=false;
const navState=()=>history.state&&history.state.loka?history.state:null;
function navInit(){try{const st=navState();
 if(st&&!location.hash&&NAV_TABS.includes(st.tab)&&st.tab!=='admin'){tab=st.tab;navTab=tab}
 history.replaceState({loka:1,tab},'');history.scrollRestoration='manual'}catch(e){}}
// Called by render(): record a tab change.
function navSync(){if(tab===navTab)return;navTab=tab;try{const st=navState();
 if(navMode==='replace'||navClosePending||(st&&st.sheet)){navClosePending=false;history.replaceState({loka:1,tab},'')}
 else history.pushState({loka:1,tab},'')}catch(e){}}
function navSheetOpen(){try{if(navClosePending){navClosePending=false;return} // closed and reopened in one go: keep the entry
 const st=navState();if(!(st&&st.sheet))history.pushState({loka:1,tab,sheet:1},'')}catch(e){}}
// Waits one tick: if the same click goes on to change tab or open another sheet, that re-uses the entry.
function navSheetClosed(){const st=navState();if(!(st&&st.sheet))return;navClosePending=true;
 setTimeout(()=>{if(!navClosePending)return;navClosePending=false;const s2=navState();if(s2&&s2.sheet){navIgnore=true;history.back()}},0)}
addEventListener('popstate',e=>{if(navIgnore){navIgnore=false;
  // A sheet opened again before Back finished: give it its entry back.
  if(document.getElementById('sheet')?.classList.contains('on')&&!(navState()&&navState().sheet))try{history.pushState({loka:1,tab,sheet:1},'')}catch(x){}
  return}
 const st=e.state&&e.state.loka?e.state:{tab:'home'};
 if(document.getElementById('sheet')?.classList.contains('on'))closeSheet(true);
 if(st.sheet)try{history.replaceState({loka:1,tab:st.tab},'')}catch(x){} // Forward into a sheet that is gone
 const nt=NAV_TABS.includes(st.tab)?st.tab:'home';
 if(nt!==tab){tab=nt;navTab=nt;render();scrollTo(0,0)}});
navInit();
// Sheets are dialogs: announced as such, focus moves in, Escape closes, focus returns where it was.
let sheetFrom=null;
function openSheet(html){const sh=document.getElementById('sheet'),inn=document.getElementById('sheetIn');
 if(!sh.classList.contains('on')){sheetFrom=document.activeElement;navSheetOpen()}
 inn.innerHTML=`<button class="x" data-a="close" aria-label="${t('Close','关闭')}">✕</button>`+html;
 inn.setAttribute('role','dialog');inn.setAttribute('aria-modal','true');const h=inn.querySelector('.tt');if(h){h.id='sheetTitle';inn.setAttribute('aria-labelledby','sheetTitle')}else inn.removeAttribute('aria-labelledby');
 sh.classList.add('on');document.documentElement.classList.add('lock');inn.tabIndex=-1;try{inn.focus({preventScroll:true})}catch(e){}}
function closeSheet(fromNav){const was=document.getElementById('sheet').classList.contains('on');document.getElementById('sheet').classList.remove('on');if(was&&!fromNav)navSheetClosed();document.documentElement.classList.remove('lock');
 if(sheetFrom&&document.contains(sheetFrom)){try{sheetFrom.focus({preventScroll:true})}catch(e){}}sheetFrom=null}
addEventListener('keydown',e=>{if(e.key==='Escape'&&document.getElementById('sheet')?.classList.contains('on'))closeSheet()});
// Copy, with fallbacks for in-app browsers (WeChat, Instagram) that block the clipboard API:
// 1) clipboard API, 2) the old select-and-copy, 3) show the text in a sheet to long-press and copy by hand.
function copy(s,msg){const manual=()=>openSheet(`<div class="tt" style="font-size:20px">${t('Copy this','复制这段文字')}</div><div class="meta">${t('Your browser blocked copying. Press and hold the text below, then Copy.','此浏览器不允许自动复制。请长按下方文字，再选“复制”。')}</div><textarea class="copybox" rows="6" readonly>${esc(s)}</textarea>`);
 const old=()=>{try{const ta=document.createElement('textarea');ta.value=s;ta.setAttribute('readonly','');ta.style.position='fixed';ta.style.opacity='0';document.body.appendChild(ta);ta.select();const ok=document.execCommand('copy');ta.remove();if(ok){toast(msg);return true}}catch(e){}return false};
 try{if(navigator.clipboard&&window.isSecureContext){navigator.clipboard.writeText(s).then(()=>toast(msg),()=>{if(!old())manual()});return}}catch(e){}
 if(!old())manual()}
const val=id=>{const e=document.getElementById(id);return e?e.value.trim():''};

// Line icons for tiles and guides (24x24, stroke). Use ico(name) to get an <svg>.
const LI={
 scout:'<circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5 5M10.5 7.5l.9 1.9 2.1.3-1.5 1.5.4 2.1-1.9-1-1.9 1 .4-2.1-1.5-1.5 2.1-.3z"/>',
 squad:'<path d="M14.5 4.5l5 5-7.5 7.5-5-5zM7 12l-3.2 3.2a2.4 2.4 0 0 0 3.4 3.4L10.5 15.3"/><path d="M12 7l5 5"/>',
 favour:'<path d="M3 13h4l3 3h4a1.5 1.5 0 0 0 0-3h-2.5M7 13V9.5A2.5 2.5 0 0 1 9.5 7H13l4-3h1.5v9H17M3 13v6"/>',
 tools:'<rect x="5" y="3" width="14" height="18" rx="2.5"/><path d="M8 7h8M8.5 11.5h.01M12 11.5h.01M15.5 11.5h.01M8.5 15h.01M12 15h.01M15.5 15v2.5"/>',
 guide:'<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>',
 doc:'<path d="M7 3h7l4 4v14H7z"/><path d="M14 3v4h4M9.5 11h6M9.5 14.5h6M9.5 18h4"/>',
 house:'<path d="M4 11l8-6.5 8 6.5V20H4z"/><path d="M10 20v-5h4v5"/>',
 coin:'<circle cx="12" cy="12" r="8.5"/><path d="M14.6 9.3c-.5-.8-1.5-1.3-2.6-1.3-1.5 0-2.6.8-2.6 2s1.1 1.7 2.6 2 2.6.8 2.6 2-1.1 2-2.6 2c-1.2 0-2.2-.5-2.7-1.4M12 6.5v11"/>',
 sliders:'<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>',
 cap:'<path d="M2.5 9.5 12 5l9.5 4.5L12 14z"/><path d="M6.5 11.5v4c3.3 2.2 7.7 2.2 11 0v-4M21.5 9.5v5"/>',
 list:'<path d="M8 6h12M8 12h12M8 18h12"/><circle cx="4" cy="6" r="1"/><circle cx="4" cy="12" r="1"/><circle cx="4" cy="18" r="1"/>',
 map:'<path d="M9 4 3 6.5v13.5L9 17.5l6 2.5 6-2.5V4l-6 2.5z"/><path d="M9 4v13.5M15 6.5V20"/>',
 pin:'<path d="M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/>',
 phone:'<path d="M6.5 3.5h3l1.5 4-2 1.3a10 10 0 0 0 6.2 6.2l1.3-2 4 1.5v3a2 2 0 0 1-2.2 2A16.5 16.5 0 0 1 4.5 5.7a2 2 0 0 1 2-2.2z"/>',
 key:'<circle cx="8" cy="15" r="4"/><path d="M11 12l8-8M16 7l2.5 2.5M14 9l2 2"/>',
 check:'<path d="M4.5 12.5l4.5 4.5 10.5-10.5"/>',
 x:'<path d="M6 6l12 12M18 6 6 18"/>',
 camera:'<path d="M4 8h3.5L9 5.5h6L16.5 8H20v11H4z"/><circle cx="12" cy="13.2" r="3.4"/>',
 chat:'<path d="M4 5h16v11H10l-4.5 3.5V16H4z"/><path d="M8 9.5h8M8 12.5h5"/>',
 plane:'<path d="M3 13.5l7-1.5 4.5-7.5h2l-2 7.5 4.5-1 1.5-2.5h1.5l-1 3.5 1 3.5H20.5L19 13l-4.5-1 2 7.5h-2L10 12l-7 1.5z"/>',
 card:'<rect x="3" y="6" width="18" height="12" rx="2.5"/><path d="M3 10h18M7 14.5h3"/>',
 sun:'<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4"/>',
 shield:'<path d="M12 3l7.5 3v5.5c0 4.5-3.2 8-7.5 9.5-4.3-1.5-7.5-5-7.5-9.5V6z"/><path d="M9 12l2.2 2.2L15.5 10"/>',
 flag:'<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>'
};
const ico=(k,c)=>`<svg class="ic${c?' '+c:''}" viewBox="0 0 24 24" aria-hidden="true">${LI[k]||''}</svg>`;
// Hero tile illustrations: white line art with one warm accent, drawn for Loka.
const HERO_ART={
 rooms:`<svg viewBox="0 0 96 80" aria-hidden="true"><path d="M10 40 48 10l38 30" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/><path d="M18 34v40h60V34" fill="none" stroke="#fff" stroke-width="2.4" stroke-linejoin="round"/><rect class="glow" x="28" y="42" width="18" height="16" rx="1.5" fill="#F4C766"/><path d="M37 42v16M28 50h18" stroke="#1F6F5C" stroke-width="1.6"/><path d="M56 74V50a6 6 0 0 1 12 0v24" fill="none" stroke="#fff" stroke-width="2.4"/><circle cx="65" cy="62" r="1.4" fill="#fff"/><path d="M66 22v-9h7v15" fill="none" stroke="#fff" stroke-width="2.4" stroke-linejoin="round"/><path d="M6 74h84" stroke="#fff" stroke-width="2.4" stroke-linecap="round" opacity=".55"/></svg>`,
 jobs:`<svg viewBox="0 0 96 80" aria-hidden="true"><path d="M22 34h44v18a20 20 0 0 1-20 20h-4a20 20 0 0 1-20-20z" fill="none" stroke="#fff" stroke-width="2.4" stroke-linejoin="round"/><path d="M66 40h5a8 8 0 0 1 0 16h-6" fill="none" stroke="#fff" stroke-width="2.4"/><path d="M24 44h40" stroke="#F4C766" stroke-width="5" stroke-linecap="round"/><g class="steam"><path d="M34 26c-3-4 3-6 0-11"/><path d="M44 26c-3-4 3-6 0-11"/><path d="M54 26c-3-4 3-6 0-11"/></g><path d="M12 76h70" stroke="#fff" stroke-width="2.4" stroke-linecap="round" opacity=".55"/></svg>`
};
// Phones: keep the field being typed in visible above the on-screen keyboard, and let the keyboard's
// Go / Send key press the matching button (data-enter="<action>").
document.addEventListener('focusin',e=>{const f=e.target;if(!f.matches||!f.matches('input:not([type=checkbox]):not([type=radio]),textarea,select'))return;
 if(f.closest('#sheet'))setTimeout(()=>{try{f.scrollIntoView({block:'center',behavior:'smooth'})}catch(_){}},300)});
document.addEventListener('keydown',e=>{if(e.key!=='Enter'||e.isComposing)return;const f=e.target,a=f&&f.dataset&&f.dataset.enter;if(!a)return;
 const btn=document.querySelector('#sheet [data-a="'+a+'"]');if(btn){e.preventDefault();btn.click()}});
// The live board starts empty (owner's rule: no sample data). Say so plainly and give the next step,
// instead of "no match", which sounds like a filter problem.
function emptyBoard(kind){const T={
 homes:[t('No rooms yet. Loka just opened.','还没有房源，Loka 刚刚开张。'),t('Every room is real and checked by a person before it appears. Post what you need and new rooms that fit will find you.','每间房都是真实的，上线前经人工审核。先发个求租，合适的新房源会来找你。'),`<button class="btn" data-a="tab" data-v="wanted">${t('Post what you need · 求租','发布求租')}</button><button class="btn ghost" data-a="newhome">+ ${t('List a room, free','免费发布房源')}</button>`],
 jobs:[t('No jobs yet. Loka just opened.','还没有工作，Loka 刚刚开张。'),t('Every job is checked by a person and must pay at least the national minimum.','每份工作都经人工审核，时薪不得低于全国最低工资。'),`<button class="btn" data-a="newjob">+ ${t('Post a job','发布工作')}</button>`],
 help:NO_SAMPLES?[t('Favours open soon.','帮忙板块即将开放。'),t('This board isn\u2019t shared between phones yet, so posting is paused. Rooms, jobs and 求租 posts are live now.','这个板块还没有联网，所以暂停发布。房源、工作和求租已经开放。'),'']:[t('No favours yet.','还没有求助。'),t('Need a pickup, a hand moving or someone to translate at an inspection? Be the first to post.','需要接机、搬家帮手或看房翻译？第一个发布吧。'),''],
 ask:NO_SAMPLES&&!(typeof DB!=='undefined'&&DB.qaOk)?[t('Ask opens soon.','问答即将开放。'),t('Questions aren\u2019t shared between phones yet, so asking is paused. Rooms, jobs and 求租 posts are live now.','问答还没有联网，所以暂停提问。房源、工作和求租已经开放。'),'']:[t('No questions yet. Be the first to ask.','还没有问题，来问第一个吧。'),t('Ask about renting, work or getting around. Someone who has been here longer may know.','问租房、工作或出行的事，来得早的人可能知道。'),'']}[kind];
 return `<div class="card empty-board"><div class="tt">${T[0]}</div><div class="meta">${T[1]}</div>${T[2]?`<div class="cta">${T[2]}</div>`:''}</div>`}
