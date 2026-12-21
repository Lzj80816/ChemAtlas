'use strict';
// On-device optical recognition of a single, clear 2D line drawing.
globalThis.Optical=(()=>{
 const sq=x=>x*x,dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
 const median=a=>a.sort((x,y)=>x-y)[Math.floor(a.length/2)]||0;
 const round=x=>Math.round(x*10)/10;
 const center=a=>({x:a.reduce((s,p)=>s+p.x,0)/a.length,y:a.reduce((s,p)=>s+p.y,0)/a.length});
 const between=(a,b)=>({x:(a.x+b.x)/2,y:(a.y+b.y)/2});
 function components(mask,w,h){
   const temp=mask.slice(),items=[];
   for(let i=0;i<temp.length;i++)if(temp[i]){
     const pix=[i];temp[i]=0;let x0=w,x1=0,y0=h,y1=0;
     for(let j=0;j<pix.length;j++){
       const p=pix[j],x=p%w,y=Math.floor(p/w);
       x0=Math.min(x,x0);x1=Math.max(x,x1);y0=Math.min(y,y0);y1=Math.max(y,y1);
       for(let r=p-w;r<=p+w;r+=w)for(let k=r-1;k<=r+1;k++)if(temp[k]){temp[k]=0;pix.push(k);}
     }
     items.push({x:(x0+x1)/2,y:(y0+y1)/2,x0,y0,w:x1-x0+1,h:y1-y0+1,pix});
     if(items.length>4000)break;
   }
   return items;
 }
 function profile(c,w){
   const f=new Float32Array(144);let total=0;
   for(const p of c.pix){
     const x=Math.floor(((p%w)-c.x0+.5)/c.w*12),y=Math.floor((Math.floor(p/w)-c.y0+.5)/c.h*12);
     for(let j=Math.max(y-1,0);j<=Math.min(y+1,11);j++)for(let k=Math.max(x-1,0);k<=Math.min(x+1,11);k++)
       f[j*12+k]+=(k===x?2:1)*(j===y?2:1);
   }
   for(const v of f)total+=v*v;
   return f.map(v=>v/Math.sqrt(total));
 }
 let fontBank;
 function letters(){
   const canvas=document.createElement('canvas'),s=canvas.width=canvas.height=70,g=canvas.getContext('2d',{willReadFrequently:true});
   const list=[];
   for(const font of ['Arial','Segoe UI','Times New Roman'])for(const bold of ['','bold '])for(const label of 'ONSHFBCPrlI23'){
     g.clearRect(0,0,s,s);g.font=bold+'48px '+font;g.fillText(label,6,54);
     const bytes=g.getImageData(0,0,s,s).data;
     const c=components(Uint8Array.from({length:s*s},(_,i)=>bytes[4*i+3]>130),s,s)[0];
     if(c)list.push({label,ratio:c.w/c.h,features:profile(c,s)});
   }
   return list;
 }
 function classify(c,w){
   if(c.w<3||c.h<7||c.w>c.h*1.6||c.h>c.w*9||c.pix.length<c.w*c.h*.13)return;
   const f=profile(c,w);let best=.81;
   for(const t of fontBank??=letters()){
     const ratio=c.w/c.h/t.ratio;
     if(ratio<.53||ratio>1.8)continue;
     let score=0;for(let i=0;i<f.length;i++)score+=t.features[i]*f[i];
     score-=.14*Math.abs(Math.log(ratio));
     if(score>best){best=score;c.label=t.label;c.score=score;}
   }
 }
 function thin(m,w){
   const offsets=[-w,1-w,1,1+w,w,w-1,-1,-1-w];
   let points=[];for(let i=0;i<m.length;i++)if(m[i])points.push(i);
   for(let it=0;it<55;it++){
     let changed=0;
     for(let dir=0;dir<2;dir++){
       const del=[];
       for(const p of points){
         const a=m[p-w],b=m[p+1],c=m[p+w],d=m[p-1];
         if(dir?((a*b*d)||(a*c*d)):((a*b*c)||(b*c*d)))continue;
         let n=0,runs=0,last=m[p-1-w];
         for(const k of offsets){const x=m[p+k];n+=x;runs+=x&&!last?1:0;last=x;}
         if(n>=2&&n<=6&&runs===1)del.push(p);
       }
       for(const p of del)m[p]=0;
       changed+=del.length;points=points.filter(p=>m[p]);
     }
     if(!changed)break;
   }
   return points;
 }
 function lines(m,w){
   const points=thin(m,w),graph=new Map(),edges=[];
   for(const p of points){
     const ns=[];
     for(let j=-1;j<2;j++)for(let i=-1;i<2;i++){
       const q=p+j*w+i;
       if(q===p||!m[q]||i&&j&&(m[p+i]||m[p+j*w]))continue;
       ns.push(q);
     }
     graph.set(p,ns);
   }
   function simplify(path,a,b){
     const A=path[a],B=path[b],l=dist(A,B);
     let best=0,idx;
     for(let i=a+1;i<b;i++){
       const X=path[i];
       const d=l?Math.abs((X.y-A.y)*(B.x-A.x)-(X.x-A.x)*(B.y-A.y))/l:dist(X,A);
       if(d>best){best=d;idx=i;}
     }
     if(best>Math.max(2.4,Math.min(5,l*.04))){simplify(path,a,idx);simplify(path,idx,b);}
     else if(l>5)edges.push({a:A,b:B,len:l,mid:between(A,B),order:1});
   }
   const seen=new Set(),key=(p,q)=>Math.min(p,q)*(w+2)+Math.abs(q-p);
   function trace(p,q){
     if(seen.has(key(p,q)))return;
     const arr=[p];
     while(!seen.has(key(p,q))){
       seen.add(key(p,q));arr.push(q);const n=graph.get(q);
       if(n.length!==2)break;
       [p,q]=[q,n[0]===p?n[1]:n[0]];
     }
     if(arr.length>=5)simplify(arr.map(p=>({x:p%w,y:Math.floor(p/w)})),0,arr.length-1);
   }
   for(const [p,ns] of graph)if(ns.length!==2)for(const q of ns)trace(p,q);
   for(const [p,ns] of graph)for(const q of ns)trace(p,q);
   // Pixel staircases can introduce an intermediate vertex on a straight stroke.
   for(let i=0;i<edges.length;i++){
     const a=edges[i];
     for(let j=i+1;j<edges.length;j++){
       const b=edges[j];
       if(Math.min(dist(a.a,b.b),dist(a.b,b.a),dist(a.a,b.a),dist(a.b,b.b))>2)continue;
       const [p,q]=[[a.a,b.b],[a.b,b.a],[a.a,b.a],[a.b,b.b]].sort((u,v)=>dist(...v)-dist(...u))[0];
       if(dist(p,q)<(a.len+b.len)*.988)continue;
       edges[i]={a:p,b:q,len:dist(p,q),mid:between(p,q),order:1};edges.splice(j,1);i--;break;
     }
   }
   return edges;
 }
 function recognize(input,M,side,threshold){
   const scale=Math.min(3.2,side/Math.max(input.width,input.height)),cv=document.createElement('canvas');
   const w=cv.width=Math.round(input.width*scale)+16,h=cv.height=Math.round(input.height*scale)+16;
   const g=cv.getContext('2d',{willReadFrequently:true});g.fillStyle='white';g.fillRect(0,0,w,h);
   g.drawImage(input,8,8,w-16,h-16);
   const rgba=g.getImageData(0,0,w,h).data,gray=new Uint8Array(w*h),hist=new Uint32Array(256);
   for(let i=0;i<gray.length;i++){
     const [a,b,c]=[rgba[i*4],rgba[i*4+1],rgba[i*4+2]];
     gray[i]=Math.round(.7*Math.min(a,b,c)+.1*(a+b+c));hist[gray[i]]++;
   }
   const quant=f=>{let n=0;for(let j=0;j<256;j++)if((n+=hist[j])>f*gray.length)return j;return 255;};
   const bg=quant(.5),inv=bg<110,fg=quant(inv?.992:.003),cut=bg+(fg-bg)*threshold;
   if(Math.abs(fg-bg)<44)return {reason:'contrast'};
   const mask=new Uint8Array(w*h);
   for(let i=0;i<gray.length;i++)if(i%w>=8&&i%w<w-8&&i>=w*8&&i<w*(h-8))mask[i]=inv?gray[i]>cut:gray[i]<cut;
   const cc=components(mask,w,h);
   if(cc.length>240)return {reason:'noise'};
   const glyphs=[];
   let fragments=0;
   for(const c of cc){
     if(c.pix.length>13)classify(c,w);
     if(c.label&&c.label!=='I'&&c.label!=='l')glyphs.push(c);
     if(c.pix.length<=13||c.label&&c.label!=='I'&&c.label!=='l')for(const p of c.pix)mask[p]=0;
     if(c.pix.length>=9&&Math.max(c.w,c.h)<15)fragments++;
   }
   let raw=lines(mask,w).sort((a,b)=>b.len-a.len);
   const debug={glyph:glyphs.map(c=>[c.label,Math.round(c.x),Math.round(c.y),round(c.score)]),segs:raw.map(e=>[e.a.x,e.a.y,e.b.x,e.b.y])};
   const fail=reason=>({reason,...debug});
   if(!raw.length||raw.length>175)return fail('lines');
   const L=median(raw.filter(x=>x.len>=raw[0].len*.5).map(x=>x.len));
   debug.L=round(L);
   if(L<19||fragments>=5)return fail('detail');
   // A triple bond is often collinear with the following single bond.
   for(const e of [...raw]){
     if(!raw.includes(e))continue;
     if(e.len<1.53*L)continue;
     const cross=raw.find(b=>b!==e&&b.len>1.53*L&&dist(b.mid,e.mid)<.13*L);
     if(cross){
       const p=between(e.mid,cross.mid);
       for(const t of [e,cross])raw.splice(raw.indexOf(t),1,...[t.a,t.b].map(a=>({a,b:p,len:dist(a,p),mid:between(a,p),order:1})));
       continue;
     }
     const ux=(e.b.x-e.a.x)/e.len,uy=(e.b.y-e.a.y)/e.len;
     const partners=raw.filter(t=>t!==e&&t.len>.5*L&&t.len<1.23*L&&Math.abs((t.b.x-t.a.x)*uy-(t.b.y-t.a.y)*ux)<.10*t.len&&Math.abs((t.mid.x-e.a.x)*uy-(t.mid.y-e.a.y)*ux)<.22*L);
     if(partners.length!==2)continue;
     const P=center(partners.map(t=>dist(t.a,e.mid)<dist(t.b,e.mid)?t.a:t.b));
     if(dist(P,e.a)<.5*L||dist(P,e.b)<.5*L)continue;
     raw.splice(raw.indexOf(e),1,...[e.a,e.b].map(a=>({a,b:P,len:dist(a,P),mid:between(a,P),order:1})));
   }
   raw.sort((a,b)=>b.len-a.len);
   const bonds=[];
   for(const e of raw){
     if(e.len<L*.34)continue;
     const ux=(e.b.x-e.a.x)/e.len,uy=(e.b.y-e.a.y)/e.len;
     const other=bonds.find(q=>{
       const dx=q.mid.x-e.mid.x,dy=q.mid.y-e.mid.y;
       return Math.abs(dx*uy-dy*ux)<L*.265&&Math.abs(dx*ux+dy*uy)<.285*L&&Math.abs((q.b.x-q.a.x)*uy-(q.b.y-q.a.y)*ux)<.19*q.len;
     });
     if(other){
       other.order++;
       if(e.len>other.len*.86){
         const [a,b]=dist(other.a,e.a)<dist(other.b,e.a)?[e.a,e.b]:[e.b,e.a];
         other.a=between(other.a,a);other.b=between(other.b,b);
       }
     }else bonds.push(e);
   }
   if(!bonds.length||bonds.length>85)return fail('bonds');
   const nodes=[];
   for(const c of glyphs){
     if(c.h<.117*L||c.h>.78*L)continue;
     if(['O','N','F','S','P','B','C'].includes(c.label)){
       let label=c.label;
       if(label==='C'&&cc.some(t=>t.label==='l'&&t.x>c.x&&dist(t,c)<c.h*1.2))label='Cl';
       if(label==='B'&&glyphs.some(t=>t.label==='r'&&t.x>c.x&&dist(t,c)<c.h*1.2))label='Br';
       nodes.push({x:c.x,y:c.y,label,el:true,height:c.h,n:0});
     }
   }
   const index=p=>{
     let best=Infinity,idx=-1;
     for(let i=0;i<nodes.length;i++){
       const t=nodes[i],d=dist(t,p);
       if(d<(t.el?Math.max(.32*L,t.height*.93):.28*L)&&d<best){idx=i;best=d;}
     }
     if(idx<0)idx=nodes.push({...p,label:'C',n:0})-1;
     nodes[idx].n++;return idx;
   };
   const pairs=[];
   for(const e of bonds){
     const a=index(e.a),b=index(e.b),old=pairs.find(([i,j])=>i===a&&j===b||i===b&&j===a);
     if(old)old[2]+=e.order;
     else pairs.push([a,b,e.order]);
   }
   debug.nodes=nodes.map(t=>[t.label,round(t.x),round(t.y),t.n]);debug.pairs=pairs;
   if(nodes.some(t=>!t.n)||nodes.length>72||pairs.some(([i,j,k])=>i===j||k>3))return fail('graph');
   try{
     const mol=new M(80,100);
     for(const t of nodes){
       const i=mol.addAtom({C:6,N:7,O:8,S:16,Cl:17,Br:35,P:15,F:9,B:5}[t.label]);mol.setAtomX(i,t.x);mol.setAtomY(i,t.y);
     }
     for(const [i,j,k] of pairs){const b=mol.addBond(i,j);mol.setBondType(b,[0,1,2,4][k]);}
     mol.ensureHelperArrays(31);
     // This reader has no wedge/dash assignment. Never turn 2D coordinates into stereochemical claims.
     mol.stripStereoInformation();mol.ensureHelperArrays(31);
     if(mol.getFragments().length!==1)return fail('split');
     const smiles=mol.toIsomericSmiles().replace(/[\\/]/g,''),m=M.fromSmiles(smiles);
     m.validate();
     if(mol.getIDCode()!==m.getIDCode()&&!/[\\/]/.test(mol.toIsomericSmiles()))return fail('roundtrip');
     return {smiles,code:m.getIDCode(),...debug};
   }catch{return fail('valence');}
 }
 function read(input,M){
   // Reject unstable topology. At least two independent rasterisations must agree.
   const seen=new Map();
   for(const [side,t] of [[820,.42],[680,.49],[935,.38],[750,.53],[815,.48],[875,.44],[965,.52]]){
     const r=recognize(input,M,side,t);
     if(r.code)seen.set(r.code,{r,votes:(seen.get(r.code)?.votes||0)+1});
     if(r.code&&seen.get(r.code).votes>=3&&seen.size===1)return r;
   }
   const ranks=[...seen.values()].sort((a,b)=>b.votes-a.votes);
   return ranks[0]?.votes>=2&&ranks[0].votes>(ranks[1]?.votes||0)?ranks[0].r:{reason:'uncertain'};
 }
 return {read};
})();
