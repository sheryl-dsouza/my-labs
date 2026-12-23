'use strict';
// Reads lab values out of a PDF's text. Every value is a suggestion the person checks before saving.
const labReader=(()=>{
const N='\\d+(?:\\.\\d+)?|\\.\\d+',num=s=>/^(\d+(\.\d+)?|\.\d+)$/.test(s);
const UNIT=/^(?:x ?)?(?:10[*^]?\d*[A-Za-z]*\d*\/\S+|[A-Za-zµμ%\[\]]+\/[A-Za-z0-9.µμ^*()\/ ]{1,14}|\d+\/[uµμ]L|K\/\S+|%|fL|pg|ng|mm|sec(?:onds)?|ratio|titer|(?:pH )?units?|index|mOsm\/kg|cells\/\S+|IU\/\S+|AU|\/HPF|\/LPF|S\/CO)$/i;
const WORDS='negative|positive|clear|cloudy|hazy|turbid|colou?rless|(?:pale |light |dark |straw[- ]?)?yellow|amber|straw|trace|small|moderate|large|none seen|none detected|none|not detected|detected|non-?reactive|reactive|normal|abnormal|few|rare|many|occasional|see (?:note|comment)|1\\+|2\\+|3\\+|4\\+';
const isWord=t=>new RegExp(`^(?:${WORDS})$`,'i').test(t);
const JUNK=/^(?:page\b|phone|tel\b|fax|date\b|dob\b|age\b|sex\b(?! hormone)|gender|analyte\b|collected|received|reported|resulted|printed|account|specimen|patient\b|address|order(?:ed|ing)?\b|mrn\b|result(?:s|ing)?\b|component\b|test\b|tests? ordered|name\b|value\b|units?\b|flag\b|final|status|authori[sz]|provider|physician|laboratory|lab tests?|director|clia|npi|https?:|www\.|copyright|mychart|legend|compare|view (?:trends|full)|back to|about this|details|note\b|comments?\b|performing|suite|normal (?:range|value)|reference|standard range|ref\b|time\b|fasting|client|clinical info|past results?)/i;
const FLAG=/^(?:\(?(HH|LL|H|L|A|AA)\)?|(critical(?:ly)? high|critical(?:ly)? low|critical|high|low|abnormal|above range|below range|out of range))$/i;
const flag=t=>{t=t.replace(/[()]/g,'').toLowerCase();return/^(hh|critical(ly)? high)$/.test(t)?'↑ Critical high':/^(ll|critical(ly)? low)$/.test(t)?'↓ Critical low':/^(aa|critical)$/.test(t)?'Critical':/^(h|high|above range)$/.test(t)?'↑ High':/^(l|low|below range)$/.test(t)?'↓ Low':'Abnormal'};
const tidy=t=>t.replace(/(\d),(?=\d{3}\b)/g,'$1').replace(/\s+/g,' ').trim();
const goodName=t=>t&&t.length<70&&/[A-Za-z]{2}/.test(t)&&/^[A-Za-z0-9(%]/.test(t)&&t.split(' ').length<=9&&!JUNK.test(t)&&!/[.?!]\s+[A-Z]/.test(t)&&!/@|\d{5}|\d{1,2}:\d\d/.test(t);
const nameOf=t=>t.replace(/\s+0\d$/,'').replace(/[\s:.*]+$/,'').trim();
// "15 - 150 ng/mL", "<8.0 mg/L", "> OR = 60", "Clear"
function span(t){
  t=tidy(t).replace(/\s*\(calc(?:ulated)?\)\s*$/i,'').replace(/(\S)\s*\(([^()]*)\)$/,(m,a,u)=>!u.trim()?a:UNIT.test(u.trim())?a+' '+u.trim():m).replace(/^[(\[]|[)\]]$/g,'').replace(/OR ?= ?/i,'=').replace(/([<>]) =/,'$1=');
  let m=t.match(new RegExp(`^(${N})\\s*(?:-|–|—|to)\\s*(${N})(?:\\s*([^\\d\\s.].*))?$`));if(m)return{lo:m[1],hi:m[2],unit:m[3]&&UNIT.test(m[3])?m[3]:'',norm:''};
  m=t.match(new RegExp(`^(<=?|>=?|≤|≥|under|over|less than|greater than|up to)\\s*(${N})(?:\\s*([^\\d\\s.].*))?$`,'i'));if(m){const up=/^(<|≤|u|less)/i.test(m[1]);return{lo:up?'':m[2],hi:up?m[2]:'',unit:m[3]&&UNIT.test(m[3])?m[3]:'',norm:''}}
  m=t.match(new RegExp(`^(${N})(?:\\s+(\\S+))?\\s+or\\s+(less|below|lower|under|more|greater|above|higher|over)\\.?$`,'i'));if(m){const up=/less|below|lower|under/i.test(m[3]);return{lo:up?'':m[1],hi:up?m[1]:'',unit:m[2]&&UNIT.test(m[2])?m[2]:'',norm:''}}
  return null;
}
const single=t=>{const m=tidy(t).match(new RegExp(`^((?:[<>]=?|≤|≥) ?)?(${N})(?:\\s*(\\(?(?:HH|LL|H|L|A)\\)?|high|low|abnormal|critical(?: high| low)?))?(?:\\s+(.+?))?$`,'i'));if(!m)return null;
  let unit='',f=m[3]?flag(m[3]):'';if(m[4]){const w=m[4].match(/^(.*?)(?:\s+(\(?(?:HH|LL|H|L|A)\)?|high|low|abnormal))?$/i);if(w[2])f=flag(w[2]);if(FLAG.test(m[4]))f=flag(m[4]);else if(UNIT.test(w[1]))unit=w[1];else return null}
  return{v:(m[1]||'').replace(/\s/g,'')+m[2],unit,flag:f}};
// ---- MyChart pages: a name, "Normal range: ...", then the value, one under another
const NORM=/^(?:normal|standard|reference|ref\.?)\s*(?:range|value|interval)s?\s*:\s*(.+)$/i;
function blocks(L){
  const at=[],out=[];L.forEach((l,i)=>{if(NORM.test(l.t)&&i)at.push(i)});if(!at.length)return out;
  let from=0;
  at.forEach((i,k)=>{
    // the name is the line above, or two lines when a long name wrapped
    const above=L.slice(Math.max(from,i-2),i).filter(l=>!l.used),near=above.at(-1);if(!near)return;
    let name=near.t;const up=above.length>1?above[0]:null;
    if(up&&up.p===near.p&&near.y-up.y<near.h*1.7&&Math.abs(up.x-near.x)<3&&Math.abs(up.h-near.h)<.6&&goodName(up.t)&&k>0)name=up.t+' '+name;
    name=nameOf(name);if(!goodName(name))return;
    const body=L[i].t.match(NORM)[1].trim(),nu=body.match(/^(.*[A-Za-z+]) (\S+)$/),r=span(body)||(nu&&/[\/%]/.test(nu[2])&&UNIT.test(nu[2])?{lo:'',hi:'',unit:nu[2],norm:nu[1]}:{lo:'',hi:'',unit:'',norm:body});
    const next=at[k+1]??L.length,stop=k+1<at.length?next-1:Math.min(L.length,i+7);
    let best=null,edge=null,said=false,f='';
    for(let j=i+1;j<stop;j++){
      let t=tidy(L[j].t);if(JUNK.test(t)&&!/^(your )?value\b/i.test(t)&&!isWord(t))break;
      const lab=t.match(/^(?:your )?value\s*:?\s*(.*)$/i);if(lab){said=true;t=lab[1];if(!t)continue}
      if(FLAG.test(t)){f=flag(t);continue}
      const s=single(t);
      if(s){if(s.flag)f=s.flag;const e=!said&&(+s.v===+r.lo||+s.v===+r.hi);if(!e){best={...s,j};break}edge??={...s,j};continue}
      const ns=t.match(new RegExp(N,'g'));
      if(ns&&/^[\d.\s]+$/.test(t)){const o=ns.filter(n=>+n!==+r.lo&&+n!==+r.hi);if(o.length===1){best={v:o[0],unit:'',j};break}continue}
      if((said||r.norm||isWord(t))&&t.length<=120){const w=t.match(/^(.+?)\s+(abnormal|critical|high|low)$/i);if(w&&!isWord(t)){t=w[1];f=flag(w[2])}else{const[z,e]=more(L,j,stop);t=z||t;j=e}best={v:t,unit:'',j};break}
    }
    best??=edge;if(!best)return;
    for(let j=best.j+1;j<Math.min(stop,best.j+3)&&!f;j++)if(FLAG.test(L[j].t))f=flag(L[j].t);
    for(let j=i-1;j<=best.j;j++)L[j].used=1;from=best.j+1;
    out.push({name,v:best.v,unit:best.unit||r.unit,lo:r.lo,hi:r.hi,norm:r.norm,flag:f,at:{p:L[i].p,y:L[i-1].y/L[i].H},x:L[i].x});
  });
  // results with no normal range: a name, then "Value ..."
  L.forEach((l,i)=>{const m=!l.used&&i&&!L[i-1].used&&l.t.match(/^(?:your )?value\s*:?\s*(.*)$/i);if(!m)return;const k=m[1]?i:i+1;if(!L[k]||L[k].used)return;const[v,e]=more(L,k,L.length),n=nameOf(L[i-1].t),s=single(v),g=L[e+1]&&FLAG.test(L[e+1].t)?flag(L[e+1].t):'';
    if(goodName(n)&&v&&v.length<=1500){for(let z=i-1;z<=e;z++)L[z].used=1;out.push({name:n,v:s?s.v:v,unit:s?s.unit:'',lo:'',hi:'',norm:'',flag:g||(s?s.flag:''),at:{p:l.p,y:L[i-1].y/l.H},x:L[i-1].x})}});
  return out.sort((a,b)=>a.at.p-b.at.p||(Math.abs(a.at.y-b.at.y)<.008?a.x-b.x:a.at.y-b.at.y)).map(({x,...v})=>v);
}
// MyChart prints cards two across: read each column top to bottom, not straight across the page
function columns(L){
  const out=[];
  for(const p of [...new Set(L.map(l=>l.p))]){
    const ls=L.filter(l=>l.p===p),xs=[];
    for(const l of ls)for(const c of l.c)if(NORM.test(c.t)){const x=xs.find(x=>Math.abs(x.x-c.x)<12);x?x.n++:xs.push({x:c.x,n:1})}
    const left=xs.map(x=>x.x).sort((a,b)=>a-b);if(left.length<2){out.push(...ls);continue}
    left.forEach((x,k)=>{for(const l of ls){const c=l.c.filter(c=>(k===0||c.x>=x-6)&&(k===left.length-1||c.x<left[k+1]-6));if(c.length)out.push({...l,x:c[0].x,c,t:c.map(z=>z.t).join(' ')})}});
  }
  return out;
}
// a written result can wrap over several lines
const more=(L,j,stop)=>{let t=tidy(L[j].t).replace(/^(?:your )?value\s*:?\s*/i,'');if(t.length<25)return[t,j];while(j+1<stop&&L[j+1]?.p===L[j].p&&L[j+1].y-L[j].y<L[j].h*1.9&&L[j+1].y>L[j].y&&!FLAG.test(L[j+1].t)&&!NORM.test(L[j+2]?.t||'')&&t.length<1500)t+=' '+tidy(L[++j].t);return[t,j]};
// ---- tables: one result per row
function rows(L){
  const out=[];let head=null,panel='',table=false;
  const top=x=>x&&(/^(?:analyte|test name|component|test)$/i.test(x.c[0].t)&&(x.c.length>1||/^analyte$/i.test(x.c[0].t))||ecw(x));
  // eClinicalWorks: a status letter, NAME, VALUE, REFERENCE RANGE, LAB
  const ecw=x=>/^name$/i.test(x.c[0].t)&&x.c.some(z=>/^value$/i.test(z.t))&&x.c.some(z=>/^reference range$/i.test(z.t)),plain=t=>nameOf(t.replace(/-\d{4,}$/,''));let status=false;
  const push=o=>out.push(panel?{...o,panel}:o);
  L.forEach((l,i)=>{
    let c=l.c;
    if(status&&c.length>1&&!top(l)){if(/^[A-Z]$/.test(c[0].t))c=c.slice(1);else c=[{...c[0],t:c[0].t.replace(/^[FPCXIR] (?=\S)/,'')},...c.slice(1)]}
    if(top(l)){status=ecw(l);table=status||/^analyte$/i.test(c[0].t)}
    // a heading right above a table names the panel; one tucked close under a row is a sub-group of the same panel
    else if(c.length===1&&top(L[i+1])&&goodName(plain(c[0].t))&&!/hospital|medical (?:center|group)|clinic\b|health system|diagnostics|labcorp|laborator/i.test(c[0].t)){const u=L[i-1],sub=panel&&u&&u.p===l.p&&u.c.length>1&&l.y-u.y<l.h*2.6;if(!sub)panel=plain(c[0].t);table=status=false;return}
    if(c.length>1&&c.some(x=>/range|interval|reference/i.test(x.t))&&c.some(x=>/result|value/i.test(x.t))){head={p:l.p,old:c.filter(x=>/previous|prior|date|^lab$/i.test(x.t)).map(x=>x.x),keep:c.filter(x=>!/previous|prior|date|^lab$/i.test(x.t)).map(x=>x.x)};return}
    const stale=x=>head&&head.old.length&&Math.min(...head.old.map(o=>Math.abs(o-x.x)))<Math.min(...head.keep.map(o=>Math.abs(o-x.x)));
    if(c.length<2){const o=loose(l);if(o)push(o);return}
    let name=nameOf(tidy(c[0].t)),rest=c.slice(1);const first=single(c[0].t)||span(c[0].t);
    if(first){const u=L[i-1];if(!u||u.c.length>1||u.p!==l.p||l.y-u.y>u.h*2.2||!goodName(nameOf(u.t)))return;name=nameOf(u.t);rest=c}
    const tail=name.match(new RegExp(`^(.*[A-Za-z)].*?) ((?:[<>] ?)?(?:${N}))$`));
    if(!goodName(name))return;
    let v='',unit='',r=null,f='',text='';const cut=head&&head.old.length?Math.min(...head.old):1e9;let given=null;const q=rest.filter(x=>!stale(x)||FLAG.test(tidy(x.t))&&x.x<cut-2).flatMap(x=>{const z=tidy(x.t),nm=z.match(NORM);if(nm){given=span(nm[1])||(UNIT.test(nm[1].trim())?{lo:'',hi:'',unit:nm[1].trim(),norm:''}:0)||{lo:'',hi:'',unit:'',norm:nm[1].replace(/\s*\(calc\)$/i,'')};if(/^\(calc\)$/i.test(nm[1]))given=null;return[]}if(/^(?:reference|normal) range:?$/i.test(z))return[];const t=z.replace(/:$/,'').replace(/\s*\(\)$/,''),m=t.match(new RegExp(`^0\\d ((?:[<>] ?)?(?:${N}).*)$`));return[m?m[1]:t]});
    q.forEach((t,j)=>{
      const s=single(t),g=span(t);
      if(/^\d{1,4}[-\/]\d{1,2}[-\/]\d{2,4}/.test(t))return;
      if(FLAG.test(t)){f||=flag(t);return}
      if(/^0\d$/.test(t)&&q.slice(j+1).some(z=>single(z)))return;
      if(s&&!v&&!text&&!(g&&/^[<>≤≥]/.test(t)&&q.slice(j+1).some(z=>single(z)&&!span(z)))){v=s.v;unit||=s.unit;f||=s.flag;return}
      if(g&&!r){r=g;unit||=g.unit;return}
      if(UNIT.test(t)){unit||=t;return}
      const both=t.match(new RegExp(`^((?:[<>]=? ?)?(?:${N}))\\s+(.+)$`));
      if(both&&!v){const g2=span(both[2]);if(g2){v=both[1].replace(/\s/g,'');r=g2;unit||=g2.unit;return}}
      const ur=t.match(/^(\S+)\s+(.+)$/);if(ur&&UNIT.test(ur[1])&&span(ur[2])&&!r){unit||=ur[1];r=span(ur[2]);return}
      if(!v&&!text&&t.length<=40&&(isWord(t)||q.some((z,k)=>k!==j&&z.toLowerCase()===t.toLowerCase())))text=t;
      else if((text||v)&&!r&&isWord(t))r={lo:'',hi:'',unit:'',norm:t};
    });
    if(given){r=given;unit||=given.unit}
    if(table&&!v&&!text&&q.length&&q[0].length<=60&&!span(q[0]))text=q[0];
    if(!v&&!text&&tail&&(r||unit)){name=nameOf(tail[1]);v=tail[2].replace(/\s/g,'')}
    if(!(v&&(r||unit||table))&&!text)return;
    if(!goodName(name))return;
    push({name,v:v||text,unit,lo:r?.lo||'',hi:r?.hi||'',norm:r?.norm||'',flag:f,at:{p:l.p,y:l.y/l.H}});
  });
  return out;
}
function loose(l){ // a row whose columns ran together into one piece of text
  const s=tidy(l.t.replace(/\b\d{1,4}[-\/]\d{1,2}[-\/]\d{2,4}\b/g,' ')),at={p:l.p,y:l.y/l.H};if(JUNK.test(s))return;
  let m=s.match(new RegExp(`^(.{2,50}?) (${WORDS})(?: (A|abnormal))?(?: (${WORDS}))?$`,'i'));
  if(m&&goodName(m[1])&&(m[4]||m[3]))return{name:nameOf(m[1]),v:m[2],unit:'',lo:'',hi:'',norm:m[4]||'',flag:m[3]?'Abnormal':'',at};
  m=s.match(new RegExp(`^([A-Za-z0-9][A-Za-z0-9 ,()\\/.%+&'-]*?) (?:0\\d )?((?:[<>]=? ?)?(?:${N}))(?: (HH?|LL?|A|high|low|abnormal))?(?= |$)(.*)$`,'i'));if(!m||!goodName(nameOf(m[1])))return;
  let rest=' '+m[4].trim()+' ',r=null,q=rest.match(new RegExp(` ((?:${N}) ?(?:-|–|to) ?(?:${N})|(?:<=?|>=?|≤|≥) ?(?:${N}))(?= )`));if(q){r=span(q[1]);rest=rest.replace(q[1],' ')}
  const w=rest.trim().split(' ').filter(Boolean),unit=w.find(x=>UNIT.test(x))||'',fl=w.find(x=>FLAG.test(x));
  if(!r&&!unit||w.filter(x=>x!==unit&&!FLAG.test(x)).length>2)return;
  return{name:nameOf(m[1]),v:m[2].replace(/\s/g,''),unit,lo:r?.lo||'',hi:r?.hi||'',norm:'',flag:m[3]?flag(m[3]):fl?flag(fl):'',at};
}
// ---- date and lab
const MON='jan feb mar apr may jun jul aug sep oct nov dec'.split(' ');
function dates(t){const o=[],add=(y,m,d,i,s)=>{y=+y<100?2000+ +y:+y;m=+m;d=+d;if(y>1989&&y<=new Date().getFullYear()+1&&m>0&&m<13&&d>0&&d<32)o.push({d:`${y}-${String(m).padStart(2,0)}-${String(d).padStart(2,0)}`,i,s})};let m;
  const a=/\b(\d{1,2})[\/-](\d{1,2})[\/-](\d{4}|\d{2})\b(?!\d)/g;while(m=a.exec(t))add(m[3],m[1],m[2],m.index,m[0]);
  const b=/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.? (\d{1,2}),? (\d{4})\b/gi;while(m=b.exec(t))add(m[3],MON.indexOf(m[1].toLowerCase())+1,m[2],m.index,m[0]);
  const c=/\b(\d{4})-(\d\d)-(\d\d)\b/g;while(m=c.exec(t))add(m[1],m[2],m[3],m.index,m[0]);return o.sort((x,y)=>x.i-y.i)}
function dateOf(L){
  let best='',score=0;
  L.forEach((l,i)=>{const t=l.t,prev=L[i-1]?.t||'';for(const x of dates(t)){
    const b=(t.slice(0,x.i).split(/\d{4}/).at(-1)||'').toLowerCase(),lead=b.trim()?b:prev.toLowerCase();
    if(/birth|dob|born/.test(lead)||/^\s*,? ?\d{1,2}:\d\d\s?[ap]m\s+\S/i.test(t.slice(x.i+x.s.length))&&/\/\d\d$/.test(x.s)||/print|accessed|as of|generated/.test(lead))continue;
    const s=/collect|drawn|specimen (?:date|taken)/.test(lead)?5:/result|report|final|received/.test(lead)?2:/order|visit/.test(lead)?1.5:1;if(s>score){score=s;best=x.d}}});
  return best;
}
const LABS=[[/houston methodist/i,'Houston Methodist'],[/hospital for special surgery|myhss|hss\.edu/i,'Hospital for Special Surgery'],[/nyu langone|nyulangone/i,'NYU Langone'],[/quest diagnostics/i,'Quest Diagnostics'],[/labcorp|laboratory corporation of america/i,'Labcorp']];
const labOf=t=>/myquest/i.test(t)||/^analyte\b/im.test(t)&&/requisition/i.test(t)?'Quest Diagnostics':LABS.find(([r])=>r.test(t))?.[1]||(t.match(/(?:resulting (?:lab|agency)|performing (?:lab|laboratory)|performed (?:at|by))\s*[:\-–]?\s*([A-Z][^\n,;]{3,48})/i)?.[1]||'').trim();
async function read(pdf){
  const L=[];
  for(let p=1;p<=Math.min(pdf.numPages,30);p++){
    const pg=await pdf.getPage(p),V=pg.getViewport({scale:1}),ls=[];
    for(const it of (await pg.getTextContent()).items){if(!it.str.trim())continue;const [x,y]=V.convertToViewportPoint(it.transform[4],it.transform[5]),h=it.height||Math.hypot(it.transform[2],it.transform[3])||10;
      let l=ls.find(l=>Math.abs(l.y-y)<Math.min(h,l.h)*.35);if(!l)ls.push(l={y,h,i:[]});l.h=Math.max(l.h,h);l.i.push({x,w:it.width||0,s:it.str,h})}
    for(const l of ls.sort((a,b)=>a.y-b.y)){
      l.i.sort((a,b)=>a.x-b.x);const c=[];
      for(const it of l.i){const e=c.at(-1),g=e?it.x-e.r:0;if(e&&g<it.h*.75){e.t+=(g>it.h*.12&&!/\s$/.test(e.t)?' ':'')+it.s;e.r=Math.max(e.r,it.x+it.w)}else c.push({x:it.x,r:it.x+it.w,t:it.s})}
      const cs=c.map(z=>({x:z.x,t:z.t.replace(/\b(?:view trends?|compare result trends|graph|trend)\b/gi,'').replace(/[\u2022\u25b2-\u25b5\u26a0\ufe0f\uf000-\uf8ff]/g,' ').replace(/\s+/g,' ').trim()})).filter(z=>z.t);
      if(cs.length)L.push({p,y:l.y,h:l.h,H:V.height,x:cs[0].x,c:cs,t:cs.map(z=>z.t).join(' ')});
    }
  }
  // page headers and footers would split a result that runs over two pages
  const edge=l=>l.y/l.H<.08||l.y/l.H>.92,sig=l=>l.t.replace(/\d+/g,'#'),n={};for(const l of L)if(edge(l))(n[sig(l)]??=new Set).add(l.p);
  const text=L.map(l=>l.t).join('\n');
  for(let i=L.length-1;i>=0;i--)if(edge(L[i])&&!/^analyte\b|(?:reference|normal) range:/i.test(L[i].t)&&(n[sig(L[i])].size>1||/https?:\/\/|^page \d|^\d+ ?\/ ?\d+$|^\d{1,2}\/\d{1,2}\/\d\d, \d/i.test(L[i].t)))L.splice(i,1);
  const C=columns(L);let vals=blocks(C);
  // the page title names the panel
  const big=L.filter(l=>l.p===1).slice(0,14),mh=Math.max(...big.map(l=>l.h)),tl=big.filter(l=>l.h>mh*.95&&goodName(nameOf(l.t))&&!C.some(c=>c.used&&c.p===1&&c.y===l.y)).slice(0,2),title=mh>1.25*(L.map(l=>l.h).sort((a,b)=>a-b)[L.length>>1]||mh)?tl.map(l=>nameOf(l.t)).join(' '):'';
  if(title)vals.forEach(v=>v.panel=title);if(vals.length<1)vals=rows(L);else vals=[...vals,...rows(C.filter(l=>!l.used)).filter(x=>x.lo||x.hi).filter(x=>!vals.some(v=>v.name===x.name))];
  const seen=new Set;vals=vals.filter(v=>{const k=v.name.toLowerCase()+'|'+v.v+'|'+v.unit;return!seen.has(k)&&seen.add(k)});
  // eClinicalWorks prints the practice at the top; the testing lab is only in the small print
  const org=/eclinicalweb|healow/i.test(text)&&L.filter(l=>l.p===1).slice(0,9).flatMap(l=>l.c.map(z=>z.t)).find(t=>/\b(LLC|PLLC|P\.?C\.?|INC|LLP|associates?|medical|medicine|physicians|health|clinic|cardiology|center)\b/i.test(t)&&!/\d/.test(t));
  return{vals,d:dateOf(L),lab:org||labOf(text),words:text.trim().length,lines:L};
}
return{read,span,single};
})();
