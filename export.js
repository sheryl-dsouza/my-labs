'use strict';
// Builds the printable report on the device. Nothing is sent anywhere.
function labPdf({days,rows,only,pretty=x=>x,day,fx,range,test}){
  const un=s=>String(s??'').replace(/&#(\d+);/g,(m,n)=>String.fromCharCode(n)).replace(/≥/g,'>=').replace(/≤/g,'<=').replace(/μ/g,'µ').replace(/[‐‑−]/g,'-').replace(/[^\x20-\x7e\xa0-\xff–—‘’“”•…\n]/g,'').trim();
  const doc=new jspdf.jsPDF({unit:'pt',format:'letter'}),W=612,H=792,M=36,B=H-34,R=W-M;
  const INK=[29,23,41],SOFT=[98,91,112],LINE=[222,215,232],TOP=[74,42,122],TINT=[238,231,250],AMB=[138,84,0],RED=[160,25,22];
  const X={star:M+3,name:M+16,val:262,flag:384,norm:462};
  let y=0;
  const col=c=>doc.setTextColor(...c),font=(z,b)=>{doc.setFont('helvetica',b?'bold':'normal');doc.setFontSize(z)};
  const put=(t,x,yy,z,c,b,o)=>{font(z,b);col(c);doc.text(t,x,yy,o)};
  const wrap=(t,w,z,b)=>{font(z,b);return doc.splitTextToSize(un(t),w)};
  const star=(cx,cy,r)=>{const p=[];for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,q=i%2?r*.45:r;p.push([cx+q*Math.cos(a),cy+q*Math.sin(a)])}doc.setFillColor(...TOP);doc.lines(p.slice(1).map((v,i)=>[v[0]-p[i][0],v[1]-p[i][1]]),p[0][0],p[0][1],[1,1],'F',true)};
  const isStar=r=>!only&&r.star,long=r=>!r.num&&String(r.v).length>40;
  const value=r=>un(fx(r))+(r.unit?' '+un(r.unit):''),fl=r=>un(r.flag).trim();
  const heads=()=>{const z=7;put('Test',X.name,y,z,SOFT);put('Result',X.val,y,z,SOFT);put('Flag',X.flag,y,z,SOFT);put('Normal',X.norm,y,z,SOFT);y+=3.5;doc.setDrawColor(...LINE);doc.setLineWidth(.6);doc.line(M,y,R,y)};
  const page=()=>{doc.addPage();y=M};
  function plan(r){
    const lg=long(r),n=wrap(r.name,X.val-X.name-8,8,true),v=lg?wrap(r.v,R-X.name-8,7.5):wrap(value(r),X.flag-X.val-8,8,true),f=fl(r)?wrap(fl(r),X.norm-X.flag-6,7.5,true):[],
      nr=lg?[]:wrap(range(r).replace(/^Normal /,'').replace('No range given','-'),R-X.norm-2,7.5);
    return{r,n,v,f,nr,lg,h:lg?6+n.length*9.5+v.length*9:Math.max(n.length,v.length,f.length,nr.length)*9.5+4.5};
  }
  function draw(p){
    const{r}=p;if(isStar(r)){doc.setFillColor(...TINT);doc.rect(M,y,R-M,p.h,'F')}
    const b=y+9.6;p.n.forEach((t,i)=>put(t,X.name,b+i*9.5,8,INK,true));
    const fc=/critical/i.test(fl(r))?RED:AMB;
    if(p.lg){p.v.forEach((t,i)=>put(t,X.name,b+p.n.length*9.5+i*9,7.5,INK));if(p.f.length)put(p.f[0],X.flag,b,7.5,fc,true)}
    else{p.v.forEach((t,i)=>put(t,X.val,b+i*9.5,8,p.f.length?fc:INK,true));p.f.forEach((t,i)=>put(t,X.flag,b+i*9.5,7.5,fc,true));p.nr.forEach((t,i)=>put(t,X.norm,b+i*9.5,7.5,SOFT))}
    y+=p.h;doc.setDrawColor(...LINE);doc.setLineWidth(.4);doc.line(M,y,R,y);
  }
  // a very long written report runs on to the next page
  function flow(p,again){
    if(p.lg&&p.h>B-M-50){const per=Math.floor((B-M-70)/9);for(let i=0;i<p.v.length;i+=per){if(i||y+60>B){page();again()}const q={...p,v:p.v.slice(i,i+per),n:i?wrap(un(p.r.name)+' (continued)',R-X.name-8,8,true):p.n};q.h=6+q.n.length*9.5+q.v.length*9;if(y+q.h>B){page();again()}draw(q)}return}
    if(y+p.h>B){page();again()}draw(p);
  }
  // ---- top of page one
  doc.setFillColor(...TOP);doc.rect(0,0,W,58,'F');put(only?'Starred lab results':'Lab results',M,27,17,[255,255,255],true);
  const ds=days.map(d=>d.d).sort(),hs=[...new Set(days.map(d=>un(d.hosp)))],span=!ds.length?'':ds[0]===ds.at(-1)?day(ds[0]):`${day(ds[0])} to ${day(ds.at(-1))}`;
  put(`${rows.length} results, ${span}`+(test?'. Made-up test patient':''),M,40,8,[226,213,245]);put(wrap(hs.join(', '),R-M,8)[0]||'',M,51,8,[226,213,245]);
  y=74;const picks=rows.filter(isStar),bad=rows.filter(r=>fl(r)).length;
  if(picks.length){doc.setFillColor(...TINT);doc.rect(M,y-8,80,11.5,'F');star(M+8,y-2.4,3.8);put('Starred by me',M+16,y,7.5,INK)}
  if(bad){const x=picks.length?M+92:M;put('Amber',x,y,7.5,AMB,true);put(`flagged as outside normal (${bad})`,x+27,y,7.5,SOFT)}
  y+=picks.length||bad?20:4;
  // ---- everything by date
  y-=12;
  for(const d of days){
    const rs=rows.filter(r=>r.vid===d.vid),ps=d.panels,first=rs[0]&&plan(rs[0]);
    if(y+52+Math.min(first?first.h:14,200)>B)page();else y+=12;
    const title=more=>{put(day(d.d)+(more?', continued':''),M,y+4,10,INK,true);font(10,true);const w=doc.getTextWidth(day(d.d)+(more?', continued':''));put(wrap(d.hosp,R-M-w-70,8)[0]||'',M+w+8,y+4,8,SOFT);const n=rs.filter(r=>fl(r)).length;if(n)put(`${n} flagged`,R,y+4,8,AMB,true,{align:'right'});y+=15;heads()};
    title();
    if(!rs.length){put('PDF saved without separate values.',X.name,y+10,7.5,SOFT);y+=15;continue}
    for(const p of ps){const a=rs.filter(r=>r.panel===p),g=[...a.filter(r=>r.crit),...a.filter(r=>r.flag&&!r.crit),...a.filter(r=>!r.flag)];if(!g.length)continue;
      {const h=plan(g[0]).h;if(y+15+Math.min(h,200)>B){page();title(1)}const st=isStar(g[0]);if(st){doc.setFillColor(...TINT);doc.rect(M,y,R-M,15,'F');star(X.star+5,y+7.6,4.2)}put(wrap(pretty(p),R-M-20,8.5,true)[0],st?X.name:M,y+10.6,8.5,TOP,true);y+=15}
      for(const r of g)flow(plan(r),()=>title(1))}
  }
  const n=doc.getNumberOfPages();for(let i=1;i<=n;i++){doc.setPage(i);put(`Made with My Labs on ${day(new Date().toLocaleDateString('en-CA'))}. Check anything important against the original report.`,M,H-18,6.5,SOFT);put(`${i} of ${n}`,R,H-18,6.5,SOFT,false,{align:'right'})}
  doc.setProperties({title:only?'Starred lab results':'Lab results'});return doc.output('arraybuffer');
}
