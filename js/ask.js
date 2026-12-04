// Loka · ask.js: Ask board: questions and answers.
// Classic script: shares global scope with the other js/ files. Load order is set in index.html.
//
// Shared through the database once migration 013 is live (DB.qaOk). Owner's middle path (4 Dec 2026):
// signed-in only, live at once, no links or contact details (the database refuses them), 5 questions and
// 20 answers per account per day, anyone signed in can report. Before 013 the live site shows "opening
// soon" (config.js SOON); localhost keeps the local demo board.
const askShared=()=>typeof DB!=='undefined'&&DB.qaOk&&dbLive();
function askHidden(x){return x.hidden?`<span class="tag pend">${t('Hidden after reports','因举报暂时隐藏')}</span> `:''}
function askHtml(){return `<h1>${t('Ask Brisbane. <em>Someone here knows.</em>','问问布村。<em>总有人知道。</em>')}</h1><div class="sub">${t('Renting, work, getting around, settling in. Ask in English or 中文.','租房、打工、出行、落地，中英文都可以问。')}</div>
 <div class="bar2"><span>${S.qa.length} ${t(S.qa.length===1?'question':'questions','个问题')}</span><button class="post" data-a="asknew">+ ${t('Ask','提问')}</button></div>
 ${S.qa.map(k=>`<button class="card" data-a="askopen" data-v="${esc(k.id)}"><div class="tt">${askHidden(k)}${esc(k.q)}</div><div class="meta">${k.area?ico('pin')+' '+esc(k.area)+' · ':''}${esc(k.by)} · ${ago(k)}</div><span class="tag ${k.a.length?'b':''}">${k.a.length} ${t(k.a.length===1?'answer':'answers','个回答')}</span></button>`).join('')}
 ${S.qa.length?'':emptyBoard('ask')}<div class="note">${askShared()?t('Open to signed-in members. Links, phone numbers and WeChat IDs are blocked to stop spam. Answers come from other members and are not professional advice.','登录用户可以提问和回答。为防骚扰，链接、电话和微信号会被拦下。回答来自其他用户，不构成专业建议。'):NO_SAMPLES?t('Answers come from other members and are not professional advice.','回答来自其他用户，不构成专业建议。'):t('Sample questions. Answers come from other members and are not professional advice.','示例问题。回答来自其他用户，不构成专业建议。')}</div>`}
function askForm(){if(askShared()&&needSignIn())return;
 openSheet(`<div class="tt" style="font-size:21px">${t('Ask a question','提一个问题')}</div><label>${t('Your question','你的问题')}</label><textarea id="q_text" rows="3" maxlength="300"></textarea>
 <label>${t('Suburb (optional)','区域（可选）')}</label><select id="q_area"><option value="">${t('Anywhere','不限')}</option>${SUBURB_DATA.suburbs.map(x=>`<option value="${esc(x.name)}">${esc(x.name)}</option>`).join('')}</select>
 <label>${t('Name shown with your question','显示的名字')}</label><input id="q_by" maxlength="40" value="${esc(S.me||'')}">
 <button class="btn" data-a="askcreate">${t('Post question','发布问题')}</button><div class="note">${t('Leave out links, phone numbers, addresses and WeChat IDs. Ask about the thing, not the person.','不要写链接、电话、地址或微信号。问事，不问人。')}</div>`)}
function askActs(kind,x){if(!x.db)return '';
 if(x.mine||DB.admin)return `<button class="link" data-a="askdel" data-k="${kind}" data-v="${esc(x.id)}">${t('Delete','删除')}</button>`;
 return `<button class="report" data-a="askrep" data-k="${kind}" data-v="${esc(x.id)}">${ico('flag')} ${t('Report','举报')}</button>`}
function askDetail(id){const k=S.qa.find(x=>x.id===id);if(!k)return;
 const box=askShared()&&!AUTHU?`<button class="btn" data-a="signin">${ico('key')} ${t('Sign in to answer','登录后回答')}</button>`
  :`<label>${t('Your answer','你的回答')}</label><textarea id="r_text" rows="2" maxlength="1200"></textarea><label>${t('Name shown with your answer','显示的名字')}</label><input id="r_by" maxlength="40" value="${esc(S.me||'')}"><button class="btn" data-a="askreply" data-v="${esc(id)}">${t('Post answer','发布回答')}</button>`;
 openSheet(`<div class="tt" style="font-size:19px">${askHidden(k)}${esc(k.q)}</div><div class="meta">${k.area?esc(k.area)+' · ':''}${esc(k.by)} · ${ago(k)}</div>${askActs('questions',k)}
 ${k.hidden&&DB.admin?`<button class="btn ghost" data-a="askshow" data-v="${esc(id)}">${t('Show it again','恢复显示')}</button>`:''}
 <div class="sec">${k.a.length} ${t(k.a.length===1?'answer':'answers','个回答')}</div>${k.a.map(r=>`<div class="pl" style="display:block"><b>${esc(r.by)}</b>${r.db?` <span class="meta">· ${ago(r)}</span>`:''}<div style="margin-top:3px">${askHidden(r)}${esc(r.text)}</div>${askActs('answers',r)}</div>`).join('')||`<div class="note">${t('No answers yet. Be the first.','还没有回答，来做第一个。')}</div>`}
 ${box}`)}
// Checks before anything is sent. The database checks the same things again.
function askCheck(text,by,min){if(!by)return t('Add the name to show','请填写显示的名字');
 if(text.length<min)return t('Please write a little more','请再多写一点');
 if(!askTextOk(text)||!askTextOk(by))return t('Please leave out links, phone numbers, emails and WeChat IDs.','请不要写链接、电话、邮箱或微信号。');return ''}
function askCreate(b){const qq=(val('q_text')||'').trim(),by=(val('q_by')||'').trim().slice(0,40),area=val('q_area')||'';
 if(!askShared()){if(!by||!qq)return toast(t('Name and question are required','名字和问题必填'));S.me=by;S.qa.unshift({id:'q'+Date.now(),q:qq,area,by,ago:0,a:[]});save();closeSheet();render();return}
 const bad=askCheck(qq,by,3);if(bad)return toast(bad);
 b.disabled=true;dbAsk(qq.slice(0,300),area,by).then(id=>{if(!id){b.disabled=false;return}S.me=by;save();closeSheet();tab='ask';render();askDetail(id);toast(t('Posted. Everyone can see it now.','已发布，所有人都能看到。'))})
  .catch(e=>{b.disabled=false;toast(dbErr(e))})}
function askReply(b,id){const tx=(val('r_text')||'').trim(),by=(val('r_by')||'').trim().slice(0,40),k=S.qa.find(x=>x.id===id);if(!k)return;
 if(!askShared()){if(!by||!tx)return toast(t('Name and answer are required','名字和回答必填'));S.me=by;k.a.push({by,text:tx});save();render();askDetail(id);return}
 const bad=askCheck(tx,by,1);if(bad)return toast(bad);
 b.disabled=true;dbAnswer(id,tx.slice(0,1200),by).then(q=>{if(!q){b.disabled=false;return}S.me=by;save();render();askDetail(id);toast(t('Answer posted. Thank you!','回答已发布，谢谢！'))})
  .catch(e=>{b.disabled=false;toast(dbErr(e))})}
