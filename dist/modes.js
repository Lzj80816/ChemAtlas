'use strict';
// Views share the current document, active editors and solver.
globalThis.Modes=(()=>{
const D=AtlasData,root=document.documentElement,site='https://chematlas-cn.deed.page/';
const lab=['自由搭建','生产流程','精馏塔','吸收塔','萃取塔','反应机理','反应器','换热器','闪蒸罐'].map((name,i)=>[name,'lab/'+['flowsheet','plant','distillation','absorption','extraction','reaction','reactor','heat','flash'][i]]);
const tools=[['摩尔质量','mass'],['方程式配平','balance'],['溶液稀释','dilution'],['限量试剂','limit'],['产率','yield'],['单位换算','units'],['理想气体','gas'],['pH 估算','ph'],['缓冲溶液','buffer']];
const shortcuts=[['实验备料单','prep'],['结构画板','draw'],['交互谱图','spectra'],['学习路径 / English','hub'],['自定义组卷','paper'],['课堂连答小测','quiz'],['已核验物性','library/全部/props'],['物质库','library'],['元素周期表','periodic'],['分子并排对比','compare'],['拍照搜题 · 知识库','study'],['合成路线','synth'],['反应生成','reaction'],['我的收藏','favorites'],...tools.map(([n,k])=>[n,'tools/'+k]),...lab];
const link=(to,title)=>`<a class="link" href="#${to}">${esc(title)}</a>`;
const external=(url,label)=>`<a class="link" rel="noopener noreferrer" target="_blank" href="${esc(url)}">${esc(label)} ↗</a>`;
const modeText=(a,b)=>`<span class="teach">${a}</span><span class="research">${b}</span>`;
const chem=r=>D.molecules[r.id]||{};
const diagram=r=>drawingSVG(STRUCTURES[r.id][0],r.zh);
const compareLink=(a,b)=>` <a class="link" href="#compare/${a.id}/${b.id}">并排对比 →</a>`;
const file=(name,data,type='text/plain')=>saveBlob(new Blob([data],{type:type+';charset=utf-8'}),name);
const csv=rows=>'\ufeff'+rows.map(row=>row.map(x=>'"'+(/^\s*[=+@-]/.test(x)&&!Number.isFinite(+x)?"'":'')+String(x??'').replaceAll('"','""')+'"').join(',')).join('\r\n');
const fmt=x=>Number.isFinite(x)?String(+x.toPrecision(8)):'—';
const pack=x=>btoa(JSON.stringify(x)).replaceAll('/','_').replaceAll('+','-').replace(/=+$/,'');
const unpack=s=>JSON.parse(atob(s.replaceAll('_','/').replaceAll('-','+')));
const share=(hash,mode=root.dataset.mode)=>copyText(site+'?view='+mode+'#'+hash);
function view(k){
  root.dataset.mode=k;
  $$('[data-view]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.view===k)));
  $$('details.auto').forEach(d=>d.open=k==='research'||d.classList.contains('proof')&&active.size>0);
  if($('#bench details'))$('#bench details').open=k==='research'||!!baseline;
}
function init(){
  let pref='teach';
  try{pref=localStorage.getItem('atlas.mode')||pref;}catch{}
  const tmp=new URLSearchParams(location.search).get('view');
  view((tmp||pref)==='research'?'research':'teach');
  $$('[data-view]').forEach(b=>b.onclick=()=>{
    view(b.dataset.view);
    try{localStorage.setItem('atlas.mode',root.dataset.mode);}catch{}
    if(tmp)try{history.replaceState(null,'',location.pathname+location.hash);}catch{}
  });
  $('#jump').onclick=$('#jumpMobile').onclick=quick;
  $('#menuMobile').onclick=()=>modal('全部功能','<div class="jumpGrid">'+shortcuts.map(([n,k])=>link(k,n)).join('')+'</div>');
  $('#modal').addEventListener('click',e=>{if(e.target.closest('a[href^="#"]'))$('#modal').close();});
  document.addEventListener('keydown',e=>{
    if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'&&!e.isComposing){e.preventDefault();if(!$('#modal').open)quick();}
    if(e.key==='Escape'&&root.classList.contains('clean'))present(false);
  });
  if(location.hostname.endsWith('deed.page'))root.classList.add('hosted');
  document.body.insertAdjacentHTML('beforeend','<button id="exitClean" class="soft">退出演示 · Esc</button>');
  $('#exitClean').onclick=()=>present(false);
}
function quick(){
  modal('全局搜索',`<input id="fast" type="search" autocomplete="off" maxlength="160" aria-label="全局搜索" placeholder="物质、元素、知识点、反应或设备"><div id="fastHits"></div>`);
  const q=$('#fast'),hits=$('#fastHits');let idx=0;
  const paint=()=>$$('a',hits).forEach((a,i)=>{a.classList.toggle('chosen',i===idx);if(i===idx)a.scrollIntoView({block:'nearest'});});
  function run(){
    if(!q.isConnected||!$('#modal').open)return;
    const raw=q.value.trim(),s=norm(raw).toLowerCase(),has=t=>norm(t).toLowerCase().includes(s);
    let items=[];
    if(s){
      const {exact,matches,element}=search(raw);
      if(exact.length>1)items.push([raw+' · '+exact.length+' 个候选','find/'+encodeURIComponent(raw),'选择结构']);
      if(element)items.push([element.zh+' '+element.symbol,'periodic/'+element.symbol,'元素']);
      items.push(...exact.slice(0,6).map(r=>[r.zh+' · '+r.formula,'m/'+r.id,'物质']));
      items.push(...shortcuts.filter(([n])=>has(n)).map(x=>[...x,'工具']));
      items.push(...LESSONS.filter(l=>[l.title,...l.aliases||[],...l.conditions||[]].some(has)).map(l=>[l.title,'reaction/'+encodeURIComponent(l.title),'反应']));
      if(globalThis.Study)Study.cards.forEach((c,i)=>{if([c.title,...c.topics].some(has))items.push([c.title,'study/card/'+i,'知识点']);});
      items.push(...matches.filter(r=>!exact.includes(r)).slice(0,6).map(r=>[r.zh+' · '+r.formula,'m/'+r.id,'物质']));
      items.push(...ELEMENTS.filter(e=>e!==element&&[e.zh,e.en,e.symbol].some(has)).slice(0,3).map(e=>[e.zh+' '+e.symbol,'periodic/'+e.symbol,'元素']));
      if(!items.length)items.push(['查询「'+raw+'」','find/'+encodeURIComponent(raw),'查询']);
    }else items=[...(AtlasShare.get("flow.v1")?[["流程草稿","lab/flowsheet","最近"]]:[]),...rows(recent.slice(0,3)).map(r=>[r.zh,'m/'+r.id,'最近']),...shortcuts.map(x=>[...x,'快捷入口'])];
    hits.innerHTML=items.slice(0,32).map(([n,k,h])=>`<a href="#${esc(k)}">${esc(n)}<small>${h}</small></a>`).join('');
    idx=0;paint();
  }
  q.oninput=run;
  q.onkeydown=e=>{
    if(e.isComposing)return;
    if(e.key==='Enter'){e.preventDefault();$$('a',hits)[idx]?.click();}
    if(['ArrowUp','ArrowDown'].includes(e.key)){
      e.preventDefault();const n=hits.children.length;idx=(idx+n+(e.key==='ArrowUp'?-1:1))%n;paint();
    }
  };
  q.focus();run();if(!globalThis.Study)deskLibrary('Study').then(run).catch(()=>{});
}
function present(active=true){root.classList.toggle('clean',active);if(active)atlasScrollTop();}
function landing(){
  $('.hero').classList.add('front');
  $('.intro h1').innerHTML=modeText('一个分子式，<em>几种结构？</em>','检索结构，<em>核对数据。</em>');
  $('.intro p').innerHTML=modeText('查结构、看机理，在模拟实验中验证你的预测。','按名称、分子式、CAS 或 InChIKey 检索，追溯来源并导出。');
  $('.intro').insertAdjacentHTML('afterbegin',`<div class="eyebrow">CHEMATLAS　/　${modeText('化学探索','科研工作台')}</div>`);
  $('.hero-art').outerHTML=`<a class="specimen" href="#m/caffeine"><div>${diagram(collection.get('caffeine'))}</div><span>咖啡因　C₈H₁₀N₄O₂　↗</span></a>`;
  $('.hot').innerHTML=link('find/C2H6O','C₂H₆O')+link('m/aspirin','阿司匹林')+link('m/ethanol','64-17-5')+link('reaction','傅克酰基化');
  const tasks=[
    ['分子与周期','library','物质库','periodic','周期表','M3 7l9-5 9 5v10l-9 5-9-5zM7 9l5-3m5 3v6m-5 3-5-3'],
    ['解题与知识库','study','拍照搜题','tools','计算工具','M4 3h16v18H4zM8 7h8M8 12h2m4 0h2m-8 4h2m4 0h2'],
    ['机理与化工仿真','lab','9 个工作台','reaction','反应生成','M3 7h18l-4-4M21 17H3l4 4'],
    ['合成路线','synth','上传结构','synth/ai/paper','文献实例','M4 12h7V5h8m-8 7v7h8M19 2v6m0 8v6']
  ];
  const latest=rows(recent)[0]||collection.get('ethanol');
  $('.results').insertAdjacentHTML('afterbegin',`<div class="tasks">${tasks.map(([title,k,a,j,b,d])=>`<section><a href="#${k}"><svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"/></svg>${title}</a><div>${link(k,a)} ${link(j,b)}</div></section>`).join('')}</div>
    <div class="caseRow teach"><a href="#quiz"><small>课堂挑战　/　5 题连答</small><strong>看懂结构，能猜出分子性质吗？</strong><span>同分异构、沸点与极性　→</span></a><a href="#lab/flowsheet/nrtl"><small>模拟实验　/　精馏塔</small><strong>提高回流比，塔顶会怎样？</strong><span>打开乙醇与水的分离实验　→</span></a></div>
    <div class="caseRow research"><a href="#m/${latest.id}"><small>${recent.length?'最近查看':'标识与出处'}　/　${latest.cas}</small><strong>${latest.zh} · ${formula(latest.formula)}</strong><span>查看数据与结构文件　→</span></a><a href="#lab/flowsheet"><small>流程编辑　/　工况 A/B</small><strong>继续本地流程</strong><span>检查衡算、对比参数与导出　→</span></a></div>
    <div class="homeShortcuts">${modeText(link('compare/ethanol/dimethyl-ether/quiz','单题演示 · 乙醇与二甲醚 →'),link('library/全部/props','核验物性库 · '+totals.props+' 种物质 →'))}</div>
    <div class="section-title homePick"><h2>${modeText('今日分子','结构预览')}</h2>${link('m/caffeine','咖啡因详情 →')}</div>`);
}
function presentBar(){
  return '<button data-clean class="soft">纯净演示</button>';
}
function route(page,arg,extra){
  present(false);if($('#modal').open)$('#modal').close();
  if(page==='paper')Atlas2.paper(bank.map(resolveQuestion).filter(Boolean));
  else if(Atlas2.route(page,arg))return true;
  else if(page==='quiz')quiz(arg,extra);
  else if(page==='compare')compare(arg,extra);
  else if(page==='tools'&&tools.slice(2).some(x=>x[1]===arg))calculator(arg);
  else if(page==='pack')sharedGroup(arg);
  else return false;
  return true;
}
function after(page,arg,extra){
  if($('.hero')&&$('.result-grid')){
    if(page==='m'&&collection.has(arg)){detail(collection.get(arg));if(extra==='embed')present();}
    else landing();
  }
  if(page==='periodic')period();
  if(page==='quiz')document.title='课堂连答 · 分子图鉴';
  if(page==='tools')$('.subpage h1').insertAdjacentHTML('afterend','<div class="jumpGrid toolLinks">'+tools.map(([n,k])=>`<a class="${(arg||'mass')===k?'primary':'soft'}" href="#tools/${k}">${n}</a>`).join('')+'</div>');
  if(page==='lab')workbench(arg||'reaction');
  if(page==='reaction')reactionExport();
  $$('[data-clean]').forEach(b=>b.onclick=()=>present());
  view(root.dataset.mode);
}

function batchFile(list,kind){
  if(!list.length)return notify('当前没有可导出的物质');
  const name=list.length===1?list[0].id:'ChemAtlas-'+list.length;
  if(kind==='sdf'){
    if(list.some(r=>!chem(r).mol))return notify('部分结构无法无损写出，请缩小范围');
    file(name+'.sdf',list.map(r=>chem(r).mol+'>  <CAS>\n'+r.cas+'\n\n>  <InChIKey>\n'+chem(r).key+'\n\n$$$$\n').join(''),'chemical/x-mdl-sdfile');
  }else if(kind==='csv'){
    file(name+'.csv',csv([['中文名','English','分子式','CAS','摩尔质量 g/mol','SMILES','InChI','InChIKey','数据版本','核验方式','物性原表','原表适用范围','原表物性','分类核对状态','产品 GHS','ICSC 参考 GHS','产品','SDS','多表熔点 K','多表正常沸点 K','多表偶极矩 D','比对数据与来源'],...list.map(r=>[r.zh,r.en,r.formula,r.cas,r.mass,r.smiles,chem(r).inchi,chem(r).key,D.version,...exportChecks(r)])]),'text/csv');
  }else file(name+'.json',JSON.stringify({version:D.version,compounds:list.map(({id,zh,en,formula,smiles,cas,mass})=>({id,zh,en,formula,smiles,cas,mass,inchi:D.molecules[id].inchi,key:D.molecules[id].key,card:D.cards[cas],checks:D.checks[cas],sources:rawSources(collection.get(id))}))},null,2),'application/json');
}
async function png(svg,name){
  const img=new Image();
  img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);
  try{
    await img.decode();
    const canvas=document.createElement('canvas'),z=2400/Math.max(img.width,img.height);
    canvas.width=Math.round(img.width*z);canvas.height=Math.round(img.height*z);
    canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);
    canvas.toBlob(b=>b?saveBlob(b,name+'.png'):notify('无法导出，请尝试 SVG'));
  }catch{notify('图片转换失败，请尝试 SVG');}
}
function citations(r){
  const date=new Date().toLocaleDateString('sv-SE'),url=site+'#m/'+r.id,t='分子图鉴 · '+r.zh+'（'+r.cas+'）';
  const cites=[
    ['GB/T 7714',`ChemAtlas. ${t}[DB/OL]. 版本 ${D.version} [${date}]. ${url}.`],
    ['BibTeX',`@misc{ChemAtlas_${r.id},\n  author = {{ChemAtlas}},\n  title = {${t}},\n  url = {${url}},\n  note = {Version ${D.version}, accessed ${date}}\n}`],
    ['RIS',`TY  - ELEC\nAU  - ChemAtlas\nTI  - ${t}\nUR  - ${url}\nY2  - ${date}\nN1  - Version ${D.version}\nER  - `]
  ];
  modal('引用物质条目',`<p>引用本页汇编。引用实验数值时请另核对原始来源。</p>${cites.map(([k,s])=>`<div class="cite"><b>${k}</b> ${copyBtn(s)}<pre>${esc(s)}</pre></div>`).join('')}<button class="soft" id="ris">下载 RIS</button>`);
  $('#ris').onclick=()=>file(r.id+'.ris',cites[2][1]);
}
async function exportCard(r){
  if(typeof atlasEnsure==='function')try{await atlasEnsure(r.id);}catch{notify('模型未加载，仍可导出二维结构');}
  if(!$('.details')||$('#exportM')?.closest('.details')?.querySelector('[data-star]')?.dataset.star!==r.id)return;
  const model=STRUCTURES[r.id]?.[2],formats=['SVG','PNG','MOL','SDF','CSV','JSON',...(model?['XYZ']:[])];
  modal('导出 · '+esc(r.zh),`<p>二维结构图为透明背景。PNG 长边 2400 像素。MOL 与 SDF 含二维坐标。${model?'XYZ 为示意构象，单位 Å。':'当前无可用三维坐标。'}</p>${AtlasShare.water()}<div class="jumpGrid">${formats.map(k=>`<button class="soft" data-format="${k}">${k}</button>`).join('')}</div><button class="link" id="embed">复制嵌入代码</button>`);
  $('#embed').onclick=()=>copyText(`<iframe src="${site}#m/${r.id}/embed" title="${r.zh}结构" width="100%" height="520" loading="lazy"></iframe>`);
  $$('[data-format]').forEach(b=>b.onclick=()=>{
    const k=b.dataset.format.toLowerCase(),svg=AtlasShare.stamp(drawingSVG(STRUCTURES[r.id][0],r.zh,true));
    if(k==='svg')file(r.id+'.svg',svg,'image/svg+xml');
    else if(k==='png')png(svg,r.id);
    else if(k==='xyz')file(r.id+'.xyz',[model[0].length,r.id+' | ChemAtlas illustrative model (angstrom)',...model[0].map(a=>a.join(' ')),''].join('\n'));
    else if(k==='mol')file(r.id+'.mol',chem(r).mol,'chemical/x-mdl-molfile');
    else batchFile([r],k);
  });
}
function detail(r){
  const c=D.cards[r.cas],d=chem(r),peer=COMPOUNDS.find(x=>x!==r&&x.signature===r.signature)||collection.get(r.id==='water'?'ethanol':'water');
  const nist='https://webbook.nist.gov/cgi/cbook.cgi?ID=C'+r.cas.replaceAll('-','')+'&Units=SI';
  const hazard={'03':'氧化','02':'火焰','04':'气瓶','05':'腐蚀','06':'骷髅和交叉骨','07':'感叹号','08':'健康危害','09':'环境'};
  const field=(k,v,copy=false)=>`<div><dt>${esc(k)}</dt><dd>${esc(v||'未收录')} ${copy&&v?copyBtn(v):''}</dd></div>`;
  $('.details').insertAdjacentHTML('beforeend',`<div class="act"><button id="exportM" class="primary">${modeText('导出课件图','导出结构与数据')}</button>${presentBar()}<button class="link" id="citeM">引用</button>${compareLink(r,peer)}</div>`);
  $('.result-grid').insertAdjacentHTML('afterend',`<section class="panel evidence">
    <div class="section-title"><h2>实验速查</h2>${tag(r)}<small>数据版 ${D.version}</small></div>
    ${c?.sds?`<div class="risk"><strong>${esc(c.classificationStatus==='not_classified'?'该版 SDS 未归类为危险品 · 无需 GHS 图标':c.signal)}</strong> · ${c.ghs.map(k=>k+' '+hazard[k.slice(-2)]).join('　')}　${external(c.sds,'产品 SDS')}<p>${esc(c.form)}。仅对应所列产品与地区，请以实际试剂标签和最新版 SDS 为准。</p></div>`:'<p>未核验对应产品 SDS，危险性未知。请核对实际试剂与供应商资料。</p>'}
    <details class="auto"><summary>标识、物性与数据出处</summary><div class="facts2">
      <div><h3>结构标识</h3><dl>${field('InChIKey',d.key,true)}${field('InChI',d.inchi,true)}${d.hb?field('氢键供体 / 受体',d.hb.join(' / ')):''}</dl><p>RDKit ${D.rdkit} 按所列 SMILES 计算。核对盐型、质子化状态和立体化学后再使用。</p></div>
      <div>${evidence(r)}<p>未列出的条件或属性均待核验。产品 SDS 与物性表分别引用。</p></div>
    </div><div class="act">${external(nist+'&Mask=280','NIST 红外 / 质谱检索')}${external('https://pubchem.ncbi.nlm.nih.gov/#query='+encodeURIComponent(d.key||r.cas),'PubChem')}<button class="link" id="copyCard">复制带出处的速查卡</button></div></details>
  </section>`);
  $('#exportM').onclick=()=>exportCard(r);$('#citeM').onclick=()=>citations(r);
  $('#copyCard').onclick=()=>copyText([r.zh+' · '+r.formula+' · CAS '+r.cas,d.key,d.inchi,...(c?[c.scope,...c.fields.map(f=>f.join(' ')),c.source]:[]),...rawSources(r),c?.sds?c.form+' '+(c.classificationStatus==='not_classified'?'该版 SDS 未归类为危险品':c.signal)+' '+c.ghs.join(' ')+' '+c.sds:'无已核验产品 SDS','ChemAtlas '+D.version+' '+site+'#m/'+r.id].join('\n'));
}
function compare(id,other){
  const a=collection.get(id)||collection.get('ethanol'),b=other!==a.id&&collection.get(other)||collection.get(a.id==='dimethyl-ether'?'ethanol':'dimethyl-ether');
  const quiz=location.hash.endsWith('/quiz'),same=a.signature===b.signature,pair=[a,b];
  const classic=pair.some(r=>r.id==='ethanol')&&pair.some(r=>r.id==='dimethyl-ether');
  const column=(r,i)=>{
    const d=chem(r);
    return `<article class="panel"><b>结构 ${i?'B':'A'}</b><div class="pairFig">${diagram(r)}</div>
      <div class="reveal"><select aria-label="选择分子 ${i?'B':'A'}">${COMPOUNDS.map(x=>`<option value="${x.id}" ${r===x?'selected':''}>${esc(x.zh)}</option>`).join('')}</select>
      <h2>${link('m/'+r.id,r.zh)} · ${formula(r.formula)}</h2>
      <p>${esc(r.category)}　${number(r.mass)} g/mol</p>
      <p>氢键供体 / 受体（计算）　${d.hb?.join(' / ')||'未列'}</p>
      <p>沸点　${bpLink(r)}</p><p>${esc(r.description)}</p></div></article>`;
  };
  document.title='分子对比 · 分子图鉴';
  main.innerHTML=`<section class="wrap subpage pair ${quiz?'quiz':''}"><h1>${same?'相同分子式，比较连接方式':'分子并排对比'}</h1>
    <p>${classic?'观察氧原子连接的位置，预测哪一种物质的沸点更高。':'对照左右结构，再展开物性和来源。'}</p>
    <div class="facts2">${pair.map(column).join('')}</div>
    ${classic?'<p class="reveal">乙醇含有 O–H 键，分子之间可以形成氢键。二甲醚没有 O–H 键，纯物质中缺少这种氢键网络。两张物性表均未列压力。</p>':''}
    <div class="act"><button id="reveal" class="primary">${quiz?'揭晓答案':'隐藏答案'}</button><a class="soft" href="#quiz">课堂连答小测</a>${presentBar()}<button id="shareQuiz" class="link">复制课堂题链接</button>${link('library','浏览全部物质')}</div></section>`;
  $$('.pair select').forEach((s,i)=>s.onchange=()=>{if(s.value===pair[1-i].id){s.value=pair[i].id;return notify('请选择另一种物质');}pair[i]=collection.get(s.value);location.hash='compare/'+pair.map(r=>r.id).join('/');});
  $('#reveal').onclick=e=>e.currentTarget.textContent=$('.pair').classList.toggle('quiz')?'揭晓答案':'隐藏答案';
  $('#shareQuiz').onclick=()=>share('compare/'+a.id+'/'+b.id+'/quiz','teach');
}
function element(e){
  const j=+($('#trend')?.value??-1);
  if(j<0)return;
  const v=D.period.values[e.symbol][j];
  const kind=j!==1?'':['H','Rf','Db'].includes(e.symbol)?' · 理论值':['Pr','Pa','Fm','Md','Sg','Bh','Hs'].includes(e.symbol)?' · 半经验':'';
  $('.element-summary').insertAdjacentHTML('beforeend',`<div class="trendVal"><small>${trendNames[j]}</small><strong>${v==null?'未收录':number(v,4)+kind}</strong></div>`);
}
const trendNames=['电负性 · Pauling','第一电离能 · eV','共价半径 · pm'];
function period(){
  $('.element-summary').insertAdjacentHTML('beforebegin',`<div class="act trends"><label>着色　<select id="trend"><option value="-1">元素分类</option>${trendNames.map((t,i)=>`<option value="${i}">${t}</option>`).join('')}</select></label><span id="scale"></span><button class="link" id="trendSource">数据说明</button></div>`);
  $('#trendSource').onclick=()=>modal('周期属性与许可',D.period.sources.map(([n,url])=>external(url,n)).join('<br>')+'<pre>'+esc(D.period.notice)+'</pre>');
  $('#trend').onchange=()=>{
    const j=+$('#trend').value,vals=Object.values(D.period.values).map(v=>v[j]).filter(Number.isFinite),lo=Math.min(...vals),hi=Math.max(...vals);
    $('#scale').innerHTML=j<0?'':`${number(lo)} <i></i> ${number(hi)}　灰色为缺失 · ${vals.length} 项`;
    $$('.element').forEach(tile=>{
      const x=D.period.values[tile.dataset.el][j],v=(x-lo)/(hi-lo);
      tile.style.background=j<0?'':x==null?'#dde1e8':`hsl(${176+53*v} 72% ${94-v*64}%)`;
      tile.style.color=j<0?'':v>.53&&x!=null?'white':'#10233b';
      if(!tile.dataset.tip)tile.dataset.tip=tile.title||tile.dataset.el;
      tile.title=tile.dataset.tip+(j<0?'':' · '+trendNames[j]+' '+(x==null?'未收录':number(x,4)));
    });
    $('.period-grid').classList.toggle('heatmap',j>=0);
    $('.element-keys').hidden=j>=0;
    $('.element[aria-pressed=true]')?.click();
  };
}


let selectedGroup='',batchRows=[],refresh=()=>{};
let groups=readList('groups.v1');
const inside=id=>!selectedGroup||(selectedGroup==='未分组'?!members(id).length:members(id).some(g=>g.name===selectedGroup));
function members(id){return groups.filter(g=>g.items.some(i=>i.id===id));}
function listGroups(){
  const select=$('#myGroup');if(!select)return;
  const options=['未分组',...groups.map(g=>g.name)];
  if(!options.includes(selectedGroup))selectedGroup='';
  select.innerHTML='<option value="">全部分组</option>'+options.map(v=>`<option>${esc(v)}</option>`).join('');
  select.value=selectedGroup;
}
function groupModal(id){
  modal('分组与备注 · '+esc(collection.get(id).zh),`<div id="editGroup"><select aria-label="选择分组"><option value="">新建分组</option>${groups.map(g=>`<option>${esc(g.name)}</option>`).join('')}</select>
  <input placeholder="输入新分组名" aria-label="新分组名" maxlength="40"><textarea rows="4" placeholder="此分组中的备注" aria-label="备注" maxlength="800"></textarea><div class="act"><button class="primary">保存到分组</button><button class="link">从本组移除</button></div></div>`);
  const sel=$('#editGroup select'),name=$('#editGroup input'),note=$('#editGroup textarea'),remove=$('#editGroup .link');
  sel.onchange=()=>{
    const item=groups.find(g=>g.name===sel.value)?.items.find(i=>i.id===id);
    name.hidden=!!sel.value;note.value=item?.note||'';remove.hidden=!item;
  };
  sel.value=selectedGroup==='未分组'?'':selectedGroup||members(id)[0]?.name||'';sel.onchange();
  const save=del=>{
    const key=sel.value||name.value.trim();
    if(!key||key==='未分组')return notify('请使用其他分组名');
    let g=groups.find(x=>x.name===key);
    if(!sel.value&&g)return notify('同名分组已存在，请从上方选择');
    if(!g){g={name:key,items:[]};groups.push(g);}
    const i=g.items.find(i=>i.id===id);
    if(del)g.items=g.items.filter(i=>i.id!==id);
    else if(i)i.note=note.value;
    else g.items.push({id,note:note.value});
    groups=groups.filter(g=>g.items.length);
    if(!storeValue('groups.v1',groups))notify('本机存储不可用，请导出备份');
    $('#modal').close();listGroups();refresh();
  };
  remove.onclick=()=>save(true);$('#editGroup .primary').onclick=()=>save(false);
}
function noteButton(r){
  const labels=members(r.id).map(g=>g.name+(g.items.find(i=>i.id===r.id).note?' · 有备注':''));
  return `<button class="noteEdit" data-note="${r.id}">${esc(labels.join(' / ')||'未分组')}　编辑</button>`;
}
function backup(){
  return {version:1,stars:[...stars],groups:groups.map(g=>({...g,items:g.items.filter(i=>stars.has(i.id))})).filter(g=>g.items.length)};
}
function preview(data){
  const ok=(v,n)=>typeof v==='string'&&v.length<=n;
  if(data?.version!==1||!Array.isArray(data.stars)||!data.stars.every(k=>collection.has(k))||!Array.isArray(data.groups)||new Set(data.groups.map(g=>g.name)).size!==data.groups.length)throw Error();
  const next=structuredClone(groups);let conflicts=0;
  for(const g of data.groups){
    if(!ok(g.name,40)||!g.name.trim()||g.name==='未分组'||!Array.isArray(g.items)||new Set(g.items.map(i=>i.id)).size!==g.items.length)throw Error();
    let dest=next.find(a=>a.name===g.name);
    if(!dest){dest={name:g.name,items:[]};next.push(dest);}
    for(const {id,note} of g.items){
      if(!data.stars.includes(id)||!ok(note,800))throw Error();
      let old=dest.items.find(i=>i.id===id);
      if(!old)dest.items.push({id,note});else if(old.note!==note)conflicts++;
    }
  }
  modal('预览合并',`<p>${data.stars.length} 个收藏 · ${data.groups.length} 个分组。${conflicts} 处备注冲突，保留本机已有备注。</p><button class="primary" id="merge">确认合并</button>`);
  $('#merge').onclick=()=>{
    groups=next;data.stars.forEach(id=>stars.add(id));
    const ok=storeValue('groups.v1',groups)&&storeValue('stars',[...stars]);
    $('#modal').close();library('',true);if(!ok)notify('本机存储不足，请导出备份');
  };
}
function filesBar(){
  return `<button id="takeFiles" class="soft">批量导出</button>`;
}
function libraryBar(fav,raw){
  selectedGroup='';batchRows=[];refresh=()=>{};
  $('.subpage .section-title').insertAdjacentHTML('afterend',`<div class="act batch">${fav?`<select aria-label="收藏分组" id="myGroup"></select><button id="backup">备份 JSON</button><button id="restore">导入备份</button><input id="groupFile" type="file" accept=".json" hidden><button id="publicPack">分享所选物质</button>`:link('periodic','周期表与属性趋势')+link('compare','分子对比')+link('favorites','我的收藏')}${filesBar()}</div>`);
  filterBar(fav,raw);
  $('#takeFiles').onclick=()=>{
    if(!batchRows.length)return notify('当前没有物质');
    modal('导出筛选结果',`<p>共 ${batchRows.length} 种，包含未滚动加载的条目。分组和备注请使用收藏备份。</p><div class="act">${['CSV','JSON','SDF'].map(k=>`<button class="soft" data-batch="${k}">${k}</button>`).join('')}</div>`);
    $$('[data-batch]').forEach(b=>b.onclick=()=>batchFile(batchRows,b.dataset.batch.toLowerCase()));
  };
  if(!fav)return;
  listGroups();
  $('#myGroup').onchange=e=>{selectedGroup=e.target.value;refresh();};
  $('.subpage').addEventListener('click',e=>{const b=e.target.closest('[data-note]');if(b)groupModal(b.dataset.note);});
  $('#backup').onclick=()=>file('ChemAtlas-collection.json',JSON.stringify(backup(),null,2),'application/json');
  $('#restore').onclick=()=>$('#groupFile').click();
  $('#groupFile').onchange=async e=>{
    const f=e.target.files[0];if(!f)return;e.target.value='';
    try{if(f.size>5000000)throw Error();const obj=JSON.parse(await f.text());if(e.target.isConnected)preview(obj);}catch{notify('文件损坏、过大或版本不支持，未修改收藏');}
  };
  $('#publicPack').onclick=()=>{
    if(!batchRows.length)return notify('请先选择物质');
    const hash='pack/'+pack(batchRows.map(r=>r.id));
    modal('分享只读备课夹',`<p>将分享当前筛选的 ${batchRows.length} 种物质。链接不含组名、备注和上传文件，得到链接的人可浏览清单。</p><button id="shareNow" class="primary">复制链接</button>`);
    $('#shareNow').onclick=()=>share(hash,'teach');
  };
}
function sharedGroup(s){
  try{
    const ids=unpack(s);
    if(!Array.isArray(ids)||!ids.length||ids.length>COMPOUNDS.length||!ids.every(id=>collection.has(id)))throw Error();
    main.innerHTML=`<div class="wrap subpage"><h1>只读备课夹</h1>${group(ids.length+' 种物质',rows(ids))}</div>`;
  }catch{main.innerHTML='<div class="wrap subpage">备课夹链接无效</div>';}
}
const units={
  '质量':{g:1,mg:.001,kg:1000,'μg':1e-6},'体积':{L:1,mL:.001,'μL':1e-6,'m³':1000},
  '压力':{kPa:1,Pa:.001,bar:100,atm:101.325,MPa:1000},'物质的量':{mol:1,mmol:.001,'μmol':1e-6,kmol:1000},
  '温度':{'℃':1,K:1},'物质的量浓度':{'mol/L':1,'mmol/L':.001,'μmol/L':1e-6}
};
function calculator(k){
  const specs={
    dilution:['C₁V₁ = C₂V₂ · 同一溶质，定容后体积为 V₂。',['母液 C₁ (mol/L)','目标 C₂ (mol/L)','定容 V₂ (mL)'],[1,.1,100],(a,b,c)=>b>a?'目标浓度高于母液，不能通过稀释得到。':`取母液 ${fmt(b*c/a)} mL，定容至 ${c} mL`],
    limit:['比较两种反应物的 n / 化学计量数，假定反应完全。',['反应物 A (mol)','A 的计量数','反应物 B (mol)','B 的计量数'],[3,2,1,1],(a,b,c,d)=>`A · ${fmt(a/b)} mol　B · ${fmt(c/d)} mol　${Math.abs(a/b-c/d)<1e-12*Math.max(a/b,c/d)?'恰好等计量':'限量试剂为 '+(a/b<c/d?'A':'B')}`],
    yield:['产率 = 实得质量 / 理论质量 × 100%',['理论质量 (g)','实得质量 (g)'],[10,8],(a,b)=>fmt(b/a*100)+'%'+(b>a?' · 超过 100%，请核查纯度、单位或干燥程度':'')],
    gas:['PV = nRT · 理想气体近似，使用绝对压力和热力学温度。',['物质的量 (mol)','温度 (K)','压力 (kPa)'],[1,298.15,101.325],(n,t,p)=>'V = '+fmt(n*8.314462618*t/p)+' L'],
    ph:['一元强酸完全电离，25 ℃ 稀水溶液，计入水自解离，忽略活度修正。',['强酸浓度 (mol/L)'],[.001],a=>a>.1?'超出本工具的稀溶液范围。':'pH ≈ '+fmt(-Math.log10((a+Math.hypot(a,2e-7))/2))],
    buffer:['Henderson–Hasselbalch 近似，同一温度下的共轭酸碱对，忽略活度修正。',['pKa','共轭碱 (mol/L)','弱酸 (mol/L)'],[4.76,.1,.1],(p,b,a)=>'pH ≈ '+fmt(p+Math.log10(b/a))+(b/a>10||b/a<.1?' · 超出常用缓冲比范围':'')],
    units:['先选择量纲，再选择同类单位。',['原值'],[1],v=>{
      const [t,a,b]=$$('.calc select').map(el=>el.value);
      if(t==='温度'){const temp=v+(a==='℃'?273.15:0);return temp<0?'温度不可低于绝对零度':fmt(temp-(b==='℃'?273.15:0))+' '+b;}
      return fmt(v*units[t][a]/units[t][b])+' '+b;
    }]
  };
  const [intro,fields,defaults,solve]=specs[k];
  const title=tools.find(x=>x[1]===k)[0];document.title=title+' · 分子图鉴';
  main.innerHTML=`<div class="wrap subpage"><h1>化学工具</h1><section class="calc panel"><h2>${title}</h2><p>${intro}</p>
  <div class="act">${k==='units'?'<select aria-label="量纲">'+Object.keys(units).map(t=>'<option>'+t+'</option>').join('')+'</select><select aria-label="原单位"></select> → <select aria-label="目标单位"></select>':''}
  ${fields.map((f,i)=>`<label>${f}<input type="number" step="any" value="${defaults[i]}"></label>`).join('')}</div><output aria-live="polite"></output></section></div>`;
  const [dim,a,b]=$$('.calc select'),inputs=$$('.calc input'),out=$('.calc output');
  function update(){
    const vals=inputs.map(e=>e.valueAsNumber);
    for(const [i,v] of vals.entries()){
      const signed=k==='buffer'&&i===0||dim?.value==='温度',zero=k==='units'||k==='yield'&&i===1||k==='ph';
      if(!Number.isFinite(v)||!signed&&(v<0||!zero&&!v)){
        out.textContent=fields[i]+' 请输入'+(signed?'有效数字':zero?'非负数':'正数');return;
      }
    }
    out.textContent=solve(...vals).replace('—','数值超出范围');
  }
  if(dim){dim.onchange=()=>{a.innerHTML=b.innerHTML=Object.keys(units[dim.value]).map(t=>'<option>'+t+'</option>').join('');b.selectedIndex=1;update();};dim.onchange();}
  $('.calc').oninput=update;update();
}


let baseline=null;
function flowLink(id){
  baseline=null;
  if(!id?.startsWith('v1.'))return;
  const data=unpack(id.slice(3));
  if(![D.version,'2026.12.27.1','2026.12.26.1','2026.12.22.2','2026.12.22.1'].includes(data.version))throw Error('工况版本不匹配');
  const g=FlowModel.validate(data.live);
  if(data.base)baseline=FlowModel.validate(data.base);
  return g;
}
function flow(g,r,open,refresh,change){
  const M=FlowModel;
  if(!$('#bench'))$('.fs-bar').insertAdjacentHTML('afterend','<section id="bench"></section>');
  const shape=({nodes,edges,...rest})=>JSON.stringify([rest,nodes.map(n=>[n.type,n.id]),edges]);
  const same=baseline&&shape(baseline)===shape(g),a=same?M.solve(baseline):null;
  const tower=g.nodes.find(n=>n.type==='distillation'&&Number.isFinite(n.p.R));
  const top=x=>tower?x?.results.get(tower.id)?.column?.top:null;
  const metrics=x=>x?.ok?[
    ...(g.method==='sap'?[['进液 / L·min⁻¹',x.qIn],['出液 / L·min⁻¹',x.qOut]]:[['进料 / kmol·h⁻¹',x.input],['外送 / kmol·h⁻¹',x.output]]),
    ...(Number.isFinite(top(x))?[[M.label(tower)+' 塔顶 B 摩尔分数',top(x)]]:[]),
    ['净热负荷 / kW',x.audit?.known===false?null:x.duty],
    ['物料残差 / kmol·h⁻¹',x.audit?.material??x.residual],
    ['能量残差 / kW',x.audit?.known?x.audit.energy:null],['迭代次数',x.iterations]
  ]:[];
  const diff=[];
  if(same)g.nodes.forEach((n,i)=>{
    const fields=M.fields(n.type,g.method,g);
    for(const [k,v] of Object.entries(n.p)){
      const old=baseline.nodes[i].p[k];
      if(JSON.stringify(old)!==JSON.stringify(v))diff.push([M.label(n)+' '+(fields?.[k]?.[0]||k)+' '+(fields?.[k]?.[4]||''),String(old),String(v),Number.isFinite(old)&&Number.isFinite(v)?fmt(v-old):'—']);
    }
  });
  const rowsB=metrics(r),rowsA=new Map(metrics(a));
  const data=rowsB.map(([k,b])=>{const av=rowsA.get(k);return [k,av,b,Number.isFinite(av)&&Number.isFinite(b)?b-av:null];});
  const header=['指标','基准 A','当前 B','变化 B − A'];
  const table=[header,...diff,...data.map(row=>row.map((x,i)=>i?fmt(x):x))];
  const known=r.ok&&r.audit?.known!==false;
  const expanded=$('#bench details')?.open??root.dataset.mode==='research';
  const canTune=tower&&['nrtl','ideal'].includes(g.method);
  $('#bench').innerHTML=`<div class="act"><strong>${modeText('预测与验证','工况对比')} · ${esc(typeof g.method==='string'&&g.method.trim()?g.method.toUpperCase():'模型未指定')}</strong>
    ${canTune?`<label>${M.label(tower)} 回流比 <input id="reflux" type="range" min=".3" max="6" step=".1" value="${tower.p.R}"><output>${tower.p.R}</output></label>`:''}
    <button id="baseA" class="soft" ${r.ok?'':'disabled'}>${baseline?'更新基准 A':'保存基准 A'}</button>
    ${baseline?'<button id="recover" class="link">恢复 A</button>':''}
    <button id="sendFlow" class="link" ${r.ok?'':'disabled'}>分享工况</button></div>
    ${canTune?'<p class="teach">先保存 A，再调回流比。观察塔顶 B 组分的摩尔分数如何变化。</p>':''}
    ${r.ok?'':'<p>当前流程未通过求解，请修正后再对比。</p>'}
    ${r.ok&&!known?'<p>反应焓缺失，无法验证能量闭合。</p>':''}
    ${baseline&&!same?'<p>模型、组分或流程连接不同。请恢复 A 或更新基准。</p>':''}
    <details ${expanded||same?'open':''}><summary>输入差异与衡算　${r.ok&&Number.isFinite(top(r))?'塔顶 B '+number(top(r)*100,2)+'%':''}</summary>
      <p>${g.method==='nrtl'?'二元 NRTL 仅适用于内置参数对和有效温区。':'请按所选模型的物系及参数范围使用。'} 稳态教学估算，数据版 ${D.version}。</p>
      ${r.ok?`<div class="pl-scroll"><table>${table.map((row,i)=>'<tr>'+row.map(v=>i?'<td>'+esc(v)+'</td>':'<th>'+esc(v)+'</th>').join('')+'</tr>').join('')}</table></div><button class="link" id="reportAB">导出参数与衡算 CSV</button>`:''}
    </details>`;
  Atlas2.process(g,r,table,tower,known);
  $('#baseA').onclick=()=>{baseline=M.validate(structuredClone(g));refresh();};
  if($('#recover'))$('#recover').onclick=()=>open(structuredClone(baseline));
  if(canTune){
    const slider=$('#reflux');
    slider.oninput=()=>slider.nextElementSibling.value=slider.value;
    slider.onchange=()=>change(()=>{tower.p.R=+slider.value;});
  }
  if(r.ok)$('#reportAB').onclick=()=>file('ChemAtlas-AB.csv',csv([
    ['ChemAtlas',D.version,g.method],['已知反应焓',known?'是或无需':'否'],header,...diff,...data,
    ['工况','设备','类型','参数 JSON'],...[...(same?[['A',baseline]]:[]),['B',g]].flatMap(([key,obj])=>obj.nodes.map(u=>[key,M.label(u),u.type,JSON.stringify(u.p)]))
  ]),'text/csv');
  $('#sendFlow').onclick=()=>{
    const s='lab/flowsheet/v1.'+pack({version:D.version,base:same?baseline:null,live:g});
    if(s.length>15500)return notify('流程较大，请改用流程 JSON 导出');
    modal('分享工况',`<p>链接包含设备、组分、管线、工况参数${same?'与基准 A':''}。持有链接的人可以查看和修改自己的副本。请勿分享保密工艺。</p><button class="primary" id="sendNow">复制工况链接</button>`);
    $('#sendNow').onclick=()=>share(s);
  };
}
function workbench(k){
  $('.vl-title h1').textContent='机理与化工仿真';
  const guide={reaction:'拖动进度条，观察成键与断键。',flowsheet:'选择设备，连接出口与入口，再比较两组工况。',distillation:'调节回流比，比较塔顶和塔底组成。',absorption:'改变液气比，观察净气组成。',extraction:'调节溶剂比，观察溶质分配。',reactor:'调节反应条件，观察转化率。',heat:'改变流量，比较两侧出口温度。',flash:'改变温度或压力，观察气液分配。',plant:'沿物流方向查看各设备的输入和输出。'};
  $('.vl-title').insertAdjacentHTML('afterend',`<div class="act guide"><span class="teach">${guide[k]||guide.reaction}</span><span class="research">${k==='reaction'?'机理示意 · 能量图无定量标尺':'稳态模型 · 使用前核对物性与假设'}　${D.version}</span>${link('lab/flowsheet/nrtl','乙醇–水精馏案例')}${link('lab/flowsheet/multi','多组分案例')}${presentBar()}${$('#vl-spot')&&globalThis.MediaRecorder?.isTypeSupported('video/webm')?'<button id="movie" class="soft">导出机理 WebM</button>'+AtlasShare.water():''}</div>`);
  if($('#movie'))$('#movie').onclick=record;
}
async function record(){
  const seek=$('#vl-seek'),b=$('#movie'),old=seek.value,canvas=document.createElement('canvas');
  canvas.width=1280;canvas.height=800;
  const ctx=canvas.getContext('2d'),stream=canvas.captureStream(24),parts=[];
  b.disabled=true;
  const draw=async(svg,x,y,w,h)=>{
    const copy=svg.cloneNode(true);copy.setAttribute('xmlns','http://www.w3.org/2000/svg');
    copy.setAttribute('width',w);copy.setAttribute('height',h);
    const img=new Image();
    img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(copy.outerHTML.replace(/var\((--[\w-]+)\)/g,(_,k)=>getComputedStyle(root).getPropertyValue(k)));
    await img.decode();ctx.drawImage(img,x,y,w,h);
  };
  let recorder;
  try{
    recorder=new MediaRecorder(stream,{mimeType:'video/webm'});
    recorder.ondataavailable=e=>parts.push(e.data);
    recorder.onstop=()=>{if(b.isConnected&&parts.length)saveBlob(new Blob(parts,{type:'video/webm'}),'SN2-ChemAtlas.webm');};
    recorder.start();
    for(let i=0;i<=100&&b.isConnected;i++){
      seek.value=i*10;seek.oninput();b.textContent='录制 '+i+'%';
      ctx.fillStyle=getComputedStyle(root).getPropertyValue('--paper');ctx.fillRect(0,0,1280,800);
      ctx.fillStyle=getComputedStyle(root).getPropertyValue('--ink');ctx.font='28px sans-serif';
      ctx.fillText('SN2   ·   '+$('.vl-eq').textContent,58,56);
      await draw($('#vl-scene svg'),40,70,1200,425);
      if(!b.isConnected)break;
      await draw($('#vl-spot').closest('svg'),180,500,920,232);
      ctx.fillText((AtlasShare.marked()?'ChemAtlas    /    ':'')+'相对能量示意 · 非实测',50,765);
      await new Promise(ok=>setTimeout(ok,58));
    }
  }catch{if(recorder)recorder.onstop=null;notify('当前浏览器无法导出视频');}
  finally{
    if(recorder?.state==='recording')recorder.stop();
    stream.getTracks().forEach(t=>t.stop());
    if(b.isConnected){seek.value=old;seek.oninput();b.disabled=false;b.textContent='导出机理 WebM';}
  }
}
function reactionExport(){
  const eq=$('.rx-formula span');if(!eq)return;
  eq.parentElement.insertAdjacentHTML('afterend','<div class="act"><button id="rxExport" class="link">导出方程式 SVG</button>'+presentBar()+'</div>');
  $('#rxExport').onclick=()=>{
    const s=eq.textContent,w=Math.max(740,s.length*35+60);
    file('ChemAtlas-equation.svg',`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="120"><text x="50%" text-anchor="middle" y="74" fill="#142748" font-family="sans-serif" font-size="32">${esc(s).replace(/([a-zA-Z)])(\d+)/g,'$1<tspan baseline-shift="sub" font-size="22">$2</tspan>')}</text></svg>`,'image/svg+xml');
  };
}
// Keep item-level source checks distinct from agreement between reference tables.
const refs={
 org:['CRC 有机物表','Misc/Physical Constants of Organic Compounds.csv'],
 inorg:['CRC 无机物表','Misc/Physical Constants of Inorganic Compounds.csv'],
 nist:['NIST WebBook 汇编','Misc/webbook_constants.tsv'],
 ons:['Open Notebook','Phase Change/OpenNotebook Melting Points.tsv'],
 yaws:['Yaws','Phase Change/Yaws Boiling Points.tsv'],
 cccbdb:['NIST CCCBDB','Misc/cccbdb.nist.gov Dipoles.csv'],
 poling:['Poling','Misc/Poling Dipole.csv']
};
const labels={Tm:'熔点',Tb:'正常沸点',dipole_moment:'分子偶极矩'};
const unit=k=>k==='dipole_moment'?' D':' K';
const sourceUrl=(k,r)=>k==='nist'?'https://webbook.nist.gov/cgi/cbook.cgi?ID=C'+r.cas.replaceAll('-','')+'&Units=SI&Mask=4':
 'https://github.com/CalebBell/chemicals/blob/v1.5.2/chemicals/'+refs[k][1].split('/').map(encodeURIComponent).join('/');
const checks=r=>D.checks[r.cas]?.values||{};
const primary=(r,k)=>Object.values(checks(r)[k]||{})[0];
const flags=r=>{
 const card=D.cards[r.cas];
 const direct=!!card?.fields.length;
 return {props:direct||!!D.checks[r.cas],direct,reviewed:!!card?.sds&&['classified','not_classified'].includes(card.classificationStatus),ghs:!!(card?.ghs.length||card?.referenceGhs?.length),sds:!!card?.sds};
};
const filters={props:'已核验物性',direct:'仅原表核对',reviewed:'已核对分类',ghs:'有 GHS 图标',sds:'有 SDS'};
const totals=Object.fromEntries(Object.keys(filters).map(k=>[k,COMPOUNDS.filter(r=>flags(r)[k]).length]));
let active=new Set();
function tag(r){
 const f=flags(r);
 if(!f.props&&!f.sds)return '';
 return `<div class="proofTags"><span>${f.direct?'原表核对':'多表比对'}</span>${f.ghs?'<span>GHS</span>':''}${f.sds?'<span>SDS</span>':''}</div>`;
}
const accepts=r=>[...active].every(k=>flags(r)[k]);
function updateProof(scope,fav){
 const values=scope.map(flags);
 const counts=Object.fromEntries(Object.keys(filters).map(k=>[k,values.filter(f=>f[k]).length]));
 const title=fav?(selectedGroup?'当前分组':'我的收藏'):'全库';
 $('#proofScope').textContent=title+' · 已核验物性 '+counts.props+' / '+scope.length;
 for(const el of $$('[data-proof-count]'))el.textContent=counts[el.dataset.proofCount];
 $('#proofDetail').textContent=scope.length
  ? title+'包含 '+counts.direct+' 种原表核对及 '+(counts.props-counts.direct)+' 种仅多表比对。'
  : '当前集合暂无物质。';
}
function filterBar(fav,raw=''){
 active=new Set(raw.split(',').filter(k=>Object.hasOwn(filters,k)));
 const entries=Object.entries(filters);
 const area=$('.batch');
 area.insertAdjacentHTML('afterend',`<details class="proof auto">
 <summary>科研数据筛选 <span id="activeCount"></span><span id="proofScope"></span></summary>
 <div class="proofOptions">${entries.map(([k,n])=>`<label><input type="checkbox" data-proof="${k}" ${active.has(k)?'checked':''}>${n} <b data-proof-count="${k}"></b></label>`).join('')}
 <button class="link" id="proofClear">清空数据筛选</button>${fav?'':'<button class="link" id="proofShare">分享分类与筛选</button>'}</div>
 <p>勾选多项取交集。<span id="proofDetail"></span>多表可能引用相同资料。GHS 包含产品 SDS 和单独标明的 ICSC 参考图标。已核对分类仅计产品 SDS。</p></details>`);
 const info=$('.proof');
 info.open=root.dataset.mode==='research'||active.size>0;
 function update(){
  active=new Set($$('[data-proof]:checked').map(e=>e.dataset.proof));
  $('#activeCount').textContent=active.size?'已选 '+active.size+' 项':'';
  $('#proofClear').disabled=!active.size;
 }
 update();
 info.onchange=()=>{update();refresh()};
 $('#proofClear').onclick=()=>{$$('[data-proof]').forEach(el=>el.checked=false);update();refresh()};
 if(!fav)$('#proofShare').onclick=()=>{
  const cat=$('.filter-row select').value;
  share('library/'+encodeURIComponent(cat)+'/'+[...active].join(','),'research');
 };
}
function propertyRows(r){
 return Object.entries(checks(r)).map(([k,values])=>{
  const a=Object.values(values),v=a[0],unitText=unit(k);
  return {k,v,delta:Math.max(...a)-Math.min(...a),unitText,values,
   summary:k==='dipole_moment'?fmt(v)+' D':number(v-273.15,2)+' ℃'};
 });
}
function rawSources(r){
 return propertyRows(r).map(x=>[labels[x.k],...Object.entries(x.values).map(([code,n])=>refs[code][0]+' '+n+x.unitText+' '+sourceUrl(code,r))].join(' · '));
}
function evidence(r){
 const c=D.cards[r.cas],rows=propertyRows(r);
 const manual=c?`<h3>${external(c.source,c.scope||'物性原表')}</h3><dl>${c.fields.map(([k,v])=>`<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>`:'';
 if(!rows.length)return manual||'<h3>物性待核验</h3><p>未收录已核验的物性，请核对下方数据库。</p>';
 return manual+`<h3 class="refHead">多表比对 · ${rows.length} 项</h3>${rows.map(({k,summary,values,delta,unitText})=>`<div class="refItem"><strong>${labels[k]}　${summary}</strong>
 <p>${k==='Tb'?'纯物质，标准大气压 101.325 kPa':k==='Tm'?'纯物质，汇编未列压力':'汇编未逐项注明测定条件'} · 表间差 ${number(delta,4)}${unitText}</p>
 ${Object.entries(values).map(([s,v])=>`<div>${external(sourceUrl(s,r),refs[s][0])}<span>${number(v,4)}${unitText}</span></div>`).join('')}</div>`).join('')}
 <details class="refRule"><summary>如何核对这些数值？</summary><p>按 CAS 和 InChIKey 匹配 ${external('https://pypi.org/project/chemicals/1.5.2/','chemicals 1.5.2')} 数据表。展示首表值，温度由 K 换算为 ℃。纳入上限为熔点差 1.5 K、正常沸点差 1 K、偶极矩差 0.06 D。这是收录标准，不能视为实验不确定度。表间可能同源，未逐篇审阅原始论文。盐、溶液、晶型及产品纯度须另核对。</p></details>`;
}
function bpLink(r){
 const c=D.cards[r.cas],val=c?.fields.find(([key])=>key==='沸点')?.[1];
 if(val)return external(c.source,val+' · '+c.scope);
 const bp=propertyRows(r).find(x=>x.k==='Tb');
 return bp?link('m/'+r.id,bp.summary+'（正常沸点）'):'未核验';
}
function exportChecks(r){
 const f=flags(r),c=D.cards[r.cas];
 return [f.direct?'原表核对':f.props?'多表比对':'待核验',c?.source||'',c?.scope||'',c?.fields.map(([k,v])=>k+' '+v).join(' | ')||'',c?.classificationStatus||'not_reviewed',c?.ghs.join(' ')||'',c?.referenceGhs?.join(' ')||'',c?.form||'',c?.sds||'',...Object.keys(labels).map(k=>primary(r,k)??''),rawSources(r).join(' | ')];
}

// Stable IDs. The link contains order and side assignment only.
const bank=[
 ['oh','结构识别','ethanol','dimethyl-ether','哪个分子含有 O–H 键？','ethanol','乙醇中氧连着一个氢，二甲醚中氧连接两个碳。'],
 ['acid','结构识别','acetic-acid','methyl-formate','哪个结构含有羧基？','acetic-acid','羧基包含同一碳上的羰基和羟基。甲酸甲酯含酯基。'],
 ['ketone','结构识别','propanal','acetone','哪个分子是酮？','acetone','丙酮的羰基碳连接两个碳原子，丙醛的羰基碳连接一个氢。'],
 ['donor','结构识别','diethyl-ether','1-butanol','哪个分子可通过羟基提供氢键？','1-butanol','正丁醇含羟基，乙醚的氧上没有氢。'],
 ['secondary','结构识别','1-propanol','isopropanol','哪个分子的羟基连接在仲碳上？','isopropanol','异丙醇中，连接羟基的碳还直接连着两个碳。'],
 ['ether','同分异构','ethyl-formate','methyl-acetate','两者是构造异构体吗？','yes','两者的分子式均为 C₃H₆O₂，酯基两侧碳链的连接方式不同。'],
 ['aldehyde','同分异构','butanal','butanone','两者是构造异构体吗？','yes','两者的分子式均为 C₄H₈O，一个是醛，另一个是酮。'],
 ['alkene','同分异构','ethylene','propylene','两者是构造异构体吗？','no','两者均含碳碳双键，但碳原子数不同，分子式不同。'],
 ['alkane','同分异构','neopentane','isooctane','两者是构造异构体吗？','no','新戊烷和异辛烷分别有 5 和 8 个碳原子。先核对分子式，再比较连接关系。'],
 ['branch','同分异构','1-butene','isobutene','两者是构造异构体吗？','yes','两者均为 C₄H₈，但碳骨架不同。'],
 ['bp1','沸点比较','cyclopentane','cyclohexane','哪个纯物质的正常沸点更高？','Tb','可比较同系列环烷烃在一个标准大气压下的沸点。'],
 ['bp2','沸点比较','1-butanol','tert-butanol','哪个纯物质的正常沸点更高？','Tb','比较这对同分异构体，注意支链结构与沸点的关系。'],
 ['bp3','沸点比较','butyric-acid','methyl-acetate','哪个纯物质的正常沸点更高？','Tb','羧酸分子之间可形成氢键，酯分子没有羧酸的 O–H 键。'],
 ['bp4','沸点比较','acetaldehyde','butanal','哪个纯物质的正常沸点更高？','Tb','比较同系列的两种醛，注意碳链长度。'],
 ['bp5','沸点比较','1-propanol','ethylene-glycol','哪个纯物质的正常沸点更高？','Tb','乙二醇有两个羟基，能参与分子间氢键。'],
 ['polar1','分子极性','cis-2-butene','trans-2-butene','表列偶极矩较大的是哪个分子？','dipole_moment','比较双键两侧的空间排布。反式结构中键偶极更易抵消。'],
 ['polar2','分子极性','acetone','benzene','表列偶极矩较大的是哪个分子？','dipole_moment','丙酮含有极性羰基，苯的对称结构使总偶极矩为零。'],
 ['polar3','分子极性','dimethyl-ether','carbon-dioxide','表列偶极矩较大的是哪个分子？','dipole_moment','直线形二氧化碳中的两个键偶极相互抵消。'],
 ['polar4','分子极性','carbon-tetrachloride','chloromethane','表列偶极矩较大的是哪个分子？','dipole_moment','四氯化碳的正四面体结构使四个键偶极相互抵消。'],
 ['polar5','分子极性','hydrogen-chloride','chlorine','表列偶极矩较大的是哪个分子？','dipole_moment','氯气由两个相同原子组成，氯化氢中的电子分布不对称。']
];
const choose=a=>a[Math.floor(Math.random()*a.length)];
const shuffled=a=>{
 const b=[...a];
 for(let i=b.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[b[i],b[j]]=[b[j],b[i]];}
 return b;
};
const quizVersion='v1';
function resolveQuestion(row){
 const [id,topic,x,y,prompt,key,why]=row,pair=rows([x,y]);
 if(pair.length!==2)return null;
 const binary=['yes','no'].includes(key),numeric=['Tb','dipole_moment'].includes(key);
 let answer=key;
 if(numeric){
   const values=pair.map(r=>Object.values(checks(r)[key]||{}));
   if(!values.every(v=>v.length>=2&&v.every(Number.isFinite)))return null;
   if(Math.min(...values[0])>Math.max(...values[1]))answer=x;
   else if(Math.min(...values[1])>Math.max(...values[0]))answer=y;
   else return null;
 }
 if(binary&&(pair[0].signature===pair[1].signature)!==(answer==='yes'))return null;
 if(!binary&&![x,y].includes(answer))return null;
 return {id,topic,prompt,pair,key,answer,why,binary,numeric};
}
function quizStart(n=5,exclude='',focus=''){
 const available=bank.map(resolveQuestion).filter(q=>q&&q.id!==exclude&&(!focus||q.topic===focus));
 const topics=[...new Set(available.map(q=>q.topic))];
 const first=shuffled(topics).map(t=>choose(available.filter(q=>q.topic===t)));
 const set=first.concat(shuffled(available.filter(q=>!first.includes(q)))).slice(0,n);
 if(!set.length){notify('当前没有适用的已审核题目');return;}
 const order=set.map(q=>q.id+(Math.random()>.5?'r':'l')).join('.');
 location.hash='quiz/'+quizVersion+'/'+order+'~'+Math.random().toString(36).slice(2,10);
}
function quiz(v,token){
 document.title='课堂连答 · 分子图鉴';
 const pool=bank.map(resolveQuestion).filter(Boolean);
 if(!v&&!token){
  main.innerHTML=`<div class="wrap subpage quizPage"><section class="panel quizStart"><div class="eyebrow">课堂连答　/　${pool.length} 道题</div><h1>从结构猜性质</h1><p>五题混合练习，每次提交后显示解析和数据依据。也可以选择下方专题集中练习。</p><div class="act"><a href="#paper" class="soft">选题组卷 · 打印</a><button id="startFive" class="primary">开始 5 题</button><button id="randomOne" class="soft">随机一题</button>${link('compare','单题对比演示')}</div></section>
  <h2 class="topicHeading">专题练习</h2><div class="practiceTopics">${[...new Set(pool.map(q=>q.topic))].map(topic=>{
    const group=pool.filter(q=>q.topic===topic);
    return `<button class="panel" data-topic="${topic}"><span><strong>${topic}</strong><small>${group.length} 题　→</small></span>${diagram(group[0].pair[0])}</button>`;
  }).join('')}</div></div>`;
  $$('[data-topic]').forEach(b=>b.onclick=()=>quizStart(5,'',b.dataset.topic));
  $('#startFive').onclick=()=>quizStart();$('#randomOne').onclick=()=>quizStart(1);return;
 }
 const [sequence,salt,...extra]=(token||'').split('~'),ids=sequence.split('.');
 const deck=ids.map(code=>{
  const q=pool.find(x=>x.id===code.slice(0,-1));
  if(!q||!/[rl]$/.test(code))return null;
  return {...q,pair:code.endsWith('r')?[...q.pair].reverse():q.pair};
 });
 if(v!==quizVersion||!salt||!/^[a-z0-9]{1,12}$/.test(salt)||extra.length||deck.length>5||deck.some(q=>!q)||new Set(deck.map(q=>q.id)).size!==deck.length){
  main.innerHTML='<div class="wrap subpage"><h1>题组链接无效或题库已更新</h1>'+link('quiz','重新选题')+'</div>';return;
 }
 const storage='atlas.practice.'+v+'.'+token;
 const options=q=>q.binary?[['yes','是'],['no','不是']]:q.pair.map((r,i)=>[r.id,'结构 '+(i?'B':'A')]);
 let state={index:0,responses:[]};
 try{
  const old=JSON.parse(sessionStorage.getItem(storage));
  if(old&&Number.isInteger(old.index)&&old.index>=0&&old.index<=deck.length&&Array.isArray(old.responses)&&[old.index,old.index+1].includes(old.responses.length)&&old.responses.length<=deck.length&&old.responses.every((a,i)=>a==='skip'||options(deck[i]).some(([k])=>k===a)))state=old;
 }catch{}
 function save(){try{sessionStorage.setItem(storage,JSON.stringify(state));}catch{}}
 let review=false;
 const textFor=(q,value)=>value==='skip'?'跳过':options(q).find(([id])=>id===value)?.[1];
 const hint=q=>q.key==='Tb'?'标准大气压 101.325 kPa':q.key==='dipole_moment'?'比较表列值，单位 D':'先看原子如何连接';
 const proof=q=>q.pair.map((r,i)=>{
   const val=q.numeric?propertyRows(r).find(x=>x.k===q.key).summary:formula(r.formula);
   return `<div><b>${i?'B':'A'}　${link('m/'+r.id,r.zh)}</b>　${val}</div>`;
 }).join('');
 function draw(){
  const i=state.index,done=i===deck.length,q=deck[i],answer=state.responses[i];
  const correct=state.responses.filter((a,j)=>a===deck[j].answer).length;
  let content='';
  if(done){
    const wrong=deck.map((x,j)=>[x,j]).filter(([x,j])=>x.answer!==state.responses[j]);
    content=`<div class="quizDone"><h1>答对 ${correct} / ${deck.length}</h1><p>答错 ${wrong.filter(([,j])=>state.responses[j]!=='skip').length} 题　跳过 ${state.responses.filter(x=>x==='skip').length} 题</p></div>
      <div class="act"><button class="primary" id="again">${deck.length===1?'随机下一题':'再来一组'}</button>${wrong.length?'<button id="retryWrong" class="soft">重练错题与跳过题</button>':''}<button class="link" id="reviewAll">${review?'只看错题':'复习全部'}</button></div>
      ${deck.map((x,j)=>!review&&x.answer===state.responses[j]?'':`<article class="reviewRow"><strong>${j+1}. ${x.prompt}</strong><p>你的选择　${textFor(x,state.responses[j])}　·　正确答案　${textFor(x,x.answer)}</p>${proof(x)}<p>${x.why}</p></article>`).join('')}`;
  }else{
    content=`<div class="questionHead"><span>第 ${i+1} / ${deck.length} 题　·　${q.topic}</span><span>答对 ${correct} 题</span></div>
    <div class="quizTrack" role="progressbar" aria-valuemin="0" aria-valuemax="${deck.length}" aria-valuenow="${state.responses.length}" aria-label="已答题数">${deck.map((entry,j)=>`<i class="${j<state.responses.length?(state.responses[j]===entry.answer?'passed':'missed'):j===i?'current':''}"></i>`).join('')}</div>
    <h1>${q.prompt}</h1><p>${hint(q)}</p>
    <div class="quizPair">${q.pair.map((r,j)=>`<div><b>${j?'B':'A'}</b><div>${drawingSVG(STRUCTURES[r.id][0],'结构 '+(j?'B':'A')+'，SMILES '+r.smiles)}</div>${answer?'<strong>'+esc(r.zh)+'</strong>':''}</div>`).join('')}</div>
    <div class="act quizOptions">${options(q).map(([k,n],j)=>`<button class="soft ${answer&&k===q.answer?'rightChoice':answer===k?'missChoice':''}" data-choice="${j}" ${answer?'disabled':''}>${n}${answer&&k===q.answer?' ✓':answer===k?' ×':''}</button>`).join('')}
    ${!answer?'<button class="link" data-choice="2">跳过</button>':''}</div>
    ${answer?`<section class="quizFeedback" role="status"><strong>${answer===q.answer?'答对了':answer==='skip'?'已跳过':'再看一遍'}　·　答案为${textFor(q,q.answer)}</strong><p>${q.why}</p>${proof(q)} <a class="link" href="#compare/${q.pair[0].id}/${q.pair[1].id}">对照结构与性质 ↗</a><small>${q.numeric?'两组表值范围未重叠。点击物质名称查看多表数据与出处。':'根据本库二维结构与分子式判断。点击名称可查阅结构。'}</small></section><button class="primary" id="nextQuestion">${i+1===deck.length?'查看成绩':'下一题 →'}</button>`:''}`;
  }
  main.innerHTML=`<div class="wrap subpage quizPage"><section class="panel quizBoard">${content}</section>
   <div class="act quizFooter"><button class="link" id="shareSet">复制题组链接</button><button class="soft" id="presentSet">纯净演示</button>${link('quiz','重新选题')}<small>成绩仅在当前标签页保存，不随链接分享</small></div></div>`;
  $('#shareSet').onclick=()=>share('quiz/'+v+'/'+sequence+'~'+Math.random().toString(36).slice(2,10),'teach');
  $('#presentSet').onclick=()=>present();
  if(done){
   $('#again').onclick=()=>quizStart(deck.length===1?1:5,deck.length===1?deck[0].id:'');
   $('#reviewAll').onclick=()=>{review=!review;draw()};
   if($('#retryWrong'))$('#retryWrong').onclick=()=>{location.hash='quiz/'+v+'/'+ids.filter((x,j)=>state.responses[j]!==deck[j].answer).join('.')+'~'+Math.random().toString(36).slice(2,10)};
  }else{
   $$('[data-choice]').forEach(b=>b.onclick=()=>{
    if(state.index!==i||state.responses.length!==i)return;
    state.responses.push(options(q)[+b.dataset.choice]?.[0]||'skip');save();draw();
    $('#nextQuestion').focus({preventScroll:true});$('.quizFeedback').scrollIntoView({block:'nearest'});
   });
   if($('#nextQuestion'))$('#nextQuestion').onclick=()=>{if(i!==state.index||!answer)return;state.index++;save();draw();atlasScrollTop();};
  }
 }
 draw();
}

return {sources:rawSources,init,after,route,element,compareLink,libraryBar,updateProof,tag,accepts,noteButton,inside,flow,flowLink,batch:items=>batchRows=items,refreshList:fn=>refresh=fn};
})();
