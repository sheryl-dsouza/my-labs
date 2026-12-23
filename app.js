'use strict';

const $=i=>document.getElementById(i);
// ---- hospitals. Client IDs are public identifiers, not secrets.
// Epic's test system is for checking the site only: open the site with #testmode to turn it on, #testmode-off to turn it off
let dev=false;try{if(location.hash==='#testmode')localStorage.setItem('dev','1');if(location.hash==='#testmode-off')localStorage.removeItem('dev');dev=!!localStorage.getItem('dev')}catch(e){}
if(/^#testmode/.test(location.hash))history.replaceState(null,'',location.pathname+'#hospitals');
const TEST_ID='f49c6860-b4ba-4808-9a49-cdae86cbf5b9',LIVE_ID='c1237658-68b9-4fb9-87e8-aeed9ce7c23a'; // test and production client IDs issued by Epic
const H={
  test:{n:'Epic test system',u:'https://fhir.epic.com/interconnect-fhir-oauth/api/FHIR/R4',test:1},
  hss:{n:'Hospital for Special Surgery',u:'https://epicproxy.et0927.epichosted.com/FHIRProxy/api/FHIR/R4'},
  hm:{n:'Houston Methodist',u:'https://epicproxy.et0922.epichosted.com/FHIRProxy/HM/api/FHIR/R4'},
  nyu:{n:'NYU Langone',u:'https://epicfhir.nyumc.org/FHIRPRD/api/FHIR/R4'}};
// hospitals the person added, chosen from Epic's public directory (hospitals.json, December 4, 2026)
const addH=x=>{H[x.id]={n:x.n,u:x.u,a:x.a,t:x.t,own:1}};
let mineH=[];try{mineH=JSON.parse(localStorage.getItem('added'))||[];mineH.forEach(addH)}catch(e){mineH=[]}
const saveH=()=>{try{localStorage.setItem('added',JSON.stringify(mineH))}catch(e){}};
const hid=x=>{let n=2166136261;for(const c of x[0]+x[1])n=Math.imul(n^c.charCodeAt(0),16777619)>>>0;return'e'+n.toString(36)+'z'};
let T={},V=[],R=[],all=[],docs=[],mine=true,set='mine';
if(!dev)delete H.test;
// real records and Epic's test patients are never shown together
const pick=()=>{docs=all.filter(o=>!!o.test===(set==='test'))};
const sets=()=>[all.some(o=>!o.test)&&'mine',all.some(o=>o.test)&&'test'].filter(Boolean);
const use=x=>{set=x==='test'?'test':'mine';pick();build()};
const setName={mine:'your results',test:"Epic's made-up test patient"},now=()=>set;
const esc=x=>String(x).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const isNum=v=>/^-?\d+(\.\d+)?$/.test(v),nn=v=>isNum(String(v).trim())?+v:null;
// same test only when name and unit agree
const KEEP=new Set('TIBC UIBC CBC AST ALT ALP GGT LDH BUN MCV MCH MCHC RDW MPV WBC RBC HCT HGB TSH FSH LDL HDL VLDL CRP ESR ANA ANCA PTH SHBG DHEA DHEAS HCG PSA INR PTT APTT CCP ENA SSA SSB RNP DNA RNA DSDNA HIV HBV HCV HPV IGG IGA IGM IGE IGF BNP CK CO2 PCR ELISA IFA LC MS HLA AMH ACTH CEA TPO TTG NRBC COVID SARS NMR CKD EPI II III IV'.split(' ')),LOW=new Set('of by the and not for in to or with w per on from an as at is'.split(' '));
const pretty=t=>{if(!t||/[a-z]/.test(t)||!/[A-Z]{4}/.test(t))return t;let first=true;
  return t.replace(/[A-Z][A-Z0-9']*/g,w=>{const f=first;first=false;if(w==='EGFR')return'eGFR';if(KEEP.has(w)||/\d/.test(w))return w;if(LOW.has(w.toLowerCase())&&!f)return w.toLowerCase();if(w.length<=2)return w;w=w.toLowerCase();return f?w[0].toUpperCase()+w.slice(1):w})};
const cutr=t=>t.length>70?t.slice(0,68).trim()+'…':t;
const long=v=>typeof v==='string'&&v.length>60,cutv=v=>{v=String(v);return v.length>24?v.slice(0,22).trim()+'…':v};
const tid=x=>long(x.v)&&x.rid?'w'+x.rid.toLowerCase().replace(/[^a-z0-9]/g,''):x.code?'l'+(x.code+'_'+x.unit.toLowerCase()).replace(/[^a-z0-9_]+/g,''):'n'+(x.name.toLowerCase().replace(/\b(serum|plasma|total)\b/g,'')+'_'+x.unit.toLowerCase()).replace(/[^a-z0-9_]+/g,'');
const flagOf=(v,lo,hi)=>lo!=null&&v<lo?'↓ Low':hi!=null&&v>hi?'↑ High':'';
const outside=(v,lo,hi)=>{const f=flagOf(v,lo,hi);return f?f[0]==='↓'?'↓ Below range':'↑ Above range':''};
// labs word the same test differently; these are true synonyms, and units must still agree
const SAME={tibc:'tibc|iron binding capacity|total iron binding capacity|iron bind cap tibc|iron binding capacity tibc|tibc iron binding capacity',uibc:'uibc|unsaturated iron binding capacity',ironsat:'% saturation|iron saturation|iron % saturation|% iron saturation|iron saturation %|% saturation iron|transferrin saturation',vitd:'vitamin d 25 oh|vitamin d 25 oh ia|vitamin d 25 hydroxy|25 hydroxy vitamin d|25 oh vitamin d|vitamin d 25 hydroxyvitamin d|25 hydroxyvitamin d|vitamin d',b12:'vitamin b12|b12|cobalamin vitamin b12',wbc:'wbc|white blood cell count|white blood cells|wbc count',rbc:'rbc|red blood cell count|red blood cells|rbc count',hgb:'hemoglobin|hgb',hct:'hematocrit|hct',plt:'platelet count|platelets|plt',bun:'bun|urea nitrogen|urea nitrogen bun|blood urea nitrogen|bun blood urea nitrogen',ast:'ast|ast sgot|aspartate aminotransferase|sgot ast',alt:'alt|alt sgpt|alanine aminotransferase|sgpt alt',alp:'alkaline phosphatase|alk phos|alp',crp:'c reactive protein|crp|c reactive protein quant',esr:'sedimentation rate|erythrocyte sedimentation rate|esr|sed rate by modified westergren|sedimentation rate westergren',egfr:'egfr|egfrcr|estimated gfr',co2:'carbon dioxide|co2|carbon dioxide co2',tsh:'tsh|thyroid stimulating hormone',a1c:'hemoglobin a1c|hgb a1c|hba1c|a1c',folate:'folate|folic acid|folate folic acid'},SYN={};
for(const k in SAME)for(const n of SAME[k].split('|'))SYN[n]=k;
const unitKey=u=>u.toLowerCase().replace(/\s/g,'').replace(/^(mcg|µg|μg)/,'ug').replace(/^(thousand|thou|x?10e3|x?10\*3|x?10\^3)\/[uµμ]l$/,'k/ul').replace(/^(million|mill|x?10e6|x?10\*6|x?10\^6)\/[uµμ]l$/,'m/ul').replace(/^ml\/min\/1\.73.*$/,'ml/min');
const canon=x=>{const n=x.name.toLowerCase().replace(/\b(serum|plasma|total)\b/g,' ').replace(/[^a-z0-9%]+/g,' ').trim();return'c'+((SYN[n]||n)+'_'+unitKey(x.unit)).replace(/%/g,'pct').replace(/[^a-z0-9_]+/g,'')};
const hist=t=>R.filter(r=>r.t===t);
// results are only compared with others that have the same normal range
const rkey=r=>{if(r.num&&(r.lo!=null||r.hi!=null))return(r.lo??'')+'|'+(r.hi??'');
  const t=raw(String(r.rt||(r.num?'':r.lo)||'')).toLowerCase().replace(/\s+/g,' ').trim(),q=t.length<30&&/\d/.test(t)?labReader.span(t):null,a=q&&nn(q.lo),b=q&&nn(q.hi);return q&&(a!=null||b!=null)?(a??'')+'|'+(b??''):t};
const peers=r=>{const k=rkey(r);return hist(r.t).filter(q=>rkey(q)===k)};
// removed items are hidden, not destroyed, so a hospital refresh does not bring them back and they can be restored
const opened={};
const raw=x=>x.replace(/&#(\d+);/g,(m,n)=>String.fromCharCode(n));
let closed=new Set,shown=new Set;try{closed=new Set((JSON.parse(localStorage.getItem('closed'))||[]).filter(k=>!k.includes('|')))}catch(e){}
const keepClosed=()=>{try{localStorage.setItem('closed',JSON.stringify([...closed]))}catch(e){}};
let gone=[];try{gone=JSON.parse(localStorage.getItem('hidden'))||[]}catch(e){}
const isGone=(w,k)=>gone.some(g=>g.w===w&&g.k===k);
const setGone=l=>{gone=l;try{localStorage.setItem('hidden',JSON.stringify(l))}catch(e){}build();opened[cur]=undefined;route(true)};
// everything from one hospital on one date is one report, however many PDFs or connections it came from
let gid={},grp={};
const place=h=>h.toLowerCase().replace(/[^a-z0-9]+/g,' ').replace(/\b(llc|pllc|inc|pc|llp|health|the)\b/g,' ').replace(/\s+/g,' ').trim();
const pdfs=vid=>(grp[vid]||[]).flatMap(o=>[...(o.data?[{name:o.name,data:o.data,doc:o.id}]:[]),...(o.more||[]).map(f=>({...f,doc:o.id}))]);
function build(){
  R=[];gid={};grp={};
  {const by={};for(const o of [...docs].sort((a,b)=>!!b.src-!!a.src||a.id.localeCompare(b.id)))(by[o.d+'|'+place(o.hosp)]??=[]).push(o);
   for(const g of Object.values(by)){grp[g[0].id]=g;for(const o of g)gid[o.id]=g[0].id}}
  // stars follow their panel when reports are combined
  {const f=[...new Set(fav.map(k=>{const i=k.indexOf('|');return i>0&&gid[k.slice(0,i)]?gid[k.slice(0,i)]+k.slice(i):k}))];if(f.join()!==fav.join()){fav=f;try{localStorage.setItem('labs-fav',JSON.stringify(f))}catch(e){}}}
  const code={};for(const o of docs)for(const x of o.vals)if(x.code)(code[canon(x)]??=new Set).add(tid(x));
  const same=x=>{if(x.code||long(x.v))return tid(x);const c=canon(x),q=code[c];return q&&q.size===1?[...q][0]:c};
  if(mine){
    T={};const hid=o=>gone.some(g=>g.w==='v'&&(g.k===o.id||g.ks?.includes(o.id)));
    V=Object.entries(grp).map(([vid,g])=>[vid,g.filter(o=>!hid(o))]).filter(([,g])=>g.length).sort(([,a],[,b])=>b[0].d.localeCompare(a[0].d)||b[0].id.localeCompare(a[0].id)).map(([vid,g])=>[g[0].d,esc(g[0].hosp),pdfs(vid).length,[...new Set(g.flatMap(o=>o.vals.map(x=>esc(x.panel||'Results'))))].map(p=>[p]),vid]);
    for(const [d,hosp,,,vid] of V){const had={};
      for(const o of grp[vid]){if(hid(o))continue;const seen={},mineK=[];for(const x of o.vals){
        const base=tid(x),t=same(x),ck=canon(x)+'|'+x.v.toLowerCase();
        // the same value again from another copy of this report is shown once
        if(had[ck]){if(!had[ck].at&&x.at){had[ck].at=x.at;had[ck].doc=o.id}continue}
        const vs=seen[base]??=[];if(vs.includes(x.v))continue;const own=vs.length?base+'q'+vs.length:base;vs.push(x.v);
        const id=o.id;if(grp[vid].some(z=>isGone('p',z.id+'|'+(x.panel||'Results')))||isGone('pt',(x.panel||'Results').toLowerCase())||isGone('r',id+'-'+own)||isGone('t',t)||isGone('t',own))continue;
        const num=isNum(x.v),v=num?+x.v:x.v,rt=num&&x.lo===''&&x.hi===''&&x.norm?x.norm.replace(/^\s*(?:(?:normal|reference|ref\.?|standard)\s*)?(?:range|value|interval)?s?\s*:\s*/i,'').trim():'',sp=rt?labReader.span(rt):null,lo=nn(sp?sp.lo:x.lo),hi=nn(sp?sp.hi:x.hi),unit=x.unit||sp?.unit||'';
        (T[t]??=[esc(pretty(x.name)),esc(x.unit),0,0,0])[4]=Math.max(T[t]?.[4]||0,num?(x.v.split('.')[1]||'').length:0);
        const rec={k:id+'-'+own,vid,doc:id,d,hosp,panel:esc(x.panel||'Results'),t,v,num,lo:num?lo:x.norm||(x.lo&&x.hi?x.lo+'–'+x.hi:x.hi?'up to '+x.hi:x.lo?x.lo+' or more':null),hi,name:esc(pretty(x.name)),unit:esc(unit),rt,at:x.at,
          crit:x.crit,flag:x.flag||(x.ok?'':num?outside(v,lo,hi):'')};
        R.push(rec);mineK.push([ck,rec]);
      }for(const [c,q] of mineK)had[c]??=q}}
  }
  V=V.filter(v=>R.some(r=>r.vid===v[4])||!grp[v[4]].some(o=>o.vals.length));
  for(const r of R)r.prev=peers(r).find(x=>x.d<r.d);
}
const day=d=>new Date(d+'T12:00').toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'});
const fx=(r,v=r.v)=>r.num?v.toFixed(T[r.t][4]):v;
const range=r=>r.rt?'Normal '+esc(cutr(r.rt)):!r.num?(r.lo?'Normal '+esc(r.lo):'No range given'):r.lo!=null&&r.hi!=null?`Normal ${fx(r,r.lo)}–${fx(r,r.hi)}`:r.hi!=null?`Normal up to ${r.hi}`:r.lo!=null?`Normal ${r.lo} or more`:'No range given';
let S={f:'all',q:'',a:'',b:'',t:''},fav=[];
try{fav=(JSON.parse(localStorage.getItem('labs-fav'))||fav).filter(k=>k[0]==='u')}catch(e){}
const snap=()=>0;

const star=(vid,p)=>`<button class="h" data-h="${esc(vid+'|'+raw(p))}" aria-pressed="${fav.includes(vid+'|'+raw(p))}" aria-label="Star ${pretty(p)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path stroke-linejoin="round" d="M12 3l2.700 5.700 6.300.800-4.600 4.300 1.200 6.200L12 17l-5.600 3 1.200-6.200L3 9.500l6.300-.800z"/></svg></button>`;
const word=r=>r.flag.replace(/^[↑↓] /,''),arrow=r=>/^[↑↓]/.test(r.flag)?r.flag[0]+' ':'';
function row(r,{title=r.name,hit=''}={}){
  const bar=r.num&&r.lo!=null&&r.hi>r.lo,pos=bar?Math.max(4,Math.min(96,25+50*(r.v-r.lo)/(r.hi-r.lo))):0,L=long(r.v),rg=L&&!r.lo?'':range(r)==='No range given'?'':range(r).replace(/^Normal /,'');
  const sub=(r.flag?`<i>${word(r)}</i>`:'')+(rg?`${r.flag?', normal ':'<span class="sr">Normal </span>'}${rg}`:'');
  return `<div class="r ${r.flag?'f':''} ${r.crit?'crit':''} ${L?'w1':''} ${hit}" id="x-${r.k}"><button class="o" data-o="${r.k}" aria-expanded="false"><span class="l"><b>${title}</b>${sub?`<small>${sub}</small>`:''}</span><span class="q"><span class="v${L?' lt':String(fx(r)).length>12?' md':''}">${L?'':arrow(r)}${esc(fx(r))}${r.unit?` <small>${r.unit}</small>`:''}</span>${bar?`<span class="bar"><i style="left:${pos}%"></i></span>`:''}</span></button></div>`;
}
const head=(t,p,back)=>$('head').innerHTML=(back?`<a href="${back[0]}">‹ ${back[1]}</a>`:'')+`<h1>${t}</h1><p>${p}</p>`;
const count=n=>n?`<span class="fc">${n} flagged</span>`:'';

const pass=r=>(S.f!=='flag'||r.flag)&&r.name.toLowerCase().includes(S.q.trim().toLowerCase());
const panelCard=(vid,p,g,o={})=>{const n=g.filter(r=>r.flag).length,t=`<span>${pretty(p)}${o.sub?`<small>${o.sub}</small>`:''}</span>`;
  return `<div class="card"><div class="pn"><h3>${o.tog?o.tog(t):`<div class="tg">${t}</div>`}</h3>${n?count(n):`<span class="tc">${g.length} test${g.length>1?'s':''}</span>`}${star(vid,p)}${cut(vid,p)}</div>${o.off?'':flagTop(g).map(r=>row(r,{hit:o.hit===r.k?'hit':''})).join('')}</div>`};
const tog=(k,off,can,body)=>can?`<button class="tg" data-cl="${esc(k)}" aria-expanded="${!off}">${body}<em aria-hidden="true">⌄</em></button>`:`<div class="tg">${body}</div>`;
const flagTop=g=>[...g.filter(r=>r.crit),...g.filter(r=>r.flag&&!r.crit),...g.filter(r=>!r.flag)];
const cut=(vid,p)=>`<button class="px" data-pr="${esc(vid+'|'+raw(p))}" aria-label="Remove ${p}">×</button>`;
function list(){
  let h='';
  for(const [d,hosp,pdf,ps,vid] of V){
    const rs=R.filter(r=>r.vid===vid&&pass(r)),none=!R.some(r=>r.vid===vid);if(!rs.length&&!(none&&S.f==='all'&&!S.q))continue;
    const all=!S.q&&S.f==='all',shutD=all&&closed.has(vid),nf=rs.filter(r=>r.flag).length;
    h+=`<section><div class="day">${tog(vid,shutD,all,`<span><b class="dd">${day(d)}</b><span class="s">${hosp}</span></span>`)}<span>${count(nf)}${pdf?`<button class="pb" data-pdf="${vid}" aria-label="View PDF, ${day(d)}">${pdf>1?pdf+' PDFs':'PDF'}</button>`:''}</span></div>`;
    if(none)h+=`<p class="s">PDF saved without separate values. <a href="#r-${vid}"><u>Open report</u></a></p>`;
    if(!shutD)for(const [p] of ps){const g=rs.filter(r=>r.panel===p);if(!g.length)continue;const k=vid+'|'+raw(p),off=all&&!shown.has(k);h+=panelCard(vid,p,g,{off,tog:t=>tog(k,off,all,t)})}
    h+='</section>';
  }
  $('tl').innerHTML=h||'<p class="empty s">No results match. Try another name or choose All.</p>';
}
let edit=false;
function results(){
  document.body.classList.toggle('edit',edit);
  const nh=new Set(V.map(v=>v[1])).size;
  head('Results',set==='test'?"Epic's made-up test patient, not you":R.length?`${R.length} results from ${nh} place${nh>1?'s':''}`:'Your labs from every hospital, in one place');
  if(!V.length&&all.length&&gone.length){$('main').innerHTML='<div class="empty"><h2 style="font-size:22px">Everything is removed</h2><p class="s" style="margin:6px 0 18px">Your results are still saved.</p><button class="btn p" data-gl>See removed results</button></div>';return}
  if(!all.length){$('main').innerHTML='<div class="empty"><h2 style="font-size:22px">No results yet</h2><p class="s" style="margin:6px 0 18px">Connect a hospital, or add a lab PDF.</p><div class="ac" style="justify-content:center"><a class="btn p" style="display:inline-flex;align-items:center" href="#hospitals">Connect a hospital</a><button class="btn" data-up>Add PDF</button></div></div>';return}
  $('main').innerHTML='<input type="search" id="q" placeholder="Search tests" aria-label="Search tests"><div class="bar1"><div class="seg">'+[['all','All'],['flag','Flagged']].map(([k,l])=>`<button data-f="${k}" aria-pressed="${S.f===k}">${l}</button>`).join('')+'</div><button class="btn p" data-up>Add PDF</button><details id="more"><summary aria-label="More options">•••</summary><div><button data-ex>Export all as PDF</button><button data-exs>Export starred as PDF</button><button data-ca>'+(shown.size?'Collapse all':'Expand all')+'</button><button data-ed>'+(edit?'Done removing':'Remove panels')+'</button></div></details></div>'+(sets().length>1?`<div class="mode s"><span>Showing ${setName[now()]}</span>${sets().filter(x=>x!==now()).map(x=>`<button data-mode="${x}">Show ${setName[x]}</button>`).join('')}</div>`:'')+'<div id="tl"></div>';
  $('q').value=S.q;list();
}
function shut(){const x=$('hx');if(x){x.parentNode.querySelector('.o').setAttribute('aria-expanded','false');x.remove()}}
function open(k){
  const el=$('x-'+k),r=R.find(q=>q.k===k);shut();if(!el||!r)return;
  const h=peers(r),ot=hist(r.t).filter(q=>!h.includes(q)),cm=cur.match(/^r-(u\w+)/),here=!!cm&&gid[cm[1]]===r.vid;opened[cur]=k;
  if(S.k!==k)S={...S,k,t:r.t,a:(r.prev||r).k,b:(r.prev?r:h[0]).k};
  const op=s=>h.map(q=>`<option value="${q.k}" ${q.k===s?'selected':''}>${day(q.d)}</option>`).join('');
  const x=document.createElement('div');x.className='x';x.id='hx';
  const hl=(q,s)=>`<a class="hl${q===r?' me':''}" href="#r-${q.k}"><span>${day(q.d)}<small>${q.hosp}</small>${s?`<small>${range(q)}</small>`:''}</span><span>${flagTxt(q)}${esc(fx(q))} <small>${q.unit}</small></span></a>`;
  const flagTxt=q=>q.flag?`<span class="b${q.crit?' cr':''}">${q.flag}</span>`:'';
  x.innerHTML=(long(r.v)?(here?'':`<p class="wt">${esc(r.v)}</p>`):h.length<2?`<p class="s">${ot.length?'No other results with the same normal range.':'No other results for this test yet.'}</p>`:
   (r.num?`<svg class="c" id="ch" role="group" aria-label="${r.name} over time"></svg><p class="s">Green shows the normal range</p>`:'')+
   `<div class="hs">`+h.map(q=>hl(q)).join('')+`</div>`+
   `<details class="cmp"><summary>Compare two dates</summary><div class="two"><div><label for="ca">Older</label><select id="ca">${op(S.a)}</select><strong id="va"></strong></div><div><label for="cb">Newer</label><select id="cb">${op(S.b)}</select><strong id="vb"></strong></div></div><p class="diff" id="df" aria-live="polite"></p></details>`)+
   (ot.length&&!long(r.v)?`<details class="cmp"><summary>${ot.length} with a different normal range</summary><div class="hs">${ot.map(q=>hl(q,1)).join('')}</div></details>`:'')+
   `<div class="ln">${here?'':`<a href="#r-${k}">Full report</a>`}${V.find(v=>v[4]===r.vid)[2]?`<button data-pdf="${r.vid}" data-pk="${r.k}">${r.at?'Show in PDF':'View PDF'}</button>`:''}<button data-rv="${k}">Remove</button></div><div id="rv"></div>`;
  el.append(x);el.querySelector('.o').setAttribute('aria-expanded','true');compare();chart();
}
function compare(){
  if(!$('ca'))return;
  let a=R.find(r=>r.k===S.a),b=R.find(r=>r.k===S.b);
  $('va').textContent=fx(a)+(a.flag?' '+a.flag[0].replace('A','!'):'');$('vb').textContent=fx(b)+(b.flag?' '+b.flag[0].replace('A','!'):'');
  for(const [i,r] of [['va',a],['vb',b]])$(i).style.fontSize=String(fx(r)).length>10?'17px':'';
  const m=Math.round(Math.abs(new Date(b.d)-new Date(a.d))/2629800000),y=Math.floor(m/12),mo=m%12;
  const gap=[y&&`${y} year${y>1?'s':''}`,mo&&`${mo} month${mo>1?'s':''}`].filter(Boolean).join(', ')||'less than a month';
  if(a===b)$('df').textContent='Pick two different dates to compare.';
  else if(!a.num||!b.num)$('df').textContent=(a.v===b.v?'Same result, ':'Changed, ')+gap+' apart';
  else{const x=b.v-a.v;$('df').textContent=(x?`${x>0?'Up':'Down'} ${fx(a,Math.abs(x))}${a.unit?' '+a.unit:''}`:'No change')+`, ${gap} apart`}
}
function chart(){
  const el=$('ch');const me=R.find(r=>r.k===S.k);if(!el||!me)return;
  const h=peers(me).filter(r=>r.num).reverse(),W=el.clientWidth,H=190,l=h.at(-1),vs=h.map(r=>r.v),lab=r=>h.length<7||r===l||r===h[0]||r.v===Math.min(...vs)||r.v===Math.max(...vs)||r.k===S.k;
  let lo=Math.min(...vs),hi=Math.max(...vs);
  // show the nearest edge of the normal range without flattening the line
  const sp=(hi-lo||Math.abs(hi)*.2||1)*2.5,L0=lo,H0=hi;for(const e of [l.lo,l.hi])if(e!=null&&e>=L0-sp&&e<=H0+sp){lo=Math.min(lo,e);hi=Math.max(hi,e)}
  const pad=(hi-lo||1)*.2;lo-=pad;hi+=pad;
  const t0=+new Date(h[0].d),t1=+new Date(l.d),X=r=>26+(W-52)*(new Date(r.d)-t0)/(t1-t0||1),Y=v=>24+(H-60)*(hi-v)/(hi-lo);
  const c=v=>Math.max(lo,Math.min(hi,v)),band=l.lo!=null||l.hi!=null,y1=Y(c(l.hi??hi)),y2=Y(c(l.lo??lo));
  el.nextElementSibling.hidden=!band||y2-y1<2;
  el.setAttribute('viewBox',`0 0 ${W} ${H}`);
  el.innerHTML=(band?`<rect x="0" y="${y1}" width="${W}" height="${y2-y1}" fill="var(--ok)" opacity=".13" rx="6"/>`:'')+`<polyline points="${h.map(r=>X(r)+','+Y(r.v)).join(' ')}" fill="none" stroke="var(--link)" stroke-width="2.500"/>`+
   h.map(r=>`<a href="#r-${r.k}" aria-label="${day(r.d)}: ${fx(r)} ${r.unit} ${r.flag}"><circle cx="${X(r)}" cy="${Y(r.v)}" r="20" fill="transparent"/><circle cx="${X(r)}" cy="${Y(r.v)}" r="${r.k===S.k?7:5}" fill="${r.flag?'var(--edge)':'var(--link)'}" stroke="var(--card)" stroke-width="2"/><text x="${X(r)}" y="${Y(r.v)-13}" text-anchor="middle" font-size="13" font-weight="600" fill="var(--ink)">${lab(r)?fx(r):''}</text></a>`).join('')+
   `<text x="4" y="${H-8}" font-size="13" fill="var(--soft)">${day(h[0].d)}</text><text x="${W-4}" y="${H-8}" text-anchor="end" font-size="13" fill="var(--soft)">${day(l.d)}</text>`;
}
function report(own,t){
  const vid=gid[own]||own;
  const v=V.find(x=>x[4]===vid),d=v[0],rs=R.filter(r=>r.vid===vid);
  const fs=pdfs(vid),up=grp[vid].filter(o=>!o.src),src=grp[vid].some(o=>o.src);
  head(day(d),v[1]+(set==='test'?'. Test patient, not you':''),['#reports','Results']);
  $('main').innerHTML=(fs.length?fs.map((f,i)=>`<div class="pdf"><span>${fs.length>1?esc(f.name):'Original PDF'}</span><button class="btn p" data-pdf="${vid}" data-fi="${i}">View PDF</button></div>`).join(''):'<div class="pdf"><span>No original PDF provided</span><button class="btn" data-up>Add PDF</button></div>')+
   v[3].filter(([p])=>rs.some(r=>r.panel===p)).map(([p])=>panelCard(vid,p,rs.filter(r=>r.panel===p),{hit:t&&own+'-'+t})).join('')+
   up.map(o=>`<div class="hc"><h2 style="overflow-wrap:anywhere">${esc(o.name||'Added results')}</h2><div class="ac">${o.data?`<button class="btn" data-re="${o.id}">Read PDF again</button>`:''}<button class="btn" data-del="${o.id}">Delete this PDF</button></div></div>`).join('')+
   (src?`<button class="btn" data-hv="${vid}" style="margin-top:16px">Remove this report</button>`:'');
  if(t)$(`x-${own}-${t}`)?.scrollIntoView({block:'center'});
}
function starred(){
  const on=V.flatMap(v=>v[3].filter(([p])=>fav.includes(v[4]+'|'+raw(p))).map(([p])=>({v,p,g:R.filter(r=>r.vid===v[4]&&r.panel===p)}))).filter(x=>x.g.length);
  head('Starred',on.length?`${on.length} panel${on.length>1?'s':''} you starred`:'Panels you want to keep handy');
  $('main').innerHTML=on.length?`<div class="bar1" style="margin:14px 0"><button class="btn p" data-exs>Export starred PDF</button></div>`+on.map(({v,p,g})=>{const k=v[4]+'|'+raw(p),off=!shown.has(k);return panelCard(v[4],p,g,{off,sub:`${day(v[0])}, ${v[1]}`,tog:t=>tog(k,off,true,t)})}).join(''):'<div class="empty"><h2 style="font-size:20px">Nothing starred yet</h2><p class="s" style="margin-top:6px">Tap the star beside a panel to keep it here.</p></div>';
}
const pos={};let cur='';
function route(keep){
  const h=location.hash.slice(1)||'reports',m=h.match(/^r-(\d{4}-\d\d-\d\d|u\w+)(?:-(\w+))?$/);
  const y=keep===true?scrollY:pos[h]||0;cur=h;scrollTo(0,0);
  if(m){const o=all.find(o=>o.id===m[1]),x=o?o.test?'test':'mine':'';if(x&&x!==now())use(x)}
  if(m&&V.some(v=>v[4]===gid[m[1]]))report(m[1],keep===true?'':m[2]);
  else if(h==='starred')starred();else if(h==='hospitals')hospitals();else results();
  if(opened[h])open(opened[h]);
  if(!(m&&m[2])||keep===true)scrollTo(0,y);
  const on=/^(starred|hospitals)$/.test(h)?h:'reports';
  for(const a of $('nav').children)a.toggleAttribute('aria-current',a.hash==='#'+on);
  snap();
}
let tm;const toast=(txt,undo)=>{const e=$('toast');e.textContent=txt;if(undo){const b=document.createElement('button');b.textContent='Undo';b.onclick=()=>{undo();e.textContent=''};e.append(b)}clearTimeout(tm);tm=setTimeout(()=>e.textContent='',5000)};
const setFav=l=>{fav=l;try{localStorage.setItem('labs-fav',JSON.stringify(l))}catch(e){}
  for(const b of document.querySelectorAll('[data-h]'))b.setAttribute('aria-pressed',l.includes(b.dataset.h));
  if(cur==='starred')route(true)};
addEventListener('scroll',()=>{if((location.hash.slice(1)||'reports')===cur)pos[cur]=scrollY},{passive:true});
document.addEventListener('click',e=>{
  const mo=$('more');if(mo&&mo.open&&!e.target.closest('summary'))mo.open=false;const b=e.target.closest('button');if(!b)return;const d=b.dataset;
  if(d.h){const was=fav,on=was.includes(d.h);setFav(on?was.filter(k=>k!==d.h):[...was,d.h]);toast(on?'Star removed':'Starred',()=>setFav(was))}
  if(d.o){if(b.getAttribute('aria-expanded')==='true'){shut();delete opened[cur]}else{const y0=b.getBoundingClientRect().top;open(d.o);scrollBy(0,b.getBoundingClientRect().top-y0)}snap()}
  if(d.f){S.f=d.f;results();snap()}
  if('up' in d){$('pf').value='';$('pf').click()}
  if(d.mode){use(d.mode);delete opened[cur];route()}
  if(d.pdf)view(d.pdf,d.pk,d.fi);
  if(d.go){if(keys[d.go])refresh(d.go);else connect(d.go).catch(e=>toast(e.message))}
  if('all' in d){if(b.dataset.sure)wipe();else{b.dataset.sure=1;b.textContent='Tap again to delete everything here'}}
  if(d.off){if(b.dataset.sure)disconnect(d.off);else{b.dataset.sure=1;b.textContent=all.some(o=>o.src===d.off)?'Tap again to remove its results':'Tap again to remove'}}
  if(d.rv){const x=R.find(z=>z.k===d.rv),n=hist(x.t).length;$('rv').innerHTML=$('rv').innerHTML?'':`<div class="note"><b>Remove what?</b><div class="ac" style="margin-top:10px"><button class="btn" data-hr="${x.k}">Only this result</button>${n>1?`<button class="btn" data-ht="${x.t}">All ${n} ${x.name} results, and future ones</button>`:`<button class="btn" data-ht="${x.t}">${x.name}, now and in future</button>`}</div></div>`}
  if(d.pr){const at=b.closest('.pn'),was=at.nextElementSibling;document.querySelectorAll('.pq').forEach(z=>z.remove());if(!(was&&was.classList.contains('pq'))){
    const v=V.find(z=>d.pr.startsWith(z[4]+'|')),p=esc(d.pr.slice(v[4].length+1));
    at.insertAdjacentHTML('afterend',`<div class="note pq"><b>Remove ${pretty(p)}?</b><div class="ac" style="margin-top:10px"><button class="btn" data-hp="${esc(d.pr)}">Only from ${day(v[0])}</button><button class="btn" data-hq="${esc(d.pr)}">Every one, now and in future</button></div></div>`)}}
  if(d.hp||d.hq){const was=gone,k=d.hp||d.hq,v=V.find(z=>k.startsWith(z[4]+'|')),p=k.slice(v[4].length+1);
    setGone([...was,d.hp?{w:'p',k,n:esc(pretty(p)),s:`Panel, ${day(v[0])}, ${v[1]}`}:{w:'pt',k:p.toLowerCase(),n:esc(pretty(p)),s:'Every panel with this name, now and in future'}]);
    if(!V.some(z=>z[4]===v[4])&&/^#r-/.test(location.hash))location.hash='reports';toast('Removed',()=>setGone(was))}
  if(d.hr||d.ht||d.hv){const was=gone,x=d.hr?R.find(z=>z.k===d.hr):d.ht?hist(d.ht)[0]:null,v=d.hv&&V.find(z=>z[4]===d.hv);
    setGone([...was,d.hr?{w:'r',k:d.hr,n:x.name,s:`${day(x.d)}, ${x.hosp}`}:d.ht?{w:'t',k:d.ht,n:x.name,s:'Every result, now and in future'}:{w:'v',k:d.hv,ks:grp[d.hv].map(o=>o.id),n:'Report from '+day(v[0]),s:v[1]}]);
    {const q=location.hash.match(/^#r-(u\w+)/);if(q&&!V.some(z=>z[4]===gid[q[1]]))location.hash='reports'}toast('Removed',()=>setGone(was))}
  if('cl' in d){const st=d.cl.includes('|')?shown:closed;st.has(d.cl)?st.delete(d.cl):st.add(d.cl);keepClosed();const y=b.getBoundingClientRect().top;if(cur==='starred')starred();else list();if(document.querySelector('[data-ca]'))document.querySelector('[data-ca]').textContent=shown.size?'Collapse all':'Expand all';const z=[...document.querySelectorAll('[data-cl]')].find(q=>q.dataset.cl===d.cl);if(z){scrollBy(0,z.getBoundingClientRect().top-y);z.focus({preventScroll:true})}}
  if('ca' in d){if(shown.size)shown.clear();else{closed.clear();for(const v of V)for(const [p] of v[3])shown.add(v[4]+'|'+raw(p))}keepClosed();results()}
  if('ed' in d){edit=!edit;results();if(edit)toast('Tap × beside a panel to remove it')}
  if('gl' in d)removed();
  if(d.gb){setGone(gone.filter((g,i)=>i!=d.gb));removed()}
  if('ga' in d){setGone([]);$('add').close();toast('Everything is back')}
  if('csv' in d)csv();
  if('ex' in d)exportPdf();
  if('exs' in d)exportPdf(true);
  if('sh' in d)sharePdf();
  if('find' in d)find();
  if(d.ah){const x=dir[d.ah],o={id:hid(x),n:x[0],u:x[1],a:x[2],t:x[3]};addH(o);mineH.push(o);saveH();$('add').close();msg=`${o.n} added. Tap Connect to sign in.`;route(true)}
  if(d.who){const p=pend;pend=null;if(d.who==='yes'&&p)keep(p.h,p.list,p.note);else{msg='Nothing was added.';route()}}
  if('x' in d){$('dlg').close();made=null;$('sh').hidden=true}
  if(d.z){zoom=Math.max(1,Math.min(4,zoom+.5*d.z));fit()}
  if('ax' in d){draft=null;$('add').close()}
  if('dv' in d)show(draft.name,draft.data);
  if(d.re){const o=docs.find(z=>z.id===d.re);take({size:0,name:o.name},o)}
  if('rm' in d)b.closest('.val').remove();
  if('av' in d){$('vals').insertAdjacentHTML('beforeend',valRow({}));$('vals').lastElementChild.querySelector('input').focus()}
  if('sv' in d)save();
  if(d.del){if(b.dataset.sure)remove(d.del);else{b.dataset.sure=1;b.textContent='Tap again to delete it and its results'}}
});
document.addEventListener('input',e=>{const i=e.target.id;if(i==='hs'&&dir)look();const vr=e.target.closest('.val');if(vr){const raw=JSON.parse(vr.dataset.raw),g=n=>vr.querySelector(`[data-n=${n}]`).value.trim(),lo=g('lo'),v=g('v'),ln=!isNum(lo);vr.querySelector('summary').innerHTML=sumv({name:g('name'),v,unit:g('unit'),lo:ln?'':lo,hi:g('hi'),norm:ln?lo:'',flag:v===raw.v&&lo===(raw.norm||raw.lo)&&g('hi')===raw.hi?raw.flag:''})+'<em>Edit</em>'}if(i==='q'){S.q=e.target.value;list()}if(i==='ca'||i==='cb'){S[i[1]]=e.target.value;compare()}snap()});
$('pf').addEventListener('change',e=>{const f=e.target.files[0];if(f)take(f)});
// ---- files stay in this browser
let zoom=1,draft=null,db=null,run=0;
const idb=()=>new Promise((y,n)=>{const q=indexedDB.open('my-labs',2);q.onupgradeneeded=()=>{for(const n of ['docs','keys'])if(!q.result.objectStoreNames.contains(n))q.result.createObjectStore(n,{keyPath:'id'})};q.onsuccess=()=>y(q.result);q.onerror=()=>n(q.error)});
const tx=(m,f,st='docs')=>new Promise((y,n)=>{const t=db.transaction(st,m),q=f(t.objectStore(st));t.oncomplete=()=>y(q.result);t.onerror=t.onabort=()=>n(t.error)});
const pdfjs=async()=>{if(!window.pdfjsLib)throw Error('load');pdfjsLib.GlobalWorkerOptions.workerSrc='pdf.worker.min.js';return pdfjsLib};
const openPdf=async data=>(await pdfjs()).getDocument({data:data.slice(0),isEvalSupported:false}).promise;
const why=e=>e?.name==='PasswordException'?'This PDF has a password. Save a copy without one, then add that.':e?.message==='load'?'The PDF reader did not load. Check your connection and try again.':'This file could not be opened as a PDF.';
// ---- viewer
const fit=()=>{for(const p of $('pages').children)p.style.width=zoom*100+'%'};
const stage=n=>{zoom=1;run++;$('dn').textContent=n;$('pages').innerHTML='';if(!$('dlg').open)$('dlg').showModal();return run};
async function show(name,data,at){
  const me=stage(name),box=$('pages');box.innerHTML='<div class="pg">Opening PDF…</div>';
  try{
    const pdf=await openPdf(data);if(me!==run)return;box.innerHTML='';
    const io=new IntersectionObserver(es=>{for(const x of es)if(x.isIntersecting){io.unobserve(x.target);draw(x.target)}},{root:box,rootMargin:'600px'});
    const draw=async el=>{const pg=await pdf.getPage(+el.dataset.p),w=pg.getViewport({scale:1}).width,vp=pg.getViewport({scale:Math.min(1600,box.clientWidth*2.5)/w}),c=document.createElement('canvas');c.width=vp.width;c.height=vp.height;await pg.render({canvasContext:c.getContext('2d'),viewport:vp}).promise;el.prepend(c);el.style.aspectRatio=''};
    for(let i=1;i<=pdf.numPages;i++){const pg=await pdf.getPage(i),v=pg.getViewport({scale:1}),el=document.createElement('div');if(me!==run)return;el.dataset.p=i;el.style.aspectRatio=v.width+'/'+v.height;el.setAttribute('role','img');el.setAttribute('aria-label',`Page ${i} of ${pdf.numPages}`);if(at&&at.p===i){const m=document.createElement('i');m.className='mk';m.style.top=(at.y*100-2)+'%';el.append(m)}box.append(el);io.observe(el)}
    if(at)box.querySelector('.mk')?.scrollIntoView({block:'center'});
  }catch(e){if(me===run)box.innerHTML=`<div class="pg">${why(e)}</div>`}
}
function view(vid,k,fi){
  const fs=pdfs(vid),r=k&&R.find(z=>z.k===k),f=fi!=null?fs[fi]:r?fs.find(z=>z.doc===r.doc)||(fs.length===1&&fs[0]):fs.length===1&&fs[0];
  if(f)return show(f.name,f.data,r&&f.doc===r.doc?r.at:null);
  $('an').textContent='Choose a PDF';document.querySelector('[data-ax]').textContent='Done';
  $('form').innerHTML='<div class="w">'+fs.map((z,i)=>`<button class="pk" data-pdf="${vid}" data-fi="${i}"><b>${esc(z.name)}</b></button>`).join('')+'</div>';if(!$('add').open)$('add').showModal();
}
// ---- reading values out of a PDF; everything is a suggestion until saved
const inp=(l,n,v='',x='')=>`<label>${l}<input data-n="${n}" value="${esc(v)}" ${x}></label>`;
const sumv=x=>{const rg=x.norm||(x.lo&&x.hi?x.lo+'–'+x.hi:x.hi?'up to '+x.hi:x.lo?x.lo+' or more':'');return`<b>${esc(x.name||'New value')}</b><span>${esc(x.v||'')} ${esc(x.unit||'')}${x.flag?` <span class="b">${esc(x.flag)}</span>`:''}</span><small>${rg?'Normal '+esc(rg):'No normal range'}</small>`};
const valRow=x=>`<div class="val" data-raw="${esc(JSON.stringify(x))}"><details ${x.name?'':'open'}><summary>${sumv(x)}<em>Edit</em></summary>${inp('Test','name',x.name)}<div>${inp('Value','v',x.v)}${inp('Unit','unit',x.unit)}${inp(x.norm?'Normal':'Low','lo',x.norm||x.lo)}${inp('High','hi',x.hi,'inputmode="decimal"')}</div></details><button data-rm aria-label="Remove ${esc(x.name||'value')}">×</button></div>`;
async function take(f,old){
  if(f.size>5e7)return toast('That file is over 50 MB. Try a smaller one.');
  toast('Reading PDF…');const data=old?old.data:await f.arrayBuffer();let x;
  try{x=await labReader.read(await openPdf(data))}catch(e){return toast(why(e))}
  $('toast').textContent='';$('an').textContent='Add a PDF';document.querySelector('[data-ax]').textContent='Cancel';draft={name:f.name,data,...(old?{id:old.id}:{})};
  $('form').innerHTML=`<div class="w"><p class="note"><b>${esc(f.name)}</b><br>This file stays in this browser on this device. It is not uploaded anywhere.</p><button class="btn" data-dv>View PDF</button>
   <div class="two" style="margin-top:14px"><label for="fd">Date collected<input type="date" id="fd" value="${old?.d||x.d}"></label><label for="fh">Hospital or lab<input id="fh" autocomplete="off" value="${esc(old?.hosp||x.lab)}"></label></div>
   <h2 style="font-size:22px;margin-top:26px">${x.vals.length?`${x.vals.length} value${x.vals.length>1?'s':''} found`:'No values found'}</h2><p class="s" style="margin-bottom:12px">${x.vals.length?'Check these against the PDF. Tap one to fix it, or × to leave it out. Nothing is saved yet.':x.words<40?'This looks like a scan, so its text cannot be read here. You can type values in, or save just the PDF.':'You can type values in, or save just the PDF.'}</p>
   <div id="vals">${x.vals.map(valRow).join('')}</div><button class="btn" data-av>Add a value</button><p class="err" id="fe" aria-live="polite"></p><button class="btn p" data-sv>Save to Results</button></div>`;
  $('add').showModal();$('form').scrollTop=0;
}
async function save(){
  const d=$('fd').value,hosp=$('fh').value.trim(),bad=t=>$('fe').textContent=t;
  if(!d)return bad('Add the date collected.');if(!hosp)return bad('Add the hospital or lab.');
  const vals=[];
  for(const el of $('vals').children){const raw=JSON.parse(el.dataset.raw),g=n=>el.querySelector(`[data-n=${n}]`).value.trim(),x={name:g('name'),v:g('v'),unit:g('unit'),lo:g('lo'),hi:g('hi'),norm:'',at:raw.at,panel:raw.panel||''};
    if(!x.name&&!x.v)continue;if(!x.name||!x.v)return bad('Each value needs a test name and a result.');
    if(!isNum(x.v)){x.norm=isNum(x.lo)?'':x.lo;}
    x.flag=['v','lo','hi'].every(n=>x[n]===(n==='lo'?raw.norm||raw.lo:raw[n]))?raw.flag:'';vals.push(x)}
  const o={id:'u'+Date.now().toString(36),d,hosp,vals,...draft};
  let kept=true;try{db??=await idb();await tx('readwrite',s=>s.put(o))}catch(e){kept=false}
  all=all.filter(z=>z.id!==o.id);all.push(o);draft=null;S.f='all';S.q='';use('mine');$('add').close();
  if(location.hash==='#reports'||!location.hash)route();else location.hash='reports';
  toast(kept?'Saved.':'Added, but this browser will not keep it after you close the page.');
}
async function remove(id){
  try{if(db)await tx('readwrite',s=>s.delete(id))}catch(e){return toast('Could not delete it. Try again.')}
  gone=gone.filter(g=>g.w==='t'||g.w==='pt'||g.k!==id&&!g.k.startsWith(id+'-')&&!g.k.startsWith(id+'|'));try{localStorage.setItem('hidden',JSON.stringify(gone))}catch(e){}all=all.filter(o=>o.id!==id);{const sib=(grp[gid[id]]||[]).find(o=>o.id!==id);fav=sib?fav.map(k=>k.startsWith(id+'|')?sib.id+k.slice(id.length):k):fav.filter(k=>!k.startsWith(id+'|'))}setFav(fav);use(sets()[0]);location.hash='reports';toast('PDF and its results deleted');
}
$('dlg').addEventListener('close',()=>{run++;made=null;$('sh').hidden=true;$('pages').innerHTML=''});
addEventListener('hashchange',route);addEventListener('resize',chart);
// ---- connecting: sign-in happens on the hospital's page; the access token is held in memory only and never saved
let msg='',pend=null,busy='';
const home=location.origin+location.pathname.replace(/index\.html$/,'');
const b64=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const rnd=()=>b64(crypto.getRandomValues(new Uint8Array(32)));
const oauth=u=>u.replace(/\/api\/FHIR\/R4$/,'')+'/oauth2/';
async function ends(h){ // sign-in addresses must stay on the hospital's own server
  if(h.t)return{a:h.a,t:h.t};
  const o=new URL(h.u).origin,d={a:oauth(h.u)+'authorize',t:oauth(h.u)+'token'};
  try{const c=await (await fetch(h.u+'/.well-known/smart-configuration',{headers:{Accept:'application/json'}})).json(),ok=x=>{try{return new URL(x).origin===o}catch(e){return false}};
    return{a:ok(c.authorization_endpoint)?c.authorization_endpoint:d.a,t:ok(c.token_endpoint)?c.token_endpoint:d.t}}catch(e){return d}
}
async function connect(id){
  const h=H[id],cid=h.test?TEST_ID:LIVE_ID;if(!cid)return;
  busy=id;route();const e=await ends(h),v=rnd(),state=rnd();
  sessionStorage.setItem('auth',JSON.stringify({id,v,state,t:e.t}));
  const c=b64(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(v)));
  location.assign(e.a+'?'+new URLSearchParams({response_type:'code',client_id:cid,redirect_uri:home,scope:'launch/patient patient/Patient.read patient/Observation.read patient/DiagnosticReport.read patient/DocumentReference.read patient/Binary.read offline_access',state,aud:h.u,code_challenge:c,code_challenge_method:'S256'}));
}
async function back(){
  const q=new URLSearchParams(location.search);if(!q.has('state')&&!q.has('error')&&!q.has('code'))return;
  let a=null;try{a=JSON.parse(sessionStorage.getItem('auth'));sessionStorage.removeItem('auth')}catch(e){}
  history.replaceState(null,'',home+'#hospitals');
  if(q.has('error')){msg=q.get('error')==='access_denied'?'You did not approve access, so nothing was added.':`Sign-in did not finish. The hospital said: ${(q.get('error_description')||q.get('error')).slice(0,200)}`;return}
  if(!a||a.state!==q.get('state')||!H[a.id]){msg='That sign-in could not be matched to this browser. Please connect again.';return}
  const h=H[a.id];busy=a.id;route();
  try{
    let r;try{r=await fetch(a.t,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({grant_type:'authorization_code',code:q.get('code')||'',redirect_uri:home,client_id:h.test?TEST_ID:LIVE_ID,code_verifier:a.v})})}catch(e){throw Error('The hospital signed you in but did not let this browser finish connecting (step: token).')}
    if(!r.ok)throw Error(`The hospital refused the last sign-in step (token, ${r.status}).`);
    const k=await r.json();if(!k.patient)throw Error('The hospital did not say which patient record to open.');
    await sync(a.id,k.access_token,k.patient);
    if(!pend){
      if(/DynamicClient\.register|offline_access/i.test(k.scope||''))msg+=await stay(a.id,k.access_token,k.patient,a.t)?' You will stay connected on this device.':' It could not stay connected, so the next refresh will ask you to sign in.';
      else if(!h.test)msg+=' To stay connected, choose an access period longer than 1 hour when you sign in.';
    }
  }catch(e){msg=e.message}
  busy='';
}
// ---- staying connected: this browser makes a private key that cannot be exported, and the hospital accepts only that key
let keys={};
async function stay(id,token,pid,t){
  const h=H[id];
  try{
    const kp=await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},false,['sign','verify']),j=await crypto.subtle.exportKey('jwk',kp.publicKey),kid=rnd();
    const r=await fetch(t.replace(/token$/,'register'),{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify({software_id:h.test?TEST_ID:LIVE_ID,jwks:{keys:[{kty:j.kty,e:j.e,n:j.n,kid}]}})});
    if(!r.ok)return false;
    const c=await r.json();if(!c.client_id)return false;
    const k={id,cid:c.client_id,kid,key:kp.privateKey,t,pid};db??=await idb();await tx('readwrite',s=>s.put(k),'keys');keys[id]=k;return true;
  }catch(e){return false}
}
const forget=async id=>{delete keys[id];db??=await idb();await tx('readwrite',s=>s.delete(id),'keys')};
async function pass2(k){ // trades a signed note from this browser for a short-lived access token
  const enc=o=>b64(new TextEncoder().encode(JSON.stringify(o))),n=Math.floor(Date.now()/1000);
  const m=enc({alg:'RS256',typ:'JWT',kid:k.kid})+'.'+enc({iss:k.cid,sub:k.cid,aud:k.t,jti:rnd(),iat:n,nbf:n,exp:n+240});
  const sig=b64(await crypto.subtle.sign('RSASSA-PKCS1-v1_5',k.key,new TextEncoder().encode(m)));
  let r;try{r=await fetch(k.t,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({grant_type:'urn:ietf:params:oauth:grant-type:jwt-bearer',assertion:m+'.'+sig,client_id:k.cid})})}catch(e){throw Error('Could not reach the hospital. Your saved results are still here.')}
  if(r.status===400||r.status===401){await forget(k.id);throw Error(`Your access to ${H[k.id].n} has ended. Tap Sign in to refresh. Your saved results are still here.`)}
  if(!r.ok)throw Error(`The hospital could not refresh right now (${r.status}). Try again later.`);
  return r.json();
}
async function refresh(id,quiet){
  const k=keys[id];if(!k||busy)return;busy=id;if(!quiet)route();
  try{const t=await pass2(k);await sync(id,t.access_token,t.patient||k.pid,quiet)}catch(e){msg=e.message}
  busy='';if(!quiet||cur==='hospitals')route(true);
}
async function sync(id,token,pid,quiet){
  const h=H[id],note=[],said=new Set,O=new URL(h.u).origin,hd={Authorization:'Bearer '+token,Accept:'application/fhir+json'};
  const get=async(u,x)=>{const url=new URL(u,h.u+'/');if(url.origin!==O)throw Error('The hospital pointed to an unexpected address.');let r;try{r=await fetch(url,{headers:{...hd,...x}})}catch(e){throw Error('The hospital did not let this browser read results (step: records).')}if(!r.ok)throw Error(`The hospital could not send this part (${r.status}).`);return r};
  const list=async(type,q)=>{const out=[];let u=`${h.u}/${type}?${new URLSearchParams({patient:pid,...q})}`,n=0;while(u){if(++n>300)throw Error('Too many pages of results.');const b=await (await get(u)).json();for(const e of b.entry||[])if(e.resource?.resourceType===type)out.push(e.resource);else if(e.resource?.resourceType==='OperationOutcome')for(const i of e.resource.issue||[]){const t=i.details?.text||i.diagnostics;if(t)said.add(t.slice(0,160))}u=b.link?.find(l=>l.relation==='next')?.url}return out};
  const soft=async(w,f,d)=>{try{return await f()}catch(e){note.push(w);return d}};
  const pt=await (await get(`${h.u}/Patient/${encodeURIComponent(pid)}`)).json();
  const obs=await list('Observation',{category:'laboratory',_count:200}); // must fully succeed, so nothing saved is replaced by a partial copy
  const reps=await soft('report groupings',()=>list('DiagnosticReport',{}),[]);
  const files=await soft('attached files',()=>list('DocumentReference',{}),[]);
  // results named in a report but missing from the search are read one by one
  const have=new Set(obs.map(o=>o.id)),miss=[...new Set(reps.flatMap(r=>(r.result||[]).map(x=>ref(x))).filter(x=>/^Observation\/./.test(x)&&!have.has(x.slice(12))))].slice(0,400);
  for(let i=0;i<miss.length;i+=4)await Promise.all(miss.slice(i,i+4).map(async x=>{try{const o=await (await get(`${h.u}/Observation/${encodeURIComponent(x.slice(12))}`)).json();if(o.resourceType==='Observation')obs.push(o)}catch(e){}}));
  const out=convert(id,h,obs,reps,note);
  await attach(id,h,out,reps,files,get,note);
  const n=pt.name?.find(x=>x.use==='official')||pt.name?.[0]||{},who={f:(n.family||'').toLowerCase(),b:pt.birthDate||''},key='who-'+(h.test?'test':'mine');
  const had=all.some(o=>o.src===id&&o.vals.length);
  if(!out.length||had&&!out.some(o=>o.vals.length)){
    const nm=h.test?` for ${[...(n.given||[]),n.family].filter(Boolean).join(' ')||'this patient'}`:'';
    msg=`${h.n} connected, but sent no lab results${nm}. Received: ${obs.length} lab values, ${reps.length} reports, ${files.length} files.`+(note.length?` Could not get: ${note.join(', ')}.`:'')+(said.size?` The hospital said: ${[...said].slice(0,3).join(' ')}`:'')+(had?' Your saved results were kept.':'');return;
  }
  let old=null;try{old=JSON.parse(localStorage.getItem(key))}catch(e){}
  const p={h:id,list:out,note};
  if(!h.test&&old&&(old.f!==who.f||old.b!==who.b)){pend=p;return}
  try{localStorage.setItem(key,JSON.stringify(old&&!h.test?old:who))}catch(e){}
  await keep(id,out,note,quiet);
}
const ymd=s=>{if(!s)return'';if(s.length<=10)return s.length===10?s:'';const d=new Date(s);return isNaN(d)?'':`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,0)}-${String(d.getDate()).padStart(2,0)}`};
const ref=r=>(r?.reference||'').split('/').slice(-2).join('/');
const txt=c=>c?.text||c?.coding?.find(x=>x.display)?.display||'';
const when=o=>o.effectiveDateTime||o.effectivePeriod?.start||o.issued;
// labs only: leave out scans and heart studies that arrive alongside them
const cats=x=>(x.category||[]).flatMap(c=>[c.text,...(c.coding||[]).flatMap(k=>[k.code,k.display])]).filter(Boolean).join(' | ');
const isLab=t=>/\blab(oratory)?\b|patholog|microbio/i.test(t),isScan=t=>/imaging|radiolog|cardio|echo|\b(RAD|CUS|CT|MR|NMR|RUS|VUS|XRC|EC|CG)\b/i.test(t);
function convert(id,h,obs,reps,note){
  const panel={},by={},scan=new Set;let skipped=0,left=0;
  for(const r of reps){const c=cats(r),nm=txt(r.code);if(isScan(c)&&!isLab(c)||/\b(echo\w*|x-?ray|xr|ct|mri|ultrasound|mammogra\w*|ecg|ekg)\b/i.test(nm)&&!/antibod|toxi|titer/i.test(nm))for(const x of r.result||[])scan.add(ref(x))}
  for(const r of reps)for(const x of r.result||[])panel[ref(x)]??=txt(r.code);
  for(const o of [...obs].sort((a,b)=>String(when(a)).localeCompare(String(when(b))))){
    if(/^(entered-in-error|cancelled)$/.test(o.status))continue;
    const oc=cats(o);if(scan.has('Observation/'+o.id)||isScan(oc)&&!isLab(oc)||oc&&!isLab(oc)&&!scan.size&&/vital|social|survey/i.test(oc)){left++;continue}
    const parts=o.component?.length&&!('valueQuantity' in o)&&!o.valueString?o.component.map(c=>({...c,p:txt(o.code)})):[o];
    for(const c of parts){
      const d=ymd(when(o)),q=c.valueQuantity,name=txt(c.code)||'Unnamed test';if(!d){skipped++;continue}
      const v=q&&q.value!=null?(q.comparator||'')+q.value:c.valueString??(c.valueCodeableConcept?txt(c.valueCodeableConcept):c.valueInteger??c.valueBoolean??(c.valueRatio?`${c.valueRatio.numerator?.value}:${c.valueRatio.denominator?.value}`:''));
      const note1=(o.note||[]).map(n=>n.text).filter(Boolean).join(' ');if((v===''||v==null)&&!note1&&o.hasMember?.length)continue;
      const rr=c.referenceRange||[],usable=x=>x.low?.value!=null||x.high?.value!=null||x.text,g=rr.find(x=>usable(x)&&(!x.type||/normal/i.test(txt(x.type)+(x.type.coding?.[0]?.code||''))))||rr.find(x=>usable(x)&&!/therap|treat|critical|absolute/i.test(txt(x.type)+(x.type?.coding?.[0]?.code||'')))||{},nr=note1.match(/(?:reference|normal|ref\.?)\s*(?:range|interval|value)s?\s*:?\s*([^\n;]{1,60})/i)?.[1]?.trim()||'',sv=c.valueString?labReader.single(c.valueString):null,lo=g.low?.value??'',hi=g.high?.value??'';
      const ic=c.interpretation?.flatMap(i=>i.coding||[]).map(x=>x.code)||[],has=(...l)=>ic.some(x=>l.includes(x)),crit=has('HH','LL','AA','HU','LU');
      const x={name,v:String(v===''||v==null?(note1?'See report note':'No value given'):sv&&sv.unit?sv.v:v).trim(),unit:q?.unit||q?.code||(sv?.unit||''),lo:String(lo),hi:String(hi),norm:lo===''&&hi===''?g.text||(labReader.span(nr.replace(/\.$/,''))?nr.replace(/\.$/,''):''):'',code:c.code?.coding?.find(k=>/loinc\.org/.test(k.system))?.code||'',crit,ok:has('N'),
        flag:has('HH','HU')?'↑ Critical high':has('LL','LU')?'↓ Critical low':has('AA')?'Critical':has('H')?'↑ High':has('L')?'↓ Low':has('A')?'Abnormal':'',panel:c.p||panel['Observation/'+o.id]||'Other results',rid:o.id};
      // a repeat of the same test on one day gets its own entry, so no value is dropped
      const L=by[d]??=[];let e=L.find(e=>!e.t.has(tid(x)));if(!e)L.push(e={t:new Set,o:{id:'u'+id+d.replace(/-/g,'')+(L.length?'x'+L.length:''),d,hosp:h.n,src:id,test:!!h.test,vals:[]}});
      e.t.add(tid(x));e.o.vals.push(x);
    }
  }
  note.left=left;if(skipped)note.push(`${skipped} results with no date`);
  return Object.values(by).flat().map(e=>e.o);
}
async function attach(id,h,out,reps,files,get,note){
  const jobs=[];
  for(const f of files){if(f.status==='entered-in-error')continue;const ids=(f.context?.related||[]).map(ref);
    for(const c of f.content||[])if(/pdf/i.test(c.attachment?.contentType||''))jobs.push({a:c.attachment,name:txt(f.type)||'Lab document',d:ymd(f.context?.period?.start||f.date),ids})}
  for(const r of reps)for(const a of r.presentedForm||[])if(/pdf/i.test(a.contentType||''))jobs.push({a,name:txt(r.code)||'Lab report',d:ymd(when(r)),ids:(r.result||[]).map(ref)});
  let bad=0;const seen=new Set;
  const one=async j=>{
    if(j.a.url){if(seen.has(j.a.url))return;seen.add(j.a.url)}
    try{let data;
      if(j.a.data)data=bytes(j.a.data);else{const r=await get(j.a.url,{Accept:'application/pdf'});data=/json/.test(r.headers.get('content-type')||'')?bytes((await r.json()).data):await r.arrayBuffer()}
      if(!new TextDecoder('latin1').decode(data.slice(0,1024)).includes('%PDF'))throw 0;
      let o=out.find(o=>o.vals.some(v=>j.ids.includes('Observation/'+v.rid)))||out.find(o=>o.d===j.d);
      if(!o){if(!j.d)throw 0;out.push(o={id:'u'+id+j.d.replace(/-/g,'')+'p',d:j.d,hosp:h.n,src:id,test:!!h.test,vals:[]})}
      if(!o.data){o.name=j.name;o.data=data}else(o.more??=[]).push({name:j.name,data});
    }catch(e){bad++}};
  for(let i=0;i<jobs.length;i+=4)await Promise.all(jobs.slice(i,i+4).map(one));
  if(bad)note.push(`${bad} attached PDF${bad>1?'s':''}`);
}
const bytes=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0)).buffer;
async function keep(id,list,note,quiet){
  let ok=true;try{db??=await idb();await tx('readwrite',s=>{for(const o of all)if(o.src===id)s.delete(o.id);let q;for(const o of list)q=s.put(o);return q||s.count()})}catch(e){ok=false}
  all=[...all.filter(o=>o.src!==id),...list];use(quiet?now():H[id].test?'test':'mine');
  try{localStorage.setItem('seen-'+id,new Date().toISOString())}catch(e){}
  const n=list.reduce((a,o)=>a+o.vals.length,0);
  msg=(n||list.length?`${H[id].n}: ${n} results from ${list.length} report${list.length===1?'':'s'}.`:`${H[id].n} sent no lab results.`)+(note.length?` Could not get: ${note.join(', ')}.`:'')+(note.left?` Left out ${note.left} scan or heart study result${note.left>1?'s':''}, since this site is for labs.`:'')+(ok?'':' This browser will not keep them after you close the page.');busy='';route(!!quiet);
}
async function disconnect(id){
  try{await forget(id);db??=await idb();await tx('readwrite',s=>{let q=s.count();for(const o of all)if(o.src===id)q=s.delete(o.id);return q})}catch(e){return toast('Could not remove them. Try again.')}
  const out=all.filter(o=>o.src===id).map(o=>o.id);all=all.filter(o=>o.src!==id);
  try{localStorage.removeItem('seen-'+id);if(!all.some(o=>o.src&&!!o.test===!!H[id].test))localStorage.removeItem('who-'+(H[id].test?'test':'mine'))}catch(e){}
  setFav(fav.map(k=>{const g=out.find(g=>k.startsWith(g+'|'));if(!g)return k;const o=(grp[gid[g]]||[]).find(o=>o.src!==id);return o&&o.id+k.slice(g.length)}).filter(Boolean));use(sets()[0]);msg=`${H[id].n} removed from this browser.`;if(H[id].own){delete H[id];mineH=mineH.filter(x=>x.id!==id);saveH()}route();
}
async function wipe(){
  try{db??=await idb();await tx('readwrite',s=>s.clear());await tx('readwrite',s=>s.clear(),'keys');keys={}}catch(e){return toast('Could not delete everything. Try again.')}
  try{for(const k of Object.keys(localStorage))if(/^(who-|seen-|labs-fav|added$|hidden$|closed$)/.test(k))localStorage.removeItem(k)}catch(e){}
  for(const x of mineH)delete H[x.id];mineH=[];gone=[];fav=[];all=[];use('mine');msg='Everything on this device was deleted.';route();
}
let made=null,madeName='Lab results';
const lazy=u=>new Promise((y,n)=>{const e=document.createElement('script');e.src=u;e.onload=y;e.onerror=()=>{e.remove();n(Error('load'))};document.head.append(e)});
async function exportPdf(only){
  const isF=(vid,p)=>fav.includes(vid+'|'+raw(p));
  if(only&&!R.some(r=>isF(r.vid,r.panel)))return toast('Star a panel first, then export it');
  toast('Making your PDF…');
  try{if(!window.jspdf)await lazy('jspdf.min.js');if(!window.labPdf)await lazy('export.js?v=24');
    const ds=V.map(v=>({d:v[0],hosp:v[1],vid:v[4],panels:v[3].map(p=>p[0]).filter(p=>!only||isF(v[4],p))})).filter(v=>!only||v.panels.length);
    made=labPdf({only,days:ds,rows:R.filter(r=>!only||isF(r.vid,r.panel)).map(r=>({...r,star:isF(r.vid,r.panel)})),pretty,day,fx,range,test:set==='test'});madeName=only?'Starred lab results':'Lab results';
  }catch(e){return toast(e.message==='load'?'Could not load the PDF maker. Check your connection and try again.':'The PDF could not be made. ('+e.message+')')}
  $('toast').textContent='';show(madeName,made);$('sh').hidden=false;
}
async function sharePdf(){
  if(!made)return;const n=`${madeName} ${new Date().toLocaleDateString('en-CA')}.pdf`,f=new File([made],n,{type:'application/pdf'});
  if(matchMedia('(pointer:coarse)').matches&&navigator.canShare?.({files:[f]})){try{await navigator.share({files:[f]});return}catch(e){if(e.name==='AbortError')return}}
  const u=URL.createObjectURL(f),a=document.createElement('a');a.href=u;a.download=n;a.click();setTimeout(()=>URL.revokeObjectURL(u),6e4);
}
function csv(){
  const c=x=>{x=String(x??'');if(/^[=+@\t\r]|^-(?!\d)/.test(x))x="'"+x;return'"'+x.replace(/"/g,'""')+'"'};
  const rows=[['Date','Hospital','Panel','Test','Value','Unit','Low','High','Normal text','Flag']];
  for(const o of [...docs].sort((a,b)=>b.d.localeCompare(a.d)))for(const x of o.vals)if(R.some(z=>z.k===o.id+'-'+tid(x)))rows.push([o.d,o.hosp,x.panel||'',x.name,x.v,x.unit,x.lo,x.hi,x.norm,x.flag]);
  const u=URL.createObjectURL(new Blob(['\ufeff'+rows.map(l=>l.map(c).join(',')).join('\r\n')],{type:'text/csv'})),a=document.createElement('a');a.href=u;a.download='my-labs.csv';a.click();setTimeout(()=>URL.revokeObjectURL(u),6e4);
}
function removed(){
  $('an').textContent='Removed results';document.querySelector('[data-ax]').textContent='Done';if(!gone.length){if($('add').open)$('add').close();return}
  $('form').innerHTML=`<div class="w">${gone.map((g,i)=>`<div class="hl"><span>${g.n}<small>${g.s}</small></span><button class="btn" data-gb="${i}">Put back</button></div>`).join('')}${gone.length>1?'<button class="btn" data-ga style="margin-top:18px">Put everything back</button>':''}</div>`;
  if(!$('add').open)$('add').showModal();
}
let dir=null;
async function find(){
  $('an').textContent='Add a hospital';document.querySelector('[data-ax]').textContent='Cancel';$('form').innerHTML='<div class="w"><input type="search" id="hs" placeholder="Hospital or clinic name" aria-label="Hospital or clinic name" autocomplete="off"><div id="hr"><p class="s">Loading the list…</p></div></div>';$('add').showModal();
  try{dir??=await (await fetch('hospitals.json?v=16')).json()}catch(e){if($('hr'))$('hr').innerHTML='<p class="s">The list did not load. Check your connection and try again.</p>';return}
  look();
}
function look(){
  if(!$('hr'))return;const w=$('hs').value.toLowerCase().split(/\s+/).filter(Boolean),hit=w.length?dir.map((x,i)=>[x,i]).filter(([x])=>w.every(q=>x[0].toLowerCase().includes(q))):[];
  const got=x=>Object.values(H).some(h=>h.u===x[1]&&(!h.own||h.n===x[0]));
  $('hr').innerHTML=!w.length?`<p class="s">Search ${dir.length} hospitals and clinics that use MyChart.</p>`:hit.slice(0,30).map(([x,i])=>`<button class="pk" data-ah="${i}" ${got(x)?'disabled':''}><b>${esc(x[0])}</b><small>${got(x)?'Already on your list':esc(new URL(x[1]).host)}</small></button>`).join('')+(hit.length>30?`<p class="s">${hit.length-30} more. Keep typing to narrow it down.</p>`:'')||'<p class="s">Not found. Try a shorter name or the health system\'s name. If it does not use MyChart, add its labs with Add PDF on the Results page.</p>';
}
function hospitals(){
  head('Hospitals','You sign in on the hospital\'s own page. This site never sees your password.');
  const at=id=>{let t='';try{t=localStorage.getItem('seen-'+id)}catch(e){}return t?new Date(t).toLocaleString('en-US',{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}):''};
  $('main').innerHTML=(msg?`<p class="note" aria-live="polite">${esc(msg)}</p>`:'')+
   (pend?`<div class="note"><b>This record has a different last name or birth date.</b><p>Only add it if it is yours.</p><div class="ac" style="margin-top:10px"><button class="btn p" data-who="no">Do not add</button><button class="btn" data-who="yes">It is mine, add it</button></div></div>`:'')+
   Object.entries(H).map(([id,h])=>{const n=all.filter(o=>o.src===id).reduce((a,o)=>a+o.vals.length,0),on=at(id),ready=h.test?TEST_ID:LIVE_ID;
    return `<section class="hc"><h2>${esc(h.n)}</h2><p class="s">${busy===id?'Getting results. Keep this page open.':on?`${n} results, updated ${on}.${keys[id]?' Staying connected.':''}`:!ready?'Not available until Epic approves the app':h.test?'Made-up patients for trying the site':'Not connected'}</p><div class="ac">${ready&&busy!==id?`<button class="btn p" data-go="${id}">${keys[id]?'Refresh':on?'Sign in to refresh':'Connect'}</button>`:''}${(on||keys[id]||h.own)&&busy!==id?`<button class="btn" data-off="${id}">Remove</button>`:''}</div></section>`}).join('')+
   `<section class="hc"><button class="btn p" data-find>Add a hospital</button></section>`+
   `<section class="hc"><h2>On this device</h2><p class="s">Results are saved in this browser only. Keep your device locked.</p><div class="ac">${docs.length&&mine?'<button class="btn" data-csv>Export spreadsheet</button>':''}${gone.length?`<button class="btn" data-gl>Removed results (${gone.length})</button>`:''}${all.length?'<button class="btn" data-all>Delete everything</button>':''}<a class="btn" style="display:inline-flex;align-items:center" href="terms.html">Terms and privacy</a></div></section>`;
}
(async()=>{
  try{db=await idb();all=await tx('readonly',s=>s.getAll())}catch(e){}
  try{for(const k of await tx('readonly',s=>s.getAll(),'keys'))keys[k.id]=k}catch(e){}
  if(!dev&&(all.some(o=>o.test)||keys.test)){try{await tx('readwrite',s=>{let q=s.count();for(const o of all)if(o.test)q=s.delete(o.id);return q});await forget('test');for(const k of ['seen-test','who-test'])localStorage.removeItem(k)}catch(e){}all=all.filter(o=>!o.test);delete keys.test}
  use(sets()[0]);
  // stars used to sit on single results; move each to its panel
  if(fav.some(k=>!k.includes('|')))setFav([...new Set(fav.map(k=>{if(k.includes('|'))return k;const x=R.find(z=>z.k===k);return x&&x.vid+'|'+raw(x.panel)}).filter(Boolean))]);
  await back();route();
  for(const id of Object.keys(keys)){let t=0;try{t=+new Date(localStorage.getItem('seen-'+id))}catch(e){}if(Date.now()-t>6*36e5)await refresh(id,true)}
})();
