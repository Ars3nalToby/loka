// Loka · app.js: render() for every screen, all click/input handlers, start-up. Loads last.
// Classic script: shares global scope with the other js/ files. Load order is set in index.html.
function render(){navSync();
 document.documentElement.lang=S.lang==='zh'?'zh':'en';
 const a=document.getElementById('app');const back=`<button class="back" data-a="tab" data-v="home">← ${t('Home','首页')}</button>`;
 const zh=S.lang==='zh';
 let h=`<header id="top" class="${tab==='home'?'onposter':''}${scrollY>8?' stuck':''}"><button class="brand" data-a="tab" data-v="home" aria-label="${t('Loka home','Loka 首页')}"><span class="mark" aria-hidden="true"><i>L</i><b></b></span><span class="wm"><span class="nm">${esc(BRAND.en)}<b>.</b></span><span class="tg"><em>${esc(BRAND.zh)}</em><s></s>Brisbane</span></span></button>
 <div class="hr"><button class="thm" data-a="theme" aria-label="${isDark()?t('Switch to light mode','切换到浅色模式'):t('Switch to dark mode','切换到深色模式')}">${themeIcon()}</button><div class="seg" role="group" aria-label="${t('Language','语言')}"><button ${zh?'data-a="lang"':'class="on" aria-pressed="true"'}>EN</button><button ${zh?'class="on" aria-pressed="true"':'data-a="lang"'}>中文</button></div></div></header>`;
 if(tab==='home'){
  const need=S.squads.filter(q=>left(q)>0&&left(q)<=2);const bad=S.homes.filter(x=>homeFlags(x).length).length+S.jobs.filter(x=>jobFlags(x).length).length;
  h+=`<section class="hposter">${petals()}<i class="blob b1"></i><i class="blob b2"></i><i class="blob b3"></i><svg class="orbit" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="46" pathLength="1"/></svg><div class="pbig">${esc(BRAND.en)}<b>.</b></div><div class="ptg"><em>${esc(BRAND.zh)}</em><s></s>BRISBANE</div>
  <h1>${t('Find a room.<br><em>Find a job.</em>','招租，找工。<br><em>用你的语言。</em>')}</h1>
  <div class="p2">${t('招租，找工。<em>用你的语言。</em>','Find a room. <em>Find a job.</em>')}</div>
  <div class="psub">${t('Brisbane rooms and jobs checked against Queensland rules, with verified listings clearly marked. For students, working-holiday makers, new arrivals and locals.','布里斯班的房和工，按昆州规定逐条检查，核实过的房源清楚标注。给留学生、打工度假、新移民和本地人。')}</div><span class="season ${season().k}"><i></i>${t(season().en,season().zh)} · Brisbane</span><div class="sky">${panorama()}</div>${walker()}</section>
  ${ticker()}
  <button class="landed" data-a="tab" data-v="landed"><span class="lb-p" aria-hidden="true">✈︎</span><span><b>${t('Just landed in Brisbane?','刚落地布里斯班？')}</b><i>${t('Airport to city, 50c transport, SIM, safe numbers. Works offline.','机场进城、50 分车资、手机卡、紧急电话。离线也能看。')}</i></span><em>→</em></button>
  ${liveStrip()}
  <div class="demo">${NO_SAMPLES?(S.homes.some(x=>x.db&&x.status==='published')?t('Live beta. Every listing is checked by a person before it appears.','公测版：每条信息上线前都由人工审核。'):t('Just opened. Every room and job here is real and checked by a person first, so the board starts empty. Post what you need and new rooms will find you.','刚刚开张。这里每条房源和工作都是真实的，并经人工审核，所以一开始是空的。发个求租，新房源会来找你。')):DB.on?(S.homes.some(x=>x.db&&x.status==='published')?t('Live beta. Every listing is checked by a person before it appears.','公测版：每条信息上线前都由人工审核。'):t('Live beta. Listings tagged Sample are examples until the first real ones are approved.','公测版：标着"示例"的房源和工作仅作示范，等第一批真实信息审核通过后替换。')):t('Demo build with sample listings. Data stays on this phone until the shared database is connected.','演示版，房源和工作均为示例；数据只存在这台手机上。')}</div>
  <div class="duo">
   <button class="hero r" data-a="tab" data-v="homes"><span class="e">${HERO_ART.rooms}</span><div class="n">${t('Rooms','招租')}</div><div class="d">${S.homes.length?`${S.homes.length} ${t('listed','条')} · ${t('from','最低')} $${Math.min(...S.homes.map(x=>x.rent))}/${t('wk','周')}`:t('First rooms on the way','首批房源审核中')}</div></button>
   <button class="hero j" data-a="tab" data-v="jobs"><span class="e">${HERO_ART.jobs}</span><div class="n">${t('Jobs','找工')}</div><div class="d">${S.jobs.length?`${S.jobs.length} ${t('listed','条')} · ${t('up to','最高')} $${Math.max(...S.jobs.map(x=>x.pay))}/${t('hr','时')}`:t('Never under the minimum','绝不低于最低工资')}</div></button>
  </div>
  ${wantedBar()}
  ${landlordCard()}
  ${lokaWay()}
  <button class="match" data-a="match"><span><b>${t('Match me in 3 taps','三步帮我配')}</b><i>${t('Budget, side of town, language. Get a room and a job that fit together.','预算、区域、语言，配出能一起成立的房和工。')}</i></span><em>→</em></button>
  ${S.homes.length?`<div class="sec row2"><span>${t('New rooms','新上房源')}</span><button class="link sm" data-a="tab" data-v="homes">${t('See all','查看全部')} →</button></div>
  <div class="strip">${[...S.homes].sort((a,b)=>(a.ago||0)-(b.ago||0)).slice(0,4).map(x=>`<button class="mini-room" data-a="home" data-v="${x.id}"><div class="pic">${art(x)}</div><div class="mr-b"><span class="price">$${x.rent}<small>/${t('wk','周')}</small></span><span class="mr-a">${ico('pin')} ${esc(x.area)}</span></div></button>`).join('')}</div>`:''}
  <div class="sec">${t('Where things are','都在哪儿')}</div><div class="map">${mapSvg()}</div>${mapLegend()}<div class="note">${t('Tap a pin or a zone to open the room map there. Squares are campuses.','点地图上的数字或区域，直接打开那一区的房源地图。黑色方块是大学校区。')}</div>
  <div class="sec">${t('More on Loka','Loka 还能做什么')}</div>
  <div class="tiles">
   <button class="tile" data-a="tab" data-v="earn"><div class="e">${ico('scout')}</div><div class="n">${t('Be a scout','做探房员')}</div><div class="d">${t('Visit, photograph, verify','实地看房、拍照、核实')}</div></button>
   <button class="tile" data-a="tab" data-v="play"><div class="e">${ico('squad')}</div><div class="n">${t('Squads','拼局')}</div><div class="d">${need.length?`${need.length} ${t('need players now','个局正在缺人')}`:t('Badminton, runs, hotpot','羽毛球、跑步、火锅')}</div></button>
   <button class="tile" data-a="tab" data-v="help"><div class="e">${ico('favour')}</div><div class="n">${t('Favours','帮忙')}</div><div class="d">${t('Pickups, moving, translation','接机、搬家、翻译')}</div></button>
   <button class="tile" data-a="tab" data-v="tools"><div class="e">${ico('tools')}</div><div class="n">${t('Money tools','算账工具')}</div><div class="d">${t('Move-in cost, pay check','入住成本、工资核对')}</div></button>
   <button class="tile" data-a="tab" data-v="guide" style="grid-column:1/3"><div class="e">${ico('guide')}</div><div class="n">${t('First 30 days','落地 30 天')} · ${S.done.length}/${GUIDE.length}</div><div class="d">${t('The checklist and the rules that stop you getting ripped off','落地清单和防坑规则')}</div></button>
  </div>
  <div class="sec">${t('Guides on 小红书 (RedNote)','小红书（RedNote）攻略')}</div><div class="xhs">${[['doc','Sunnybank job-hunt guide','Sunnybank 找工全攻略'],['house','Brisbane rental traps to avoid','布里斯班租房避坑指南'],['coin','Legal pay and tax back basics','合法时薪与退税']].map(g=>`<a href="https://www.xiaohongshu.com/"><span>${ico(g[0])}</span>${t(g[1],g[2])}<i>小红书 (RedNote) · ${t('coming soon','即将上线')}</i></a>`).join('')}</div>
  <button class="rcta" data-a="tab" data-v="rights"><span class="rc-b">${ibis(58,'walk')}</span><span><b>${t('Renter rights, one page','租客权益，一页看懂')}</b><i>${t('What the RTA can do, free advice lines, QCAT, and who to call first.','RTA 能做什么、免费咨询热线、QCAT，以及遇事先找谁。')}</i></span><em>→</em></button>
  <button class="gcta" data-a="tab" data-v="guides"><span class="gc-i">📕</span><span><b>${t('How to play Brisbane','布村怎么玩')}</b><i>${t('Creator-style day plans, joined to today’s real events.','像博主那样的攻略，接上今天真实的活动。')}</i></span><em>→</em></button>
  ${landmarksHtml()}
  ${slangCard()}
  ${NO_SAMPLES?'':`<div class="res">${t('Loka is flagging','Loka 目前标记出')} <b>${bad}</b> ${t('sample listings that break a rule: bond over 4 weeks or pay under the minimum.','条违规示例：押金超过 4 周或时薪低于最低工资。')}</div>`}<button class="link" data-a="tab" data-v="about">${t('How Loka works and the listing rules','Loka 怎么运作 · 发布规则')}</button><div class="flinks"><a href="/privacy" data-a="tab" data-v="privacy">${t('Privacy','隐私说明')}</a><span aria-hidden="true">·</span><a href="/terms" data-a="tab" data-v="terms">${t('Terms','使用条款')}</a><span aria-hidden="true">·</span><a href="mailto:${esc(BRAND.contact)}">${esc(BRAND.contact)}</a></div>`;
  if(need.length)h+=`<div class="sec">${t('One spot short','就差一个')}</div>`+need.map(q=>`<button class="card" data-a="open" data-v="${q.id}"><div class="row"><div><div class="tt">${sp(q.sport)[0]} ${esc(q.title)}</div><div class="meta">${when(q.start)} · ${esc(q.area)}</div></div>${badge(q)}</div></button>`).join('');
 }
 if(tab==='homes'){
  h+=`<h1>${t('Rooms, <em>without the traps.</em>','招租，<em>不踩坑。</em>')}</h1><div class="sub${rview==='map'?' hide':''}">${t('Sorted cheapest first. Red flags are worked out from Queensland rental rules.','按价格从低到高。红色警示根据昆州租房规定自动计算。')}</div>
  <input class="search" id="hq" placeholder="${t('Suburb or uni, e.g. Sunnybank, UQ','区或学校，如 Sunnybank、UQ')}" value="${esc(hf.q)}">
  <div class="chips zc">${[['',t('All areas','全部区域')],...Object.keys(ZN).map(z=>[z,t(ZN[z][0],ZN[z][1])])].map(c=>`<button class="chip ${(hf.z||'')===c[0]?'on':''}" data-a="hz" data-v="${c[0]}">${c[0]?`<i style="background:${ZCOL[c[0]].ink}"></i>`:''}${c[1]}</button>`).join('')}</div>
  <details class="moref" ${hfOpen?'open':''}><summary>${ico('sliders')} ${t('Filters','筛选')}${hfCount()?` <b>${hfCount()}</b>`:''}</summary>
  <div class="chips">${[['all',t('All','全部')],...Object.keys(HT).map(k=>[k,t(HT[k][1],HT[k][2])])].map(c=>`<button class="chip ${hf.type===c[0]?'on':''}" data-a="hf" data-k="type" data-v="${c[0]}">${c[1]}</button>`).join('')}</div>
  <div class="chips">${[[0,t('Any price','不限价')],[250,'≤ $250'],[350,'≤ $350'],[500,'≤ $500']].map(c=>`<button class="chip ${hf.max===c[0]?'on':''}" data-a="hf" data-k="max" data-v="${c[0]}">${c[1]}</button>`).join('')}<button class="chip ${hf.zh?'on':''}" data-a="hf" data-k="zh">${t('中文 OK','中文沟通')}</button><button class="chip ${hf.nobond?'on':''}" data-a="hf" data-k="nobond">${t('No bond','免押金')}</button><button class="chip ${hf.bills?'on':''}" data-a="hf" data-k="bills">${t('Bills included','包水电')}</button><button class="chip ${hf.clean?'on':''}" data-a="hf" data-k="clean">${t('No red flags','无警示')}</button></div>
  ${rdFilterChips()}
  </details>
  <div class="chips cc"><span class="cl">${ico('cap')} ${t('Near','靠近')}</span>${SUBURB_DATA.campuses.filter(c=>['uq','qut-gp','gu-nathan','gu-sb'].includes(c.id)).map(c=>`<button class="chip ${hf.c===c.id?'on':''}" data-a="hc" data-v="${c.id}">${CAMPUS_SHORT[c.id]}</button>`).join('')}</div>
  <div class="bar2"><div class="vt" role="group" aria-label="${t('View','视图')}"><button class="${rview==='notes'?'on':''}" data-a="rv" data-v="notes">${ico('doc')} ${t('Notes','笔记')}</button><button class="${rview==='list'?'on':''}" data-a="rv" data-v="list">${ico('list')} ${t('List','列表')}</button><button class="${rview==='map'?'on':''}" data-a="rv" data-v="map">${ico('map')} ${t('Map','地图')}</button></div><button class="post" data-a="newhome">+ ${t('List a place','发布房源')}</button></div>
  ${rview!=='map'?wantedBar():''}
  ${rview==='map'?`<div class="rmap">${mapSvg({rooms:true})}${hf.z?`<button class="mzout" data-a="hz" data-v="${hf.z}">${t('Whole city','看全城')}</button>`:''}</div><div id="mprev">${mapPreview()}</div><div class="maplegend"><span><i class="g"></i>${t('Verified','已核实')}</span><span><i class="k"></i>${t('Not yet verified','尚未全部核实')}</span><span><i class="sq"></i>${t('Campus','校区')}</span></div>`:`<div id="cnt" class="cntl"></div><div id="list">${listHomes()}</div>`}`;
 }
 if(tab==='jobs'){
  h+=`<h1>${t('Jobs at or above <em>the minimum.</em>','找工，<em>不低于最低工资。</em>')}</h1><div class="sub">${t(`National minimum from 1 July 2026: $${RULES.minWage}/h, or $${RULES.minCasual}/h casual. Your award may be higher.`,`2026年7月1日起全国最低工资：$${RULES.minWage}/时，临时工 $${RULES.minCasual}/时。行业 award 可能更高。`)}</div>
  <input class="search" id="jq" placeholder="${t('Suburb or role','区或职位')}" value="${esc(jf.q)}">
  <div class="chips"><button class="chip ${jf.zh?'on':''}" data-a="jf" data-k="zh">${t('Mandarin a plus','会中文优先')}</button><button class="chip ${jf.fair?'on':''}" data-a="jf" data-k="fair">${t('Hide under-minimum pay','隐藏低于最低工资')}</button></div>
  <div class="bar2"><span id="cnt"></span><button class="post" data-a="newjob">+ ${t('Post a job','发布工作')}</button></div><div id="list">${listJobs()}</div>`;
 }
 if(tab==='play'){
  const list=S.squads.filter(q=>filter==='all'||q.sport===filter).sort((x,y)=>new Date(x.start)-new Date(y.start));
  h+=back+`<div class="rally" aria-hidden="true"><svg viewBox="0 0 320 70"><path d="M160 30V66" stroke="currentColor" stroke-width="2"/><g class="net">${[0,1,2,3,4,5].map(i=>`<path d="M152 ${34+i*5}h16" stroke="currentColor" stroke-width=".7" opacity=".5"/>`).join('')}</g><path d="M10 66H310" stroke="currentColor" stroke-width="1.5" opacity=".3"/>${ibis(46,'idle').replace('<svg','<svg x="12" y="20"')}<g transform="translate(316 20) scale(-1 1)">${ibis(46,'idle')}</g><g class="sc"><g class="scy"><g class="scr"><g transform="translate(-11 -11)">${shuttle()}</g></g></g></g></svg></div><h1>${t('One spot short? <em>Fill it in a tap.</em>','差一个人？<em>一键凑齐。</em>')}</h1><div class="sub">${t('Games, runs, rides and tables that need people this week.','本周正在缺人的球局、跑团、骑行和饭局。')}</div>
  <div class="chips">${[['all','✨',t('All','全部')],...Object.keys(SPORT).map(k=>[k,SPORT[k][0],t(SPORT[k][1],SPORT[k][2])])].map(c=>`<button class="chip ${filter===c[0]?'on':''}" data-a="filter" data-v="${c[0]}">${c[1]} ${c[2]}</button>`).join('')}</div>`;
  h+=list.map(q=>{const pct=Math.min(100,q.players.length/q.cap*100);return `<button class="card" data-a="open" data-v="${q.id}">
   <div class="row"><div><div class="tt">${sp(q.sport)[0]} ${esc(q.title)}</div><div class="meta">${when(q.start)} · ${esc(q.area)}</div></div>${badge(q)}</div>
   <span class="tag">${t(lv(q.level)[0],lv(q.level)[1])}</span><span class="tag">${q.price?'$'+q.price+t(' each','/人'):t('Free','免费')}</span>${inSquad(q)?`<span class="tag b">${t("You're in",'已上车')}</span>`:''}
   <div class="bar"><i style="width:${pct}%"></i></div><div class="foot"><span>${q.players.length}/${q.cap} ${t('in','人')}</span><span>${t('Host','局主')}: ${esc(q.host)}</span></div></button>`}).join('');
  h+=`${NO_SAMPLES?`<div class="card empty-board"><div class="tt">${t('Opening soon','即将开放')}</div><div class="meta">${t('This board isn\u2019t shared between phones yet, so posting is paused. Rooms, jobs and 求租 posts are live now.','这个板块还没有联网，所以暂停发布。房源、工作和求租已经开放。')}</div></div>`:''}<button class="btn" data-a="new">+ ${t('Start a squad','发起一局')}</button>`;
  if(filter==='all'||filter==='bad')h+=courtsHtml();
 }
 if(tab==='help'){
  h+=back+`<h1>${t('Need a hand? <em>Name the price.</em>','找人帮忙？<em>明码标价。</em>')}</h1><div class="sub">${t('Airport pickups, moving, translation at inspections, coaching.','接机、搬家、看房翻译、陪练。')}</div>`;
  h+=S.tasks.map(k=>`<div class="card"><div class="row"><div><div class="tt">${esc(k.title)}</div><div class="meta">${esc(k.area)} · ${t('posted by','发布人')} ${esc(k.by)}</div></div><span class="badge b-open">$${k.reward}</span></div>
   <div class="foot"><span>${k.helpers.length} ${t('offered to help','人愿意帮')}</span><button data-a="offer" data-v="${k.id}" style="color:var(--lime);font-weight:700">${k.helpers.includes(S.me)&&S.me?t('Offered ✓','已报名 ✓'):t('I can help','我可以帮')}</button></div></div>`).join('')||emptyBoard('help');
  h+=`<div class="note">${t('Payment is settled directly between the two people. Loka does not hold money in this version.','由双方直接结算，本版本 Loka 不经手资金。')}</div><button class="btn" data-a="newtask">+ ${t('Post a task','发布任务')}</button>`;
 }
 if(tab==='earn'){const mx=Math.max(...S.scouts.map(x=>x.earned));
  h+=back+`<h1>${t('Seen a room or a job? <em>Share it.</em>','看到空房或招工？<em>发出来。</em>')}</h1><div class="sub">${t('Scouts post real rooms and jobs they have seen and help verify listings. Scouts earn points and a badge. Loka pays no cash per move-in or hire.','探房员发布亲眼见到的房源和工作，并协助核实。探房员获得积分和徽章；Loka 不按入住或入职发放现金。')}</div>
  <div class="card">${[['1','Spot a job or room','看到招工或空房','A shop hiring, a room free, anywhere in Brisbane.','店里招人、有房出租，布里斯班任何地方。'],['2','Invite the landlord','邀请房东','Type the room details (never their contact). Send them the link: they check it and post it themselves.','填写房间资料（不填对方联系方式），把链接发给房东，由房东自己核对并发布。'],['3','Earn points','攒积分','Points for each lead that checks out.','线索核实通过即得积分。']].map(x=>`<div class="step"><b>${x[0]}</b><div><div class="tt">${t(x[1],x[2])}</div><div class="meta">${t(x[3],x[4])}</div></div></div>`).join('')}
  <div class="cta"><button class="btn" data-a="scoutnew">${t('Invite a landlord','邀请房东')}</button></div><div class="cta"><button class="btn ghost" data-a="flyer" data-v="landlord">${t('Print a noticeboard flyer','打印公告栏传单')}</button></div></div>
  ${S.scouts.length?`<div class="sec">${t('Scout leaderboard','信息员排行榜')}</div><div class="card">${S.scouts.map((x,i)=>`<div class="lb"><span class="rk">${i+1}</span><span style="width:64px;font-weight:600">${esc(x.n)}</span><span class="tr"><i style="width:${x.earned/mx*100}%"></i></span><span class="price" style="font-size:17px">${x.earned}<small> ${t('pts','分')}</small></span></div>`).join('')}</div>
  <div class="note">${t('Sample leaderboard. Points only: in Queensland, being paid for letting someone else’s property can require a real estate licence.','示例排行榜。只计积分：在昆州，替他人出租房屋并收取报酬可能需要房产中介牌照。')}</div>`:''}`;
 }
 if(tab==='wanted')h+=`<button class="back" data-a="tab" data-v="homes">← ${t('Rooms','招租')}</button>`+wantedHtml();
 if(tab==='ask')h+=askHtml();
 if(tab==='about')h+=back+aboutHtml()+`<button class="btn ghost" data-a="tab" data-v="rights">${t('Renter rights and who to call','租客权益与求助电话')}</button>`+followHtml();
 if(tab==='rights')h+=back+rightsHtml();
 if(tab==='today')h+=back+todayHtml();
 if(tab==='landed')h+=back+landedHtml();
 if(tab==='guides')h+=back+guidesHtml();
 if(tab==='check')h+=`<button class="back" data-a="tab" data-v="me">← ${t('Me','我的')}</button>`+checkHtml();
 if(tab==='privacy')h+=`<button class="back" data-a="tab" data-v="me">← ${t('Me','我的')}</button>`+privacyHtml();
 if(tab==='terms')h+=`<button class="back" data-a="tab" data-v="me">← ${t('Me','我的')}</button>`+termsHtml();
 if(tab==='admin')h+=`<button class="back" data-a="tab" data-v="me">← ${t('Me','我的')}</button>`+((!DB.on||DB.admin)?adminHtml().replace('</h1>','</h1>'+scoutCard()+flyerCard()):adminHtml());
 if(tab==='guide'){
  h+=back+`<h1>${t('Your first 30 days.','落地 30 天。')}</h1><div class="sub">${S.done.length}/${GUIDE.length} ${t('done','已完成')}</div><div class="bar"><i style="width:${S.done.length/GUIDE.length*100}%"></i></div>`;
  h+=GUIDE.map(g=>`<button class="chk ${S.done.includes(g[0])?'on':''}" data-a="done" data-v="${g[0]}"><span class="bx">${S.done.includes(g[0])?'✓':''}</span><span class="tx">${t(g[1],g[2])}</span></button>`).join('');
  h+=`<div class="sec">${t('Rules worth knowing','必知规则')}</div>
  <div class="rule"><b>${t('Bond','押金')}</b> · ${t('Maximum 4 weeks of rent in Queensland, lodged with the RTA.','昆州最多 4 周房租，须存入 RTA。')}</div>
  <div class="rule"><b>${t('Rent in advance','预付房租')}</b> · ${t('At most 2 weeks for a room or periodic agreement, 1 month for a fixed-term lease.','合租房间或无固定期租约最多 2 周，固定期租约最多 1 个月。')}</div>
  <div class="rule"><b>${t('Rent increases','涨租')}</b> · ${t('No more than once every 12 months, and the limit follows the property.','每 12 个月最多一次，且跟着房子走。')}</div>
  <div class="rule"><b>${t('Rent bidding','竞价租房')}</b> · ${t('Banned. Nobody may ask you to offer above the advertised rent.','已禁止，不得要求你出价高于挂牌价。')}</div>
  <div class="rule"><b>${t('Minimum wage','最低工资')}</b> · $${RULES.minWage}/${t('h','时')}, ${t('casual','临时工')} $${RULES.minCasual}/${t('h','时')} (${t('from 1 July 2026','2026年7月1日起')}).</div>
  <div class="rule"><b>${t('Student visa work','学生签证打工')}</b> · ${t('48 hours per fortnight while your course is in session. Check VEVO for your own conditions.','上课期间每两周 48 小时，具体以 VEVO 为准。')}</div>
  <div class="note">${t('General information, not legal or migration advice. Check the RTA, Fair Work Ombudsman and Home Affairs for your situation.','以上为一般信息，不构成法律或移民建议，请以 RTA、Fair Work、Home Affairs 为准。')}</div>`;
 }
 if(tab==='tools'){
  h+=back+`<h1>${t('Do the maths first.','先把账算清。')}</h1>
  <div class="card"><div class="tt">🏠 ${t('Move-in cost','入住要准备多少钱')}</div><div class="g2"><div><label>${t('Rent per week $','周租 $')}</label><input id="m_rent" type="number" inputmode="decimal" value="300"></div><div><label>${t('Agreement','租约类型')}</label><select id="m_type"><option value="room">${t('Room (any agreement)','单间（任何租约）')}</option><option value="fixed">${t('Whole place, fixed lease','整套，固定期租约')}</option></select></div></div><div class="res" id="m_out"></div></div>
  <div class="card"><div class="tt">🧾 ${t('Rent split','分摊房租')}</div><div class="g2"><div><label>${t('Total rent per week $','总周租 $')}</label><input id="r_total" type="number" inputmode="decimal" value="640"></div><div><label>${t('Room sizes m², comma separated','各房间面积 m²，逗号分隔')}</label><input id="r_sizes" value="14,11"></div></div><div class="res" id="r_out"></div></div>
  <div class="card"><div class="tt">💵 ${t('Is my pay above the minimum?','我的时薪达到最低工资吗')}</div><div class="g2"><div><label>${t('Hourly rate $','时薪 $')}</label><input id="p_rate" type="number" inputmode="decimal" value="22"></div><div><label>${t('Type','类型')}</label><select id="p_type"><option value="c">${t('Casual','临时工')}</option><option value="p">${t('Part / full time','兼职/全职')}</option></select></div></div><div><label>${t('Hours per week','每周工时')}</label><input id="p_hrs" type="number" inputmode="decimal" value="20"></div><div class="res" id="p_out"></div></div>
  <div class="card"><div class="tt">⏱ ${t('Student visa hours','学生签证工时')}</div><div class="g2"><div><label>${t('Week 1 hours','第 1 周工时')}</label><input id="s_w1" type="number" inputmode="decimal" value="26"></div><div><label>${t('Week 2 hours','第 2 周工时')}</label><input id="s_w2" type="number" inputmode="decimal" value="24"></div></div><div class="res" id="s_out"></div></div>`;
 }
 if(tab==='me'){
  const mine=S.squads.filter(inSquad),sh=S.homes.filter(x=>isSaved('homes',x.id)),sj=S.jobs.filter(x=>isSaved('jobs',x.id));
  h+=adminCard()+accountCard()+`<h1>${S.me?esc(S.me):t('Who are you?','你是谁？')}</h1><label>${t('Display name','显示名字')}</label><input id="meName" value="${esc(S.me)}" placeholder="${t('e.g. Jing','例如 阿良')}"><button class="btn" data-a="saveme">${t('Save','保存')}</button>
  <div class="sec">${t('Saved homes','收藏的房源')}</div>${sh.map(x=>`<button class="card" data-a="home" data-v="${x.id}"><div class="tt">$${x.rent}/${t('wk','周')} · ${esc(ttl(x.title))}</div><div class="meta">${esc(x.area)}</div></button>`).join('')||`<div class="note">${t('Tap ♥ on a home to keep it here.','点 ♥ 收藏房源。')}</div>`}
  ${compareHtml(sh)}
  <div class="sec">${t('Saved jobs','收藏的工作')}</div>${sj.map(x=>`<button class="card" data-a="job" data-v="${x.id}"><div class="tt">$${x.pay}/${t('h','时')} · ${esc(ttl(x.title))}</div><div class="meta">${esc(x.area)}</div></button>`).join('')||`<div class="note">${t('Tap ♥ on a job to keep it here.','点 ♥ 收藏工作。')}</div>`}
  <div class="sec">${t('Your squads','我的局')}</div>${mine.map(q=>`<button class="card" data-a="open" data-v="${q.id}"><div class="tt">${sp(q.sport)[0]} ${esc(q.title)}</div><div class="meta">${when(q.start)} · ${esc(q.area)}</div></button>`).join('')||`<div class="note">${t('None yet.','还没有。')}</div>`}
  <div class="card" style="margin-top:16px"><div class="tt">🔎 ${t('Become a Loka scout','成为 Loka 探房员')}</div><div class="meta">${t('Visit a listing in your suburb, take real photos, confirm it exists. Verified listings get the green tick.','去你所在区实地看房、拍真实照片、确认房源存在。通过的房源获得绿色认证。')}</div></div>
  <button class="btn ghost" data-a="tab" data-v="about">${t('How Loka works · listing rules','Loka 怎么运作 · 发布规则')}</button>
  <button class="btn ghost" data-a="tab" data-v="rights">${t('Renter rights and who to call','租客权益与求助电话')}</button>
  <button class="btn ghost" data-a="tab" data-v="check">${t('Loka check-up (offline, home screen)','Loka 体检（离线、主屏幕）')}</button>
  <button class="btn ghost" data-a="tab" data-v="privacy">${t('Privacy','隐私说明')}</button>
  <button class="btn ghost" data-a="tab" data-v="terms">${t('Terms of use','使用条款')}</button>
  ${!DB.on||DB.admin?`<button class="btn ghost" data-a="tab" data-v="admin">${t('Open admin desk','打开管理后台')}</button>`:''}
  ${NO_SAMPLES?'':`<button class="btn ghost" data-a="reset">${t('Reset demo data','重置演示数据')}</button>`}`;
 }
 a.innerHTML=h;motion();hdr();if(tab==='home')liveLoad();
 const main=tab==='wanted'?'homes':['help','guide','tools','earn','play','about','rights','today','landed','guides'].includes(tab)?'home':['admin','privacy','terms','check'].includes(tab)?'me':tab;
 document.getElementById('nav').innerHTML=[['home',t('Home','首页')],['homes',t('Rooms','招租')],['jobs',t('Jobs','找工')],['ask',t('Ask','问问')],['me',t('Me','我的')]].map(n=>`<button class="${main===n[0]?'on':''}" data-a="tab" data-v="${n[0]}"><svg viewBox="0 0 24 24" aria-hidden="true">${IC[n[0]]}</svg>${n[1]}${n[0]==='me'&&DB.on&&DB.admin&&adminWaiting().n?`<i class="ndot" aria-label="${t('Admin: something to review','管理员：有待审核')}"></i>`:''}</button>`).join('');
 if(tab==='tools')calc();
 const c=document.getElementById('cnt');if(c)c.textContent=LC;
}


