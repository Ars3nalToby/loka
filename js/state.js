// Loka · state.js: App state: loaded data, current tab, filters.
// Classic script: shares global scope with the other js/ files. Load order is set in index.html.
let S=store.get()||(NO_SAMPLES?emptySeed():seed());if(!S.qa)S.qa=NO_SAMPLES?[]:seedQA();
// Live site: drop sample rooms, jobs, squads, favours, questions and scouts a phone saved before 3 Dec 2026.
// Anything the visitor made themselves has a different id and stays.
if(NO_SAMPLES){const ids=sampleIds(),drop=x=>!x||ids.has(x.id);
 for(const k of Object.keys(emptySeed()))if(k!=='done'&&Array.isArray(S[k]))S[k]=k==='scouts'?[]:S[k].filter(x=>!drop(x));
 if(Array.isArray(S.qa))S.qa=S.qa.filter(x=>!drop(x));
 if(S.saved)for(const k of Object.keys(S.saved))if(Array.isArray(S.saved[k]))S.saved[k]=S.saved[k].filter(i=>!ids.has(i))}
// Migration: demo data saved before Loka Check existed gets the sample checks and inspection counts.
(()=>{const d=seed();for(const h of S.homes){const o=d.homes.find(x=>x.id===h.id);if(o&&h.id==='h6'&&/girls only/.test(h.title||''))h.title=o.title;if(o&&!h.checks){h.checks=o.checks;if(o.vdate&&!h.vdate)h.vdate=o.vdate;if(!h.insp)h.insp=o.insp}}})();
let tab='home',filter='all',posterTheme='neon';
const HF0={type:'all',max:0,q:'',bills:false,clean:false,zh:false,nobond:false,z:'',c:'',by:-1,own:false,couples:false,away:false}; // by/own/couples/away: room-detail filters (roomfacts.js)
let hf={...HF0},jf={q:'',fair:false,zh:false};
let mq={b:350,z:'south',zh:false};
let rview='notes'; // Rooms page: 'notes' (two-column room notes, default), 'list' or 'map'
let hfOpen=false; // Rooms page: is the Filters drawer open
const hfCount=()=>(hf.type!=='all')+(hf.max?1:0)+(hf.zh?1:0)+(hf.bills?1:0)+(hf.nobond?1:0)+(hf.clean?1:0)+(hf.by>=0?1:0)+(hf.own?1:0)+(hf.couples?1:0)+(hf.away?1:0);
const save=()=>store.set(S);
