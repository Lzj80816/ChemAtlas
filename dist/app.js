'use strict';
const main=$('#main'), collection=new Map(COMPOUNDS.map(r=>[r.id,r]));
const elementBySymbol=new Map(ELEMENTS.map(e=>[e.symbol,e]));
const rows=ids=>ids.map(id=>collection.get(id)).filter(Boolean);
const norm=s=>s.normalize('NFKC').replace(/\s/g,'').replace(/[‐‑‒–—−]/g,'-').replace(/[.∙⋅•]/g,'·');
const signature=counts=>Object.keys(counts).sort().map(k=>k+counts[k]).join('');
const number=(n,p=3)=>Number(n.toFixed(p)).toLocaleString('en-US',{maximumFractionDigits:p,useGrouping:false});
const stars=new Set(rows(readList('stars')).map(x=>x.id));
let onlineRequest;
let recent=rows(readList('recent')).map(x=>x.id), releaseViewer;
const moreNames={ethanol:['EtOH','乙醇溶剂'],methanol:['MeOH','木醇'],formaldehyde:['福尔马林','formalin'],'acetic-acid':['HOAc','AcOH'],'ethyl-acetate':['EtOAc','醋酸乙酯'],acetone:['丙酮溶剂','二甲基酮'],isopropanol:['IPA','iPrOH'],dichloromethane:['DCM'],chloroform:['三氯甲烷','氯仿'],tetrahydrofuran:['THF'],acetonitrile:['MeCN'], 'sodium-hydroxide':['片碱','苛性钠'],'sodium-carbonate':['纯碱','苏打'],'sodium-bicarbonate':['小苏打'],'hydrogen-peroxide':['过氧化氢溶液']};
for(const r of COMPOUNDS){
  r.aliases=[...new Set([...r.aliases,...moreNames[r.id]||[]])];
  Object.assign(r,Chem.analyze(r.formula));
  r.signature=signature(r.counts);
  r.terms=[r.zh,r.en,r.formula,r.cas,AtlasData.molecules[r.id]?.key,AtlasData.molecules[r.id]?.inchi,...r.aliases].filter(Boolean).map(norm);
}
const popular=rows(['ethanol','benzene','glucose','aspirin','caffeine']);
function search(text){
  const q=norm(text), lower=q.toLowerCase();
  if(!q)return {matches:[],exact:[]};
  const element=ELEMENTS.find(e=>e.symbol===q||e.zh===q||e.en.toLowerCase()===lower);
  let analysis;
  try{analysis=Chem.analyze(q);}catch{}
  const key=analysis&&signature(analysis.counts);
  const hits=[];
  const moreNames={ethanol:['EtOH','乙醇溶剂'],methanol:['MeOH','木醇'],formaldehyde:['福尔马林','formalin'],'acetic-acid':['HOAc','AcOH'],'ethyl-acetate':['EtOAc','醋酸乙酯'],acetone:['丙酮溶剂','二甲基酮'],isopropanol:['IPA','iPrOH'],dichloromethane:['DCM'],chloroform:['三氯甲烷','氯仿'],tetrahydrofuran:['THF'],acetonitrile:['MeCN'], 'sodium-hydroxide':['片碱','苛性钠'],'sodium-carbonate':['纯碱','苏打'],'sodium-bicarbonate':['小苏打'],'hydrogen-peroxide':['过氧化氢溶液']};
for(const r of COMPOUNDS){
  r.aliases=[...new Set([...r.aliases,...moreNames[r.id]||[]])];
    const t=r.terms;
    let score;
    if(t.includes(q))score=0;
    else if(!element&&!analysis&&t.some(s=>s.toLowerCase()===lower))score=1;
    else if(analysis&&r.signature===key)score=2;
    else if(t.some(s=>s.toLowerCase().startsWith(lower)))score=3;
    else if(t.some(s=>s.toLowerCase().includes(lower)))score=4;
    else if(!analysis&&lower.length>=4&&t.some(x=>x.toLowerCase().replace(/[-‐·,_]/g,'').includes(lower.replace(/[-‐·,_]/g,''))&&lower.replace(/[-‐·,_]/g,'').length>=4))score=4;
    else if(r.category.includes(q)||r.kind===q)score=5;
    else continue;
    hits.push({r,score});
  }
  hits.sort((a,b)=>a.score-b.score||a.r.zh.length-b.r.zh.length);
  const matches=hits.map(h=>h.r);
  const exact=hits.filter(h=>h.score===hits[0].score&&h.score<=2).map(h=>h.r);
  return {matches,exact,element,analysis};
}
function go(hash){
  if(location.hash==='#'+hash)route();
  else location.hash=hash;
}
function itemLink(r){
  return `<a class="item" href="#m/${r.id}"><div class="thumbnail">${drawingSVG(STRUCTURES[r.id][0],r.zh)}</div>
  <div class="item-text"><strong>${esc(r.zh)}</strong><span>${formula(r.formula)}</span></div></a>`;
}
function group(title,items,link='',cls=''){
  return `<section class="more ${cls}"><div class="section-title"><h2>${title}</h2>${link}</div><div class="item-grid">${items.map(itemLink).join('')}</div></section>`;
}
function hero(value=''){
  return `<section class="hero"><div class="wrap"><div class="hero-art" aria-hidden="true"></div>
  <div class="intro"><h1>分子结构查询</h1>
    <p>查询常见物质的结构式、三维模型与基本性质</p>
    <div class="search-wrap"><form class="searchbox" role="search">
      ${icon('search',24)}
      <input id="query" placeholder="输入中英文名称、化学式或 CAS 号" maxlength="160" value="${esc(value)}" role="combobox" aria-controls="suggestions" aria-label="查询物质" autocomplete="off" spellcheck="false" aria-expanded="false" aria-autocomplete="list">
      <button type="button" class="iconbtn" id="clear" title="清空" aria-label="清空输入" ${value?'':'hidden'}>${icon('close',18)}</button>
      <a class="iconbtn home-camera" aria-label="拍照搜题或上传文件" title="拍照搜题或上传文件" href="#study">${icon('camera',23)}</a>
      <button class="primary" type="submit">查询</button>
    </form><div class="suggestions" id="suggestions" role="listbox" hidden></div></div>
    <div class="hot"><span>热门搜索</span>${popular.map(r=>`<a href="#m/${r.id}">${r.zh}</a>`).join('')}</div>
  </div></div></section>`;
}
function bindSearch(){
  const q=$('#query'), list=$('#suggestions'), clear=$('#clear');
  if(innerWidth<475)q.placeholder='输入名称、化学式或 CAS 号';
  let chosen=-1, options=[];
  const close=()=>{list.hidden=true;q.setAttribute('aria-expanded','false');q.removeAttribute('aria-activedescendant');chosen=-1;};
  function show(){
    const value=q.value.trim();
    if(value&&Reactions.isQuery(value)){clear.hidden=false;close();return;}
    const res=search(value);
    const matches=value?(res.exact.length>1?res.exact:res.matches).slice(0,6):rows(recent).slice(0,5);
    clear.hidden=!q.value;
    if(!matches.length){close();return;}
    chosen=-1;
    list.innerHTML=(!value?`<div class="list-note">${icon('clock',15)}最近查询 <button type="button" id="clearRecent">清空</button></div>`:
    res.exact.length>1?`<div class="list-note">库中有 ${res.exact.length} 种匹配物质，请选择</div>`:'')+
    matches.map((r,i)=>`<a id="opt${i}" role="option" aria-selected="false" href="#m/${r.id}"><strong>${esc(r.zh)}</strong><span>${esc(r.en)}</span><b>${formula(r.formula)}</b></a>`).join('');
    options=$$('a',list);list.hidden=false;q.setAttribute('aria-expanded','true');
    const erase=$('#clearRecent');
    if(erase)erase.onclick=()=>{recent=[];storeValue('recent',[]);close();};
  }
  q.oninput=show;q.onfocus=()=>{if(!q.value)show();};q.onclick=show;
  clear.onclick=()=>{q.value='';q.focus();show();};
  $('.search-wrap').addEventListener('focusout',e=>{if(!e.currentTarget.contains(e.relatedTarget))close();});
  list.onpointerdown=e=>{if(e.pointerType==='mouse')e.preventDefault();};
  q.onkeydown=e=>{
    if(e.isComposing)return;
    if(e.key==='Escape'){close();return;}
    if(e.key!=='ArrowDown'&&e.key!=='ArrowUp')return;
    if(list.hidden)show();
    if(list.hidden)return;
    e.preventDefault();
    chosen=(chosen+(e.key==='ArrowDown'?1:chosen<0?-2:-1)+options.length)%options.length;
    options.forEach((a,i)=>a.setAttribute('aria-selected',String(chosen===i)));
    q.setAttribute('aria-activedescendant',options[chosen].id);
    options[chosen].scrollIntoView({block:'nearest'});
  };
  $('.searchbox').onsubmit=e=>{
    e.preventDefault();
    if(chosen>=0&&!list.hidden){go(options[chosen].hash.slice(1));return;}
    const v=q.value.trim();if(!v){notify('请输入物质名称、化学式或 CAS 号');q.focus();return;}
    if(/合成路线|如何合成|怎么合成|合成方法|合成路径/.test(v))return go('synth/lookup/'+encodeURIComponent(v));
    if(/怎么计算|如何计算|的摩尔质量|配平|为什么|求.*浓度|多少克/.test(v))return go('study/query/'+encodeURIComponent(v));
    if(Reactions.isQuery(v))return go('reaction/'+encodeURIComponent(v));
    const {exact,element}=search(v);close();
    if(exact.length===1)return go('m/'+exact[0].id);
    if(!exact.length&&element)return go('periodic/'+element.symbol);
    go('find/'+encodeURIComponent(v));
  };
}
function favorite(id){
  const yes=stars.has(id);
  return `<button type="button" class="star" data-star="${id}" aria-pressed="${yes}">${icon('star',17)}${yes?'已收藏':'收藏'}</button>`;
}
function details(r){
  const name=r.aliases.filter(t=>/[\u4e00-\u9fff]/.test(t)).slice(0,3).join('、');
  function line(label,display,copy=''){
    return `<div class="fact"><dt>${label}</dt><dd>${display}${copy?copyBtn(copy):''}</dd></div>`;
  }
  return `<article class="panel details">
    <div class="detail-title"><div><h2>${esc(r.zh)}</h2><span class="en">${esc(r.en)}</span></div>${favorite(r.id)}</div>
    <div class="tags"><a href="#library/${encodeURIComponent(r.kind)}">${r.kind}</a><a href="#library/${encodeURIComponent(r.category)}">${r.category}</a><a class="to-synth" href="#synth/${r.id}">${icon('branch',14)}查合成路线</a></div>
    <p class="description">${esc(r.description)}</p>
    <dl>${line('化学式',`<strong>${formula(r.formula)}</strong>`,r.formula)}
    ${line('摩尔质量',`<a class="masslink" href="#tools/mass/${encodeURIComponent(r.formula)}" title="查看元素质量分数">${r.mass.toFixed(2)} g/mol</a>`)}
    ${r.cas?line('CAS 号',r.cas,r.cas):''}
    ${name?line('常用别名',esc(name)):''}
    ${line('SMILES',`<code>${esc(r.smiles)}</code>`,r.smiles)}
    </dl>
  </article>`;
}
function home(r,defaultView){
  document.title=defaultView?'分子图鉴 · ChemAtlas':r.zh+'的结构与性质 · 分子图鉴';
  if(!defaultView){
    recent=[r.id,...recent.filter(id=>id!==r.id)].slice(0,10);storeValue('recent',recent);
  }
  const isomers=COMPOUNDS.filter(x=>x.id!==r.id&&x.signature===r.signature);
  const related=COMPOUNDS.filter(x=>x.id!==r.id&&x.category===r.category);
  const others=[...new Set([...related,...rows(['aspirin','ethanol','glucose','benzene','water','caffeine','carbon-dioxide','urea'])])].filter(x=>x!==r&&!isomers.includes(x)).slice(0,5);
  main.innerHTML=hero(defaultView?'':r.zh)+`<div class="wrap results">
    <div class="result-grid"><section class="panel viewer" id="viewer" aria-label="结构展示"></section>${details(r)}</div>
    ${isomers.length?group('相同化学式的其他物质',isomers):''}
    ${group(related.length>=5?'同类物质':'常见物质',others,`<a href="#library" class="link">查看物质库</a>`)}
  </div>`;
  bindSearch();releaseViewer=viewer(r);
}
function results(query){
  const {exact,matches,analysis}=search(query);
  const items=exact.length?exact:matches;
  const online=`<button class="link" id="pubchem">${icon('search',16)}联网查询 PubChem</button>`;
  const calc=analysis?`<p>按化学式计算，摩尔质量约为 ${number(analysis.mass)} g/mol。</p><a class="link" href="#tools/mass/${encodeURIComponent(norm(query))}">查看元素组成</a>`:'';
  main.innerHTML=hero(query)+`<div class="wrap results candidates">${items.length?
    group(`${exact.length>1?'请选择具体物质':'相关物质'} <small>${items.length} 种</small>`,items)+
    `<p class="note">${exact.length>1?'多个结构可以对应同一化学式，以上仅列出本库收录的物质。':'未找到完全匹配的记录。'} ${online}</p>`:
    `<div class="empty panel">${icon('search',34)}<h2>本地库未收录“${esc(query)}”</h2><p>请检查名称和元素符号的大小写，或使用英文名、CAS 号、分子式联网查找。</p>${calc} ${online}</div>`}<section id="online" aria-live="polite"></section></div>`;
  if(!items.length)$('.empty').append($('#online'));
  if(exact.length>1)$('.candidates .note').insertAdjacentHTML('beforeend',Modes.compareLink(exact[0],exact[1]));
  $('#pubchem').onclick=()=>requestPubChem(query,analysis);
  bindSearch();
}
function library(category='',fav=false,raw=''){
  const list=fav?rows([...stars].reverse()):COMPOUNDS;
  const choices=['全部','有机物','无机物',...new Set(list.map(x=>x.category))];
  if(!choices.includes(category))category='全部';
  main.innerHTML=`<div class="wrap subpage"><div class="section-title"><h1>${fav?'我的收藏':'物质库'}</h1><span class="count"></span></div>
  ${fav&&!list.length?`<div class="panel empty">${icon('star',36)}<h2>还没有收藏的物质</h2><p>在查询结果中点击“收藏”，就能在这里快速找到它。</p><a href="#library" class="primary">浏览物质库</a></div>`:
  `<div class="filter-row"><label class="field">${icon('search')}<input type="search" aria-label="筛选物质" placeholder="按名称、化学式或 CAS 号筛选" maxlength="160"></label>
    <select aria-label="物质分类">${choices.map(c=>`<option value="${c}" ${c===category?'selected':''}>${c==='全部'?'全部分类':c}</option>`).join('')}</select>
  </div><div class="library-grid"></div><button class="load-more soft">加载更多</button>`}</div>`;
  Modes.libraryBar(fav,raw);
  if(fav&&!list.length){Modes.updateProof([],true);return;}
  let limit=24;
  const input=$('.field input'), select=$('.filter-row select'), more=$('.load-more');
  function show(){
    const q=input.value.trim(), value=select.value;
    const scope=fav?list.filter(r=>stars.has(r.id)&&Modes.inside(r.id)):list;
    Modes.updateProof(scope,fav);
    const members=fav?new Set(scope.map(r=>r.id)):null;
    const items=(q?search(q).matches:scope).filter(r=>(!members||members.has(r.id))&&Modes.accepts(r)&&[r.category,r.kind,'全部'].includes(value));
    Modes.batch(items);
    $('.count').textContent=`共 ${items.length} 种物质`;
    $('.library-grid').innerHTML=items.slice(0,limit).map(r=>`<article class="panel library-card">${itemLink(r)}${Modes.tag(r)}
      <div class="card-foot"><span>${r.category}</span>${favorite(r.id)}</div>${fav?Modes.noteButton(r):''}</article>`).join('')||
      `<div class="empty">没有匹配的物质。请清空数据筛选，或调整分类和关键词。</div>`;
    more.hidden=limit>=items.length;
  }
  Modes.refreshList(()=>{limit=24;show()});
  input.oninput=select.onchange=()=>{limit=24;show();};more.onclick=()=>{limit+=24;show();};show();
}
function periodic(selected){
  const kinds=['碱金属','碱土金属','过渡金属','其他金属','类金属','其他非金属','卤素','稀有气体','镧系元素','锕系元素'];
  const mass=e=>e.unstable?'['+e.mass+']':String(e.mass);
  const tile=e=>{
    const f=e.group===null, col=f?(e.number-(e.period===6?57:89))+3:e.group;
    return `<button class="element k${kinds.indexOf(e.category)}" style="grid-area:${f?e.period+3:e.period+1} / ${col}" data-el="${e.symbol}" title="${e.zh} · ${e.en}"><small>${e.number}</small><b>${e.symbol}</b><span>${e.zh}</span></button>`;
  };
  main.innerHTML=`<div class="wrap subpage"><div class="section-title"><h1>元素周期表</h1><span class="count">118 种元素</span></div>
  <div class="filter-row"><label class="field">${icon('search')}<input type="search" placeholder="元素名称、符号或原子序数" aria-label="查找元素"></label><select aria-label="元素分类"><option value="">全部分类</option>${kinds.map(k=>`<option>${k}</option>`).join('')}</select></div>
  <div class="element-summary panel" aria-live="polite"></div>
  <div class="period-scroll"><div class="period-grid">
    ${Array.from({length:18},(_,i)=>`<span class="group-no">${i+1}</span>`).join('')}
    <span class="group-no" style="grid-area:7 / 3">57–71</span><span class="group-no" style="grid-area:8 / 3">89–103</span>
    ${ELEMENTS.map(tile).join('')}
  </div></div>
  <div class="element-keys">${kinds.map((k,i)=>`<span><i class="k${i}"></i>${k}</span>`).join('')}</div>
  <p class="note">点击元素查看详情。方括号内为代表性同位素的质量数，超重元素的电子排布可能为理论预测。</p></div>`;
  const input=$('input',main), select=$('select',main);
  function show(e){
    $$('.element').forEach(tile=>tile.setAttribute('aria-pressed',String(tile.dataset.el===e?.symbol)));
    if(!e){$('.element-summary').textContent='没有匹配的元素，请调整筛选条件。';return;}
    $('.element-summary').innerHTML=`<div class="symbol k${kinds.indexOf(e.category)}">${e.symbol}</div><div><h2>${e.number} · ${e.zh} <span>${e.en}</span></h2><p>${e.category} · ${e.state==='未知'?'物态未知':e.state}</p></div><div><small>${e.unstable?'质量数':'相对原子质量'}</small><strong>${mass(e)}</strong></div><div><small>周期 / 族</small><strong>${e.period} / ${e.group||e.category}</strong></div><div><small>电子排布</small><strong>${e.configuration}</strong></div>`;
    Modes.element(e);
  }
  function filter(){
    const v=input.value.trim().toLowerCase();
    const found=ELEMENTS.filter(e=>(!select.value||e.category===select.value)&&(!v||String(e.number)===v||e.zh===v||e.symbol.toLowerCase()===v||e.en.toLowerCase().includes(v)));
    $$('.element').forEach(b=>b.disabled=!found.includes(elementBySymbol.get(b.dataset.el)));
    show(found.find(e=>e.symbol.toLowerCase()===v)||found[0]);
  }
  input.oninput=select.onchange=filter;
  $('.period-grid').onclick=e=>{const btn=e.target.closest('button');if(btn)show(elementBySymbol.get(btn.dataset.el));};
  show(elementBySymbol.get(selected)||elementBySymbol.get('C'));
}


