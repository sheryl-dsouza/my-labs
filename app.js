'use strict';

const $=i=>document.getElementById(i);
// id: name, unit, normal low, normal high, decimals (or a normal text value)
const TS={ferritin:['Ferritin','ng/mL',15,150,0],vitd:['Vitamin D','ng/mL',30,100,0],b12:['Vitamin B12','pg/mL',200,900,0],hgb:['Hemoglobin','g/dL',12,16,1],crp:['C-reactive protein','mg/L',0,8,0],esr:['Sedimentation rate','mm/hr',0,20,0],glu:['Glucose','mg/dL',70,99,0],creat:['Creatinine','mg/dL',.5,1.1,1],alt:['ALT','U/L',7,40,0],ca:['Calcium','mg/dL',8.6,10.2,1],ucol:['Color, urine','','Yellow'],uclar:['Clarity, urine','','Clear'],usg:['Specific gravity, urine','',1,1.03,3],uph:['pH, urine','',5,8,1]};
// date, hospital, has PDF, panels; a result may carry its own lab's range
const VS=[
['2026-12-22','Lakeside Health',1,[['Vitamins and iron',[['ferritin',11],['vitd',34],['b12',510]]]]],
['2026-12-15','Hudson Clinic',1,[['Inflammation',[['crp',14],['esr',22]]],['Urinalysis',[['ucol','Yellow'],['uclar','Cloudy'],['usg',1.017],['uph',6]]]]],
['2026-04-30','Hudson Clinic',0,[['Metabolic panel',[['glu',91],['creat',.8],['alt',24],['ca',9.4]]],['Inflammation',[['crp',5],['esr',14]]],['Urinalysis',[['ucol','Yellow'],['uclar','Clear'],['usg',1.012],['uph',6]]]]],
['2025-03-11','Bayou Medical',1,[['Vitamins and iron',[['ferritin',22,13,150],['vitd',24],['b12',480]]],['Blood count',[['hgb',12.6]]]]],
['2023-06-08','Lakeside Health',1,[['Vitamins and iron',[['ferritin',31],['vitd',29]]],['Blood count',[['hgb',12.9]]],['Metabolic panel',[['glu',88],['creat',.7]]]]],
['2021-09-14','Bayou Medical',0,[['Vitamins and iron',[['ferritin',12,13,150],['b12',402]]],['Blood count',[['hgb',11.6]]]]],
['2020-02-19','Hudson Clinic',1,[['Iron',[['ferritin',18]]],['Blood count',[['hgb',12.2]]],['Inflammation',[['crp',3]]]]],
['2019-05-07','Bayou Medical',1,[['Vitamins and iron',[['ferritin',27,13,150],['vitd',19],['b12',365]]]]]];
// ---- hospitals. Client IDs are public identifiers, not secrets.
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
let T=TS,V=VS,R=[],all=[],docs=[],mine=false,set='mine';
// real records, Epic's made-up patients and samples are never shown together
const pick=()=>{docs=all.filter(o=>!!o.test===(set==='test'))};
const sets=()=>[all.some(o=>!o.test)&&'mine',all.some(o=>o.test)&&'test','sample'].filter(Boolean);
const use=x=>{mine=x!=='sample';set=x==='test'?'test':'mine';pick();build()};
const setName={mine:'your results',test:"Epic's made-up test patient",sample:'samples'},now=()=>mine?set:'sample';
const esc=x=>String(x).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const isNum=v=>/^-?\d+(\.\d+)?$/.test(v),nn=v=>isNum(String(v).trim())?+v:null;
// same test only when name and unit agree
const long=v=>typeof v==='string'&&v.length>60,cutv=v=>{v=String(v);return v.length>24?v.slice(0,22).trim()+'…':v};
const tid=x=>long(x.v)&&x.rid?'w'+x.rid.toLowerCase().replace(/[^a-z0-9]/g,''):x.code?'l'+(x.code+'_'+x.unit.toLowerCase()).replace(/[^a-z0-9_]+/g,''):'n'+(x.name.toLowerCase().replace(/\b(serum|plasma|total)\b/g,'')+'_'+x.unit.toLowerCase()).replace(/[^a-z0-9_]+/g,'');
const flagOf=(v,lo,hi)=>lo!=null&&v<lo?'↓ Low':hi!=null&&v>hi?'↑ High':'';
const outside=(v,lo,hi)=>flagOf(v,lo,hi)&&'Outside range';
const hist=t=>R.filter(r=>r.t===t);
function build(){
  R=[];
  if(mine){
    T={};V=[...docs].sort((a,b)=>b.d.localeCompare(a.d)||b.id.localeCompare(a.id)).map(o=>[o.d,esc(o.hosp),o.data?1:0,[...new Set(o.vals.map(x=>esc(x.panel||'Results')))].map(p=>[p]),o.id]);
    for(const [d,hosp,,,vid] of V){const seen={};
      for(const x of docs.find(o=>o.id===vid).vals){
        const t=tid(x);if(seen[t])continue;seen[t]=1;
        const num=isNum(x.v),v=num?+x.v:x.v,lo=nn(x.lo),hi=nn(x.hi);
        (T[t]??=[esc(x.name),esc(x.unit),0,0,0])[4]=Math.max(T[t]?.[4]||0,num?(x.v.split('.')[1]||'').length:0);
        R.push({k:vid+'-'+t,vid,d,hosp,panel:esc(x.panel||'Results'),t,v,num,lo:num?lo:x.norm||(x.lo&&x.hi?x.lo+'–'+x.hi:x.hi?'up to '+x.hi:x.lo?x.lo+' or more':null),hi,name:esc(x.name),unit:esc(x.unit),at:x.at,
          crit:x.crit,flag:x.flag||(x.ok?'':num?outside(v,lo,hi):'')});
      }}
  }else{
    T=TS;V=VS.map(v=>[...v,v[0]]);
    for(const [d,hosp,,ps] of V)for(const [panel,rs] of ps)for(const [t,v,lo=T[t][2],hi=T[t][3]] of rs){
      const num=typeof v==='number';
      R.push({k:d+'-'+t,vid:d,d,hosp,panel,t,v,num,lo,hi,name:T[t][0],unit:T[t][1],flag:num?flagOf(v,lo,hi):v===lo?'':'Abnormal'});
    }
  }
  for(const r of R)r.prev=hist(r.t).find(x=>x.d<r.d);
}
const day=d=>new Date(d+'T12:00').toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'});
const fx=(r,v=r.v)=>r.num?v.toFixed(T[r.t][4]):v;
const range=r=>!r.num?(r.lo?'Normal '+esc(r.lo):'No range given'):r.lo!=null&&r.hi!=null?`Normal ${fx(r,r.lo)}–${fx(r,r.hi)}`:r.hi!=null?`Normal up to ${r.hi}`:r.lo!=null?`Normal ${r.lo} or more`:'No range given';
let S={f:'all',q:'',a:'',b:'',t:''},fav=['2026-12-22-ferritin','2019-05-07-ferritin','2025-03-11-vitd'];
try{fav=JSON.parse(localStorage.getItem('labs-fav'))||fav}catch(e){}
const snap=()=>0;

