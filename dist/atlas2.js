'use strict';
globalThis.Atlas2=(()=>{
const D=AtlasData,X=AtlasExtra,site='https://chematlas-cn.deed.page/',num=n=>Number.isFinite(n)?String(+n.toPrecision(6)):'—';
const file=(n,t,m='text/plain')=>saveBlob(new Blob([t],{type:m+';charset=utf-8'}),n);
const csv=rows=>'\ufeff'+rows.map(r=>r.map(x=>'"'+String(x??'').replace(/^[=+@\t]|^-(?!\d)/,"'$&").replaceAll('"','""')+'"').join(',')).join('\r\n');
const link=(h,t)=>`<a class="soft" href="#${h}">${esc(t)}</a>`;
const group=(...html)=>'<div class="act v2act">'+html.join('')+'</div>';
const btn=(k,t,c='soft')=>`<button class="${c}" id="${k}">${t}</button>`;
const grid=rows=>'<div class="v2scroll"><table>'+rows.map((row,i)=>'<tr>'+row.map(v=>i?'<td>'+esc(String(v??'—'))+'</td>':'<th>'+esc(v)+'</th>').join('')+'</tr>').join('')+'</table></div>';
const page=(title,subtitle,body)=>{
 document.title=title+' · ChemAtlas';
 main.innerHTML=`<div class="wrap subpage v2"><div class="eyebrow">CHEMATLAS　/　2.0</div><h1>${title}</h1><p>${subtitle}</p>${body}</div>`;
};
function clipboard(s){
 if(navigator.clipboard?.writeText)navigator.clipboard.writeText(s).then(()=>notify('已复制')).catch(()=>notify('请手动选中文本复制'));
 else notify('请手动选中文本复制');
}
function preview(title,text){
 modal(title,'<textarea class="v2text" readonly rows="12"></textarea>'+group(btn('ctxCopy','复制到剪贴板','primary'),btn('ctxDown','下载 Markdown')));
 const area=$('.v2text');area.value=text;area.select();
 $('#ctxCopy').onclick=()=>{area.select();clipboard(text)};
 $('#ctxDown').onclick=()=>file('ChemAtlas.md',text,'text/markdown');
}
function measure(root,model,queue){
 const [atoms,bonds]=model,state={style:'ball',selected:[]};
 root.insertAdjacentHTML('beforeend',`<div class="v2measure"><select aria-label="三维显示" id="vStyle"><option value="ball">球棍</option><option value="stick">棍状</option><option value="cpk" ${atoms.every(a=>X.radii[a[0]])?'':'disabled'}>空间填充</option></select><select id="pickMode" aria-label="测量方式"><option value="2">测距</option><option value="3">测角</option></select><select id="vAtom" aria-label="按编号选原子"><option value="">选原子</option>${atoms.map(([s],i)=>`<option value="${i}">${s}${i+1}</option>`).join('')}</select>${btn('vClear','清空','link')}<output aria-live="polite"></output></div>`);
 const out=$('.v2measure output',root),mode=$('#pickMode',root);
 function update(){
  const a=state.selected,p=a.map(i=>atoms[i].slice(1)),v=(a,b)=>a.map((x,i)=>x-b[i]),len=a=>Math.hypot(...a);
  let t=a.map(i=>atoms[i][0]+(i+1)).join(' → ');
  if(a.length===+mode.value){
   const u=v(p[0],p[1]);
   if(a.length===2)t+=(bonds.some(([i,j])=>a.includes(i)&&a.includes(j))?' 键长 ':' 间距 ')+len(u).toFixed(3)+' Å';
   else {const w=v(p[2],p[1]),den=len(u)*len(w),cos=u.reduce((s,x,i)=>s+x*w[i],0)/den;
   t+=den?' ∠ '+(Math.acos(Math.max(-1,Math.min(1,cos)))*180/Math.PI).toFixed(1)+'°':' 坐标重合';}
  }
  out.textContent=(t||'点选原子，拖动旋转')+' · 示意构象';queue();
 }
 out.title='点击复制读数及数据版本';
 out.tabIndex=0;out.setAttribute('role','button');
 out.onclick=()=>{if(state.selected.length===+mode.value)copyText(out.textContent+' · '+document.title+' · ChemAtlas '+D.version);else notify('请先完成测量')};
 out.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();out.click()}};
 function add(i){if(state.selected.length===+mode.value)state.selected=[];if(!state.selected.includes(i))state.selected.push(i);update()}
 $('#vAtom',root).onchange=e=>{if(e.target.value!=='')add(+e.target.value);e.target.value=''};
 $('#vStyle',root).onchange=e=>{state.style=e.target.value;queue()};
 $('#vClear',root).onclick=mode.onchange=()=>{state.selected=[];update()};update();
 return {settings:state,pick(e){
  const canvas=$('canvas',root),b=canvas.getBoundingClientRect();
  const hits=(canvas.hitPoints||[]).map(p=>({...p,d:Math.hypot(e.clientX-b.left-p.x,e.clientY-b.top-p.y)})).filter(p=>p.d<=Math.max(p.r,9));
  const depth=p=>p.z+Math.sqrt(Math.max(0,p.r**2-p.d**2));
  if(hits.length)add(hits.sort((a,b)=>depth(b)-depth(a))[0].i);
 }};
}
function details(r){
 const c=D.cards[r.cas],m=X.models[r.id],d=D.molecules[r.id];
 const host=$('.evidence');if(!host)return;
 host.insertAdjacentHTML('afterbegin',group(btn('aiCard','复制给 AI','primary'),Experiments[r.id]?link('spectra/'+r.id,'实测谱图'):'',m?link('teaching/'+r.id,'谱图教学'):'',c?.sds?btn('labelPrint','标签预览'):'',`<a class="link" target="_blank" rel="noopener" href="https://github.com/Lzj80816/ChemAtlas/issues/new?title=${encodeURIComponent('数据核对 '+r.id+' '+D.version)}&body=${encodeURIComponent('CAS '+r.cas+'\n字段、建议数值与来源链接：')}">补充来源</a>`));
 if(c?.solubilityNote)host.insertAdjacentHTML('beforeend','<p>'+esc(c.solubilityNote)+' <a class="link" rel="noopener" target="_blank" href="'+esc(c.secondarySource)+'">NIOSH 来源</a></p>');
 const marks=(c?.referenceGhs||c?.ghs)?.map(k=>'<img alt="'+k+' '+esc(ghs[k]||'')+'" width="38" height="38" src="'+X.ghs[k]+'">').join('')||'';
 if(c?.referenceGhs)host.querySelector('details.auto').insertAdjacentHTML('beforebegin',`<div class="risk"><div class="vMarks">${marks}</div><strong>${esc(c.referenceSignal)} · ${c.referenceGhs.join(' ')}</strong> · <a href="${esc(c.source)}" target="_blank" rel="noopener" class="link">${esc(c.scope)} ↗</a><p>ICSC 物质级参考，尚未核对具体产品 SDS。请勿用作试剂标签。</p></div>`);
 if(c?.sds){
  $('.risk',host).insertAdjacentHTML('afterbegin','<div class="vMarks">'+marks+'</div>');
  $('.risk',host).insertAdjacentHTML('beforeend','<p>所列产品与下方物性原表可能对应不同浓度或形态，使用前请核对。'+(c.incompatible?'该产品 SDS 第 10.5 节列出的不相容材料包括 '+esc(c.incompatible)+'。':'相容性未摘录，请查 SDS 第 7、10 节。')+'</p>');
 }
 $('#aiCard').onclick=()=>preview('复制给 AI · 不会自动上传',[
  '# '+r.zh+' / '+r.en,r.formula+' · CAS '+r.cas,'SMILES '+(r.smiles||'未收录'),'InChIKey '+(d?.key||'未收录'),
  ...(c?['物性原表 '+c.scope+' '+c.source,...(c.secondarySource?[c.solubilityNote+' '+c.secondarySource]:[]),...c.fields.map(f=>f.join(' · '))]:['物性原表待核验']),
  ...(D.checks[r.cas]?['多表比对（Tm、Tb 为 K，偶极矩为 D）',JSON.stringify(D.checks[r.cas].values),...Modes.sources(r)]:[]),
  c?.sds?[c.form,c.classificationStatus,c.signal,...c.ghs,c.sds].join(' '):'产品 SDS 未核验',
  '未列条件与缺失数据请保留未知，禁止将示意构象当成实测或推测来源。','ChemAtlas '+D.version+' '+site+'#m/'+r.id].join('\n'));
 if($('#labelPrint'))$('#labelPrint').onclick=()=>{
  const qr=AtlasShare.qr(site+'#m/'+r.id).createDataURL(4,16);
  printView('辅助标签',`<section class="vLabel"><img style="float:right;width:130px" src="${qr}" alt="物质详情二维码"><h1>${esc(c.form)}</h1><p>关联物质 · ${esc(r.zh)}　${formula(r.formula)}</p><div class="vMarks">${marks}</div><h2>${esc(c.signal||'该版无需 GHS 图标')}　${c.ghs.join(' · ')}</h2><p>${c.ghs.map(k=>esc(ghs[k]||k)).join(' / ')}</p><p>日期 ______　责任人 ______</p><small>辅助识别 · 不替代原厂标签。扫码核对产品规格与 SDS 第 2、7、10 节。</small></section>`);
 };
}
const ghs={GHS01:'爆炸',GHS02:'火焰',GHS03:'氧化',GHS04:'气瓶',GHS05:'腐蚀',GHS06:'急性毒性',GHS07:'感叹号',GHS08:'健康危害',GHS09:'环境'};
function printView(title,html){
 modal(title,`<article class="vPrint">${html}<p>ChemAtlas · ${D.version}</p></article>${group(btn('printNow','打印 / 另存 PDF','primary'),btn('saveDoc','导出 HTML'))}`);
 $('#printNow').onclick=()=>window.print();
 $('#saveDoc').onclick=()=>file('ChemAtlas-report.html','<!doctype html><html lang="zh"><meta charset="utf-8"><title>'+esc(title)+'</title><style>body{font:16px/1.6 sans-serif;margin:5%}table{border-collapse:collapse}td,th{border:1px solid #cad5df;padding:5px;overflow-wrap:anywhere}svg{max-width:100%;max-height:220px}img{max-width:130px}.break{break-before:page}section{break-inside:avoid}</style><body>'+$('.vPrint').innerHTML+'</body></html>','text/html');
}
function prep(selected){
 const row=(id,t,v,unit='')=>`<label>${t} ${unit}<input id="${id}" type="number" step="any" min="0" value="${v}"></label>`;
 page('实验备料单','按配平方程计算理论需求，或按已有库存判断限量试剂。',`<section class="panel"><label>反应式<input id="eq" value="NaHCO3 + CH3COOH = CH3COONa + CO2 + H2O" maxlength="350"></label>${group(btn('balanceV','配平并生成表格','primary'),link('tools/balance','配平工具'))}<div id="recipe"></div></section>`);
 const box=$('#recipe');
 $('#eq').oninput=()=>box.textContent='反应式已更改，请重新配平。';
 $('#balanceV').onclick=()=>{
 try{
 const {left,right}=Chem.balance($('#eq').value);
 const all=[...left,...right].map(o=>({...o,...Chem.analyze(o.formula)}));
 const eq=[left,right].map(xs=>xs.map(o=>(o.coefficient===1?'':o.coefficient)+o.formula).join(' + ')).join(' → ');
 const options=all.map(o=>COMPOUNDS.filter(r=>r.signature===signature(o.counts)));
 box.innerHTML=`<h2>${esc(eq)}</h2><div class="vFields"><label>模式<select id="calcMode"><option value="target">目标倒推</option><option value="stock">现有库存</option></select></label><label>目标产物<select id="product">${right.map((x,i)=>`<option value="${i+left.length}">${esc(x.formula)}</option>`).join('')}</select></label>${row('target','目标量',1)}<label>目标单位<select id="targetUnit"><option>mol</option><option>g</option></select></label>${row('yieldV','预计产率',80,'%')}</div><p>选择结构以关联资料。质量模式按纯度校正，浓度模式直接使用有效浓度。密度须与所选产品、温度一致。</p>
 ${left.map((o,i)=>`<fieldset><legend>${esc(o.formula)}</legend><div class="vFields"><label>结构 / 来源<select id="mat${i}"><option value="">仅按式量</option>${options[i].map(r=>`<option value="${r.id}" ${(r.id===selected||options[i].length===1)?'selected':''}>${esc(r.zh)}</option>`).join('')}</select></label><label>形式<select id="type${i}"><option value="g">质量 g</option><option value="ml">溶液 mL</option></select></label>${row('pur'+i,'纯度或质量分数',100,'%')}${row('rho'+i,'密度','','g/mL')}${row('conc'+i,'有效浓度','','mol/L')}${row('stock'+i,'库存',1)}</div><small id="spec${i}"></small></fieldset>`).join('')}
 <div id="prepared" aria-live="polite"></div>`;
 function run(){
  const stock=$('#calcMode').value==='stock',result=$('#prepared');
  const get=k=>$('#'+k).value,positive=(k,max=Infinity)=>{const x=Number(get(k));if(!Number.isFinite(x)||x<=0||x>max)throw Error('请检查「'+$('#'+k).parentElement.firstChild.textContent+'」，须为正数'+(max===100?'且不超过 100%':''));return x};
  for(const t of ['target','targetUnit'])$('#'+t).disabled=stock;
  left.forEach((_,i)=>{const sol=get('type'+i)==='ml';for(const k of ['pur','rho','conc','stock'])$('#'+k+i).parentElement.hidden=k==='stock'?!stock:k==='conc'?!sol:sol;
    const c=D.cards[collection.get(get('mat'+i))?.cas];$('#spec'+i).textContent=[...(c?.fields.filter(f=>f[0]==='密度').map(f=>f.join(' '))||[]),c?.sds?c.form+' · '+(c.ghs.join(' ')||c.signal||'无需图标'):'产品 SDS 未核验'].join(' · ');
  });
  try{
   const y=positive('yieldV',100)/100,t=all[+get('product')];
   const inputs=left.map((o,i)=>{
    const r=collection.get(get('mat'+i)),c=D.cards[r?.cas],sol=get('type'+i)==='ml';
    const factor=sol?positive('conc'+i)/1000:positive('pur'+i,100)/100/all[i].mass;
    return {o,r,c,sol,factor,available:stock?positive('stock'+i)*factor:0,rho:!sol&&get('rho'+i)?positive('rho'+i):null};
   });
   const extent=stock?Math.min(...inputs.map(x=>x.available/x.o.coefficient)):positive('target')/(get('targetUnit')==='mol'?1:t.mass)/y/t.coefficient;
   const product=extent*t.coefficient*y;
   if(!Number.isFinite(product*t.mass)||!product)throw Error('结果超出数值范围');
   const summary=eq+'　'+t.formula+' '+num(product)+' mol / '+num(product*t.mass)+' g'+(stock?'　限量（含并列） '+inputs.filter(x=>Math.abs(x.available/x.o.coefficient/extent-1)<1e-9).map(x=>x.o.formula).join('、'):'');
   const table=[['物质','当量¹','所需 mol','称量 g','体积 mL','条件','产品与分类','SDS','物性出处与适用范围']];
   inputs.forEach(({r,c,o,sol,factor,rho},i)=>{
    const n=extent*o.coefficient,q=n/factor;
    if(!Number.isFinite(q)||rho&&!Number.isFinite(q/rho))throw Error('输入超出数值范围');
    table.push([r?.zh||o.formula,num(o.coefficient/left[0].coefficient),num(n),sol?'—':num(q),sol?num(q):rho?num(q/rho):'未填密度', (sol?get('conc'+i)+' mol/L':get('pur'+i)+'%'+(rho?' · '+rho+' g/mL':''))+(stock?' · 库存 '+get('stock'+i)+(sol?' mL':' g'):''),c?.sds?c.form+' '+(c.ghs.join(' ')||c.signal||'无需图标'):'待核验',c?.sds||'',c?c.scope+' '+c.source:'']);
   });
   const note='¹ 以首种反应物为 1 当量。产率 '+num(y*100)+'%。试剂规格请自行核对，来源只供参考。仅计量估算，不判断反应可行性。ChemAtlas '+D.version;
   result.innerHTML='<h3>'+esc(summary)+'</h3>'+grid(table.map(r=>r.slice(0,7)))+'<p>'+note+'</p>'+group(btn('recipeCSV','导出 CSV','primary'),btn('recipeMD','Markdown / 复制给 AI'));
   $('#recipeCSV').onclick=()=>file('reagents.csv',csv([[summary],...table,[note]]),'text/csv');
   $('#recipeMD').onclick=()=>preview('备料单',summary+'\n\n'+[table[0],table[0].map(()=>'---'),...table.slice(1)].map(r=>'| '+r.join(' | ')+' |').join('\n')+'\n\n'+note);
  }catch(e){result.textContent=e.message}
 }
 box.oninput=run;run();
 }catch(e){box.textContent=e.message}
 };if(!collection.has(selected))$('#balanceV').click();
}