function toolsView(mode,initial){
  const balance=mode==='balance';
  const examples=balance?['Fe + O2 = Fe2O3','C2H5OH + O2 = CO2 + H2O','Al + HCl = AlCl3 + H2']:['H2O','Ca(OH)2','Al2(SO4)3','CuSO4·5H2O'];
  main.innerHTML=`<div class="wrap subpage"><h1>化学工具</h1>
   <div class="tools panel"><div class="tabs"><a class="${balance?'':'active'}" href="#tools/mass">${icon('calc')}摩尔质量</a><a href="#tools/balance" class="${balance?'active':''}">${icon('balance')}方程式配平</a></div>
    <p>${balance?'输入反应物和生成物，用等号或箭头分隔。仅支持能唯一配平的不带电荷的方程式。':'输入化学式，计算摩尔质量和各元素的质量分数。支持多层括号、下标和结晶水。'}</p>
    <form class="tool-form"><input aria-label="${balance?'化学方程式':'化学式'}" autocomplete="off" spellcheck="false" maxlength="${balance?1024:256}" value="${esc(initial||examples[0])}"><button type="submit" class="primary">${balance?'配平':'计算'}</button></form>
    <div class="examples">${examples.map(ex=>`<button data-ex="${esc(ex)}">${formula(ex)}</button>`).join('')}</div>
    <div id="output" aria-live="polite"></div></div></div>`;
  const input=$('.tool-form input'), out=$('#output');
  function run(){
    try{
      const value=norm(input.value);
      if(balance){
        const {left,right}=Chem.balance(value);
        const side=items=>items.map(x=>`${x.coefficient===1?'':`<strong>${x.coefficient}</strong>`}${formula(x.formula)}`).join(' + ');
        const arrow=/⇌|↔|⇄|⟷|<[-=]+>/.test(value)?'⇌':'→';
        const raw=arr=>arr.map(x=>(x.coefficient===1?'':x.coefficient)+x.formula).join(' + ');
        out.innerHTML=`<h2>配平结果</h2><div class="answer"><div>${side(left)} ${arrow} ${side(right)}</div>${copyBtn(raw(left)+' '+arrow+' '+raw(right))}</div><p class="note">只校验原子数守恒，不能据此判断反应能否发生。</p>`;
      }else{
        const {mass,counts}=Chem.analyze(value);
        const syms=Object.keys(counts);
        out.innerHTML=`<div class="answer"><div>${formula(value)}　<strong>${number(mass,5)}</strong> g/mol</div>${copyBtn(number(mass,5))}</div>
        <div class="mass-grid"><span>元素</span><span>原子数</span><span>质量贡献<br>(g/mol)</span><span>质量分数</span>
        ${syms.map(s=>{
          const el=elementBySymbol.get(s), weight=el.mass*counts[s], percent=weight/mass*100;
          return `<a class="link" href="#periodic/${s}">${el.zh} ${s}</a><span>${counts[s]}</span><span>${number(weight,5)}</span><div><i style="width:${percent}%"></i>${percent.toFixed(2)}%</div>`;
        }).join('')}</div>
        ${syms.some(s=>elementBySymbol.get(s).unstable)?'<p class="note">无标准原子量的元素采用代表性同位素质量数估算。</p>':''}`;
      }
    }catch(error){out.innerHTML=`<p class="error">${icon('info')}${esc(error.message)}</p>`;}
  }
  input.oninput=()=>{out.innerHTML='';};
  $('.tool-form').onsubmit=e=>{e.preventDefault();run();};
  $$('.examples button').forEach(b=>b.onclick=()=>{input.value=b.dataset.ex;run();});
  run();
}
function route(){
  globalThis.disposeLab?.();globalThis.disposeLab=null;
  globalThis.disposeDesk?.();globalThis.disposeDesk=null;
  onlineRequest?.abort();
  $('#toast')?.classList.remove('visible');
  if(releaseViewer){releaseViewer();releaseViewer=null;}
  const pieces=location.hash.slice(1).split('/');
  const [page,arg,extra]=pieces.map(s=>{try{return decodeURIComponent(s).slice(0,pieces[0]==='pack'||pieces[0]==='lab'&&pieces[1]==='flowsheet'?16000:1024);}catch{return '';}});
  const section=['study','lab','synth','reaction','library','favorites','periodic','tools'].includes(page)?page:'home';
  $$('nav a,.favorites').forEach(a=>{
    if(a.hash==='#'+section)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');
  });
  document.title=({reaction:'反应生成',library:'物质库',favorites:'我的收藏',periodic:'元素周期表',tools:'化学工具',home:'结构查询'})[section]+' · 分子图鉴';
  if(Modes.route(page,arg,extra)){}
  else if(page==='study'||page==='synth')globalThis.disposeDesk=deskPage(page,arg,extra);
  else if(page==='lab'){
    try{globalThis.disposeLab=labPage(arg,extra);}
    catch(error){
      if(arg!=='flowsheet'||!extra?.startsWith('v1.'))throw error;
      main.innerHTML='<div class="wrap subpage">工况版本不符或链接无效，未修改本机草稿。 <a class="link" href="#lab/flowsheet">返回流程画布</a></div>';
      return;
    }
  }
  else if(page==='reaction')reactionPage(arg,extra);
  else if(page==='library')library(arg,false,extra);
  else if(page==='favorites')library('',true);
  else if(page==='periodic')periodic(arg);
  else if(page==='tools')toolsView(arg,extra);
  else if(page==='find'&&arg)results(arg);
  else if(page==='m'&&collection.has(arg))home(collection.get(arg),false);
  else home(collection.get('caffeine'),true);
  Modes.after(page,arg,extra);
  Atlas2.mount(page,arg,extra);
  AtlasShare.mount(page,arg,extra);
  atlasScrollTop();
}
main.addEventListener('click',e=>{
  const btn=e.target.closest('[data-star]');
  if(btn){
    const id=btn.dataset.star;
    if(stars.has(id))stars.delete(id);else stars.add(id);
    const ok=storeValue('stars',[...stars]);
    notify((stars.has(id)?'已加入我的收藏':'已取消收藏')+(ok?'':'，仅在本次浏览中生效'));
    if(location.hash==='#favorites'){
      if(!stars.size)library('',true);
      else{$('.filter-row input').dispatchEvent(new Event('input'));}
    }else{btn.outerHTML=favorite(id);}
  }
  const link=e.target.closest('a');
  if(link&&link.hash===location.hash&&link.getAttribute('href').startsWith('#m/')){e.preventDefault();route();}
});
$('#about').onclick=()=>modal('数据来源与使用说明',`<div class="explain">
  <p>数据版本 ${esc(AtlasData.version)}</p>
  <h3>关于 ChemAtlas</h3><p>面向课堂与实验查阅的开源化学工具。维护者 <a class="link" href="https://github.com/Lzj80816/ChemAtlas" target="_blank" rel="noopener">Lzj80816 / ChemAtlas ↗</a></p>
  <p>原创代码和文档采用 MIT 许可。谱图、物性和第三方资源按各自条款使用，引用请保留原作者与记录号。<a class="link" target="_blank" rel="noopener" href="https://github.com/Lzj80816/ChemAtlas/blob/main/THIRD_PARTY.md">许可与出处 ↗</a></p>
  <h3>更新记录</h3><p>匿名反馈　可直接在线提交、复制编号，也可仅复制内容。<br>2026.12.28.1　物质独立页、知识卡、具名流程方案与安全资料。<br>2026.12.27.1　实测谱图、水物性模型与中英切换。</p><button class="soft" onclick="AtlasShare.feedback()">反馈与勘误</button>
  <h3>拍照与文件导入</h3><p>结构图默认在浏览器内解析，自动查文献并推导路线。识别适用于单个清晰键线式，无法判断立体构型。请复核文字、官能团和取代位置。复杂结构请使用 MOL 或 SDF。仅选择联网复核并确认后，当前预览图才会转发给 DECIMER，请勿发送保密结构。</p>
  <h3>题目与合成路线</h3><p>搜题匹配教材知识点和内置计算题型。合成路线依照收录的反应和中间体整理，来源见各步骤。元素守恒不保证实验可行性，教学示意不能作为实验操作规程。</p>
  <h3>查询范围</h3><p>内置 ${COMPOUNDS.length} 种物质和 118 个元素。输入名称、别名、CAS 号或化学式。分子式不一定唯一确定结构，候选结果仅覆盖已收录的物质。</p>
  <h3>结构图与模型</h3><p>根据 SMILES 用 <a href="https://www.rdkit.org/docs/GettingStartedInPython.html" target="_blank" rel="noopener">RDKit</a> 绘制。键线式中的折点通常代表碳，可展开氢原子。离子、水合物图示仅呈现化学计量组成。三维模型提供可旋转的示意构象，不代表唯一构型或实验测定数据。</p>
  <h3>参考资料</h3><p>名称和结构参考 <a href="https://pubchem.ncbi.nlm.nih.gov/" target="_blank" rel="noopener">PubChem</a>、<a href="https://chemicals.readthedocs.io/tutorial.html" target="_blank" rel="noopener">Chemicals</a>、<a href="https://www.ebi.ac.uk/chebi/" target="_blank" rel="noopener">ChEBI</a> 与 <a href="https://webbook.nist.gov/chemistry/" target="_blank" rel="noopener">NIST</a>。原子量按 <a href="https://ciaaw.org/abridged-atomic-weights.htm" target="_blank" rel="noopener">CIAAW 简明原子量表</a>，周期表参考 <a href="https://iupac.org/what-we-do/periodic-table-of-elements/" target="_blank" rel="noopener">IUPAC</a>。摩尔质量按所列原子量计算。</p>
  <h3>本地记录和联网查询</h3><p>收藏与最近查询保存在当前浏览器。点击空白搜索框可清空最近查询。仅在你点击联网查询时，才将检索词或对应的分子式发给 PubChem。建议使用英文名、分子式或 CAS 号。在线结果最多显示 6 条，提供二维图片。</p></div>`);
