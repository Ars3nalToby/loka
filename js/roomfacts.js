// Loka · roomfacts.js: the room facts renters ask about before they message (roadmap S2, migration 012).
// Classic script, loaded after rooms.js. Shares global scope with the other js/ files.
//
//  • Every fact is optional. null / undefined = "the lister did not say", and is never shown as "No".
//  • Listing form: rdForm() (HTML), rdRead() (values + plain-words error), rdRow() (database columns).
//  • Cards show at most three facts (rdFacts), the room sheet shows the rest as a two-column table (rdTable).
//  • Filters on Rooms: move in by, own bathroom, couples OK, lister does not live there (rdPass).
//  • Deliberately no "gender preferred" or "nationality" field: Qld anti-discrimination law not checked yet.

const RD_KIND={single:['Single room','单人房'],double:['Double room','双人床房'],master:['Master bedroom','主卧'],second:['Second bedroom','次卧'],studio:['Studio','开间 Studio']};
const RD_STAY=[[0,'No minimum','无最短租期'],[3,'3 months','3 个月'],[6,'6 months','6 个月'],[12,'12 months','12 个月']];
const RD_LANG={mandarin:['普通话','普通话'],cantonese:['粤语','粤语'],english:['English','英语'],other:['Other','其他语言']};
const RD_YN=['couples','parking','aircon','cooking'];
const RD_YNL={couples:['Couples OK','可情侣入住'],parking:['Parking','车位'],aircon:['Air-con','空调'],cooking:['Cooking OK','可做饭']};
// Phone, email or WeChat in a public field (same idea as the database rule room_text_no_contact).
const rdHasContact=s=>/@/.test(s)||/(\d[\s-]*){9,}/.test(s)||/(微信|wechat|\bwx\s*[:：]|\bvx\s*[:：])/i.test(s);

// Dates as YYYY-MM-DD in the phone's own time zone (Brisbane for almost everyone).
const rdISO=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const rdToday=()=>rdISO(new Date());
const rdAddDays=n=>{const d=new Date();d.setDate(d.getDate()+n);return rdISO(d)};
function rdAvailText(h){if(!h.avail)return '';if(h.avail<=rdToday())return t('Available now','现在可入住');
 const [y,m,d]=h.avail.split('-').map(Number);return t('From '+d+' '+'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')[m-1],m+'月'+d+'日起')}

// ── Listing form ─────────────────────────────────────────────────────────────
function rdForm(){const yn=k=>`<div><label>${t(RD_YNL[k][0],RD_YNL[k][1])}</label><select id="rd_${k}"><option value="">${t('Not said','不注明')}</option><option value="1">${t('Yes','是')}</option><option value="0">${t('No','否')}</option></select></div>`;
 return `<details class="rdf" open><summary>${t('Room details renters ask about','租客常问的房间细节')} <i>${t('optional, but rooms with details get more replies','选填，但写清楚的房源回复更多')}</i></summary>
 <div class="g2"><div><label>${t('Available','入住时间')}</label><select id="rd_av"><option value="">${t('Not said','不注明')}</option><option value="now">${t('Now','现在')}</option><option value="date">${t('From a date','从某天起')}</option></select></div><div class="rd-date"><label>${t('From','从')}</label><input id="rd_date" type="date" min="${rdToday()}" max="${rdAddDays(365)}" disabled></div></div>
 <div class="g2"><div><label>${t('Room','房间')}</label><select id="rd_kind"><option value="">${t('Not said','不注明')}</option>${Object.keys(RD_KIND).map(k=>`<option value="${k}">${t(RD_KIND[k][0],RD_KIND[k][1])}</option>`).join('')}</select></div><div><label>${t('Minimum stay','最短租期')}</label><select id="rd_stay"><option value="">${t('Not said','不注明')}</option>${RD_STAY.map(s=>`<option value="${s[0]}">${t(s[1],s[2])}</option>`).join('')}</select></div></div>
 <div class="g2"><div><label>${t('Bathroom','卫生间')}</label><select id="rd_bath"><option value="">${t('Not said','不注明')}</option><option value="own">${t('Own','独立')}</option><option value="shared">${t('Shared','共用')}</option></select></div><div><label>${t('Shared with (people)','与几人共用')}</label><input id="rd_bshare" type="number" inputmode="numeric" min="1" max="12"></div></div>
 <div class="g2"><div><label>${t('People in the home','屋内总人数')}</label><input id="rd_people" type="number" inputmode="numeric" min="1" max="20"></div><div><label>${t('Lister lives there','房东/二房东同住')}</label><select id="rd_lives"><option value="">${t('Not said','不注明')}</option><option value="1">${t('Yes','是')}</option><option value="0">${t('No','否')}</option></select></div></div>
 <div class="g2">${RD_YN.slice(0,2).map(yn).join('')}</div><div class="g2">${RD_YN.slice(2).map(yn).join('')}</div>
 <label>${t('Languages at home','屋内语言')}</label><div class="rd-langs">${Object.keys(RD_LANG).map(k=>`<label class="tick"><input type="checkbox" id="rd_l_${k}"><span>${t(RD_LANG[k][0],RD_LANG[k][1])}</span></label>`).join('')}</div>
 <div class="g2"><div><label>${t('Walk to bus or train (min)','步行到公交/火车（分钟）')}</label><input id="rd_walk" type="number" inputmode="numeric" min="1" max="60"></div><div><label>${t('Stop name','站名')}</label><input id="rd_stop" maxlength="80" placeholder="${t('e.g. Sunnybank','如 Sunnybank')}"></div></div>
 <label>${t('Inspection','看房时间')}</label><input id="rd_insp" maxlength="140" placeholder="${t('e.g. Sat 10am, or a video call','如 周六上午10点，或视频看房')}">
 <div class="note">${t('Contact details go in the contact box only, not in these fields.','联系方式只填在联系方式栏，不要写在这些栏里。')}</div></details>`}
