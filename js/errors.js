// Loka · errors.js: when something breaks on a visitor's phone, send a short report so it can be fixed
// (audit 5 Dec 2026; before this nobody ever found out). Loaded right after config.js.
// Classic script: shares global scope with the other js/ files. Load order is set in index.html.
//
// Where it goes: public.log_client_error() in Loka's own Supabase project (migration 014). Admins read the
// reports on the admin desk. Free, no extra service.
// What is sent: the error message, which Loka file and line, the screen (tab), the app version and the
// browser type. Never names, emails, phone numbers, contacts or anything typed: emails and long numbers
// are blanked here and again in the database. At most 5 reports per page visit, each message once.
const ERR={sent:new Set(),n:0,max:5,ver:''};
function errScrub(s,max){return String(s==null?'':s).replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g,'[email]')
 .replace(/\+?\d[\d\s().-]{6,}\d/g,'[number]').replace(/[\u0000-\u001f\u007f]/g,' ').slice(0,max)}
// Only errors from Loka's own files. "Script error." (another site's script) and browser-extension noise say
// nothing useful and are skipped.
function errOurs(src){if(!src)return true;try{const u=new URL(src,location.href);return u.origin===location.origin}catch(e){return false}}
const ERR_SKIP=/^(Script error\.?|ResizeObserver loop|Non-Error promise rejection captured)|chrome-extension:|moz-extension:|safari-(web-)?extension:/i;
// The running app version comes from the service worker (sw.js VERSION), so it never needs a second copy.
function errVer(){if(ERR.ver)return Promise.resolve(ERR.ver);const c=navigator.serviceWorker&&navigator.serviceWorker.controller;
 if(!c||typeof MessageChannel==='undefined')return Promise.resolve('no-sw');
 return new Promise(res=>{const ch=new MessageChannel();const tm=setTimeout(()=>res('unknown'),800);
  ch.port1.onmessage=e=>{clearTimeout(tm);ERR.ver=(e.data&&e.data.v)||'unknown';res(ERR.ver)};try{c.postMessage('check',[ch.port2])}catch(x){clearTimeout(tm);res('unknown')}})}
function errReport(msg,src,line,col){try{
 if(!AUTH.url||!AUTH.key||!/^https:$/.test(location.protocol))return; // localhost tests never send
 msg=errScrub(msg,300);if(!msg||ERR_SKIP.test(msg)||(src&&ERR_SKIP.test(src))||!errOurs(src))return;
 if(ERR.n>=ERR.max||ERR.sent.has(msg))return;ERR.sent.add(msg);ERR.n++;
 const where=src?String(src).replace(/[?#].*$/,'')+(line?':'+line+(col?':'+col:''):''):'';
 errVer().then(v=>fetch(AUTH.url+'/rest/v1/rpc/log_client_error',{method:'POST',keepalive:true,
  headers:{'Content-Type':'application/json',apikey:AUTH.key},
  body:JSON.stringify({p_msg:msg,p_src:errScrub(where,200),p_page:errScrub(typeof tab==='string'?tab:'',40),p_ver:errScrub(v,20),
   p_ua:errScrub((navigator.userAgent||'')+(matchMedia&&matchMedia('(display-mode: standalone)').matches?' [app]':''),160)})}).catch(()=>{}))
}catch(e){}}
addEventListener('error',e=>{if(e&&e.target&&e.target!==window)return; // a failed image or script load, not a code error
 const er=e.error;errReport(er&&er.message?(er.name||'Error')+': '+er.message:String(e.message||'error').replace(/^Uncaught /,''),e.filename,e.lineno,e.colno)},true);
addEventListener('unhandledrejection',e=>{const r=e.reason;if(!r)return;
 // Network failures (offline, Supabase asleep) are not bugs, and the app already says so on screen.
 const m=r&&r.message?String(r.message):String(r);if(/Failed to fetch|NetworkError|Load failed|AbortError|aborted|timed? ?out/i.test(m))return;
 const st=r&&r.stack&&String(r.stack).match(/(https?:\/\/[^\s)]+?):(\d+):(\d+)/);
 errReport('Unhandled: '+(r&&r.name?r.name+': ':'')+m,st?st[1]:'',st?st[2]:0,st?st[3]:0)});