function drawing(){
 page('结构画板','轻点放置原子，依次相连。点已有原子可闭环，点键修改键级。仅支持常见中性单分子。',`<section class="panel">
 ${group('<select aria-label="元素" id="elementV">'+['C','O','N','F','Cl','Br','I','S'].map(s=>'<option>'+s+'</option>').join('')+'</select>','<select aria-label="键级" id="bondV"><option value="1">单键</option><option value="2">双键</option><option value="3">三键</option></select>',btn('detach','取消选中'),btn('backV','撤销'),btn('clearV','清空'),btn('ringV','苯环模板'),btn('ethV','乙醇示例'))}
 <svg id="sketch" viewBox="0 0 560 300" role="application" aria-label="分子编辑区"></svg>
 <div id="answerV" aria-live="polite"></div></section>`);
 let atoms=[],edges=[],sel=-1,history=[];
 const svg=$('#sketch'),result=$('#answerV'),val={C:4,O:2,N:3,F:1,Cl:1,Br:1,I:1,S:2};
 function record(){history.push(structuredClone({atoms,edges,sel}));if(history.length>100)history.shift()}
 const bond=()=>+$('#bondV').value;
 svg.onclick=e=>{
  const t=e.target.closest('[data-node],[data-edge]'),p=new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse());
  record();
  if(t?.hasAttribute('data-edge'))edges[t.dataset.edge][2]=bond();
  else{
   let i=t?+t.dataset.node:atoms.findIndex(a=>Math.hypot(a.x-p.x,a.y-p.y)<30);
   if(i<0){
    if(atoms.length>=40)return notify('轻量画板最多支持 40 个原子');
    i=atoms.length;atoms.push({x:Math.max(20,Math.min(540,p.x)),y:Math.max(20,Math.min(280,p.y)),s:$('#elementV').value});
   }
   if(i===sel)sel=-1;
   else{
    if(sel>=0){const old=edges.find(([a,b])=>a===sel&&b===i||a===i&&b===sel);if(old)old[2]=bond();else edges.push([sel,i,bond()])}
    sel=i;
   }
  }
  draw();
 };
 $('#detach').onclick=()=>{sel=-1;draw()};
 $('#backV').onclick=()=>{if(history.length)({atoms,edges,sel}=history.pop());draw()};
 $('#clearV').onclick=()=>{record();atoms=[];edges=[];sel=-1;draw()};
 $('#ringV').onclick=()=>{record();atoms=Array.from({length:6},(_,i)=>({s:'C',x:280+100*Math.cos(i*Math.PI/3),y:150+100*Math.sin(i*Math.PI/3)}));edges=atoms.map((_,i)=>[i,(i+1)%6,1+i%2]);sel=-1;draw()};
 $('#ethV').onclick=()=>{record();atoms=['C','C','O'].map((s,i)=>({s,x:170+110*i,y:i===1?115:175}));edges=[[0,1,1],[1,2,1]];sel=-1;draw()};
 function draw(){
  svg.innerHTML=edges.map(([a,b,n],i)=>{
   const u=atoms[a],v=atoms[b],d=Math.hypot(u.x-v.x,u.y-v.y);
   return `<g data-edge="${i}" transform="translate(${u.x} ${u.y}) rotate(${Math.atan2(v.y-u.y,v.x-u.x)*180/Math.PI})"><path d="M0 0H${d}" stroke="transparent" stroke-width="24"/>${Array.from({length:n},(_,j)=>`<path d="M0 ${(j-(n-1)/2)*7}H${d}" stroke="currentColor" stroke-width="3"/>`).join('')}</g>`;
  }).join('')+atoms.map(({s,x,y},i)=>`<g data-node="${i}" transform="translate(${x} ${y})"><circle r="19" stroke="${sel===i?'var(--blue)':'var(--border)'}" stroke-width="3" fill="var(--paper)"/><text y="7" text-anchor="middle" fill="currentColor" font-size="21">${s}</text></g>`).join('');
  if(!atoms.length){result.textContent='从空白处开始，或载入示例。';return}
  const adj=atoms.map(()=>[]),h=atoms.map(a=>val[a.s]);
  edges.forEach(([i,j,n],e)=>{adj[i].push([j,n,e]);adj[j].push([i,n,e]);h[i]-=n;h[j]-=n});
  if(h.some(n=>n<0)){result.textContent='原子超过当前支持的价态，请修改键级或撤销。';return}
  let ring=0,seen=new Set(),used=new Set(),kids=atoms.map(()=>[]),suffix=atoms.map(()=>''),counts={},bondChar=['','','=','#'];
  function visit(i){
   seen.add(i);counts[atoms[i].s]=(counts[atoms[i].s]||0)+1;
   for(const [j,n,e] of adj[i]){
    if(used.has(e))continue;used.add(e);
    if(seen.has(j)){ring++;const k=(ring>9?'%':'')+ring;suffix[i]+=bondChar[n]+k;suffix[j]+=k}
    else{kids[i].push([j,n]);visit(j)}
   }
  }
  visit(0);
  if(seen.size!==atoms.length){result.textContent='存在断开的片段。选择一个末端，再点击另一段连接。';return}
  function encode(i){return atoms[i].s+suffix[i]+kids[i].map(([j,n],k)=>{let s=bondChar[n]+encode(j);return k===kids[i].length-1?s:'('+s+')'}).join('')}
  const sm=encode(0),H=h.reduce((a,b)=>a+b,0);if(H)counts.H=H;
  const mf=Object.keys(counts).sort((a,b)=>('CH'.includes(a)?'0'+a:'1'+a).localeCompare('CH'.includes(b)?'0'+b:'1'+b)).map(k=>k+(counts[k]>1?counts[k]:'')).join('');
  const matches=COMPOUNDS.filter(r=>r.signature===signature(counts));
  function same(m){
   if(!m||m.atoms.length!==atoms.length||m.edges.length!==edges.length)return false;
   let steps=0;const order=[...seen],mapped=[],taken=new Set();
   function fit(k){
    if(k===order.length)return true;
    if(++steps>8000)return false;
    let i=order[k];
    for(let j=0;j<m.atoms.length;j++){
     if(m.atoms[j]!==atoms[i].s||taken.has(j))continue;
     if(adj[i].some(([b,n])=>mapped[b]!==undefined&&!m.edges.some(([x,y,z])=>z===n&&(j===x&&mapped[b]===y||j===y&&mapped[b]===x))))continue;
     mapped[i]=j;taken.add(j);if(fit(k+1))return true;delete mapped[i];taken.delete(j);
    }return false;
   }return fit(0)
  }
  const hit=matches.filter(r=>same(X.models[r.id]));
  result.innerHTML=`<h2>${formula(mf)}　${num(Chem.analyze(mf).mass)} g/mol</h2><code>${sm}</code><p>${hit.length?'相同连接关系 · 未区分立体构型':'未找到相同连接关系，芳香键与价态可能影响匹配'}</p>${hit.map(r=>`<p>${link('m/'+r.id,r.zh)} ${esc(D.molecules[r.id]?.key||'')}</p>`).join('')}${group(link('synth/sketch/'+encodeURIComponent(sm),'按 SMILES 推导'),link('find/'+encodeURIComponent(mf),'按分子式查询'),btn('copySm','复制 SMILES'),`<a target="_blank" rel="noopener" href="https://pubchem.ncbi.nlm.nih.gov/#query=${encodeURIComponent(sm)}">联网查 PubChem ↗</a>`)}`;
  $('#copySm').onclick=()=>clipboard(sm);
 }draw();
}
function paper(pool){
 page('自定义组卷','选择 1–5 题用于课堂连答，或一次打印更多题目。答案独立分页。',`<section class="panel">${group('<select id="pTopic" aria-label="筛选专题"><option value="">所有专题</option>'+[...new Set(pool.map(x=>x.topic))].map(t=>'<option>'+esc(t)+'</option>').join('')+'</select>',btn('pSelect','选中当前专题'),btn('pReset','清空'))}${pool.map((q,i)=>`<label class="exam"><input type="checkbox" data-idx="${i}"> ${q.topic} · ${q.prompt}　${q.pair.map(r=>r.zh).join(' / ')}</label>`).join('')}${group(btn('pStart','生成连答','primary'),btn('pPrint','打印题目与答案'),'<output id="pCount"></output>')}</section>`);
 const fields=$$('input[data-idx]'),selected=()=>fields.filter(e=>e.checked).map(e=>pool[e.dataset.idx]);
 const count=()=>$('#pCount').textContent='已选 '+selected().length+' 题';
 $('#pTopic').onchange=e=>fields.forEach((x,i)=>x.parentElement.hidden=!!e.target.value&&pool[i].topic!==e.target.value);
 fields.forEach(e=>e.onchange=count);
 $('#pSelect').onclick=()=>{fields.forEach(e=>{if(!e.parentElement.hidden)e.checked=true});count()};
 $('#pReset').onclick=()=>{fields.forEach(e=>e.checked=false);count()};
 $('#pStart').onclick=()=>{const qs=selected();if(!qs.length||qs.length>5)return notify('连答请选择 1–5 题');location.hash='quiz/v1/'+qs.map(q=>q.id+'l').join('.')+'~'+Date.now().toString(36)};
 const printSelected=qs=>{
  if(!qs.length)return notify('请先选题');
  printView('课堂练习','<h1>结构与性质　姓名 ________</h1>'+qs.map((q,i)=>`<section><h3>${i+1}. ${q.prompt}</h3><div style="display:flex">${q.pair.map((r,j)=>'<div style="width:48%">'+(j?'B':'A')+drawingSVG(STRUCTURES[r.id][0],'结构')+'</div>').join('')}</div></section>`).join('')+'<h2 class="break">答案与解析</h2>'+qs.map((q,i)=>`<p>${i+1}. ${q.binary?(q.answer==='yes'?'是':'否'):(q.pair[0].id===q.answer?'A':'B')}　${q.why}</p>`).join(''));
 };
 $('#pPrint').onclick=()=>printSelected(selected());
 window.onbeforeprint=()=>{
  if(!$('#pPrint')||$('#modal').open)return;
  const qs=selected();printSelected(qs.length?qs:fields.filter(e=>!e.parentElement.hidden).map(e=>pool[e.dataset.idx]));
  if($('#modal').open)$('#modal').dataset.autoPrint='yes';
 };
 count();
}

