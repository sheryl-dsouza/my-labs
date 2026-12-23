'use strict';
// Builds the printable report on the device. Nothing is sent anywhere.
function labPdf({days,rows,starred,day,fx,range,test}){
  const un=s=>String(s??'').replace(/&#(\d+);/g,(m,n)=>String.fromCharCode(n)).replace(/≥/g,'>=').replace(/≤/g,'<=').replace(/μ/g,'µ').replace(/[‐‑−]/g,'-').replace(/[^\x20-\x7e\xa0-\xff–—‘’“”•…\n]/g,'').trim();
  const doc=new jspdf.jsPDF({unit:'pt',format:'letter'}),W=612,H=792,M=42,B=H-46,R=W-M;
  const INK=[29,23,41],SOFT=[98,91,112],LINE=[222,215,232],TOP=[74,42,122],TINT=[238,231,250],AMB=[138,84,0],RED=[160,25,22];
  const X={star:M+6,name:M+24,val:250,flag:348,norm:428,last:506};
  let y=0;
  const col=c=>doc.setTextColor(...c),font=(z,b)=>{doc.setFont('helvetica',b?'bold':'normal');doc.setFontSize(z)};
  const put=(t,x,yy,z,c,b,o)=>{font(z,b);col(c);doc.text(t,x,yy,o)};
  const wrap=(t,w,z,b)=>{font(z,b);return doc.splitTextToSize(un(t),w)};
  const star=(cx,cy,r)=>{const p=[];for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,q=i%2?r*.45:r;p.push([cx+q*Math.cos(a),cy+q*Math.sin(a)])}doc.setFillColor(...TOP);doc.lines(p.slice(1).map((v,i)=>[v[0]-p[i][0],v[1]-p[i][1]]),p[0][0],p[0][1],[1,1],'F',true)};
  const isStar=r=>starred.has(r.k),long=r=>!r.num&&String(r.v).length>40;
  const value=r=>un(fx(r))+(r.unit?' '+un(r.unit):''),fl=r=>un(r.flag).trim();
  const heads=last=>{const z=8.5;put('Test',X.name,y,z,SOFT);put('Result',X.val,y,z,SOFT);put('Flag',X.flag,y,z,SOFT);put('Normal',X.norm,y,z,SOFT);put(last,X.last,y,z,SOFT);y+=6;doc.setDrawColor(...LINE);doc.setLineWidth(.7);doc.line(M,y,R,y)};
  const page=()=>{doc.addPage();y=M+8};
  function plan(r,last,hosp){
    const lg=long(r),n=wrap(r.name,X.val-X.name-10,10.5,true),v=lg?wrap(r.v,R-X.name-10,9.5):wrap(value(r),X.flag-X.val-8,10.5,true),f=fl(r)?wrap(fl(r),X.norm-X.flag-8,9.5,true):[],
      nr=lg?[]:wrap(range(r).replace(/^Normal /,'').replace('No range given','-'),X.last-X.norm-8,9.5),l=wrap(last||'',R-X.last-4,9.5);
    if(hosp)l.push(...wrap(hosp,R-X.last-4,8));
    return{r,n,v,f,nr,l,lg,h:lg?16+n.length*12.5+v.length*12:Math.max(n.length*12.5,v.length*12.5,f.length*11.5,nr.length*11.5,l.length*11)+11};
  }
  function draw(p){
    const{r}=p;if(isStar(r)){doc.setFillColor(...TINT);doc.rect(M,y,R-M,p.h,'F');star(X.star+5,y+14,6)}
    const b=y+17;p.n.forEach((t,i)=>put(t,X.name,b+i*12.5,10.5,INK,true));
    const fc=/critical/i.test(fl(r))?RED:AMB;
    if(p.lg){p.v.forEach((t,i)=>put(t,X.name,b+p.n.length*12.5+i*12,9.5,INK));if(p.f.length)put(p.f[0],X.flag,b,9.5,fc,true)}
    else{p.v.forEach((t,i)=>put(t,X.val,b+i*12.5,10.5,p.f.length?fc:INK,true));p.f.forEach((t,i)=>put(t,X.flag,b+i*11.5,9.5,fc,true));p.nr.forEach((t,i)=>put(t,X.norm,b+i*11.5,9.5,SOFT))}
    p.l.forEach((t,i)=>put(t,X.last,b+i*11,i&&p.hosp?8:9.5,SOFT));
    y+=p.h;doc.setDrawColor(...LINE);doc.setLineWidth(.5);doc.line(M,y,R,y);
  }
  // a very long written report runs on to the next page
  function flow(p,again){
    if(p.lg&&p.h>B-M-60){const per=Math.floor((B-M-90)/12);for(let i=0;i<p.v.length;i+=per){if(i||y+80>B){page();again()}const q={...p,v:p.v.slice(i,i+per),n:i?wrap(un(p.r.name)+' (continued)',R-X.name-10,10.5,true):p.n};q.h=16+q.n.length*12.5+q.v.length*12;if(y+q.h>B){page();again()}draw(q)}return}
    if(y+p.h>B){page();again()}draw(p);
  }
  // ---- top of page one
  doc.setFillColor(...TOP);doc.rect(0,0,W,104,'F');put('Lab results',M,52,28,[255,255,255],true);
  const ds=days.map(d=>d.d).sort(),hs=[...new Set(days.map(d=>un(d.hosp)))],span=!ds.length?'':ds[0]===ds.at(-1)?day(ds[0]):`${day(ds[0])} to ${day(ds.at(-1))}`;
  put(`${rows.length} results, ${span}`+(test?'. Made-up test patient':''),M,74,11,[226,213,245]);put(wrap(hs.join(', '),R-M,10)[0]||'',M,90,10,[226,213,245]);
  y=130;const picks=rows.filter(isStar),bad=rows.filter(r=>fl(r)).length;
  if(picks.length){doc.setFillColor(...TINT);doc.rect(M,y-11,118,16,'F');star(M+10,y-3,5);put('Starred by me',M+22,y,9.5,INK)}
  if(bad){const x=picks.length?M+134:M;put('Amber',x,y,9.5,AMB,true);put(`flagged as outside normal (${bad})`,x+36,y,9.5,SOFT)}
  if(picks.length||bad)y+=30;
  // ---- starred
  if(picks.length){
    put('Starred results',M,y+4,17,TOP,true);y+=24;heads('Collected');
    const by=[...new Set(picks.map(r=>r.t))].sort((a,b)=>un(picks.find(r=>r.t===a).name).localeCompare(un(picks.find(r=>r.t===b).name)));
    for(const t of by)for(const r of picks.filter(r=>r.t===t)){const p=plan(r,day(r.d),r.hosp);p.hosp=1;flow(p,()=>{put('Starred results, continued',M,y+4,12,TOP,true);y+=22;heads('Collected')})}
    y+=34;
  }
  // ---- everything by date
  if(y+110>B)page();
  put('All results by date',M,y+4,17,TOP,true);y+=14;
  for(const d of days){
    const rs=rows.filter(r=>r.vid===d.vid),ps=d.panels,first=rs[0]&&plan(rs[0],'');
    if(y+66+Math.min(first?first.h:20,200)>B)page();else y+=18;
    const title=more=>{put(day(d.d)+(more?', continued':''),M,y+6,13,INK,true);font(13,true);const w=doc.getTextWidth(day(d.d)+(more?', continued':''));put(wrap(d.hosp,R-M-w-90,9.5)[0]||'',M+w+10,y+6,9.5,SOFT);const n=rs.filter(r=>fl(r)).length;if(n)put(`${n} flagged`,R,y+6,9.5,AMB,true,{align:'right'});y+=24;heads('Last time')};
    title();
    if(!rs.length){put('PDF saved without separate values.',X.name,y+17,9.5,SOFT);y+=26;continue}
    for(const p of ps){const g=rs.filter(r=>r.panel===p);if(!g.length)continue;
      if(ps.length>1){const h=plan(g[0],'').h;if(y+20+Math.min(h,200)>B){page();title(1)}put(wrap(p,R-M-10,9,true)[0],M+6,y+14,9,SOFT,true);y+=20}
      for(const r of g)flow(plan(r,r.prev?un(fx(r.prev)).slice(0,22):''),()=>title(1))}
  }
  const n=doc.getNumberOfPages();for(let i=1;i<=n;i++){doc.setPage(i);put(`Made with My Labs on ${day(new Date().toLocaleDateString('en-CA'))}. Check anything important against the original report.`,M,H-24,8,SOFT);put(`${i} of ${n}`,R,H-24,8,SOFT,false,{align:'right'})}
  doc.setProperties({title:'Lab results'});return doc.output('arraybuffer');
}