// Enable the date box only when "From a date" is chosen.
function rdAv(){const a=document.getElementById('rd_av'),d=document.getElementById('rd_date');if(a&&d){d.disabled=a.value!=='date';if(!d.disabled&&!d.value)d.value=rdAddDays(7)}}

// Read the form. Returns {d: facts in app shape, err: plain-words problem or ''}.
function rdRead(){const v=val,n=id=>{const s=v(id);return s===''?null:Math.round(+s)},b=id=>{const s=v(id);return s===''?null:s==='1'};
 const av=v('rd_av'),date=v('rd_date');let err='';
 const d={avail:av==='now'?rdToday():av==='date'?date||null:null,stay:v('rd_stay')===''?null:+v('rd_stay'),kind:RD_KIND[v('rd_kind')]?v('rd_kind'):null,
  bath:['own','shared'].includes(v('rd_bath'))?v('rd_bath'):null,bshare:null,people:n('rd_people'),lives:b('rd_lives'),
  couples:b('rd_couples'),parking:b('rd_parking'),aircon:b('rd_aircon'),cooking:b('rd_cooking'),
  langs:Object.keys(RD_LANG).filter(k=>{const e=document.getElementById('rd_l_'+k);return e&&e.checked}),walk:n('rd_walk'),stop:v('rd_stop').slice(0,80),inspect:v('rd_insp').slice(0,140)};
 if(d.bath==='shared')d.bshare=n('rd_bshare');
 if(av==='date'&&(!date||date<rdToday()||date>rdAddDays(365)))err=t('Pick an available-from date within the next year.','请选择一年内的入住日期。');
 else if(d.bshare!=null&&(d.bshare<1||d.bshare>12))err=t('Bathroom shared with: 1 to 12 people.','卫生间共用人数：1 到 12 人。');
 else if(d.people!=null&&(d.people<1||d.people>20))err=t('People in the home: 1 to 20.','屋内人数：1 到 20。');
 else if(d.walk!=null&&(d.walk<1||d.walk>60))err=t('Walk to the stop: 1 to 60 minutes.','步行到站：1 到 60 分钟。');
 else if(rdHasContact(d.stop+' '+d.inspect))err=t('Please put phone numbers, emails and WeChat IDs in the contact box only.','电话、邮箱和微信号请只填在联系方式栏。');
 return {d,err}}
// App facts → database columns (migration 012).
function rdRow(d){return{avail_from:d.avail,min_stay:d.stay,room_kind:d.kind,bath:d.bath,bath_share:d.bath==='shared'?d.bshare:null,people:d.people,lister_lives:d.lives,
 couples_ok:d.couples,parking:d.parking,aircon:d.aircon,cooking:d.cooking,langs:d.langs,walk_min:d.walk,walk_stop:d.stop,inspection:d.inspect}}