const star=r=>`<button class="h" data-h="${r.k}" aria-pressed="${fav.includes(r.k)}" aria-label="Star ${r.name}, ${day(r.d)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path stroke-linejoin="round" d="M12 3l2.700 5.700 6.300.800-4.600 4.300 1.200 6.200L12 17l-5.600 3 1.200-6.200L3 9.500l6.300-.800z"/></svg></button>`;
function row(r,{title=r.name,hit=''}={}){
  const bar=r.num&&r.lo!=null&&r.hi>r.lo,pos=bar?Math.max(2,Math.min(98,25+50*(r.v-r.lo)/(r.hi-r.lo))):0;
  return `<div class="r ${r.flag?'f':''} ${r.crit?'crit':''} ${hit}" id="x-${r.k}"><button class="o" data-o="${r.k}" aria-expanded="false"><div class="n"><b>${title}<em aria-hidden="true">⌄</em></b>${r.flag?`<span class="b">${r.flag}</span>`:''}</div><div class="v${long(r.v)?' lt':String(fx(r)).length>18?' md':''}">${esc(fx(r))} <small>${r.unit}</small></div>${bar?`<div class="bar"><i style="left:${pos}%"></i></div>`:''}<div class="n s"><span>${long(r.v)&&!r.lo?'Written result':range(r)}</span><span>${long(r.v)?cur.startsWith('r-')?'':'Tap to read':r.prev?'Last time '+esc(cutv(fx(r.prev))):'First result'}</span></div></button>${star(r)}</div>`;
}
const head=(t,p,back)=>$('head').innerHTML=(back?`<a href="${back[0]}">‹ ${back[1]}</a>`:'')+`<h1>${t}</h1><p>${p}</p>`;
const count=n=>n?`<span class="b">${n} flagged</span>`:'';