// ───────── actions ─────────
document.addEventListener('input',e=>{const id=e.target.id;
 if(id==='f_venue'){const c=COURTS.find(x=>x.name===e.target.value),ar=document.getElementById('f_area');if(c&&ar){ar.value=c.area;const sp=document.getElementById('f_sport');if(sp)sp.value='bad'}return}const L=document.getElementById('list');
 if(id==='hq'){hf.q=e.target.value;if(rview==='map'){mapSel='';const m=document.querySelector('.rmap svg');if(m)m.outerHTML=mapSvg({rooms:true,still:true});const p=document.getElementById('mprev');if(p)p.innerHTML=mapPreview()}else{L.innerHTML=listHomes();document.getElementById('cnt').textContent=LC}}
 else if(id==='jq'){jf.q=e.target.value;L.innerHTML=listJobs();document.getElementById('cnt').textContent=LC}
 else if(tab==='tools')calc()});
document.addEventListener('change',e=>{if(e.target&&e.target.id==='rd_av')rdAv();if(tab==='tools')calc()});
document.addEventListener('toggle',e=>{if(e.target.classList&&e.target.classList.contains('moref'))hfOpen=e.target.open},true);
document.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(!b){if(e.target.id==='sheet')closeSheet();return}
 if(SOON.has(b.dataset.a))return toast(t('Opening soon. This board isn\u2019t shared yet.','即将开放，这个板块还没联网。'));
 const a=b.dataset.a,v=b.dataset.v,q=S.squads.find(x=>x.id===v);
 if(b.tagName==='A'&&b.dataset.a==='tab')e.preventDefault(); // in-app links: the real href is for search engines and new tabs
 if(a==='theme')return setTheme(!isDark(),b);
 if(a==='lmrooms'){hf={...HF0,z:zone(v)};rview='map';mapSel='';tab='homes';render();scrollTo(0,0);return}
 if(a==='evf'){liveF=v;liveRepaint();return}
 if(a==='liver'){b.classList.add('spin1');liveLoad(true);return}
 if(a==='aderr')return adminErrors();
 if(a==='install')return doInstall();
 if(a==='runcheck')return runCheck();
 if(a==='guide1')return guideSheet(v);
 if(a==='gcopy'){const p=play(v);if(!p)return;const txt=rednoteText(p);(navigator.clipboard?navigator.clipboard.writeText(txt):Promise.reject()).then(()=>toast(t('Copied. Paste it into 小红书 (RedNote).','已复制，去小红书（RedNote）粘贴吧。')),()=>toast(t('Copy did not work on this browser.','这个浏览器无法复制。')));return}
 if(a==='reload')return location.reload();
 if(a==='persist'){if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().then(()=>runCheck());return}
 if(a==='slang'){slangOff++;b.classList.remove('flip');void b.offsetWidth;b.innerHTML=slangCard().replace(/^<button[^>]*>|<\/button>$/g,'');b.classList.add('flip');return}
 if(a==='lang'){S.lang=S.lang==='zh'?'en':'zh';save();render()}
 if(a==='tab'){if(!NAV_TABS.includes(v))return;tab=v;closeSheet();render();scrollTo(0,0)}
 if(a==='filter'){filter=v;render()}
 if(a==='hfby'){hfOpen=true;hf.by=hf.by===+v?-1:+v;render();return}
 if(a==='hf'){hfOpen=true;const k=b.dataset.k;if(k==='type')hf.type=v;else if(k==='max')hf.max=+v;else hf[k]=!hf[k];render()}
 if(a==='jf'){const k=b.dataset.k;jf[k]=!jf[k];render()}
 if(a==='pin'){const hs=S.homes.filter(h=>h.area===v);if(hs.length){hf={...HF0,z:zone(v)};rview='map';mapSel=hs[0].id;tab='homes'}else{jf.q=v;tab=S.jobs.some(j=>j.area===v)?'jobs':'homes';if(tab==='homes'){hf={...HF0,z:zone(v)};rview='map'}}render();scrollTo(0,0)}
 if(a==='match')matchSheet();
 if(a==='vinfo')verifiedSheet();
 if(a==='enq'){const x=S.homes.find(h=>h.id===v);if(x)copy(enqText(x),t('Message copied','信息已复制'))}
 if(a==='adverok'){const x=S.homes.find(h=>h.id===v);const d=new Date(),ds=d.getDate()+'/'+(d.getMonth()+1)+'/'+d.getFullYear();x.checks=Object.assign({},checkState(x).c);delete x.checks.terms;
  for(const k of ['id','live','right']){const e=document.getElementById('vc_'+k);if(e&&e.checked){if(!x.checks[k])x.checks[k]=ds}else delete x.checks[k]}
  const st=checkState(x);x.verified=st.all;if(st.all&&!x.vdate)x.vdate=ds;if(!st.all)delete x.vdate;
  if(x.db){const iso=d.toISOString().slice(0,10);dbAdmin('homes',x.id,{verified:st.all,verified_at:st.all?iso:null,verified_checks:x.checks},st.all?t('Verified: all four checks passed','已核实：四项全部通过'):t(`Saved: ${st.done}/4 checks`,`已保存：${st.done}/4 项`));closeSheet();return}
  save();closeSheet();render();toast(st.all?t('Verified: all four checks passed','已核实：四项全部通过'):t(`Saved: ${st.done}/4 checks`,`已保存：${st.done}/4 项`))}
 if(a==='rcheck'){S.mine=S.mine||{};const m=S.mine[v]=S.mine[v]||[],k=b.dataset.k,i=m.indexOf(k);i>-1?m.splice(i,1):m.push(k);save();homeDetail(v)}
 if(a==='codemsg'){const x=S.homes.find(h=>h.id===v);copy(codeMsg(x),t('Copied. Paste it to the lister.','已复制，发给对方即可。'))}
 if(a==='insp'){const x=S.homes.find(h=>h.id===v);x.insp=x.insp||{ok:0,bad:0};x.insp[b.dataset.k]++;S.inspd=S.inspd||{};S.inspd[v]=b.dataset.k;if(b.dataset.k==='bad'&&!S.reports.some(r=>r.id===v))S.reports.push({k:'homes',id:v,why:t('Renter said it did not match the listing','租客反馈与描述不一致')});save();homeDetail(v);toast(t('Thanks. This helps the next renter.','谢谢，这会帮到下一位租客。'))}
 if(a==='mz'){hf={...HF0,z:v};rview='map';mapSel='';tab='homes';render();scrollTo(0,0)}
 if(a==='hz'){hf.z=hf.z===v?'':v;render()}
 if(a==='rv'){rview=v;mapSel='';render()}
 if(a==='signin')authSheet()
 if(a==='au_start')authSheet()
 if(a==='au_code'){otpTo=otpLoad()||otpTo;authSheet('code')}
 if(a==='au_have'){otpTo=null;authSheet('code')}
 if(a==='acct')accountSheet()
 if(/^(au_|mfa_)/.test(a)&&!['au_start','au_code','au_have'].includes(a))authAct(a)
 if(a==='share')shareSheet(v)
 if(a==='shig')shareInstagram(v)
 if(a==='shtext'){const x=S.homes.find(h=>h.id===v);copy(shareText(x)+'\n'+roomUrl(v),t('Copied. Paste it into WeChat or 小红书 (RedNote).','已复制，粘贴到微信或小红书（RedNote）即可。'))}
 if(a==='shlink')copy(roomUrl(v),t('Link copied','链接已复制'))
 if(a==='hc'){hf.c=hf.c===v?'':v;render()}
 if(a==='mpick'){mapSel=mapSel===v?'':v;const m=document.querySelector('.rmap');if(m)m.innerHTML=mapSvg({rooms:true,still:true})+(hf.z?`<button class="mzout" data-a="hz" data-v="${hf.z}">${t('Whole city','看全城')}</button>`:'');const p=document.getElementById('mprev');if(p)p.innerHTML=mapPreview()}
 if(a==='msub'){const z=zone(v);if(z!=='other')hf.z=z;const h=filtHomes().find(x=>x.area===v);mapSel=h?h.id:'';render()}
 if(a==='asknew')askForm();
 if(a==='askopen')askDetail(v);
 if(a==='askcreate')askCreate(b);
 if(a==='askreply')askReply(b,v);
 if(a==='askrep'&&dbLive())dbReport(b.dataset.k,{id:v});
 if(a==='askdel'&&dbLive()&&confirm(t('Delete this for everyone?','要为所有人删除这条吗？')))dbAskDel(b.dataset.k,v);
 if(a==='askshow'&&DB.admin)dbAdmin('questions',v,{hidden_by_reports:false},t('Shown again','已恢复显示')).then(()=>askDetail(v));
 if(a==='mq'){const k=b.dataset.k;mq[k]=k==='b'?+v:k==='zh'?v==='true':v;matchSheet()}
 if(a==='report'){const rx=(S[b.dataset.k]||[]).find(q=>q.id===v);if(rx&&rx.db){dbReport(b.dataset.k,rx);return}if(!S.reports.some(r=>r.id===v))S.reports.push({k:b.dataset.k,id:v,why:t('Reported by a user','用户举报')});save();toast(t('Reported. Thank you.','已举报，谢谢。'))}
 if(a==='adkeep'){S.reports=S.reports.filter(r=>r.id!==v);save();render()}
 if(a==='addel'){const k=b.dataset.k;S[k]=S[k].filter(x=>x.id!==v);S.reports=S.reports.filter(r=>r.id!==v);S.saved[k]=S.saved[k].filter(i=>i!==v);save();render();toast(t('Removed','已删除'))}
 if(a==='adpub'){ADREP=null;dbAdmin(b.dataset.k,v,{status:'published',hidden_by_reports:false},t('Published','已发布'))}
 if(a==='adrem'){if(confirm(t('Take this listing down? The lister can post it again.','下架这条信息？发布人可以重新发布。')))dbAdmin(b.dataset.k,v,{status:'removed'},t('Taken down','已下架'))}
 if(a==='adrep'){ADREP=null;sb.from('reports').update({open:false}).eq('id',v).then(r=>{toast(r.error?dbErr(r.error):t('Report closed','已处理举报'));render()})}
 if(a==='adver'){const x=S.homes.find(q=>q.id===v);if(x.db&&x.verified){dbAdmin('homes',v,{verified:false,verified_at:null},t('Verification removed','已取消核实'));return}if(x.verified){x.verified=false;x.vdate='';save();render()}else verifyForm(v)}
 if(a==='home')homeDetail(v);
 if(a==='job')jobDetail(v);
 if(a==='fav'){const k=b.dataset.k,i=S.saved[k].indexOf(v);i>-1?S.saved[k].splice(i,1):S.saved[k].push(v);save();render();if(b.dataset.re==='home')homeDetail(v);if(b.dataset.re==='job')jobDetail(v);toast(i>-1?t('Removed','已取消'):t('Saved','已收藏'))}
 if(a==='done'){const i=S.done.indexOf(v);i>-1?S.done.splice(i,1):S.done.push(v);save();render()}
 if(a==='newhome')homeForm();
 if(a==='newwant')wantForm();
 if(a==='createwant')wantCreate(b);
 if(a==='want')wantDetail(v);
 if(a==='wz'){wz=wz===v?'':v;render()}
 if(a==='wzsel'){WSEL.has(v)?WSEL.delete(v):WSEL.add(v);b.classList.toggle('on',WSEL.has(v))}
 if(a==='wmsg'){const w=(S.wanted||[]).find(x=>x.id===v);if(w)copy(wMsg(w),t('Message copied','信息已复制'))}
 if(a==='wshare')copy(t('Looking for a room in Brisbane? Post what you need on Loka, free: ','在布村找房？到 Loka 免费发布求租：')+location.origin+'/#/go/wanted',t('Copied. Paste it into WeChat or 小红书 (RedNote).','已复制，粘贴到微信或小红书（RedNote）即可。'))
 if(a==='wdown'){const w=(S.wanted||[]).find(x=>x.id===v);if(!w)return;if(!w.db){S.wanted=S.wanted.filter(x=>x.id!==v);save();closeSheet();render();return}if(confirm(t('Take your post down?','下架你的求租？')))dbWanted(v,{status:'removed'},t('Taken down. Good luck in the new place!','已下架，祝新家住得开心！'))}
 if(a==='wrenew')dbWanted(v,{expires_at:new Date().toISOString()},t('Renewed. It shows again once an admin checks it.','已续期，管理员审核后重新显示。'));
 if(a==='scoutnew')scoutForm();
 if(a==='flyer')flyerSheet(v);
 if(a==='flyerkind'){flyerKind=v;document.querySelectorAll('[data-a="flyerkind"]').forEach(b=>b.classList.toggle('on',b.dataset.v===v));flyerDraw()}
 if(a==='flyerdraw')flyerDraw();
 if(a==='flyerfmt'){flyerFmt=v;document.querySelectorAll('[data-a="flyerfmt"]').forEach(b=>b.classList.toggle('on',b.dataset.v===v));flyerDraw()}
 if(a==='golist')goList();
 if(a==='listfree')flyerLanding();
 if(a==='flyersave')flyerSave();
 if(a==='flyerprint')flyerPrint();
 if(a==='scoutmake')scoutMake();
 if(a==='scoutcopy'){if(SCOUT_LAST)copy(SCOUT_LAST[v==='en'?'en':'zh'],t('Copied. Send it to the landlord yourself.','已复制，请自己发给房东。'))}
 if(a==='scoutgo')scoutGo();
 if(a==='scoutno'){scoutDone();closeSheet()}
 if(a==='newjob')jobForm();
 if(a==='createhome'){const by=S.me||val('h_by'),title=val('h_title'),rent=+val('h_rent');if(!by||!title||!rent||!val('h_contact'))return toast(t('Name, title, rent and contact are required','名字、标题、租金、联系方式必填'));if(!SUB(val('h_area')))return toast(t('Pick a suburb from the list. Loka covers the inner city and south side.','请从列表选择区名。Loka 目前覆盖市中心和南区。'));const hb=Math.max(0,+val('h_bond')||0),adv=Math.max(0,+val('h_adv')||0),agr=val('h_agr'),role=val('h_role'),ck=i=>{const e=document.getElementById(i);return !!(e&&e.checked)};
  const pb=publishBlock(rent,hb,adv,agr,val('h_type'));
  if(pb==='bond')return toast(t('Bond cannot be more than 4 weeks of rent','押金不能超过 4 周房租'));
  if(pb==='advance')return toast(val('h_type')==='unit'?t('That is more rent in advance than Queensland allows (2 weeks periodic, 4 weeks fixed term on Loka)','预付房租超过昆州上限（无固定期 2 周，固定期在 Loka 最多 4 周）'):t('Rooms can ask for at most 2 weeks of rent in advance, even on a fixed term (Queensland rule)','单间最多只能预付 2 周房租，固定期租约也一样（昆州规定）'));
  if(!ck('h_c1')||!ck('h_c2')||!ck('h_c4')||(role==='head'&&!ck('h_c3')))return toast(t('Please tick the declarations','请勾选声明'));
  const rd=DB.detailOk?rdRead():{d:{},err:''};if(rd.err)return toast(rd.err);S.me=by;
  const n={id:'h'+Date.now(),type:val('h_type'),title,area:val('h_area')||'Brisbane',near:val('h_near'),rent,bond:Math.max(0,+val('h_bond')||0),bills:val('h_bills')==='1',furn:val('h_furn')==='1',verified:false,zh:S.lang==='zh',reward:0,ago:0,by,contact:val('h_contact'),note:val('h_note'),agr,adv,role,consent:role==='head',...rd.d};
  if(dbLive()){const row={type:n.type,agr:agr==='fixed'?'fixed':'room',role:ROLE[role]?role:'owner',owner_consent:role==='head'&&ck('h_c3'),title:title.slice(0,140),area:n.area,near:(n.near||'').slice(0,140),rent,bond:hb,adv_weeks:adv,bills:n.bills,furnished:n.furn,chinese_ok:S.lang==='zh',note:(n.note||'').slice(0,1200),
    decl_fixed_price:ck('h_c1'),decl_bond_rta:ck('h_c2'),decl_sublet_ok:role==='head'?ck('h_c3'):true,decl_true:ck('h_c4'),by_name:by.slice(0,40),...(DB.detailOk?rdRow(rd.d):{})};
   b.disabled=true;dbCreateHome(row,n.contact.slice(0,140)).then(id=>{if(id){scoutDone();closeSheet();tab='homes';render();homeDetail(id);toast(t('Sent for review. It goes live once an admin checks it.','已提交审核，管理员核对后公开。'))}}).catch(e=>toast(dbErr(e))).finally(()=>{b.disabled=false});return}
  S.homes.push(n);save();tab='homes';render();homeDetail(n.id)}
 if(a==='createjob'){const by=S.me||val('j_by'),title=val('j_title'),pay=+val('j_pay');if(!by||!title||!pay||!val('j_contact'))return toast(t('Name, role, pay and contact are required','名字、职位、时薪、联系方式必填'));
  if(!SUB(val('j_area')))return toast(t('Pick a suburb from the list. Loka covers the inner city and south side.','请从列表选择区名。Loka 目前覆盖市中心和南区。'));
  const jk=i=>{const e=document.getElementById(i);return !!(e&&e.checked)};if(!jk('j_c1')||!jk('j_c2')||!jk('j_c3'))return toast(t('Please tick the declarations','请勾选声明'));
  {const cas=val('j_cas')==='1',min=cas?RULES.minCasual:RULES.minWage;if(pay<min)return toast(t(`Loka cannot publish pay under the national adult minimum ($${min.toFixed(2)}/h${cas?' casual':''}). Advertising pay below the legal minimum is against the Fair Work Act.`,`Loka 不能发布低于全国成人最低工资（$${min.toFixed(2)}/时${cas?'，临时工':''}）的工作。刊登低于法定最低工资的招聘违反《公平工作法》。`))}
  S.me=by;
  const n={id:'j'+Date.now(),title,area:val('j_area')||'Brisbane',pay,casual:val('j_cas')==='1',hrs:val('j_hrs')||'–',student:true,zh:/中文|mandarin|chinese/i.test(val('j_lang')),cash:false,reward:0,ago:0,lang:val('j_lang')||'English',by,contact:val('j_contact'),note:val('j_note')};
  if(dbLive()){const row={title:title.slice(0,140),area:n.area,pay,casual:n.casual,hours:(val('j_hrs')||'').slice(0,60),languages:(n.lang||'').slice(0,60),note:(n.note||'').slice(0,1200),decl_award_pay:true,decl_no_cash_only:true,decl_true:true,by_name:by.slice(0,40)};
   b.disabled=true;dbCreateJob(row,n.contact.slice(0,140)).then(id=>{if(id){closeSheet();tab='jobs';render();jobDetail(id);toast(t('Sent for review. It goes live once an admin checks it.','已提交审核，管理员核对后公开。'))}}).catch(e=>toast(dbErr(e))).finally(()=>{b.disabled=false});return}
  S.jobs.push(n);save();tab='jobs';render();jobDetail(n.id)}
 if(a==='open')detail(v);
 if(a==='close')closeSheet();
 if(a==='new')squadForm();
 if(a==='court')courtSheet(v);
 if(a==='courtsq'){const c=court(v);if(!c)return;squadForm();const set=(id,x)=>{const e=document.getElementById(id);if(e)e.value=x};set('f_sport','bad');set('f_venue',c.name);set('f_area',c.area);set('f_title',t('Badminton at ','羽毛球 · ')+c.area)}
 if(a==='newtask')taskForm();
 if(a==='join'){if(!S.me){const n=val('joinName');if(!n)return toast(t('Add your name first','先填名字'));S.me=n}
  if(inSquad(q)||inWait(q))return;if(left(q)>0){q.players.push({n:S.me,paid:!q.price});toast(t("You're in!",'上车成功！'))}else{q.wait.push(S.me);toast(t('On the waitlist','已排候补'))}save();render();detail(v)}
 if(a==='leave'){const i=q.players.findIndex(p=>p.n===S.me);if(i>-1){q.players.splice(i,1);if(q.wait.length){const up=q.wait.shift();q.players.push({n:up,paid:!q.price});toast(up+t(' moved up from waitlist',' 已从候补顶上'))}}else q.wait=q.wait.filter(n=>n!==S.me);save();render();detail(v)}
 if(a==='paid'){const p=q.players.find(p=>p.n===S.me);p.paid=!p.paid;save();detail(v)}
 if(a==='hostpaid'){const p=q.players.find(p=>p.n===b.dataset.n);p.paid=!p.paid;save();detail(v)}
 if(a==='copy')copy(v,t('Copied','已复制'));
 if(a==='invite')copy(inviteText(q),t('Invite copied','文案已复制'));
 if(a==='poster')poster(v);
 if(a==='ptheme'){posterTheme=v;poster(b.dataset.id)}
 if(a==='create'){const host=S.me||val('f_host'),title=val('f_title'),st=val('f_start');if(!host||!title||!st)return toast(t('Name, title and time are required','名字、标题、时间必填'));S.me=host;
  const price=Math.max(0,+val('f_price')||0),nq={id:'s'+Date.now(),sport:val('f_sport'),title,area:val('f_area')||'Brisbane',venue:val('f_venue')||t('TBC','待定'),start:new Date(st).toISOString(),mins:+val('f_mins')||60,level:val('f_level'),price,cap:Math.max(2,+val('f_cap')||2),host,payid:val('f_payid'),note:val('f_note'),players:[{n:host,paid:true}],wait:[]};
  S.squads.push(nq);save();tab='play';render();poster(nq.id)}
 if(a==='createtask'){const by=S.me||val('k_by'),title=val('k_title');if(!by||!title)return toast(t('Name and task are required','名字和任务必填'));S.me=by;S.tasks.unshift({id:'t'+Date.now(),title,area:val('k_area')||'Brisbane',reward:Math.max(0,+val('k_reward')||0),by,helpers:[]});save();closeSheet();render()}
 if(a==='offer'){if(!S.me){tab='me';render();return toast(t('Set your name first','先设置名字'))}const k=S.tasks.find(x=>x.id===v);const i=k.helpers.indexOf(S.me);i>-1?k.helpers.splice(i,1):k.helpers.push(S.me);save();render()}
 if(a==='saveme'){const n=val('meName');if(!n)return;S.me=n;save();render();toast(t('Saved','已保存'))}
 if(a==='reset'){const l=S.lang;S=seed();S.qa=seedQA();S.lang=l;save();render();toast(t('Reset','已重置'))}
});
render();openFromHash();authInit();
addEventListener('load',swRegister);
// Header: transparent at the top, frosted once the page scrolls.
// Header states. Phone home page: the header sits on the green poster ("onposter"); once you scroll it
// turns solid green and shows the small logo ("green"), and turns cream only after the whole poster has
// gone past ("stuck"). Poster text fades out before it reaches the header, so nothing is seen half cut.
// Wide screens: the poster is a separate rounded card below an ordinary header.
// Header height is measured, never guessed: fonts and iPhone browsers change it by a pixel or two.
var hdrObs=null,hdrObsEl=null;function hdrSize(e){const h=e.getBoundingClientRect().height;if(h)document.documentElement.style.setProperty('--hh',h.toFixed(2)+'px')}
function hdr(){hdrRaf=0;const e=document.getElementById('top');if(!e)return;const p=tab==='home'?document.querySelector('.hposter'):null,on=!!p&&!WIDE.matches;
 // render() builds a new header each time: watch the current one, not the first one ever drawn (audit 5 Dec 2026).
 if(window.ResizeObserver){if(!hdrObs)hdrObs=new ResizeObserver(es=>{for(const x of es)if(x.target.isConnected)hdrSize(x.target)});if(hdrObsEl!==e){if(hdrObsEl)hdrObs.unobserve(hdrObsEl);hdrObs.observe(e);hdrObsEl=e}}hdrSize(e);
 document.documentElement.classList.toggle('pullgreen',on&&scrollY<300);
 e.classList.toggle('onposter',on);const hb=e.getBoundingClientRect().bottom;
 if(on){const past=p.getBoundingClientRect().bottom<=hb+2;e.classList.toggle('stuck',past);e.classList.toggle('green',!past&&scrollY>8)}
 else{e.classList.remove('green');e.classList.toggle('stuck',scrollY>8)}
 if(!p)return;
 // Each line fades over the last stretch before the header edge (at most 56px), starting from where it rests.
 for(const el of p.querySelectorAll(':scope>.pbig,:scope>.ptg,:scope>h1,:scope>.p2,:scope>.psub,:scope>.season')){
  const d=el.getBoundingClientRect().top-hb,rest=d+scrollY,f=Math.min(56,rest);
  const o=scrollY<=0?1:f>8?Math.max(0,Math.min(1,d/f)):Math.max(0,1-scrollY/40);el.style.opacity=o<1?o.toFixed(3):''}}
addEventListener('scroll',()=>{if(!hdrRaf)hdrRaf=requestAnimationFrame(hdr)},{passive:true});
WIDE.addEventListener('change',hdr);