// Database row → app facts.
function rdFrom(r){return{avail:r.avail_from||null,stay:r.min_stay??null,kind:r.room_kind||null,bath:r.bath||null,bshare:r.bath_share??null,people:r.people??null,lives:r.lister_lives??null,
 couples:r.couples_ok??null,parking:r.parking??null,aircon:r.aircon??null,cooking:r.cooking??null,langs:Array.isArray(r.langs)?r.langs:[],walk:r.walk_min??null,stop:r.walk_stop||'',inspect:r.inspection||''}}
const RD_COLS='avail_from,min_stay,room_kind,bath,bath_share,people,lister_lives,couples_ok,parking,aircon,cooking,langs,walk_min,walk_stop,inspection';

// ── Showing it ───────────────────────────────────────────────────────────────
// Short facts for cards, most useful first. Each is [text, tag class].
function rdFacts(h){const f=[],a=rdAvailText(h);
 if(a)f.push([a,'g']);
 if(h.bath==='own')f.push([t('Own bathroom','独立卫浴'),'']);
 if(h.bills)f.push([t('Bills included','包水电网'),'']);
 if(h.zh||(h.langs||[]).includes('mandarin'))f.push([t('中文 OK','中文沟通'),'b']);
 if(h.bond===0)f.push([t('No bond','免押金'),'g']);
 if(h.stay===0)f.push([t('No minimum stay','无最短租期'),'']);
 if(h.couples)f.push([t('Couples OK','可情侣'),'']);
 if(!h.bills)f.push([t('+ bills','水电另计'),'']);
 return f}
function rdTable(h){const yn=x=>x==null?null:x?t('Yes','是'):t('No','否'),rows=[
  [t('Available','入住'),!h.avail?null:h.avail<=rdToday()?t('Now','现在'):rdAvailText(h)],
  [t('Minimum stay','最短租期'),h.stay==null?null:t(...(RD_STAY.find(s=>s[0]===h.stay)||[0,h.stay+' months',h.stay+' 个月']).slice(1))],
  [t('Room','房间'),h.kind&&RD_KIND[h.kind]?t(RD_KIND[h.kind][0],RD_KIND[h.kind][1]):null],
  [t('Bathroom','卫生间'),h.bath==='own'?t('Own','独立'):h.bath==='shared'?(h.bshare?t('Shared with '+h.bshare,'与 '+h.bshare+' 人共用'):t('Shared','共用')):null],
  [t('People in the home','屋内人数'),h.people!=null?String(h.people):null],
  [t('Lister lives there','房东同住'),yn(h.lives)],
  ...RD_YN.map(k=>[t(RD_YNL[k][0],RD_YNL[k][1]),yn(h[k])]),
  [t('Languages','语言'),(h.langs||[]).length?h.langs.map(k=>RD_LANG[k]?t(RD_LANG[k][0],RD_LANG[k][1]):'').filter(Boolean).join(' · '):null],
  [t('To bus / train','到公交/火车'),h.walk!=null?t(h.walk+' min walk',`步行 ${h.walk} 分钟`)+(h.stop?' · '+esc(h.stop):''):h.stop?esc(h.stop):null],
  [t('Inspection','看房'),h.inspect?esc(h.inspect):null]].filter(r=>r[1]!=null&&r[1]!=='');
 if(!rows.length)return '';
 return `<div class="sec">${t('Room details','房间细节')}</div><dl class="facts">${rows.map(r=>`<div><dt>${r[0]}</dt><dd>${r[1]}</dd></div>`).join('')}</dl>`}

// ── Filters (Rooms drawer) ───────────────────────────────────────────────────
// hf.by: -1 off, 0 now, 14 / 31 days from today. Rooms whose lister did not say are left out when a filter is on.
function rdPass(h){if(hf.by>=0&&!(h.avail&&h.avail<=rdAddDays(hf.by)))return false;
 if(hf.own&&h.bath!=='own')return false;if(hf.couples&&h.couples!==true)return false;if(hf.away&&h.lives!==false)return false;return true}
function rdFilterChips(){const c=(k,l)=>`<button class="chip ${hf[k]?'on':''}" data-a="hf" data-k="${k}">${l}</button>`;
 return `<div class="chips">${[[0,t('Move in now','现在入住')],[14,t('Within 2 weeks','2 周内')],[31,t('Within a month','1 个月内')]].map(x=>`<button class="chip ${hf.by===x[0]?'on':''}" data-a="hfby" data-v="${x[0]}">${x[1]}</button>`).join('')}
 ${c('own',t('Own bathroom','独立卫浴'))}${c('couples',t('Couples OK','可情侣'))}${c('away',t('Lister not living there','房东不同住'))}</div>`}
