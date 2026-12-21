'use strict';
globalThis.RetroUI=(()=>{
 const methods={
   ester:['羧酸与醇酯化','酸催化，平衡受水含量影响。需检查醇的空间位阻及酸敏感基团。','21-3-reactions-of-carboxylic-acids'],
   esterCl:['酰氯与醇或酚成酯','亲核酰基取代。需考虑捕酸、酰氯水解以及其他亲核位点竞争。','21-4-chemistry-of-acid-halides'],
   amide:['羧酸与胺偶联','需要先活化羧酸或选用适当的偶联体系，直接混合通常优先形成盐。需考虑消旋和多位点酰化。','21-3-reactions-of-carboxylic-acids'],
   acyl:['酰氯与胺反应','胺进攻酰基碳，再经四面体中间体消除。需考虑捕酸和其他亲核位点。','21-4-chemistry-of-acid-halides'],
   alcohol:['羰基还原成醇','醛或酮的羰基还原。需评估其他可还原基团，不能据此推定产物的立体选择性。','17-4-alcohols-from-carbonyl-compounds-reduction'],
   oxidation:['醇氧化成羰基化合物','一级醇生成醛时应考虑过度氧化，二级醇可形成酮。核对分子内其他易氧化位置。','17-7-oxidation-of-alcohols'],
   acid:['醛氧化成羧酸','醛基氧化。需核对同一底物中的其他氧化敏感基团。','19-3-oxidation-of-aldehydes-and-ketones'],
   ether:['Williamson 醚合成','醇盐或酚盐在卤代烷上进行亲核取代。仅对甲基或部分一级碳尝试拆分，仍需排查位阻和消除反应。','18-2-preparing-ethers'],
   amination:['羰基化合物还原胺化','先形成亚胺或亚胺鎓离子，再还原。需区分羰基直接还原、过度烷基化及其他胺位点的竞争。','24-6-synthesis-of-amines'],
   suzuki:['Suzuki–Miyaura 偶联','芳基溴化物与芳基硼酸的交叉偶联。需核查底物稳定性、催化体系以及其他卤代位点的反应性。','https://doi.org/10.1021/cr00039a007']
 };
 let data;
 async function corpus(){
   const [O,buf]=await Promise.all([AtlasRead.chem(),AtlasRead.bytes('patents')]);
   if(data)return data;
   const {rows,examples,weights}=JSON.parse(new TextDecoder().decode(buf)),map=new Map(),index=[];
   for(const r of rows){
     if(!map.has(r[0]))map.set(r[0],[]);
     map.get(r[0]).push(r);
   }
   const decode=b=>new Uint32Array(Uint8Array.from(atob(b),x=>x.charCodeAt(0)).buffer);
   for(const [k,t,b,inputs] of examples){
     const [code,pat,a,p]=rows[k];
     index.push({code,pat,a,p,t,fp:decode(b),inputs:inputs.map(decode)});
   }
   data={M:O.Molecule,map,index,weights};return data;
 }
 function propose(db,s){
   const {M,map,index}=db,m=M.fromSmiles(s);m.validate();m.ensureHelperArrays(31);
   const id=m.getIDCode(),exact=map.get(id)||[],fp=AtlasRetro.features(m),choices=[];
   const allowed=m.getAtoms()<=72&&m.getFragments().length===1&&Array.from({length:m.getAtoms()},(_,i)=>i).every(i=>
     [6,7,8,9,16,17,35,53].includes(m.getAtomicNo(i))&&!m.getAtomCharge(i)&&!m.getAtomMass(i)&&!m.getAtomRadical(i));
   const stereo=/[@\\/]/.test(s);
   // Exact patent matches remain available for stereochemically defined targets.
   const candidates=allowed&&!stereo?AtlasRetro.candidates(m,M):[];
   const similar=AtlasRetro.similarity,cache=new Map();
   for(const c of candidates){
     const ss=c.smiles.map(x=>{
       if(!cache.has(x))cache.set(x,AtlasRetro.features(M.fromSmiles(x)));
       return cache.get(x);
     });
     const neighbors=[];
     for(const n of index){
       if(n.t!==c.type||n.inputs.length!==ss.length||n.code===id)continue;
       const product=similar(n.fp,fp);
       if(product<.21)continue;
       const [a,b]=n.inputs,[x,y]=ss;
       const precursor=b?Math.max(similar(a,x)+similar(b,y),similar(b,x)+similar(a,y))/2:similar(a,x);
       const sim=.42*product+.58*precursor;
       if(sim<.29||neighbors.length===5&&neighbors[4].sim>=sim)continue;
       neighbors.push({...n,product,precursor,sim});
       neighbors.sort((a,b)=>b.sim-a.sim);neighbors.length=Math.min(5,neighbors.length);
     }
     const desc=AtlasRetro.descriptors(m,c,c.smiles.map(x=>M.fromSmiles(x)));
     const site=desc.reduce((s,x,i)=>s+x*db.weights[i],0);
     const support=site+0.65*Math.log1p(8*neighbors.reduce((sum,n)=>sum+Math.pow(n.sim,4),0));
     choices.push({...c,neighbors,support});
   }
   choices.sort((a,b)=>b.support-a.support);
   return {id,m,exact,choices,stereo,allowed};
 }
 const link=(url,title)=>`<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(title)} ↗</a>`;
 const sourceType=id=>id.startsWith('10.26434/')?'预印本':id.startsWith('10.')?'论文':'专利';
 const sourceUrl=id=>id.startsWith('10.')?'https://doi.org/'+id:'https://patents.google.com/patent/'+id+'/en';
 const patent=id=>link(sourceUrl(id),sourceType(id)+' · '+id);
 function diagram(m,w=250,h=130){
   const uri='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(m.toSVG(w,h,'retro-target'));
   return `<img class="retro-mol" alt="结构式" src="${esc(uri)}">`;
 }
 async function start(s){
   const db=await corpus(),root=document.createElement('div'),chain=[];
   root.className='retro';
   function render(){
     const actions=[],sm=chain.at(-1)?.input||s;
     const {m,id,choices,exact,stereo,allowed}=propose(db,sm);
     const route=[...chain].reverse(),visited=new Set(chain.map(x=>x.id));visited.add(id);
     const ref=chain.map(x=>x.name+'　'+x.inputs.join(' + ')+' → '+x.target+'\n'+x.source).reverse();
     const path=route.length?`<section class="panel desk-card"><div class="desk-line"><h3>已选步骤 · 正向顺序</h3><button data-back class="link">退回上一步</button></div>${route.map((r,i)=>`<p class="retro-line">${i+1}. ${esc(r.name)}<br>${esc(r.inputs.join(' + '))} → ${esc(r.target)}<br>${link(r.source,'查看该步依据')}</p>`).join('')}<button class="link" data-export>复制已选步骤</button></section>`:'';
     const precursor=(input,step)=>{
       try{
         const nm=db.M.fromSmiles(input);nm.validate();
         const can=chain.length<4&&!visited.has(nm.getIDCode())&&nm.getAllAtoms()>=3&&/[Cc]/.test(input);
         const ai=actions.push({...step,input,target:sm,id})-1;
         return `<div class="retro-precursor">${diagram(nm)}<code>${esc(input)}</code>${can?`<button data-prev="${ai}" class="link">向上游推导 →</button>`:''}</div>`;
       }catch{return `<code>${esc(input)}</code>`;}
     };
     const inputs=(ss,name,source)=>`<div class="retro-inputs">${ss.map(x=>precursor(x,{name,source,inputs:ss})).join('')}</div><div class="retro-eq">${esc(ss.join(' + '))} → ${esc(sm)}</div>`;
     const reported=exact.map(([,pat,a,p])=>{
       const journal=pat==='10.3762/bjoc.8.122'&&p==='COc1ccc(Oc2ccc(OC)cc2)cc1';
       const verified=pat==='US7820707B2'&&p==='N#CCC(=O)NCCO'&&a==='CCOC(=O)CC#N.NCCO';
       return `<section class="panel desk-card"><div class="desk-line"><h3>同结构${sourceType(pat)}记录</h3><span class="ai-tag">${verified||journal?'已核对原文':'抽取记录 · 待核原文'}</span></div>
        ${inputs(a.split('.'),sourceType(pat)+'记录 '+pat,sourceUrl(pat))}
        <p>${verified?'实施例 80(a)，第 0382 段。氰乙酸乙酯与乙醇胺发生酯的氨解，得到 2-氰基-N-(2-羟乙基)乙酰胺。原文使用乙醇作溶剂，加热回流。':journal?'原文研究了 4-溴苯甲醚和 4-甲氧基苯酚的铜催化 Ullmann 偶联，目标物为 4,4′-二甲氧基二苯醚。请参看论文的配体筛选与反应条件对照表。':'记录中的产物与输入分子图一致。抽取结果可能省略试剂、副产物或混入多步操作。请核对文献原文和补充材料。'}</p>
        <div class="desk-references">${patent(pat)}</div></section>`;
     }).join('');
     const proposed=choices.map((c,i)=>{
       const [name,note,ref]=methods[c.type],book=!ref.startsWith('http'),url=book?'https://openstax.org/books/organic-chemistry/pages/'+ref:ref;
       const near=c.neighbors[0];
       return `<section class="panel desk-card"><div class="desk-line"><h3>${i+1} · ${name}</h3><span class="ai-tag inference">${near?'AI 类比':'规则推演'} · 待验证</span></div>
        ${inputs(c.smiles,name+'（推演）',url)}<p>${note}</p>
        ${near?`<details class="retro-match"><summary>相似反应先例 · 综合相似度 ${near.sim.toFixed(2)}</summary>
        <p>该${sourceType(near.pat)}记录的产物不同。产物相似度 ${near.product.toFixed(2)}，原料相似度 ${near.precursor.toFixed(2)}。相似度不代表成功率。</p><code>${esc(near.a)} → ${esc(near.p)}</code>${patent(near.pat)}</details>`:'<p class="desk-caption">未找到达到相似度门槛的同类先例，仅有反应类型依据。</p>'}
        <div class="desk-references">${link(url,book?'反应原理 · OpenStax '+ref.split('-').slice(0,2).join('.'):'反应综述 · Miyaura & Suzuki (1995)')}</div></section>`;
     }).join('');
     const tips=stereo?'输入含立体标记，仅检索同结构记录，避免推导时丢失构型。':!allowed?'当前推导支持不超过 72 个重原子的单组分中性有机物，暂不推导同位素、自由基及部分元素。':'当前模板无法可靠拆分此结构。可检查结构或搜索原始文献。';
     root.innerHTML=path+`<section class="panel desk-card"><div class="desk-line"><h2>${chain.length?'上游前体':'AI 逆合成'}</h2><button class="link" data-lib>返回目录</button></div>
       ${diagram(m,350,185)}<div class="retro-formula">${formula(m.getMolecularFormula().formula)}</div><code class="desk-smiles">${esc(sm)}</code>
       <div class="retro-counts"><button data-read-records ${exact.length?'':'disabled'}>${exact.length} 条同结构记录</button><button data-read-routes ${choices.length?'':'disabled'}>${choices.length} 个候选拆分</button></div>
       <p class="desk-caution">${!exact.length?'未检出同一产物的文献记录。':''}${!choices.length?tips:'推导仅用于提出合成假设。下方箭头表示前体关系，未配平。还需核查官能团兼容性、构型、选择性与实际收率。'}</p>
       <details class="retro-match"><summary>推导方法与数据来源</summary><p>先按分子图检索同结构记录，再用 10 类化学规则枚举前体。排序结合反应位点模型与最多 5 个相似先例。位点模型学习键两端的官能团和邻近结构，近邻库包含 ${db.index.length.toLocaleString('zh-CN')} 个可重建前体的反应样本。相似度采用 512 位指纹计算，产物占 42%，原料组合占 58%。</p>
       <p>本地共 61,927 条反应，含 49,548 条 USPTO-50K 记录与 12,379 条带 DOI 的文献记录。共 22,576 份专利和 1,400 个 DOI，后者含 101 个预印本 DOI。同结构匹配不表示实验已经复核。<br>学术数据来自 Rik van der Lingen，依 CC BY 4.0 许可标准化、去重并省略反应助剂。</p>
       <div class="desk-references">${link('https://doi.org/10.6084/m9.figshare.5104873.v1','Lowe · 原始专利数据')} ${link('https://github.com/deepchem/deepchem/blob/master/deepchem/molnet/load_function/uspto_datasets.py','DeepChem · USPTO-50K')} ${link('https://doi.org/10.5281/zenodo.23097616','学术反应数据 v2')} ${link('https://creativecommons.org/licenses/by/4.0/','CC BY 4.0')}</div></details>
       ${chain.length>=4?'<p class="desk-caption">本次上游追溯已达 4 步。</p>':''}</section>`+reported+proposed;
     root.onclick=e=>{
       const button=e.target.closest('button');if(!button)return;
       const d=button.dataset;
       if('readRecords'in d||'readRoutes'in d){
         const cards=root.querySelectorAll(':scope > section');
         cards[Number(!!chain.length)+1+('readRoutes'in d?exact.length:0)]?.scrollIntoView({block:'start',behavior:'smooth'});
         return;
       }
       if('export'in d){copyText('候选前体关系，未配平，需核对原文\n'+ref.join('\n\n'));return;}
       if('back'in d)chain.pop();
       else if('prev'in d)chain.push(actions[Number(d.prev)]);
       else return;
       render();root.scrollIntoView({block:'start'});
     };
   }
   render();return root;
 }

 const service='https://chematlas-lab-cn.purplefalcon128.chatgpt.site';
 async function image(source,online,status,signal){
   const O=await AtlasRead.chem();signal.throwIfAborted();
   const dlg=$('#modal');
   const confirmed=await new Promise(resolve=>{
     modal(online?'联网识别结构图':'在原图上描摹',`<div class="retro-photo"><canvas></canvas></div>${online?
       '<p>确认后发送当前预览图给第三方 DECIMER。请裁掉姓名等信息，不要发送保密结构。模型可能误判键级和构型。</p><label><input type="checkbox" data-hand> 手绘结构</label><p class="desk-caption">本机识图无需联网。联网复核属于可选功能，在部分网络不可用。结果将返回当前页面。</p>':
       '<p>依次点击键的两端。再次点击已有原子可连接环，再点当前原子可取消选中。切换元素后点已有原子可改元素。</p><div class="edit-row"><select aria-label="原子" data-atom>'+['C','N','O','F','Cl','Br','I','S','P'].map(x=>'<option>'+x+'</option>').join('')+'</select><select aria-label="键级" data-order><option value="1">单键</option><option value="2">双键</option><option value="3">三键</option></select><button data-unselect>断开笔画</button><button data-undo>撤销</button></div><p class="desk-caption">适用于简单中性结构。苯环请交替绘制单双键。立体结构请改用 MOL。</p>'}
       <div class="desk-buttons"><button data-close class="soft">取消</button><button class="primary" data-accept>${online?'发送本图并识别':'生成结构'}</button></div>`);
     const canvas=$('.retro-photo canvas',dlg),ctx=canvas.getContext('2d');
     const scale=Math.min(1600/Math.max(source.width,source.height),4);
     canvas.width=Math.round(source.width*scale);canvas.height=Math.round(source.height*scale);
     const draw=()=>ctx.drawImage(source,0,0,canvas.width,canvas.height);draw();
     let value=true;
     const abort=()=>{if(dlg.open&&canvas.isConnected)dlg.close();};
     signal.addEventListener('abort',abort,{once:true});
     dlg.addEventListener('close',()=>{signal.removeEventListener('abort',abort);resolve(null);},{once:true});
     if(!online){
       let selected=-1,atoms=[],bonds=[],history=[];
       const atom=$('[data-atom]',dlg),order=$('[data-order]',dlg);
       const paint=()=>{
         const r=canvas.width/canvas.clientWidth*10;
         ctx.globalAlpha=1;ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.globalAlpha=.4;draw();ctx.globalAlpha=1;
         ctx.lineWidth=r/4;ctx.strokeStyle='#205be7';
         for(const [a,b,n] of bonds){
           const A=atoms[a],B=atoms[b],angle=Math.atan2(B.y-A.y,B.x-A.x);
           for(let k=0;k<n;k++){
             const d=(k-(n-1)/2)*r*.44,x=-Math.sin(angle)*d,y=Math.cos(angle)*d;
             ctx.beginPath();ctx.moveTo(A.x+x,A.y+y);ctx.lineTo(B.x+x,B.y+y);ctx.stroke();
           }
         }
         atoms.forEach(({x,y,label},i)=>{
           ctx.fillStyle=selected===i?'#018269':'#205be7';ctx.beginPath();ctx.arc(x,y,r,0,2*Math.PI);ctx.fill();
           ctx.fillStyle='#fff';ctx.font='bold '+r*1.14+'px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(label,x,y);
         });
       };
       paint();
       canvas.onclick=e=>{
         const rect=canvas.getBoundingClientRect(),s=canvas.width/rect.width,x=(e.clientX-rect.left)*s,y=(e.clientY-rect.top)*s;
         history.push(structuredClone([atoms,bonds,selected]));
         let i=atoms.findIndex(a=>Math.hypot(a.x-x,a.y-y)<s*13);
         if(i<0){if(atoms.length>=72)return;i=atoms.push({x,y,label:atom.value})-1;}
         else if(atom.value!=='C')atoms[i].label=atom.value;
         if(i!==selected&&selected>=0){
           const old=bonds.find(b=>b.includes(i,0)&&[b[0],b[1]].includes(i)&&[b[0],b[1]].includes(selected));
           if(old)old[2]=+order.value;else bonds.push([selected,i,+order.value]);
         }
         selected=i===selected?-1:i;atom.value='C';order.value='1';paint();
       };
       $('[data-undo]',dlg).onclick=()=>{if(history.length)[atoms,bonds,selected]=history.pop();paint();};
       $('[data-unselect]',dlg).onclick=()=>{selected=-1;paint();};
       value=()=>{
         const m=new O.Molecule(80,100);
         for(const {x,y,label} of atoms){
           const i=m.addAtom({C:6,N:7,O:8,F:9,Cl:17,Br:35,I:53,S:16,P:15}[label]);m.setAtomX(i,x);m.setAtomY(i,y);
         }
         for(const [i,j,n] of bonds){const b=m.addBond(i,j);m.setBondType(b,[0,1,2,4][n]);}
         m.ensureHelperArrays(31);m.validate();
         if(!bonds.length||m.getFragments().length!==1)throw Error('请描摹一个连通的分子结构。');
         return m.toIsomericSmiles();
       };
     }
     $('[data-accept]',dlg).onclick=()=>{
       try{
         const result=online?{canvas,hand:$('[data-hand]',dlg).checked}:value();
         resolve(result);dlg.close();
       }catch{notify('请检查键级与价态，并连接所有原子。');}
     };
   });
   if(!confirmed||!online)return confirmed;
   status('DECIMER 正在识别当前预览图…');
   const blob=await new Promise(ok=>confirmed.canvas.toBlob(ok,'image/png'));
   if(!blob||blob.size>2500000)throw Error('请缩小图片或仅裁剪结构部分后重试。');
   try{
     const response=await fetch(service+'/api/structure'+(confirmed.hand?'?hand=1':''),{
       method:'POST',body:new Blob([blob],{type:'text/plain'}),signal:AbortSignal.any([signal,AbortSignal.timeout(65000)]),credentials:'omit',referrerPolicy:'no-referrer',redirect:'error'
     });
     if(!response.ok)throw Error();
     const result=await response.json();
     if(!result.smiles)throw Error();
     return result.smiles;
   }catch{throw Error('联网复核不可用。请使用本机识图、描摹修正或导入 MOL 文件。');}
 }
 return {start,image,corpus,propose};
})();