const examples={
 'ethyl-acetate':[[[4.12,'OCH₂ · q · 2H',[1]],[2.05,'COCH₃ · s · 3H',[5]],[1.26,'CH₃ · t · 3H',[0]]],[[1740,'酯羰基',[3,4]],[1200,'C–O',[1,2,3]]]],
 acetone:[[[2.17,'两个等价甲基 · s · 6H',[0,3]]],[[1715,'酮羰基',[1,2]]]],
 ethanol:[[[3.72,'CH₂ · q · 2H',[1]],[1.25,'CH₃ · t · 3H',[0]]],[[3350,'醇羟基宽带',[2]],[1050,'C–O',[1,2]]]],
 methanol:[[[3.49,'CH₃ · s · 3H',[0]]],[[3350,'醇羟基宽带',[1]]]],
 'acetic-acid':[[[2.10,'CH₃ · s · 3H',[0]]],[[1710,'羧基 C=O',[1,2]],[3000,'羧酸 O–H 宽带',[3]]]],
 benzene:[[[7.36,'芳香氢 · s · 6H',[0,1,2,3,4,5]]],[[3030,'芳香 C–H',[0,1,2,3,4,5]],[1600,'芳环骨架',[0,1,2,3,4,5]]]],
 toluene:[[[2.36,'甲基 · s · 3H',[0]],[7.17,'芳香氢 · m',[2,3,4,5,6]],[7.25,'芳香氢 · m',[2,3,4,5,6]]],[[3030,'芳香 C–H',[2,3,4,5,6]]]]
};
function spectra(id='ethyl-acetate'){
 if(!X.models[id]||!collection.has(id))id='ethyl-acetate';
 const r=collection.get(id),m=X.models[id],modes=examples[id],model=STRUCTURES[id][2];
 page('谱图教学','参考峰、官能团示意与理论同位素簇分开显示。点击峰位查看归属。',`<section class="panel"><div class="vFields"><label>物质<select id="spectralM">${[...new Set([...Object.keys(examples),...Object.keys(X.models)])].map(k=>`<option value="${k}" ${id===k?'selected':''}>${esc(collection.get(k).zh)} · ${examples[k]?'三种视图':'同位素簇'}</option>`).join('')}</select></label></div>${group(modes?btn('nmr','¹H NMR')+btn('ir','IR'):'',btn('ms','MS · 同位素簇'),link('m/'+id,'查看分子'))}<div class="specgrid"><div><div id="sPlot"></div><div class="act" id="peaks"></div><h3 id="peakInfo"></h3></div><div><canvas id="peakCanvas" aria-label="归属原子编号"></canvas><p id="marked"></p></div></div><p id="specNote"></p></section>`);
 $('#spectralM').onchange=e=>location.hash='teaching/'+e.target.value;
 function plot(k){
  const ms=k==='ms',ir=k==='ir',p=ms?m.ms.map(([x,y])=>[x,'相对丰度 '+y+'%',[],y]):modes[+ir];
  const min=ms?p[0][0]-1:ir?4000:10,max=ms?p.at(-1)[0]+1:ir?500:0,unit=ms?'m/z':ir?'cm⁻¹':'ppm';
  const x=v=>42+(v-min)/(max-min)*515;
  $('#sPlot').innerHTML=`<svg viewBox="0 0 600 230" aria-label="${unit}"><path d="M42 12V182H557" stroke="var(--sub)" fill="none"/>${Array.from({length:6},(_,i)=>`<text x="${42+i*103}" y="209" fill="currentColor" text-anchor="middle">${num(min+(max-min)*i/5)}</text>`).join('')}${p.map(([v,n,a,y],i)=>`<path data-p="${i}" d="M${x(v)} 181V${181-1.48*(ms?y:90)}" stroke="var(--blue)" stroke-width="6"/>`).join('')}</svg>`;
  $('#peaks').innerHTML=p.map(([v],i)=>`<button class="soft" data-p="${i}">${v} ${unit}</button>`).join('');
  function select(i){
   const [x,n,a]=p[i];$('#peakInfo').textContent=x+' '+unit+' · '+n;
   $$('.specgrid [data-p]').forEach(e=>e.classList.toggle('activeP',+e.dataset.p===i));
   const valid=model&&m.atoms.every((s,j)=>s===model[0][j]?.[0]);
   if(model)drawMolecule($('#peakCanvas'),model,{selected:valid?a:[],dark:document.documentElement.dataset.theme==='dark'});
   else $('#peakCanvas').replaceWith(Object.assign(document.createElement('div'),{id:'peakCanvas',innerHTML:drawingSVG(STRUCTURES[id][0],r.zh)}));
   $('#marked').textContent=ms?'完整分子的理论分布，不指认碎片。':valid?'编号标示归属重原子 · 示意构象':'请按峰表文字核对归属。';
  }
  $$('.specgrid [data-p]').forEach(el=>el.onclick=el.onpointerenter=el.onfocus=()=>select(+el.dataset.p));
  $('#specNote').innerHTML=ms?'按 RDKit '+X.rdkit+' 天然同位素丰度卷积，单电荷分子离子假设，整数质量，以最高峰为 100。不预测实际电离、加合物或碎片。':ir?'依据 <a class="link" href="https://openstax.org/books/organic-chemistry/pages/12-7-interpreting-infrared-spectra" target="_blank" rel="noopener">OpenStax 官能团频段</a> 选取教学示意峰。位置近似，等高线只标位置，不表示实测强度。':'CDCl₃ 中部分参考位移 · <a class="link" target="_blank" rel="noopener" href="https://nmrcentral.com/spectra-atlas/">参考峰表</a>。只绘中心位置，未模拟积分、分裂和交换氢。溶剂、浓度及温度会影响峰位。';
  select(0);
 }
 for(const k of ['ir','nmr','ms'])if($('#'+k))$('#'+k).onclick=()=>plot(k);plot(modes?'nmr':'ms');
}
function process(g,r,table,tower,known){
 const M=FlowModel,b=$('#bench'),scan=tower&&['ideal','nrtl'].includes(g.method);
 b.insertAdjacentHTML('beforeend',group(btn('flowDoc','工程报告'),btn('flowAI','复制工况给 AI'),scan?btn('sweep','回流比扫描','primary'):'')+'<div id="sweepOut"></div>');
 if(g.pair.includes('7732185'))b.insertAdjacentHTML('beforeend','<p class="vNote"><strong>H₂O</strong> · <a class="link" target="_blank" rel="noopener" href="https://iapws.org/public/documents/UWTF-/IF97-Rev.pdf#page=34">IAPWS-IF97 R4 ↗</a> · <span>水的饱和蒸气压</span> · <a class="link" target="_blank" rel="noopener" href="https://www.nist.gov/system/files/documents/srd/NISTIR5078-Tab1.pdf">NISTIR 5078 ↗</a> · <span>多组分汽化热插值 0.01–200 °C</span></p>');
 const units=()=>[['设备','参数（模型内部字段与单位）'],...g.nodes.map(u=>[M.label(u),Object.entries(u.p).map(([k,v])=>{const f=M.fields(u.type,g.method,g)?.[k];return (f?.[0]||k)+' '+JSON.stringify(v)+(f?.[4]||'')}).join(' / ')])];
 const text=()=>[g.method.toUpperCase()+' · '+(r.ok?'已求解':'未通过求解')+' · '+(known?'能量项见衡算':'反应焓或能量数据不完整'),'稳态教学估算。外推、共沸和电解质需要另行验证。',D.version].join(' ');
 $('#flowAI').onclick=()=>preview('工况与模型参数',text()+'\n'+JSON.stringify({graph:g,results:table},null,2));
 function network(){
  if(!g.nodes.length)return '';
  const id=n=>g.nodes.find(x=>x.id===n),xs=g.nodes.map(u=>u.x),ys=g.nodes.map(u=>u.y);
  return `<svg viewBox="${Math.min(...xs)-5} ${Math.min(...ys)-10} ${Math.max(...xs)-Math.min(...xs)+165} ${Math.max(...ys)-Math.min(...ys)+65}">${g.edges.map(([a,,b])=>`<path stroke="#3774ce" stroke-width="3" d="M${id(a).x+75} ${id(a).y+20}L${id(b).x+75} ${id(b).y+20}"/>`).join('')}${g.nodes.map(u=>`<g transform="translate(${u.x} ${u.y})"><rect width="150" height="40" rx="7" fill="#e3f2ff" stroke="#458dca"/><text x="75" y="26" text-anchor="middle" fill="#143755">${esc(M.label(u))}</text></g>`).join('')}</svg>`;
 }
 const streams=[['来源设备','出口','去向','物流（模型字段）']];
 if(r.ok)for(const u of g.nodes)(r.results.get(u.id)?.out||[]).forEach((s,j)=>{
   const target=g.edges.find(e=>e[0]===u.id&&e[1]===j);
   streams.push([M.label(u),j+1,target?M.label(g.nodes.find(n=>n.id===target[2])):'外送',JSON.stringify(s)]);
 });
 $('#flowDoc').onclick=()=>printView('流程模拟报告','<h1>流程模拟报告</h1><p>'+esc(text())+'</p>'+network()+'<p>物系标识 '+esc(JSON.stringify(g.pair||g.components||[]))+'</p>'+grid(units())+grid(table)+grid(streams)+($('#sweepOut .vScan')?.innerHTML||''));
 if(!scan)return;
 $('#sweep').onclick=()=>{
 const o=$('#sweepOut');o.innerHTML=`<div class="vFields"><label>起点<input type="number" step="0.1" id="rLow" value="1.2"></label><label>终点<input type="number" step="0.1" id="rHigh" value="5"></label>${btn('scanRun','扫描 11 点','primary')}</div><div id="scanData" aria-live="polite"></div>`;
 $('#scanRun').onclick=async()=>{
  const lo=+$('#rLow').value,hi=+$('#rHigh').value,box=$('#scanData'),run=$('#scanRun');
  if(!(lo>=.3&&hi>lo&&hi<=6))return notify('范围须递增且介于 0.3 和 6 之间');
  const data=[],base=structuredClone(g);run.disabled=true;
  for(let i=0;i<=10;i++){
   if(!box.isConnected)return;
   const ratio=+(lo+(hi-lo)*i/10).toFixed(6);
   box.textContent='正在求解 '+(i+1)+' / 11';
   await new Promise(f=>setTimeout(f,0));
   try{
    const test=structuredClone(base);test.nodes.find(n=>n.id===tower.id).p.R=ratio;
    const result=M.solve(M.validate(test)),u=result.results.get(tower.id);
    if(!result.ok||!u?.out[0]?.F)throw Error();
    data.push([ratio,100*u.out[0].b/u.out[0].F,result.audit?.known===false?null:result.duty,u.column?.azeo?.length?'注意共沸':'已求解']);
   }catch{data.push([ratio,null,null,'未求解'])}
  }
  run.disabled=false;
  function chart(j,label,color){
   const ys=data.map(row=>row[j]).filter(Number.isFinite);if(!ys.length)return '<p>'+label+' 无可用数据</p>';
   const low=Math.min(...ys),high=Math.max(...ys),x=i=>92+i*46,y=v=>high===low?85:145-(v-low)/(high-low)*115;
   const paths=data.map((row,i)=>Number.isFinite(row[j])?`${i&&Number.isFinite(data[i-1][j])?'<line x1="'+x(i-1)+'" y1="'+y(data[i-1][j])+'" x2="'+x(i)+'" y2="'+y(row[j])+'" stroke="'+color+'" stroke-width="3"/>':''}<circle cx="${x(i)}" cy="${y(row[j])}" r="5" fill="${color}"><title>R ${row[0]} · ${num(row[j])}</title></circle>`:'').join('');
   return `<h3>${label}</h3><svg viewBox="0 0 600 190"><g fill="currentColor" font-size="15"><text x="3" y="33">${num(high)}</text><text x="3" y="148">${num(low)}</text><text x="84" y="175">${lo}</text><text x="520" y="175">${hi}</text><text x="285" y="175">回流比 R</text></g>${paths}</svg>`;
  }
  const rows=[['回流比','塔顶 B / %','流程净热负荷 / kW','状态'],...data];
  box.innerHTML='<div class="vScan"><p>仅改变首座精馏塔的回流比。净热负荷不能直接解释为再沸器能耗。失效点留空。</p>'+chart(1,rows[0][1],'#2866d9')+chart(2,rows[0][2],'#12998b')+grid(rows.map(row=>row.map(v=>typeof v==='number'?num(v):v)))+'</div>'+group(btn('scanCSV','导出扫描 CSV'));
  $('#scanCSV').onclick=()=>file('sensitivity.csv',csv(rows),'text/csv');
 };$('#scanRun').click();
 };
}