const pass=r=>(S.f!=='flag'||r.flag)&&r.name.toLowerCase().includes(S.q.trim().toLowerCase());
function list(){
  let h='';
  for(const [d,hosp,pdf,ps,vid] of V){
    const rs=R.filter(r=>r.vid===vid&&pass(r)),none=!R.some(r=>r.vid===vid);if(!rs.length&&!(none&&S.f==='all'&&!S.q))continue;
    const fl=rs.filter(r=>r.flag);
    h+=`<section><div class="day"><div><h2>${day(d)}</h2><span class="s">${hosp}</span></div><span>${count(fl.length)}${pdf?`<button class="pb" data-pdf="${vid}" aria-label="View PDF, ${day(d)}">PDF</button>`:''}</span></div>${none?`<p class="s">PDF saved without separate values. <a href="#r-${vid}"><u>Open report</u></a></p>`:''}${fl.map(r=>row(r)).join('')}`;
    for(const [p] of ps){const g=rs.filter(r=>r.panel===p&&!r.flag);if(g.length)h+=`<div class="g">${p}</div>`+g.map(r=>row(r)).join('')}
    h+='</section>';
  }
  $('tl').innerHTML=h||'<p class="empty s">No results match. Try another name or choose All.</p>';
}
function results(){
  head('Results',set==='test'&&mine?"Epic's made-up test patient, not you. Tap any test to see its history.":mine?'Tap any test to see its history.':'Made-up samples. Connect a hospital to see your own.');
  $('main').innerHTML='<input type="search" id="q" placeholder="Search, such as ferritin" aria-label="Search results"><div class="chips" style="padding:4px 0 12px">'+[['all','All'],['flag','Flagged']].map(([k,l])=>`<button class="btn" data-f="${k}" aria-pressed="${S.f===k}">${l}</button>`).join('')+'<button class="btn p" data-up>Add PDF</button></div>'+(sets().length>1?`<div class="mode s"><span>Showing ${setName[now()]}</span>${sets().filter(x=>x!==now()).map(x=>`<button data-mode="${x}">Show ${setName[x]}</button>`).join('')}</div>`:'')+'<div id="tl"></div>';
  $('q').value=S.q;list();
}
const opened={};
function shut(){const x=$('hx');if(x){x.parentNode.querySelector('.o').setAttribute('aria-expanded','false');x.remove()}}
function open(k){
  const el=$('x-'+k),r=R.find(q=>q.k===k);shut();if(!el||!r)return;
  const h=hist(r.t),here=cur.startsWith('r-'+r.vid);opened[cur]=k;
  if(S.k!==k)S={...S,k,t:r.t,a:(r.prev||r).k,b:(r.prev?r:h[0]).k};
  const op=s=>h.map(q=>`<option value="${q.k}" ${q.k===s?'selected':''}>${day(q.d)}</option>`).join('');
  const x=document.createElement('div');x.className='x';x.id='hx';
  x.innerHTML=`<div class="ac">${here?'':`<a class="btn p" href="#r-${k}">Open full report</a>`}${V.find(v=>v[4]===r.vid)[2]?`<button class="btn" data-pdf="${r.vid}" data-pt="${r.t}">${r.at||!mine?'Show in PDF':'View PDF'}</button>`:''}</div>`+(long(r.v)?(here?'':`<p class="wt">${esc(r.v)}</p>`):h.length<2?'<p class="s" style="padding-top:12px">No earlier results for this test yet.</p>':
   (r.num?`<svg class="c" id="ch" role="group" aria-label="${r.name} over time"></svg><p class="s">Green band: normal range at the latest lab.</p>`:'')+
   `<div class="g" style="padding-top:16px">History</div>`+h.map(q=>`<a class="hl" href="#r-${q.k}"><span>${day(q.d)}${q===r?' (this one)':''}<small>${q.hosp}</small></span><span>${q.flag?`<span class="b">${q.flag}</span>`:''}${esc(fx(q))} ${q.unit}</span></a>`).join('')+
   `<section class="cmp"><h2>Compare two dates</h2><div class="two"><div><label for="ca">Older</label><select id="ca">${op(S.a)}</select><strong id="va"></strong></div><div><label for="cb">Newer</label><select id="cb">${op(S.b)}</select><strong id="vb"></strong></div></div><p class="diff" id="df" aria-live="polite"></p></section>`);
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
  else{const x=b.v-a.v;$('df').textContent=(x?`${x>0?'Up':'Down'} ${fx(a,Math.abs(x))} ${a.unit}`:'No change')+`, ${gap} apart`}
}
function chart(){
  const el=$('ch');if(!el||!hist(S.t).some(r=>r.num))return;
  const h=hist(S.t).filter(r=>r.num).reverse(),W=el.clientWidth,H=220,l=h.at(-1),vs=h.map(r=>r.v);
  let lo=Math.min(...vs),hi=Math.max(...vs);
  // show the nearest edge of the normal range without flattening the line
  if(l.lo!=null&&l.lo>=lo-(hi-lo||1)*2)lo=Math.min(lo,l.lo);if(l.hi!=null&&l.hi<=hi+(hi-lo||1)*2)hi=Math.max(hi,l.hi);
  const pad=(hi-lo||1)*.2;lo-=pad;hi+=pad;
  const t0=+new Date(h[0].d),t1=+new Date(l.d),X=r=>26+(W-52)*(new Date(r.d)-t0)/(t1-t0||1),Y=v=>24+(H-60)*(hi-v)/(hi-lo);
  const c=v=>Math.max(lo,Math.min(hi,v)),band=l.lo!=null||l.hi!=null,y1=Y(c(l.hi??hi)),y2=Y(c(l.lo??lo));
  el.setAttribute('viewBox',`0 0 ${W} ${H}`);
  el.innerHTML=(band?`<rect x="0" y="${y1}" width="${W}" height="${y2-y1}" fill="var(--ok)" opacity=".16"/>`:'')+`<polyline points="${h.map(r=>X(r)+','+Y(r.v)).join(' ')}" fill="none" stroke="var(--link)" stroke-width="2.500"/>`+
   h.map(r=>`<a href="#r-${r.k}" aria-label="${day(r.d)}: ${fx(r)} ${r.unit} ${r.flag}"><circle cx="${X(r)}" cy="${Y(r.v)}" r="20" fill="transparent"/><circle cx="${X(r)}" cy="${Y(r.v)}" r="7" fill="${r.flag?'var(--edge)':'var(--link)'}" stroke="var(--bg)" stroke-width="2"/><text x="${X(r)}" y="${Y(r.v)-13}" text-anchor="middle" font-size="14" font-weight="700" fill="var(--ink)">${fx(r)}</text></a>`).join('')+
   `<text x="4" y="${H-8}" font-size="13" fill="var(--soft)">${day(h[0].d)}</text><text x="${W-4}" y="${H-8}" text-anchor="end" font-size="13" fill="var(--soft)">${day(l.d)}</text>`;
}
function report(vid,t){
  const v=V.find(x=>x[4]===vid),d=v[0],rs=R.filter(r=>r.vid===vid);
  const more=mine&&docs.find(o=>o.id===vid).more||[];
  head(day(d),`${v[1]}. ${mine?set==='test'?'Test patient, not you':'Full report':'Sample data'}.`,['#reports','Results']);
  $('main').innerHTML=`<div class="pdf">${v[2]?`<span>${mine?'Original PDF':'Original PDF from the hospital'}</span><button class="btn p" data-pdf="${vid}">View PDF</button>`:'<span>No original PDF provided</span><button class="btn" data-up>Add PDF</button>'}</div>`+
   more.map((f,i)=>`<div class="pdf"><span>${esc(f.name)}</span><button class="btn" data-pdf="${vid}" data-fi="${i}">View PDF</button></div>`).join('')+
   v[3].map(([p])=>`<div class="g">${p}</div>`+rs.filter(r=>r.panel===p).map(r=>row(r,{hit:r.t===t?'hit':''})).join('')).join('')+'<p class="s" style="padding-top:16px">Tap any test to see its history.</p>'+(mine?`<button class="btn" data-del="${vid}"${docs.find(o=>o.id===vid)?.src?' hidden':''} style="margin-top:20px">Delete this report</button>`:'');
  if(t)$(`x-${vid}-${t}`)?.scrollIntoView({block:'center'});
}
function starred(){
  head('Starred','Results you starred, next to the latest value. '+(mine?'':'Sample data.'));
  const ts=Object.keys(T).filter(t=>hist(t).some(r=>fav.includes(r.k)));
  $('main').innerHTML=ts.map(t=>{const h=hist(t),n=h[0];
    return `<section><div class="day"><div><h2>${n.name}</h2><span class="s">Latest ${esc(cutv(fx(n)))} ${n.unit}, ${day(n.d)}</span></div>${n.flag?`<span class="b">${n.flag}</span>`:''}</div>${h.filter(r=>fav.includes(r.k)).map(r=>row(r,{title:day(r.d)+' · '+r.hosp})).join('')}</section>`}).join('')||'<div class="empty"><p>No starred results yet.</p><p class="s">Tap the star beside any result to keep it here.</p></div>';
}
const pos={};let cur='';
function route(keep){
  const h=location.hash.slice(1)||'reports',m=h.match(/^r-(\d{4}-\d\d-\d\d|u\w+)(?:-(\w+))?$/);
  const y=keep===true?scrollY:pos[h]||0;cur=h;scrollTo(0,0);
  if(m){const o=all.find(o=>o.id===m[1]),x=m[1][0]!=='u'?'sample':o?o.test?'test':'mine':'';if(x&&x!==now())use(x)}
  if(m&&V.some(v=>v[4]===m[1]))report(m[1],keep===true?'':m[2]);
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
  const b=e.target.closest('button');if(!b)return;const d=b.dataset;
  if(d.h){const was=fav,on=was.includes(d.h);setFav(on?was.filter(k=>k!==d.h):[...was,d.h]);toast(on?'Star removed':'Starred',()=>setFav(was))}
  if(d.o){if(b.getAttribute('aria-expanded')==='true'){shut();delete opened[cur]}else{const y0=b.getBoundingClientRect().top;open(d.o);scrollBy(0,b.getBoundingClientRect().top-y0)}snap()}
  if(d.f){S.f=d.f;results();snap()}
  if('up' in d){$('pf').value='';$('pf').click()}
  if(d.mode){use(d.mode);delete opened[cur];route()}
  if(d.pdf)view(d.pdf,d.pt,d.fi);
  if(d.go){if(keys[d.go])refresh(d.go);else connect(d.go).catch(e=>toast(e.message))}
  if('all' in d){if(b.dataset.sure)wipe();else{b.dataset.sure=1;b.textContent='Tap again to delete everything here'}}
  if(d.off){if(b.dataset.sure)disconnect(d.off);else{b.dataset.sure=1;b.textContent=all.some(o=>o.src===d.off)?'Tap again to remove its results':'Tap again to remove'}}
  if('csv' in d)csv();
  if('find' in d)find();
  if(d.ah){const x=dir[d.ah],o={id:hid(x),n:x[0],u:x[1],a:x[2],t:x[3]};addH(o);mineH.push(o);saveH();$('add').close();msg=`${o.n} added. Tap Connect to sign in.`;route(true)}
  if(d.who){const p=pend;pend=null;if(d.who==='yes'&&p)keep(p.h,p.list,p.note);else{msg='Nothing was added.';route()}}
  if('x' in d)$('dlg').close();
  if(d.z){zoom=Math.max(1,Math.min(4,zoom+.5*d.z));fit()}
  if('ax' in d){draft=null;$('add').close()}
  if('dv' in d)show(draft.name,draft.data);
  if('rm' in d)b.closest('.val').remove();
  if('av' in d){$('vals').insertAdjacentHTML('beforeend',valRow({}));$('vals').lastElementChild.querySelector('input').focus()}
  if('sv' in d)save();
  if(d.del){if(b.dataset.sure)remove(d.del);else{b.dataset.sure=1;b.textContent='Tap again to delete the report and its PDF'}}
});
document.addEventListener('input',e=>{const i=e.target.id;if(i==='hs'&&dir)look();if(i==='q'){S.q=e.target.value;list()}if(i==='ca'||i==='cb'){S[i[1]]=e.target.value;compare()}snap()});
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
function view(vid,t,fi){
  if(mine){const o=docs.find(x=>x.id===vid);if(fi)return show(o.more[fi].name,o.more[fi].data);return show(o.name,o.data,t&&R.find(r=>r.k===vid+'-'+t)?.at)}
  const v=V.find(x=>x[4]===vid);stage('Sample PDF');
  $('pages').innerHTML=`<div class="pg"><h2>Laboratory report</h2><p>${v[1]} (invented)<br>Collected ${day(v[0])}<br>Sample page, not a real medical record</p><table><tr><th>Test</th><th>Result</th><th>Flag</th></tr>${R.filter(r=>r.vid===vid).map(r=>`<tr class="${r.t===t?'hit':''}"><td>${r.name}<br><small>${range(r)}</small></td><td>${fx(r)} ${r.unit}</td><td>${r.flag}</td></tr>`).join('')}</table></div>`;
  $('pages').querySelector('.hit')?.scrollIntoView({block:'center'});
}
// ---- reading values out of a PDF; everything is a suggestion until saved
const N='\\d+(?:\\.\\d+)?';
function parse(line,at){
  const s=line.replace(/\b\d{1,4}[-\/]\d{1,2}[-\/]\d{2,4}\b/g,' ').replace(/(\d),(?=\d{3}\b)/g,'$1').replace(/\s+/g,' ').trim();
  if(/^(date|page|phone|fax|dob|age|sex|collected|received|reported|printed|account|specimen|patient|address|order|mrn|normal|reference)\b/i.test(s))return;
  let m=s.match(/^(.{2,50}?) (negative|positive|clear|cloudy|hazy|turbid|yellow|amber|straw|trace|none seen|not detected|detected|non-?reactive|reactive)\b ?(.*)$/i);
  if(m&&/^[A-Za-z][\w ,()\/.-]*$/.test(m[1])&&m[3].length<40){const n=m[3].replace(/\b(abnormal|A)\b/gi,'').trim().match(/^(negative|clear|yellow|none seen|not detected|non-?reactive)/i);return{name:m[1],v:m[2],unit:'',lo:'',hi:'',norm:n?n[0]:'',flag:/\b(abnormal|A)\b/.test(m[3])?'Abnormal':'',at}}
  m=s.match(new RegExp(`^([A-Za-z][A-Za-z0-9 ,()\\/.%+-]{1,50}?) ([<>]? ?${N})(?= |$)(.*)$`));if(!m)return;
  let rest=m[3],lo='',hi='',q=rest.match(new RegExp(`(${N}) ?(?:-|–|to) ?(${N})`));
  if(q){lo=q[1];hi=q[2]}else if(q=rest.match(new RegExp(`(<=?|>=?|≤|≥|under|over) ?(${N})`)))/[<≤u]/.test(q[1])?hi=q[2]:lo=q[2];
  if(q)rest=rest.replace(q[0],' ');
  const u=rest.match(/(?:^| )((?:x ?)?10[*^]?\S*\/\S+|[A-Za-zµμ]+\/[A-Za-z0-9.µμ^*]+|%|fL|pg)(?= |$)/),f=rest.match(/(?:^| )(HH?|LL?|High|Low)(?= |$)/i);
  if(!q&&!u)return;
  return{name:m[1].replace(/[ ,:.]+$/,''),v:m[2].replace(' ',''),unit:u?u[1]:'',lo,hi,norm:'',flag:f?(/^h/i.test(f[1])?'↑ High':'↓ Low'):'',at};
}
async function extract(pdf){
  const vals=[];let text='';
  for(let p=1;p<=Math.min(pdf.numPages,20);p++){
    const pg=await pdf.getPage(p),H=pg.getViewport({scale:1}),ls=[];
    for(const it of (await pg.getTextContent()).items){if(!it.str.trim())continue;const [x,y]=H.convertToViewportPoint(it.transform[4],it.transform[5]);let l=ls.find(l=>Math.abs(l.y-y)<3);if(!l)ls.push(l={y,i:[]});l.i.push([x,it.str])}
    for(const l of ls.sort((a,b)=>a.y-b.y)){const t=l.i.sort((a,b)=>a[0]-b[0]).map(i=>i[1]).join(' ');text+=t+'\n';const v=parse(t,{p,y:l.y/H.height});if(v)vals.push(v)}
  }
  const D='(\\d{1,2})[\\/-](\\d{1,2})[\\/-](\\d{4}|\\d{2})\\b',m=text.match(new RegExp('collect[^\\d\\n]*'+D,'i'))||text.match(new RegExp(D));
  let d='';if(m&&+m[1]<13&&+m[2]<32)d=`${m[3].length<4?'20'+m[3]:m[3]}-${m[1].padStart(2,0)}-${m[2].padStart(2,0)}`;
  return{vals,d,words:text.trim().length};
}
const inp=(l,n,v='',x='')=>`<label>${l}<input data-n="${n}" value="${esc(v)}" ${x}></label>`;
const valRow=x=>`<div class="val" data-raw="${esc(JSON.stringify(x))}"><div class="vh" style="display:flex">${inp('Test','name',x.name)}<button data-rm aria-label="Remove ${esc(x.name||'value')}">Remove</button></div><div>${inp('Value','v',x.v)}${inp('Unit','unit',x.unit)}${inp(x.norm?'Normal':'Low','lo',x.norm||x.lo)}${inp('High','hi',x.hi,'inputmode="decimal"')}</div></div>`;
async function take(f){
  if(f.size>5e7)return toast('That file is over 50 MB. Try a smaller one.');
  toast('Reading PDF…');const data=await f.arrayBuffer();let x;
  try{x=await extract(await openPdf(data))}catch(e){return toast(why(e))}
  $('toast').textContent='';$('an').textContent='Add a PDF';draft={name:f.name,data};
  $('form').innerHTML=`<div class="w"><p class="note"><b>${esc(f.name)}</b><br>This file stays in this browser on this device. It is not uploaded anywhere.</p><button class="btn" data-dv>View PDF</button>
   <div class="two" style="margin-top:14px"><label for="fd">Date collected<input type="date" id="fd" value="${x.d}"></label><label for="fh">Hospital or lab<input id="fh" autocomplete="off"></label></div>
   <h2 style="font-size:22px;margin-top:26px">${x.vals.length?`${x.vals.length} value${x.vals.length>1?'s':''} found`:'No values found'}</h2><p class="s" style="margin-bottom:12px">${x.vals.length?'Check each one against the PDF and fix anything misread. Nothing is saved yet.':x.words<40?'This looks like a scan, so its text cannot be read here. You can type values in, or save just the PDF.':'You can type values in, or save just the PDF.'}</p>
   <div id="vals">${x.vals.map(valRow).join('')}</div><button class="btn" data-av>Add a value</button><p class="err" id="fe" aria-live="polite"></p><button class="btn p" data-sv>Save to Results</button></div>`;
  $('add').showModal();$('form').scrollTop=0;
}
async function save(){
  const d=$('fd').value,hosp=$('fh').value.trim(),bad=t=>$('fe').textContent=t;
  if(!d)return bad('Add the date collected.');if(!hosp)return bad('Add the hospital or lab.');
  const vals=[];
  for(const el of $('vals').children){const raw=JSON.parse(el.dataset.raw),g=n=>el.querySelector(`[data-n=${n}]`).value.trim(),x={name:g('name'),v:g('v'),unit:g('unit'),lo:g('lo'),hi:g('hi'),norm:'',at:raw.at};
    if(!x.name&&!x.v)continue;if(!x.name||!x.v)return bad('Each value needs a test name and a result.');
    if(!isNum(x.v)){x.norm=isNum(x.lo)?'':x.lo;}
    x.flag=['v','lo','hi'].every(n=>x[n]===(n==='lo'?raw.norm||raw.lo:raw[n]))?raw.flag:'';vals.push(x)}
  const o={id:'u'+Date.now().toString(36),d,hosp,vals,...draft};
  let kept=true;try{db??=await idb();await tx('readwrite',s=>s.put(o))}catch(e){kept=false}
  all.push(o);draft=null;S.f='all';S.q='';use('mine');$('add').close();
  if(location.hash==='#reports'||!location.hash)route();else location.hash='reports';
  toast(kept?'Saved. Showing your PDFs, samples hidden.':'Added, but this browser will not keep it after you close the page.');
}
async function remove(id){
  try{if(db)await tx('readwrite',s=>s.delete(id))}catch(e){return toast('Could not delete it. Try again.')}
  all=all.filter(o=>o.id!==id);fav=fav.filter(k=>!k.startsWith(id+'-'));setFav(fav);use(sets()[0]);location.hash='reports';toast('Report and PDF deleted');
}
$('dlg').addEventListener('close',()=>{run++;$('pages').innerHTML=''});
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
      const g=c.referenceRange?.find(x=>!x.type||/normal/i.test(txt(x.type)+(x.type.coding?.[0]?.code||'')))||{},lo=g.low?.value??'',hi=g.high?.value??'';
      const ic=c.interpretation?.flatMap(i=>i.coding||[]).map(x=>x.code)||[],has=(...l)=>ic.some(x=>l.includes(x)),crit=has('HH','LL','AA','HU','LU');
      const x={name,v:String(v===''||v==null?(note1?'See report note':'No value given'):v).trim(),unit:q?.unit||q?.code||'',lo:String(lo),hi:String(hi),norm:lo===''&&hi===''?g.text||'':'',code:c.code?.coding?.find(k=>/loinc\.org/.test(k.system))?.code||'',crit,ok:has('N'),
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
  all=[...all.filter(o=>o.src!==id),...list];use(quiet?now():H[id].test?'test':list.length||all.some(o=>!o.test)?'mine':'sample');
  try{localStorage.setItem('seen-'+id,new Date().toISOString())}catch(e){}
  const n=list.reduce((a,o)=>a+o.vals.length,0);
  msg=(n||list.length?`${H[id].n}: ${n} results from ${list.length} report${list.length===1?'':'s'}.`:`${H[id].n} sent no lab results.`)+(note.length?` Could not get: ${note.join(', ')}.`:'')+(note.left?` Left out ${note.left} scan or heart study result${note.left>1?'s':''}, since this site is for labs.`:'')+(ok?'':' This browser will not keep them after you close the page.');busy='';route(!!quiet);
}
async function disconnect(id){
  try{await forget(id);db??=await idb();await tx('readwrite',s=>{let q=s.count();for(const o of all)if(o.src===id)q=s.delete(o.id);return q})}catch(e){return toast('Could not remove them. Try again.')}
  const gone=all.filter(o=>o.src===id).map(o=>o.id);all=all.filter(o=>o.src!==id);
  try{localStorage.removeItem('seen-'+id);if(!all.some(o=>o.src&&!!o.test===!!H[id].test))localStorage.removeItem('who-'+(H[id].test?'test':'mine'))}catch(e){}
  setFav(fav.filter(k=>!gone.some(g=>k.startsWith(g+'-'))));use(sets()[0]);msg=`${H[id].n} removed from this browser.`;if(H[id].own){delete H[id];mineH=mineH.filter(x=>x.id!==id);saveH()}route();
}
async function wipe(){
  try{db??=await idb();await tx('readwrite',s=>s.clear());await tx('readwrite',s=>s.clear(),'keys');keys={}}catch(e){return toast('Could not delete everything. Try again.')}
  try{for(const k of Object.keys(localStorage))if(/^(who-|seen-|labs-fav|added$)/.test(k))localStorage.removeItem(k)}catch(e){}
  for(const x of mineH)delete H[x.id];mineH=[];fav=[];all=[];use('sample');msg='Everything on this device was deleted.';route();
}
function csv(){
  const c=x=>{x=String(x??'');if(/^[=+@\t\r]|^-(?!\d)/.test(x))x="'"+x;return'"'+x.replace(/"/g,'""')+'"'};
  const rows=[['Date','Hospital','Panel','Test','Value','Unit','Low','High','Normal text','Flag']];
  for(const o of [...docs].sort((a,b)=>b.d.localeCompare(a.d)))for(const x of o.vals)rows.push([o.d,o.hosp,x.panel||'',x.name,x.v,x.unit,x.lo,x.hi,x.norm,x.flag]);
  const u=URL.createObjectURL(new Blob(['\ufeff'+rows.map(l=>l.map(c).join(',')).join('\r\n')],{type:'text/csv'})),a=document.createElement('a');a.href=u;a.download='my-labs.csv';a.click();setTimeout(()=>URL.revokeObjectURL(u),6e4);
}
let dir=null;
async function find(){
  $('an').textContent='Add a hospital';$('form').innerHTML='<div class="w"><input type="search" id="hs" placeholder="Hospital or clinic name" aria-label="Hospital or clinic name" autocomplete="off"><div id="hr"><p class="s">Loading the list…</p></div></div>';$('add').showModal();
  try{dir??=await (await fetch('hospitals.json')).json()}catch(e){if($('hr'))$('hr').innerHTML='<p class="s">The list did not load. Check your connection and try again.</p>';return}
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
   `<section class="hc"><h2>On this device</h2><p class="s">Results are saved in this browser only. Keep your device locked.</p><div class="ac">${docs.length&&mine?'<button class="btn" data-csv>Export spreadsheet</button>':''}${all.length?'<button class="btn" data-all>Delete everything</button>':''}<a class="btn" style="display:inline-flex;align-items:center" href="terms.html">Terms and privacy</a></div></section>`;
}
(async()=>{
  try{db=await idb();all=await tx('readonly',s=>s.getAll())}catch(e){}
  try{for(const k of await tx('readonly',s=>s.getAll(),'keys'))keys[k.id]=k}catch(e){}
  use(sets()[0]);await back();route();
  for(const id of Object.keys(keys)){let t=0;try{t=+new Date(localStorage.getItem('seen-'+id))}catch(e){}if(Date.now()-t>6*36e5)await refresh(id,true)}
})();
