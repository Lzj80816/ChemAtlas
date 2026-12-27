'use strict';
const deskLoads=new Map();
function deskLibrary(name){
  const files={Study:'study',Synthesis:'synthesis',AtlasVision:'vision',ATLAS_VISION_INDEX:'vision-index',AtlasRetro:'retro',RetroUI:'retro-ui',Optical:'optical'};
  if(globalThis[name])return Promise.resolve();
  if(deskLoads.has(name))return deskLoads.get(name);
  const job=new Promise((ok,no)=>{
    const s=document.createElement('script');
    s.src=files[name]+'.js?v=8';
    s.onload=()=>ok();
    s.onerror=()=>{deskLoads.delete(name);no(Error('资源未能加载，请检查网络后重试，或使用完整离线版。'));};
    document.head.append(s);
  });
  deskLoads.set(name,job);return job;
}
function deskPage(page,arg='',extra=''){
  const initial=page==='synth',title=initial?'合成路线':'拍照搜题';
  document.title=title+' · 分子图鉴';
  const samples=initial?['阿司匹林','苯乙酮','乙酸乙酯','乙酸']:['H2SO4 的摩尔质量是多少','配平 Fe + O2 = Fe2O3','为什么催化剂不改变化学平衡'];
  const screen=new AbortController(),alive=()=>!screen.signal.aborted;
  let operation=null,source=null,original=null,documentFile=null,disposeCamera=null;
  main.innerHTML=`<section class="desk-intro"><div class="wrap"><div><h1>${title}</h1>
    <p>${initial?'上传结构图，自动识别分子、匹配文献并推导候选路线。':'拍下题目，核对文字后查找解法与教材依据。'}</p></div>
    <a class="desk-jump" href="${initial?'#study':'#synth'}">${icon(initial?'camera':'branch',19)}${initial?'拍照搜题':'识图找合成路线'}</a></div></section>
    <div class="wrap desk">
    <section class="panel desk-input">
      <div class="desk-line"><h2>${initial?'目标结构':'题目内容'}</h2><button class="link" data-reset>清空</button></div>
      <input type="file" id="desk-file" accept="image/png,image/jpeg,image/webp,image/bmp,.mol,.sdf,.smi,.smiles,.txt,.csv,.pdf,.docx" hidden>
      <input type="file" id="desk-photo" accept="image/*" capture="environment" hidden>
      <div class="desk-upload" id="desk-drop">
        <div class="desk-empty"><div class="desk-art">${icon(initial?'hex':'camera',34)}</div>
          <b>${initial?'拖入结构图或分子文件':'拖入题目照片或文档'}</b><p>${initial?'本机自动识别 · 建议单个清晰键线式':'也可以直接粘贴截图'}</p></div>
        <div class="desk-preview" hidden><div class="desk-image"><canvas aria-label="文件预览，可拖动选区裁剪"></canvas><i hidden></i></div>
          <div class="edit-row"><button data-crop disabled>裁剪选区</button><button data-rotate>旋转</button><button data-restore>还原</button></div>
          <p>拖动框选一道题或单个结构，再点「裁剪选区」。</p></div>
        <div class="desk-buttons"><button data-open class="primary">${icon('upload',18)}选择文件</button><button data-camera class="soft">${icon('camera',18)}拍照</button></div>
        <div class="desk-fileinfo"></div>
        <div class="media-actions" hidden><button data-rank>识图并推导</button><button data-trace>描摹修正</button><button data-ocr>识别文字</button><button data-online>联网复核</button></div>
      </div>
      <p class="desk-formats">图片、PDF、DOCX、MOL、SDF、SMI、TXT、CSV · 最大 20 MB</p>
      <div class="desk-status" role="status" hidden></div>
      <label for="desk-text">${initial?'输入或核对目标物':'输入或核对题干'}</label>
      <textarea id="desk-text" rows="3" maxlength="12000" spellcheck="false" placeholder="${initial?'名称、化学式或 SMILES，如乙酸乙酯':'例如，配平 Fe + O2 = Fe2O3'}"></textarea>
      <div class="desk-actions"><button class="primary" data-submit>${initial?'查找合成路线':'搜索题目'}</button>
      <button class="soft" data-other>${initial?'用文字搜题':'查合成路线'}</button></div>
      ${initial?'<button class="ai-go" data-raw>按 SMILES 推导 · 含库外分子 →</button>':''}
      <p class="desk-privacy">${icon('info',16)}默认在本机处理。仅在确认联网识图后发送当前预览图。</p>
    </section>
    <section class="desk-answers" aria-live="polite"></section></div>`;
  const panel=$('.desk-input'),out=$('.desk-answers'),text=$('#desk-text'),status=$('.desk-status');
  const control=name=>$('[data-'+name+']',panel),info=$('.desk-fileinfo'),view=$('.desk-preview'),frame=$('.desk-image');
  const c=$('canvas',frame),box=$('i',frame);
  function message(s='',error=false){
    status.hidden=!s;status.classList.toggle('warn',error);status.textContent=s;
    if(!error&&s&&/…|正在/.test(s))status.insertAdjacentHTML('beforeend','<progress aria-label="处理中"></progress>');
  }
  function report(e){
    if(!alive()||e.name==='AbortError')return;
    const readable=e.message&&/[\u4e00-\u9fff]/.test(e.message)&&e.message.length<140;
    message(readable?e.message:'未能读取内容，请换一张清晰图片或未加密的标准文件。也可以直接输入文字。',true);
  }
  function stop(){
    operation?.abort();operation=null;
    for(const el of $$('[data-rank],[data-ocr],[data-online]',panel))el.disabled=false;
  }
  async function run(fn){
    stop();
    const op=operation=new AbortController(),active=()=>alive()&&!op.signal.aborted;
    message();
    try{await fn(active,op.signal);}catch(e){if(active())report(e);}
    finally{if(active())stop();}
  }
  function reveal(){
    if(matchMedia('(max-width:820px)').matches)out.scrollIntoView({block:'start',behavior:'smooth'});
  }
  const sources=list=>`<div class="desk-references">${list.filter(s=>/^https:\/\//.test(s.url)).map(s=>`<a href="${esc(s.url)}" rel="noopener noreferrer" target="_blank">${esc(s.title)} ${icon('link',14)}</a>`).join('')}</div>`;
  const diagram=r=>typeof atlasMini==='function'?atlasMini(r):drawingSVG(STRUCTURES[r.id][0],r.zh);
  const tile=(r,attr)=>`<button class="desk-molecule" ${attr}><div class="thumbnail">${diagram(r)}</div><strong>${esc(r.zh)}</strong><small>${formula(r.formula)}</small></button>`;
  const listExamples=()=>`<div class="desk-samples">${samples.map(t=>`<button data-example="${esc(t)}">${esc(t)}</button>`).join('')}</div>`;
  const empty=()=>`<div class="panel desk-card"><div class="desk-line"><h2>${initial?'试试这些目标物':'试试这些题目'}</h2></div>${initial?`<div class="desk-grid">${samples.map(t=>tile(Reactions.byName.get(t),'data-target="'+Reactions.byName.get(t).id+'"')).join('')}</div>`:listExamples()}</div>
    <div class="panel desk-card"><div class="desk-line"><h2>${initial?'已收录目标物':'化学知识库'}</h2><span class="count" data-count></span></div>
      <div data-catalog>正在加载目录…<progress aria-label="载入目录"></progress></div></div>`;
  function showLibrary(){
    out.innerHTML=(initial?'<section class="panel desk-card ai-entry"><div class="desk-line"><h2>AI 逆合成</h2><span class="ai-tag">61,927 条反应记录</span></div><p>首次检索按需读取约 4.4 MB 文献索引，离线版已内置。图片在浏览器内解析，结果直接显示在这里。先查找同一产物的论文、预印本和专利，再按相似反应给候选路线排序。</p><div class="plan-tabs"><button data-ai="COc1ccc(Oc2ccc(OC)cc2)cc1">查看论文实例</button><button data-ai="N#CCC(=O)NCCO">查看专利实例</button><button data-ai="CCCCC(=O)OCc1ccc(F)cc1">试试库外推导</button></div></section>':'')+empty();const list=$('[data-catalog]',out),count=$('[data-count]',out);
    deskLibrary(initial?'Synthesis':'Study').then(()=>{
      if(!list.isConnected)return;
      const items=initial?Synthesis.targets.map(id=>collection.get(id)):Study.cards;
      count.textContent=items.length+(initial?' 种':' 个知识点');
      list.innerHTML=`<input type="search" aria-label="筛选已收录内容" placeholder="${initial?'按名称或化学式筛选':'按关键词筛选，如光谱、平衡'}"><div class="catalog-list"></div>`;
      const input=$('input',list),rows=$('.catalog-list',list);
      function filter(){
        const q=norm(input.value).toLowerCase();
        rows.innerHTML=items.map((item,k)=>{
          if(![...(initial?item.terms:[item.title,...item.topics])].some(t=>norm(t).toLowerCase().includes(q)))return '';
          return initial?`<button data-target="${item.id}"><span>${esc(item.zh)}</span><small>${Synthesis.plan(item.id).length} 条路线</small></button>`:
            `<button data-card="${k}"><span>${esc(item.title)}</span><small>${esc(item.topics[0])}</small></button>`;
        }).join('')||'<p class="desk-caption">没有匹配条目</p>';
      }
      input.oninput=filter;filter();
    }).catch(()=>{if(list.isConnected)list.innerHTML='<button data-lib class="link">重新加载目录</button>';});
  }
  function summaryRow(row){
    return `<a class="desk-row" href="#m/${row.id}"><div class="thumbnail">${diagram(row)}</div><div><h2>${esc(row.zh)}</h2><p>${formula(row.formula)}　${esc(row.en)}</p></div></a>`;
  }
  let copy='';
  function drawPlan(id,choice=0){
    const row=collection.get(id),plans=Synthesis.plan(id);
    if(!row)return;
    const head=`<div class="panel desk-card"><div class="desk-line"><span class="desk-kicker">目标物</span><button class="link" data-lib>返回目录</button></div>${summaryRow(row)}<button class="ai-go" data-ai="${esc(row.smiles)}">查专利与 AI 候选路线 →</button>`;
    if(!plans.length){
      out.innerHTML=head+`<p class="desk-caution">已找到物质，暂未收录可核查的合成路线。不能据此推断该物质无法合成。</p>
        <a class="link" href="#m/${id}">查看物质详情</a></div>`;reveal();return;
    }
    const route=plans[choice],steps=route.steps;
    const tabs=plans.map((p,i)=>`<button data-plan="${id}" data-variant="${i}" aria-pressed="${choice===i}">${p.steps.length} 步 · ${esc(collection.get(p.steps[0].inputs[0]).zh)}${p.steps[0].inputs[1]?' + '+esc(collection.get(p.steps[0].inputs[1]).zh):''}${plans.filter(j=>j.steps.length===p.steps.length&&j.steps[0].inputs.join()==p.steps[0].inputs.join()).length>1?' · '+(i+1):''}</button>`).join('');
    copy=[row.zh+' · 教学合成路线',...steps.map((s,i)=>[i+1+'. '+s.title,s.equation,s.conditions,s.note,...s.sources.map(r=>r.title+' '+r.url)].join('\n')),route.note].join('\n\n');
    const flow=st=>`<div class="route-flow">${st.inputs.map(id=>`<a href="#m/${id}">${esc(collection.get(id).zh)}</a>`).join(' + ')}${st.oxygenEquivalent?' + '+(st.oxygenEquivalent>1?st.oxygenEquivalent:'')+'[O]':''}<span>→</span><a href="#m/${st.product}"><b>${esc(collection.get(st.product).zh)}</b></a></div>`;
    out.innerHTML=head+`<div class="desk-line"><h3>${plans.length} 条教学路线</h3><button data-plan-copy class="link">${icon('copy',16)}复制此路线</button></div><div class="plan-tabs">${tabs}</div>
    <p class="desk-caption">${esc(route.note)}</p></div>`+
      steps.map((s,i)=>`<article class="panel desk-card route-step"><div class="desk-line"><h3><span class="step-no">${i+1}</span>${esc(s.title)}</h3><small>${esc(s.evidence||'教学参考')}</small></div>
        ${flow(s)}<p class="desk-equation">${formula(s.equation)}</p>
        <h4>反应条件</h4><p>${esc(s.conditions)}</p><h4>产物与注意事项</h4><p>${esc(s.note)}</p>
        ${s.query?`<a class="desk-mech link" href="#reaction/${encodeURIComponent(s.query)}${s.region==='ortho'?'/ortho':''}">${icon('flask',18)}查看结构式与分步机理</a>`:''}
        ${sources(s.sources)}</article>`).join('')+
      '<p class="desk-caption">逐步核对了元素守恒与中间体衔接。选位、产率和实际可操作性仍需结合具体实验文献确认。</p>';
    reveal();
  }
  function choose(entries,why,extra=''){
    const filtered=[...new Set(entries)].map(id=>collection.get(id)).filter(Boolean);
    out.innerHTML=`<section class="panel desk-card"><div class="desk-line"><h2>${filtered.length?'核对目标结构':'尚未确认目标结构'}</h2><button class="link" data-lib>返回目录</button></div>
      <p class="desk-caution">${esc(why)}</p>${extra}
      ${filtered.length?`<p class="desk-caption">点击与原图相符的分子，查看合成路线。请特别核对取代位置和立体构型。</p><div class="desk-grid">${filtered.slice(0,24).map(r=>tile(r,'data-confirm="'+r.id+'"')).join('')}</div>`:extra?'':'<p class="desk-caption">请核对名称或 SMILES。可上传 MOL 或 SDF 文件推导库外结构。</p>'}
      </section>`;
    reveal();
  }
  async function plan(id,index=0){
    run(async active=>{message('核对目标物与路线…');await deskLibrary('Synthesis');if(active()){message();text.value=collection.get(id)?.zh||'';drawPlan(id,index);}});
  }
  function card(k){
    return `<article class="desk-lesson"><h3>${esc(k.title)}</h3><p class="desk-sol">${esc(k.answer)}</p>
      <p>${esc(k.explanation)}</p>${sources(k.sources)}</article>`;
  }
  function reactionLinks(t){
    const input=t.replace(/^(?:\d+[、.．]?\s*|请问|请写出|写出|请给出|求)+/,'').trim();
    const res=Reactions.parse(input);
    if(!res.matches?.length||!Reactions.isQuery(input))return '';
    return `<div class="panel desk-card"><h3>相关反应</h3><p>${esc(input)}</p><a class="link desk-mech" href="#reaction/${encodeURIComponent(input)}">查看反应方程式和机理</a></div>`;
  }
  async function lookup(t,active){
    message('检索教材和题型…');await deskLibrary('Study');if(!active())return;
    const rows=Study.search(t),exact=rows.filter(q=>q.exact),related=rows.filter(q=>!q.exact),rx=reactionLinks(t);
    const matches=search(t).exact;
    message();
    out.innerHTML=rx+(matches.length?`<div class="panel desk-card"><h3>找到相关物质</h3>${matches.slice(0,4).map(summaryRow).join('')}</div>`:'')+
      `<div class="panel desk-card"><div class="desk-line"><h2>${exact.length?'解题参考':related.length?'相关知识':'暂未找到完整解答'}</h2><button class="link" data-lib>返回目录</button></div>
      ${!exact.length?'<p class="desk-caution">没有匹配到完整题型。请检查题干、单位与上下标，相关知识不能代替本题结论。</p>':''}
      ${(exact.length?exact:related).slice(0,3).map(card).join('')}
      ${!rows.length?listExamples():''}</div>`;
    reveal();
  }
  async function parseRecord(t,isMol,active){
    message('核对原子、键级和立体结构…');
    if(!isMol&&t.startsWith('{')){
      let raw;
      try{raw=JSON.parse(t).smiles;}catch{}
      if(!Array.isArray(raw)||raw.length!==1||typeof raw[0]!=='string')throw Error('请粘贴单个分子的识别结果或仅粘贴其 SMILES。');
      t=raw[0];
    }
    const result=await AtlasRead.molecule(t,isMol);if(!active())return;
    message();text.value=result.smiles;
    choose(result.ids,'请核对下图的原子、键级、取代位置和立体构型。识图或格式转换可能有误，确认后再推导。',
      `<img class="desk-import" alt="解析的结构" src="${esc(result.src)}"><code class="desk-smiles">${esc(result.smiles)}</code><button class="primary ai-start" data-ai="${esc(result.smiles)}">确认结构，推导合成路线</button>`);
    if(!result.ids.length)$('h2',out).textContent='核对库外结构';
  }
  function analyze(synth){
    const t=text.value.trim();if(!t){message('请输入题目或目标物，也可先选择文件。',true);text.focus();return;}
    run(async active=>{
      if(t.startsWith('{')&&t.includes('"smiles"'))return parseRecord(t,false,active);
      if(!synth)return lookup(t,active);
      if(/V(?:2|3)000/.test(t))return parseRecord(t,true,active);
      const q=t.replace(/^(?:请|帮我|给出|生成|一下|如何合成|怎么合成|合成|目标物(?:是|为)?|目标分子(?:是|为)?|[:：\s])+/,'').replace(/(?:的)?(?:合成路线|合成方法|合成路径|如何合成|怎么合成)?[?？。]*$/,'').trim();
      const names=COMPOUNDS.filter(r=>[r.zh,r.en,r.cas,...r.aliases].filter(Boolean).some(v=>norm(v)===norm(q)||(/^[a-zA-Z -]+$/.test(q)&&q.length>=4&&v.toLowerCase()===q.toLowerCase())));
      const exact=search(q).exact;
      if(names.length===1){choose([names[0].id],'按名称或标识符找到以下物质，请确认。');return;}
      if(exact.length||names.length){
        choose([...names,...exact].map(r=>r.id),'分子式不一定唯一，候选只包含已收录的物质。');return;
      }
      if(q.length<501&&/^[a-zA-Z0-9.#+%*[\]():\\/@=\-]+$/.test(q)){
        try{return await parseRecord(q,false,active);}catch(e){if(!active())return;message('未识别为有效 SMILES 或已收录的分子式。',true);}
      }
      const hits=[];
      for(const row of COMPOUNDS)for(const term of [row.zh,...row.aliases]){
        if(term.length<2||!(/[\u4e00-\u9fff]/.test(term)))continue;
        const i=t.indexOf(term);if(i>=0)hits.push({id:row.id,i,n:term.length});
      }
      const ids=hits.filter(a=>!hits.some(b=>a.i>=b.i&&a.i+a.n<=b.i+b.n&&a.n<b.n)).sort((a,b)=>a.i-b.i).map(h=>h.id);
      choose(ids,ids.length?'这是从文字中提取的物质，可能包含原料或名称片段。请仅选择题目要求的目标物。':'无法从当前输入确定目标物。');
    });
  }

  let selection,start;
  function preview(image){
    source=image;view.hidden=!image;$('.media-actions',panel).hidden=!image;$('.desk-empty',panel).hidden=!!image;
    start=selection=null;box.hidden=true;control('crop').disabled=true;
    c.width=image?.width||1;c.height=image?.height||1;
    if(image)c.getContext('2d').drawImage(image,0,0);
  }
  function clear(){
    stop();disposeCamera?.();documentFile?.close?.();documentFile=original=null;
    info.replaceChildren();preview(null);text.value='';message();out.replaceChildren();
  }
  const point=e=>{
    const b=c.getBoundingClientRect();
    return [Math.max(0,Math.min(1,(e.clientX-b.left)/b.width)),Math.max(0,Math.min(1,(e.clientY-b.top)/b.height))];
  };
  c.onpointerdown=e=>{
    c.setPointerCapture(e.pointerId);start=point(e);box.hidden=true;selection=null;control('crop').disabled=true;
  };
  c.onpointermove=e=>{
    if(!start)return;
    const [a,b]=start,[x,y]=point(e),l=Math.min(a,x),t=Math.min(b,y),w=Math.abs(a-x),h=Math.abs(b-y);
    box.hidden=false;box.style.cssText=`left:${l*100}%;top:${t*100}%;width:${w*100}%;height:${h*100}%`;
    selection=[l*c.width,t*c.height,w*c.width,h*c.height];control('crop').disabled=w*c.width<12||h*c.height<12;
  };
  c.onpointerup=c.onpointercancel=()=>{start=null;};
  function edit(image){
    stop();preview(image);text.value='';out.replaceChildren();if(initial)identify(true);else message('请重新识别当前图片。');
  }
  control('crop').onclick=()=>{if(selection)edit(AtlasRead.crop(source,selection));};
  control('restore').onclick=()=>edit(original);
  control('rotate').onclick=()=>edit(AtlasRead.rotate(source));
  function identify(structure){
    if(!source)return;
    out.replaceChildren();
    run(async (active,signal)=>{
      control('rank').disabled=control('ocr').disabled=true;
      if(structure){
        text.value='';message('正在本机解析原子和化学键…');
        const [O]=await Promise.all([AtlasRead.chem(),deskLibrary('Optical')]);
        if(!active())return;
        let found;
        try{found=Optical.read(source,O.Molecule);}catch{found={reason:'unreadable'};}
        if(found.smiles){
          const s=found.smiles;text.value=s;
          message('结构已读出，正在匹配论文和专利…');
          await modules();if(!active())return;
          const results=await RetroUI.start(s);if(!active())return;
          const row=COMPOUNDS.find(r=>{try{return O.Molecule.fromSmiles(r.smiles).getIDCode()===found.code;}catch{return false;}});
          message('已在本机识别，请对照原图核对结构。');
          out.innerHTML='<section class="panel desk-card local-read"><div class="desk-line"><h3>图片识别结果</h3><span class="ai-tag">本机处理</span></div><p>请核对下图中的原子、键级和取代位置。本机识图不判定立体构型，有楔线、虚线或电荷时请使用 MOL 文件。</p><div class="plan-tabs"><button data-draw>描摹修正</button><button data-edit-smiles>修改 SMILES</button>'+(row?'<button data-confirm="'+row.id+'">查看'+esc(row.zh)+'的教学路线</button>':'')+'</div></section>';
          out.append(results);reveal();return;
        }
        message('无法可靠还原分子图，正在比对本地候选…');
        await Promise.all(['ATLAS_VISION_INDEX','AtlasVision'].map(deskLibrary));
        if(!active())return;
        const hits=await AtlasVision.rank(source);
        if(!active())return;
        message();
        choose(hits.map(h=>h.id),hits.length?'无法可靠还原化学键，以下仅为外形候选。请核对，不要选择相似物代替。':'暂时无法可靠识别。请裁剪至单个清晰分子，或使用本地描摹、MOL 文件。','<div class="plan-tabs"><button data-draw>在图上描摹</button><button data-vision>可选联网复核</button></div>');
      }else{
        const t=await AtlasRead.ocr(source,message,signal);
        if(!active())return;
        text.value=t.slice(0,12000);
        message(t?'请对照图片检查文字、单位和上下标，再点击搜索或查合成路线。':'未读出文字，请裁剪到题目区域或手动输入。',!t);
      }
    });
  }
  control('ocr').onclick=()=>identify(false);
  control('rank').onclick=()=>identify(true);
  const modules=()=>Promise.all(['AtlasRetro','RetroUI'].map(deskLibrary));
  function visual(online){
    if(!source)return;
    run(async (active,signal)=>{
      await modules();if(!active())return;
      if(online)control('online').disabled=true;
      const s=await RetroUI.image(source,online,progress=>{out.replaceChildren();text.value='';message(progress);},signal);
      if(s&&active()){out.replaceChildren();await parseRecord(s,false,active);}
    });
  }
  control('online').onclick=()=>visual(true);
  control('trace').onclick=()=>visual(false);
  if(initial)control('raw').onclick=()=>run(active=>parseRecord(text.value.trim(),false,active));
  function selectRecord(count,label,read){
    if(count>1){
      if(count>5000)throw Error('记录过多，请拆分为不超过 5000 条的文件。');
      const select=document.createElement('select');select.setAttribute('aria-label','选择'+label);
      for(let i=1;i<=count;i++)select.add(new Option(label+' '+i+' / '+count,i));
      select.onchange=()=>read(Number(select.value));info.append(select);
    }
    read(1);
  }
  function receive(file){
    if(!file)return;
    clear();info.textContent=file.name;
    run(async active=>{
      if(!file.size||file.size>20*1024*1024)throw Error('请选择一个不超过 20 MB 的非空文件。');
      const ext=file.name.split('.').pop().toLowerCase();
      message('正在本地读取文件…');
      if(/^(png|jpe?g|bmp|webp|heic|avif)$/.test(ext)||/^image\/(png|jpeg|webp|bmp)$/.test(file.type)){
        const image=await AtlasRead.raster(file);
        if(active()){preview(original=image);identify(initial);}
      }else if(ext==='pdf'||ext==='docx'){
        const doc=await AtlasRead[ext](file);
        if(!active()){doc.close?.();return;}
        documentFile=doc;
        if(!doc.count){text.value=doc.text;message(doc.text?'请保留所需题目或目标物。':'没有可读取的图片或文字。');return;}
        selectRecord(doc.count,ext==='pdf'?'页码':'图片',i=>run(async ready=>{
          preview(null);out.replaceChildren();text.value='';message('正在解析…');
          const result=await doc.read(i);if(!ready())return;
          preview(original=result.canvas);text.value=result.text;
          message(result.text?'已提取文字。请保留单个题目或目标物，也可裁剪图片识别。':'请框选结构或题目，再选择识别方式。');
        }));
      }else if(/^(sdf|mol|smi|smiles|csv|txt)$/.test(ext)){
        const raw=await file.text();if(!active())return;
        const isMol=/^(mol|sdf)$/.test(ext)||/V[23]000/.test(raw);
        if(ext==='txt'&&!isMol){text.value=raw.slice(0,12000);message('请保留所需题目或单个目标物。');return;}
        const records=isMol?AtlasRead.parts(raw):raw.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
        if(!records.length)throw Error('文件中没有可用记录。');
        selectRecord(records.length,'记录',i=>run(async ready=>{
          out.replaceChildren();text.value='';
          const row=records[i-1];
          if(isMol)return parseRecord(row,true,ready);
          if(ext==='csv'){text.value=row.slice(0,12000);message('请保留这一行中的目标名称或 SMILES。');return;}
          text.value=row.split(/\s/)[0];await parseRecord(text.value,false,ready);
        }));
      }else throw Error('暂不支持这种文件，请参考下方的格式列表。');
    });
  }
  for(const input of [$('#desk-photo'),$('#desk-file')])input.onchange=()=>{receive(input.files[0]);input.value='';};
  const drop=$('#desk-drop');
  drop.ondragover=e=>{e.preventDefault();drop.classList.add('over');};
  drop.ondragleave=()=>drop.classList.remove('over');
  drop.ondrop=e=>{e.preventDefault();drop.classList.remove('over');receive(e.dataTransfer.files[0]);};
  document.addEventListener('paste',e=>{
    const file=e.clipboardData?.files[0];if(file){e.preventDefault();receive(file);}
  },{signal:screen.signal});
  control('open').onclick=()=>$('#desk-file').click();
  control('camera').onclick=async()=>{
    if(matchMedia('(pointer:coarse)').matches||!navigator.mediaDevices?.getUserMedia){$('#desk-photo').click();return;}
    stop();message();
    modal('拍摄'+(initial?'结构图':'题目'),'<video class="desk-video" autoplay muted playsinline></video><button class="primary" data-shot disabled>拍摄并识别</button>');
    const dlg=$('#modal'),video=$('video',dlg),snap=$('[data-shot]',dlg);
    let stream,done=false;
    const release=()=>{done=true;stream?.getTracks().forEach(t=>t.stop());video.srcObject=null;};
    disposeCamera=()=>{release();if(dlg.open&&video.isConnected)dlg.close();};
    dlg.addEventListener('close',release,{once:true});
    try{
      stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:1920}},audio:false});
      if(done||!alive()||!dlg.open){release();return;}
      video.srcObject=stream;await video.play();snap.disabled=false;
      snap.onclick=()=>{
        const img=document.createElement('canvas');img.width=video.videoWidth;img.height=video.videoHeight;
        img.getContext('2d').drawImage(video,0,0);clear();preview(original=img);identify(initial);
      };
    }catch{if(!done){disposeCamera?.();message('无法使用摄像头，请检查浏览器权限，或点击「选择文件」导入照片。',true);}}
  };
  control('reset').onclick=()=>{clear();showLibrary();};
  control('submit').onclick=()=>analyze(initial);
  control('other').onclick=()=>analyze(!initial);
  text.oninput=()=>{stop();message();out.replaceChildren();};
  text.onkeydown=e=>{if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)&&!e.isComposing){e.preventDefault();analyze(initial);}};
  out.onclick=e=>{
    const b=e.target.closest('button');if(!b)return;
    const d=b.dataset;
    if('vision'in d)visual(true);
    if('editSmiles'in d){text.focus();text.select();text.scrollIntoView({block:'center'});}
    if('draw'in d)visual(false);
    if(d.ai)run(async active=>{
      message('正在准备反应模型…');await modules();if(!active())return;
      message('正在读取本地文献索引并匹配结构（约 4.4 MB）…');
      const result=await RetroUI.start(d.ai);
      if(active()){message();text.value=d.ai;out.replaceChildren(result);reveal();}
    });
    if('lib'in d){stop();message();showLibrary();}
    if('planCopy'in d)copyText(copy);
    if('example'in d){text.value=d.example;analyze(initial);}
    if(d.target||d.confirm||d.plan)plan(d.target||d.confirm||d.plan,Number(d.variant||0));
    if('card'in d){out.innerHTML=`<section class="panel desk-card"><button class="link" data-lib>返回目录</button>${card(Study.cards[Number(d.card)])}</section>`;reveal();}
  };
  if(initial&&arg==='ai'&&['paper','patent','sample'].includes(extra)){showLibrary();$$('[data-ai]',out)[['paper','patent','sample'].indexOf(extra)].click();}
  else if(!initial&&arg==='card'&&/^\d+$/.test(extra||'')){showLibrary();deskLibrary('Study').then(()=>{if(alive())out.querySelector('[data-card="'+Number(extra)+'"]')?.click();}).catch(()=>{});}
  else if(initial&&arg==='sketch'&&extra){text.value=extra;$('[data-raw]').click();}
  else if(initial&&collection.has(arg))plan(arg);
  else if(['lookup','query'].includes(arg)&&extra){text.value=extra;analyze(initial);}
  else showLibrary();
  return ()=>{screen.abort();stop();disposeCamera?.();documentFile?.close?.();};
}