function englishCard(r){
 const c=D.cards[r.cas],d=D.molecules[r.id];
 page(esc(r.en),esc(r.zh)+' · '+formula(r.formula)+' · CAS '+esc(r.cas),
  `<section class="panel"><div class="specgrid"><div>${drawingSVG(STRUCTURES[r.id][0],r.en)}</div><div><h2>${num(r.mass)} g/mol</h2><p>SMILES　${esc(r.smiles||'N/A')}</p><p>InChIKey　${esc(d?.key||'N/A')}</p><p>${c?'Original property source checked':D.checks[r.cas]?'Compared property tables':'Property review pending'} · ${esc(D.version)}</p>${c?'<a class="link" href="'+esc(c.source)+'" target="_blank" rel="noopener">Property source ↗</a>':''}</div></div><p>${c?.sds?'Specific product only · '+esc(c.form)+' · '+esc(c.ghs.join(' / ')||(c.classificationStatus==='not_classified'?'Not classified in cited SDS':'See section 2'))+' <a class="link" href="'+esc(c.sds)+'" target="_blank" rel="noopener">Product SDS ↗</a>':'No reviewed product SDS. Verify the supplier, concentration and region.'}</p>${group(link('en','All compounds'),link('m/'+r.id,'中文 / Full record'),btn('enCopy','Copy identifiers'))}</section>`);
 $('#enCopy').onclick=()=>copyText([r.en,r.formula,r.cas,r.smiles,d?.key,site+'#en/'+r.id,D.version].filter(Boolean).join('\n'));
}
function hub(en=false){
 if(en){
  page('Molecular index','Search the local library by name, formula, CAS number or InChIKey. Source cards open in Chinese.',`<section class="panel"><div class="act"><a href="#hub" class="soft">中文</a>${link('draw','Draw molecule')}${link('prep','Reagents')}${link('spectra','Spectra')}</div><input id="enQuery" type="search" aria-label="Search molecules" placeholder="Ethanol, C2H6O, CAS…"><div id="enResults"></div></section>`);
  const q=$('#enQuery');
  q.oninput=()=>{
   const term=q.value.trim().toLowerCase();
   const hits=COMPOUNDS.filter(r=>[r.en,r.zh,r.cas,r.formula,D.molecules[r.id]?.key].some(x=>x?.toLowerCase().includes(term)));
   $('#enResults').innerHTML='<p>'+hits.length+' compounds</p>'+hits.map(r=>`<a class="indexLine" href="#en/${r.id}"><b>${esc(r.en)}</b><span>${formula(r.formula)} · ${esc(r.cas)}</span><small>${num(r.mass)} g/mol · ${D.cards[r.cas]?.sds?'Product SDS':'Check source'}</small></a>`).join('');
  };q.oninput();return;
 }
 const paths=[
 ['高中有机 · 结构与性质','从同分异构到沸点，最后完成课堂测试。',['draw','画键线式'],['compare/ethanol/dimethyl-ether','比较异构体'],['quiz','连答小测']],
 ['大学有机 · 从结构到光谱','从乙酸乙酯开始，核对原子与特征峰。',['m/ethyl-acetate','查看 3D'],['teaching','谱图归属'],['stereo','立体化学']],
 ['实验室 · 记录与复核','先核对产品规格，再计算用量、导出。',['library/全部/props','物性库'],['prep','实验备料单'],['favorites','我的收藏']],
 ['化工原理 · 分离过程','观察塔内流动，在流程图选择精馏示例并扫描回流比。',['lab/distillation','精馏塔'],['lab/flowsheet/nrtl','乙醇与水'],['lab/flowsheet','流程设计']],
 ['教师 · 课堂练习','自由选题，导出带答案的练习卷。',['paper','选题组卷'],['quiz','专题小测'],['study','拍照解题']],
 ['资源 · 离线使用','数据版 '+D.version+'，按需缓存全部本地识图与文献数据。',['offline','离线管理'],['en','English index'],['synth','合成路线']]
 ];
 page('学习路径与实验工具','按任务选择入口，所有工具共用物质库与数据版本。','<div class="vPaths">'+paths.map(([name,desc,...items])=>`<section class="panel"><h2>${name}</h2><p>${desc}</p>${group(...items.map(([k,t])=>link(k,t)))}</section>`).join('')+'</div>');
}
function stereo(){
 const ids=Object.keys(X.models).filter(k=>X.models[k].stereo.length&&STRUCTURES[k][2]);
 page('立体化学 · R/S 与 E/Z','标识由 RDKit 从已指定构型的 SMILES 读取。原子编号按结构数据顺序，旋转模型不改变构型。',`<section class="panel"><div class="vFields"><label>选择分子<select id="stM">${ids.map(k=>`<option value="${k}">${collection.get(k).zh}</option>`).join('')}</select></label><label>旋转角度<input type="range" id="rot" min="0" max="360" value="20"></label></div><div class="specgrid"><canvas id="stA"></canvas><canvas id="stB"></canvas></div><div id="stDesc"></div><p>手性中心按 CIP 规则排序，将最低优先级朝后，前三位顺时针为 R，逆时针为 S。双键两侧较高优先级基团在同侧为 Z，异侧为 E。编号提示标出构型对应原子。</p></section>`);
 function run(){
  const id=$('#stM').value,b=id==='cis-2-butene'?'trans-2-butene':id==='trans-2-butene'?'cis-2-butene':id;
  [id,b].forEach((k,i)=>drawMolecule($(i?'#stB':'#stA'),STRUCTURES[k][2],{yaw:+$('#rot').value*Math.PI/180+(i&&b===id?Math.PI:0),selected:X.models[k].stereo.flatMap(v=>v.match(/\d+/g).map(x=>+x-1))}));
  $('#stDesc').innerHTML=group(...[id,b].map((k,i)=>link('m/'+k,(i?'右 · ':'左 · ')+collection.get(k).zh+' '+X.models[k].stereo.join(', '))))+(id===b?'同一分子的相反视角':'双键构型对照');
 }
 $('#stM').onchange=$('#rot').oninput=run;run();
}
function offline(){
 page('离线管理','先联网打开一次，浏览器支持时可从菜单安装到桌面。下载的内容仅保存在本机。',`<section class="panel" id="offPanel"><h2>基础资源</h2><p id="offStatus">正在检查…</p><h2>识图与文献</h2><p>按需下载约 8 MB。外部数据库、远程复核仍需联网。</p>${group(btn('moreOff','下载扩展数据','primary'),btn('clearOff','清除扩展数据'))}<progress value="0" max="1"></progress><p id="offMsg" aria-live="polite"></p></section>`);
 const available=location.protocol!=='file:'&&'serviceWorker'in navigator&&'caches'in window;
 if($('#zip22')){const a=$('#zip22').cloneNode(true);a.removeAttribute('id');a.className='link';$('#offPanel').prepend(a)}
 const status=$('#offStatus'),msg=$('#offMsg'),a=$('#moreOff'),b=$('#clearOff'),bar=$('#offPanel progress');
 if(!available){status.textContent=location.protocol==='file:'?'本地文件模式。离线单文件包包含本地资料。':'当前环境不支持离线缓存。';a.disabled=b.disabled=true;return}
 const name='atlas-extra-'+D.version;
 const data=Object.values(ATLAS_READERS).map(v=>v[0]);
 async function count(){const c=await caches.open(name);bar.max=data.length;bar.value=(await Promise.all(data.map(p=>c.match(p)))).filter(Boolean).length;msg.textContent='已缓存 '+bar.value+' / '+data.length+' 个资源'}
 count().catch(()=>msg.textContent='无法访问本地缓存');
 status.textContent='等待基础缓存就绪…';navigator.serviceWorker.ready.then(()=>status.textContent='已启用本地缓存 · '+D.version);
 setTimeout(()=>{if(status.textContent.startsWith('等待'))status.textContent='缓存尚未就绪，请联网刷新或使用离线包。'},18000);
 b.onclick=async()=>{await caches.delete(name);await count()};
 a.onclick=async()=>{
  a.disabled=b.disabled=true;
  try{const c=await caches.open(name);
   for(const [path,sha] of Object.values(ATLAS_READERS)){
    const res=await fetch(path,{cache:'reload'});if(!res.ok)throw Error();
    const hash=await crypto.subtle.digest('SHA-256',await new Response(res.clone().body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
    if(Array.from(new Uint8Array(hash),x=>x.toString(16).padStart(2,'0')).join('')!==sha)throw Error();
    await c.put(path,res);await count()
   }
  }catch{msg.textContent='下载或校验失败，可重试。已完成项保留。'}finally{a.disabled=b.disabled=false}
 };
}
function route(key,arg){
 const f=({prep:()=>prep(arg),drawing,draw:drawing,hub:()=>hub(),en:()=>arg&&collection.has(arg)?englishCard(collection.get(arg)):hub(true),spectra:()=>Spectra.open(arg,{page,file,csv}),teaching:()=>spectra(arg),offline,stereo});
 if(!Object.hasOwn(f,key))return false;
 f[key]();return true;
}
function mount(p,id){
 if(p==='m'&&collection.has(id)){
  details(collection.get(id));
  if(/^https?:$/.test(location.protocol))$('.evidence .v2act')?.insertAdjacentHTML('beforeend','<a class="link" href="m/'+id+'.html">独立物质页</a>');
 }
 if(p==='hub'&&location.protocol!=='file:')$('.vPaths').insertAdjacentHTML('afterend','<p><a class="link" href="molecules.json">只读物质索引 JSON</a>　<a class="link" href="schema.json">数据规范</a></p>');
 if(p==='tools')$('.toolLinks')?.insertAdjacentHTML('afterbegin',link('prep','实验备料单'));
 if(p==='lab'&&(!id||id==='reaction'))$('.guide')?.insertAdjacentHTML('beforeend','<a class="link" href="https://github.com/Lzj80816/ChemAtlas/issues/new?title='+encodeURIComponent('机理核对 '+D.version)+'">纠错与补充来源</a>');
 if(p==='reaction')$('.subpage')?.insertAdjacentHTML('beforeend',group(link('prep','实验备料单'),'<a class="link" href="https://github.com/Lzj80816/ChemAtlas/issues/new?title='+encodeURIComponent('反应核对 '+D.version+' '+location.hash)+'">补充来源</a>'));
 if($('.front'))$('.hot').insertAdjacentHTML('afterend',`<div class="vQuick"><a href="#hub">2.0　学习路径</a><a href="#draw">结构画板</a><a href="#prep">实验备料</a><a href="#spectra">实测谱图</a><a href="#teaching">谱图教学</a></div>`);
}
if('serviceWorker'in navigator&&location.protocol!=='file:'&&document.querySelector('link[rel=manifest]'))window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).catch(()=>{}));
return {measure,paper,process,route,mount}
})();