window.addEventListener('hashchange',route);
Modes.init();
route();


async function requestPubChem(query,analysis){
  const button=$('#pubchem'), output=$('#online');
  const controller=onlineRequest=new AbortController();
  const url='https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/';
  const more=`<a href="https://pubchem.ncbi.nlm.nih.gov/#query=${encodeURIComponent(query)}" class="link" rel="noreferrer" target="_blank">在 PubChem 查看 ${icon('link',16)}</a>`;
  async function get(path){
    const res=await fetch(url+path,{signal:controller.signal,credentials:'omit',referrerPolicy:'no-referrer'});
    if([400,404].includes(res.status))return {};
    if(!res.ok)throw Error('network');
    return await res.json();
  }
  button.disabled=true;
  const timer=setTimeout(()=>controller.abort(),14500);
  output.innerHTML='<p class="note">正在向 PubChem 查询…</p>';
  output.scrollIntoView({block:'nearest'});
  try{
    const f=analysis&&Object.entries(analysis.counts).map(([k,n])=>k+(n===1?'':n)).join('');
    const path=f?`fastformula/${f}/cids/JSON?MaxRecords=6`:`name/${encodeURIComponent(query)}/cids/JSON`;
    const ids=(await get(path)).IdentifierList?.CID?.filter(n=>Number.isSafeInteger(n)&&n>0).slice(0,6)||[];
    const records=ids.length?(await get(`cid/${ids.join(',')}/property/Title,MolecularFormula,MolecularWeight,SMILES/JSON`)).PropertyTable?.Properties?.filter(r=>ids.includes(r.CID)):[];
    if(!records?.length){
      output.innerHTML=`<p class="note">PubChem 未找到匹配项。请尝试英文全名、分子式或 CAS 号。 ${more}</p>`;
      return;
    }
    output.innerHTML=`<div class="section-title"><h2>PubChem 查询结果</h2>${more}</div><p class="note">最多显示 6 条记录。请核对名称和结构，点击条目切换。</p>
      <div class="remote-tabs">${records.map((r,i)=>`<button data-index="${i}">${esc(r.Title||'CID '+r.CID)}</button>`).join('')}</div>
      <div class="panel remote"></div>`;
    const detail=$('.remote',output);
    function select(i){
      const r=records[i];
      $$('.remote-tabs button',output).forEach((el,k)=>el.setAttribute('aria-pressed',String(k===i)));
      detail.innerHTML=`<div class="remote-figure"><img alt="${esc(r.Title||'PubChem')} 结构图" referrerpolicy="no-referrer" src="${url}cid/${r.CID}/PNG?image_size=500x500"></div>
        <div><h2>${esc(r.Title||'CID '+r.CID)}</h2><p>${formula(r.MolecularFormula||'')}　${esc(r.MolecularWeight||'')} g/mol</p>${r.SMILES?`<p><code>${esc(r.SMILES)}</code>${copyBtn(r.SMILES)}</p>`:''}
        <a class="link" href="https://pubchem.ncbi.nlm.nih.gov/compound/${r.CID}" target="_blank" rel="noreferrer">PubChem CID ${r.CID} ${icon('link',16)}</a></div>`;
      const img=$('img',detail);
      img.onerror=()=>{img.parentElement.textContent='暂时无法载入结构图，请打开 PubChem 条目。';};
    }
    $('.remote-tabs').onclick=e=>{const b=e.target.closest('button');if(b)select(Number(b.dataset.index));};
    select(0);button.hidden=true;
    if($('.candidates .empty')){ $('.candidates').append(output);$('.candidates .empty').remove(); }
    output.scrollIntoView({block:'start'});
  }catch{
    if(onlineRequest!==controller||!button.isConnected)return;
    button.textContent='重试 PubChem 查询';
    output.innerHTML=`<p class="note">暂时无法连接 PubChem。可稍后重试或直接打开数据库。 ${more}</p>`;
  }finally{clearTimeout(timer);button.disabled=false;}
}
