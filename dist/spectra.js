'use strict';
globalThis.Spectra=(()=>{
 const types={ir:'ATR-FTIR',h:'¹H NMR',c:'¹³C NMR',ms:'MS'};
 const ids=Object.keys(Experiments);
 const t=(zh,en)=>document.documentElement.lang==='en'?en:zh;
 function open(initial,{page,file,csv}){
  const encoded=location.hash.split('/')[2]?.split('-')||[];
  let id=ids.includes(initial)?initial:'ethanol',kind,record=0,filter='',zoom=1,center,point;
  if(Object.hasOwn(types,encoded[0])&&Experiments[id][encoded[0]]){
   kind=encoded[0];
   if(Number.isInteger(+encoded[1])&&Experiments[id][kind][+encoded[1]])record=+encoded[1];
  }
  const options=(list,current)=>list.map(([k,name])=>`<option value="${k}" ${k===current?'selected':''}>${esc(name)}</option>`).join('');
  function render(){
   const available=ids.filter(i=>!filter||Experiments[i][filter]);
   if(!available.includes(id))id=available[0];
   const d=Experiments[id],r=collection.get(id);
   if(!d[kind])kind=Object.keys(types).find(k=>d[k]);
   const hash='#spectra/'+id+'/'+kind+'-'+record;
   if(location.hash!==hash)history.replaceState(history.state,'',hash);
   const rec=d[kind][record]||d[kind][0],ir=kind==='ir',ms=kind==='ms',nmr=!ms&&!ir;
   const url=ir?'https://doi.org/10.5281/zenodo.21245871':ms?'https://massbank.eu/MassBank/RecordDisplay?id='+rec.ref:'https://bmrb.io/metabolomics/mol_summary/show_data.php?id='+rec.ref;
   const credit=ir?'Daly et al. · Zenodo · CC BY 4.0':ms?[rec.author,rec.credit,rec.rights].filter(Boolean).join(' · '):'BMRB Metabolomics · peak list '+rec.peakList;
   const note=ir?t('纯液体 · 吸光度，保留每段极值，显示点数 / 原始点数','Neat liquid · absorbance, extrema retained, displayed / original')+' '+rec.xy.length+' / '+rec.count:ms?rec.title+' · '+rec.instrument:(rec.conditions||t('条件未列出','Conditions unavailable'))+' · '+t('一维实测峰表，非连续谱','Measured 1D peak list, no line shape')+' · '+(rec.mode||t('只标峰位，等高线无强度含义','Positions only, equal sticks do not indicate intensity'));
   const unit=ir?'cm⁻¹':ms?'m/z':'δ ppm',value=ir?'Abs':ms?'I (rel.)':rec.mode;
   const names=available.map(k=>{const x=collection.get(k);return [k,t(x.zh+' · '+x.en,x.en)+'  /  '+x.cas]});
   page(t('实测谱图','Experimental spectra'),t('按技术或物质查阅原始记录。移动指针、轻触或按左右键读数。','Filter by technique or compound. Inspect points by touch, pointer or arrow keys.'),
    `<section class="panel spCard"><div class="spLine"><label>${t('技术筛选','Technique')}<select id="spFilter">${options([['',t('全部','All')+' · '+ids.length],...Object.entries(types).map(([k,v])=>[k,v+' · '+ids.filter(i=>Experiments[i][k]).length])],filter)}</select></label>
    <label>${t('物质','Compound')}<select id="spId">${options(names,id)}</select></label><a href="#m/${id}" class="link">${esc(r.formula)} ↗</a></div>
    <div class="act v2act">${Object.entries(types).filter(([k])=>d[k]&&(!filter||filter===k)).map(([k,name])=>`<button data-sp="${k}" aria-pressed="${k===kind}" class="${kind===k?'primary':'soft'}">${name}</button>`).join('')}
    ${d[kind].length>1?`<select aria-label="${t('记录','Record')}" id="spRecord">${options(d[kind].map((a,i)=>[i,a.ref]),record)}</select>`:''}</div>
    <div class="spRead"><output id="spOut"></output><button id="spZoom" class="soft">${t('局部放大','Zoom in')} ×4</button></div>
    <svg tabindex="0" role="slider" aria-label="${types[kind]} ${unit}" id="spGraph"></svg>
    <p id="spMeta">${esc(note)}</p>
    <div class="spRead"><a class="link" target="_blank" rel="noopener" href="${url}">${ms?'MassBank':ir?'Zenodo':'BMRB'} · ${esc(rec.ref)} ↗</a><button id="spCSV" class="soft">CSV ↓</button></div>
    <div class="act"><button class="soft" id="spCardBtn">${t('知识卡 3:4','Card 3:4')}</button><button class="link" id="spLink">${t('分享当前谱图','Share spectrum')}</button></div>
    <small>${esc(credit.replace(/ · CC BY( 4.0)?$/,''))} ${ir||rec.rights==='CC BY'?'<a class="link" href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0 ↗</a>':''}</small></section>
    <div class="act v2act"><a class="soft" href="#spectra/ethanol">${t('乙醇','Ethanol')} · IR / NMR</a><a class="soft" href="#spectra/caffeine">${t('咖啡因','Caffeine')} · NMR / MS</a><a class="link" href="#teaching">${t('教学示意与理论同位素簇','Teaching diagrams & isotope models')} →</a></div>`);
   $('#spFilter').onchange=e=>{filter=e.target.value;change(filter)};
   $('#spId').onchange=e=>{id=e.target.value;change(filter||kind)};
   if($('#spRecord'))$('#spRecord').onchange=e=>{record=+e.target.value;zoom=1;render()};
   document.querySelectorAll('[data-sp]').forEach(b=>b.onclick=()=>change(b.dataset.sp));
   function change(k){kind=k;record=0;zoom=1;render()}
   $('#spCardBtn').onclick=()=>AtlasShare.portrait([r],{rec,ir,ms,credit,unit,type:types[kind],read:$('#spOut').textContent});
   $('#spLink').onclick=()=>AtlasShare.copy('https://chematlas-cn.deed.page/'+location.hash);
   $('#spCSV').onclick=()=>file(id+'-'+kind+'-'+rec.ref.replace(/\.csv$/i,'')+'.csv',csv([
    ['InChIKey',d.identity],['Technique',types[kind]],['Source',url],['Record',rec.ref],['Attribution',credit],['Notes',note],['ChemAtlas',AtlasData.version],value?[unit,value]:[unit],...rec.xy.map(pair=>value?pair:[pair[0]])]),'text/csv');
   const svg=$('#spGraph'),data=rec.xy;
   point=data.reduce((j,p,i)=>p[1]>data[j][1]?i:j,0);
   center=data[point][0];
   const small=svg.clientWidth<540,W=small?345:900,H=small?235:270,l=small?62:76,R=W-24,B=H-38;
   const min=Math.min(0,...data.map(a=>a[1])),max=Math.max(...data.map(a=>a[1]));
   const y=v=>B-(B-22)*(v-min)/(max-min||1);
   let x,indices;
   function draw(){
    const pad=ir?0:Math.max((data.at(-1)[0]-data[0][0])*.045,ms?1:kind==='h'?.2:2);
    const low=data[0][0]-pad,high=data.at(-1)[0]+pad,span=(high-low)/zoom;
    const start=Math.max(low,Math.min(high-span,center-span/2));
    x=v=>l+(R-l)*(ms?(v-start)/span:1-(v-start)/span);
    indices=data.map((_,i)=>i).filter(i=>x(data[i][0])>=l-1e-6&&x(data[i][0])<=R+1e-6);
    let marks='';
    const ticks=small?4:8;
    for(let j=0;j<=ticks;j++){
     const v=start+j*span/ticks,X=x(v);
     marks+=`<path d="M${X} 16V${B}"/><text x="${X}" y="${B+18}">${+v.toFixed(span>100?0:span>5?1:2)}</text>`;
    }
    for(let j=0;j<=4;j++){
     const v=min+j*(max-min)/4;
     marks+=`<path d="M${l} ${y(v)}H${R}"/>`;
     if(value)marks+=`<text x="${l-6}" y="${y(v)+4}" text-anchor="end">${+v.toPrecision(small?2:3)}</text>`;
    }
    const path=indices.map((i,j)=>{const [v,h]=data[i],X=x(v).toFixed(2);return ir?(j?'L':'M')+X+' '+y(h).toFixed(2):'M'+X+' '+y(0)+'V'+y(h)}).join('');
    svg.setAttribute('viewBox',`0 0 ${W} ${H}`);
    svg.innerHTML=`<g text-anchor="middle" stroke="var(--border)">${marks}<text x="${W/2}" y="${H-2}">${unit}</text></g><path fill="none" d="${path}" stroke="var(--blue)" stroke-width="${ir?1.5:2}"/><path id="spCursor" stroke="var(--aqua)" stroke-dasharray="3 3"/><circle id="spDot" r="4" fill="var(--aqua)"/>`;
    svg.setAttribute('aria-valuemin',data[indices[0]][0]);svg.setAttribute('aria-valuemax',data[indices.at(-1)][0]);
    inspect(point);
   }
   function inspect(i){
    point=i;
    const [v,h]=data[i],X=x(v),Y=y(h);
    $('#spOut').textContent=(ms?+v.toFixed(5):v)+' '+unit+(value?'  ·  '+value+' '+Number(h.toPrecision(6)):'');
    svg.setAttribute('aria-valuenow',v);svg.setAttribute('aria-valuetext',$('#spOut').textContent);
    $('#spCursor').setAttribute('d',`M${X} 14V${B}`);
    $('#spDot').setAttribute('cx',X);$('#spDot').setAttribute('cy',Y);
   }
   svg.onpointermove=svg.onpointerdown=e=>{
    const X=new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse()).x;
    inspect(indices.reduce((a,i)=>Math.abs(x(data[i][0])-X)<Math.abs(x(data[a][0])-X)?i:a));
   };
   svg.onkeydown=e=>{
    if(!['ArrowLeft','ArrowRight'].includes(e.key))return;
    e.preventDefault();const i=indices.indexOf(point)+((e.key==='ArrowRight')===ms?1:-1);
    if(indices[i]!=null)inspect(indices[i]);
   };
   $('#spZoom').onclick=e=>{zoom=zoom===1?4:1;center=data[point][0];draw();e.target.textContent=zoom===1?t('局部放大 ×4','Zoom in ×4'):t('完整范围','Reset range')};
   draw();
  }
  render();
  Spectra.refresh=render;
 }
 return {open,refresh:null};
})();
