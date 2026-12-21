'use strict';
function reactionPage(arg='',region=''){
  const R=Reactions;
  const example='苯与乙酰氯发生傅克酰基化反应';
  const query=arg||example;
  const examples=['甲苯发生傅克酰基化','乙酸与乙醇酯化','乙酸乙酯皂化','乙烯加氢'];
  const address=s=>'#reaction/'+encodeURIComponent(s);
  function exampleLink(v){return `<a href="${address(v)}">${esc(v)}</a>`;}
  function chooser(groups,open=false){
    return LESSONS.map(lesson=>{
      const list=groups.filter(h=>h.lesson===lesson);
      if(!list.length)return '';
      let prev=null;
      return `<details class="rx-group" ${open?'open':''}><summary>${lesson.title}<span>${list.length} 组</span></summary>
        <div class="rx-pairs">${list.map(({entry:[a,b]})=>{
          const sentence=a+(b?'与'+b:'')+'发生'+lesson.title+'反应';
          const item=`<a href="${address(sentence)}" class="rx-choice">${b||a}</a>`;
          const start=b&&prev!==a;prev=a;
          return (start?`<div class="rx-choice-label">${a} <small>选择${lesson.roleB}</small></div>`:'')+item;
        }).join('')}</div>
      </details>`;
    }).join('');
  }
  main.innerHTML=`<section class="rx-banner"><div class="wrap">
    <div class="section-title"><h1>反应生成</h1><button class="link browse-rx">${icon('book',18)}浏览反应库</button></div>
    <form class="searchbox rx-search" role="search">
      ${icon('flask',23)}
      <input id="reaction-query" aria-label="输入反应描述" value="${esc(query)}" maxlength="180" autocomplete="off" spellcheck="false" placeholder="输入底物和反应，如苯发生傅克酰基化">
      <button type="button" class="iconbtn" data-erase aria-label="清空输入">${icon('close',18)}</button>
      <button class="primary" type="submit">生成反应</button>
    </form>
    <div class="hot"><span>试试这些</span>${examples.map(exampleLink).join('')}</div>
    </div></section>
    <div class="wrap reaction" id="rx-content" aria-live="polite"></div>`;
  const q=$('#reaction-query'), content=$('#rx-content');
  function browse(){
    modal('反应库',`<p class="rx-sub">共 ${LESSONS.length} 类、${R.cases.length} 组教学示例。展开分类，选择反应物。</p><div class="rx-list">${chooser(R.cases)}</div>`);
    $('#modal .rx-list').onclick=e=>{
      const link=e.target.closest('a');
      if(link){e.preventDefault();$('#modal').close();go(link.hash.slice(1));}
    };
  }
  $('.browse-rx').onclick=browse;
  $('[data-erase]').onclick=()=>{q.value='';q.focus();};
  q.onfocus=()=>{if(!arg)q.select();};
  $('.rx-search').onsubmit=e=>{
    e.preventDefault();
    if(!q.value.trim()){q.focus();notify('请填写底物或反应名称');return;}
    go(address(q.value.trim()).slice(1));
  };
  const res=R.parse(query);
  document.title=(res.status==='ready'?res.matches[0].lesson.title:'反应生成')+' · 分子图鉴';
  if(res.status!=='ready'){
    const failed=res.status==='error', same=res.matches.every(x=>x.entry[0]===res.matches[0].entry[0]);
    const specific=same&&!failed&&res.matches.every(h=>h.lesson===res.matches[0].lesson&&h.entry[1]);
    const title=failed?'暂时无法生成方程式':same&&res.matches.every(x=>x.lesson===res.matches[0].lesson)?res.matches[0].entry[0]+' · '+res.matches[0].lesson.title:'选择反应组合';
    content.innerHTML=`<article class="panel rx-decide">
      <h2>${title}</h2><p class="rx-help">${icon('info',19)}${esc(res.message)}</p>
      ${failed?`<div class="rx-exit"><button type="button" class="soft">浏览支持的反应</button><a class="link" href="#reaction">查看苯的酰化示例</a></div>`:
        specific?`<div class="rx-previews">${res.matches.map(({entry:[a,b,p,q,other],lesson})=>{
          const reagent=R.byName.get(b);
          return `<a class="rx-choice" href="${address(a+'与'+b+'发生'+lesson.title+'反应')}"><div class="rx-thumb">${drawingSVG(STRUCTURES[reagent.id][0],b)}</div><strong>${b}</strong><span>${formula(R.condensed(b))}</span><small>${other?'对位示例':'生成'} · ${p}</small></a>`;
        }).join('')}</div>`:`<div class="rx-list">${chooser(res.matches,res.matches.length<=17)}</div>`}
    </article>`;
    if(failed)$('.rx-exit button').onclick=browse;
    return;
  }
  const hit=res.matches[0],{lesson,entry:[a,b,p,by,other]}=hit;
  const friedel=lesson.id==='friedel', ortho=!!other&&region==='ortho';
  const product=ortho?other:p, eq=R.equation(hit,ortho);
  const steps=Mechanism.steps(hit,ortho);
  const substances=names=>names.filter(Boolean).map(n=>R.byName.get(n));
  const symbol=lesson.reversible?'⇌':'→';
  const conditions=lesson.conditions;
  const conditionsOnArrow=friedel?['无水 AlCl3','再水解']:({
    esterification:['H⁺','加热'],'acid-hydrolysis':['H⁺','加热'],saponification:['水溶液','加热'],
    'hydrogenation':['Ni、Pd 或 Pt','催化'],'hydration':['H⁺',''],'dehydration':['H⁺','加热'],'acetylation':['醇解','']
  })[lesson.id];
  const note=friedel?Mechanism.posNote[a]+(other?' 邻位和对位为不同反应路径的候选产物，实际比例取决于条件。':''):lesson.note;
  const details=friedel?'酮的羰基氧会与 AlCl₃ 配位，常需化学计量或更多的路易斯酸。净式省略铝配合物和后处理过程。':'';
  const summary=[
    lesson.title,eq,
    '产物　'+[product,by].filter(Boolean).join('、'),other?'其他可能的位置异构体　'+(ortho?p:other):'',
    '条件　'+conditions.join('，'),note,details,...steps.map((s,i)=>(i+1)+'. '+s.title+'　'+s.text)
  ].filter(Boolean).join('\n');
  function side(names,generated){
    return `<div class="rx-side">${substances(names).map((r,i)=>{
      const label=generated&&i===0?('生成物 '+r.zh):r.zh;
      return `<a href="#m/${r.id}" class="rx-comp ${generated&&i===0?'rx-main':''}" aria-label="查看${esc(label)}">
        <div class="rx-thumb" style="--max:${Math.max(92,Math.min(230,STRUCTURES[r.id][0][0]*.9))}px">${drawingSVG(STRUCTURES[r.id][0],r.zh)}</div>
        <strong>${esc(r.zh)}</strong><span>${formula(r.formula)}</span></a>`;
    }).join('<b class="rx-plus">+</b>')}</div>`;
  }
  const variant=other?`<div class="rx-variant"><span>取代位置</span>
      <a aria-pressed="${!ortho}" href="${address(query)}">对位 · ${p}</a>
      <a aria-pressed="${ortho}" href="${address(query)}/ortho">邻位 · ${other}</a></div>`:'';
  const direction=`<div class="rx-arrow" aria-label="${lesson.reversible?'可逆反应':'生成'}"><span>${formula(conditionsOnArrow[0])}</span>
    <svg viewBox="0 0 124 18" aria-hidden="true"><path d="${lesson.reversible?'M1 6H121L112 1 M123 12H3L12 17':'M2 9H121M111 2L121 9L111 16'}" stroke="currentColor" fill="none" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>
    <span>${conditionsOnArrow[1]}</span></div>`;
  const identical=R.cases.filter(c=>c.lesson===lesson&&c.entry[0]===a);
  const switcher=identical.length>1?`<div class="rx-change"><label for="rx-agent">${lesson.roleB}</label>
    <select id="rx-agent">${identical.map(({entry:[,n]})=>`<option ${n===b?'selected':''}>${n}</option>`).join('')}</select></div>`:'';
  content.innerHTML=`${res.message?`<p class="rx-help">${esc(res.message)}</p>`:''}
    <article class="panel rx-result"><div class="rx-head"><h2>${lesson.title}</h2>
      ${switcher}<button class="link" id="rx-copy">${icon('copy',16)}复制全部</button></div>
      ${variant}
      <div class="rx-scheme">${side([a,b],false)}${direction}${side([product,by],true)}</div>
      <div class="rx-formula"><span>${eq.split(' '+symbol+' ').map(formula).join(' '+symbol+' <wbr>')}</span>${copyBtn(eq)}</div>
      <div class="rx-info">
        <div><h3>反应条件</h3><div class="rx-conditions">${conditions.map(c=>`<span>${formula(c)}</span>`).join('')}</div>
        ${details?`<p>${details}</p>`:''}</div>
        <div><h3>产物分析</h3><p>${other?'图示为'+(ortho?'邻位':'对位')+'取代路径，生成':'生成'}<b>${product}</b>${by?'和'+by:''}。${esc(note)}</p></div>
      </div>
    </article>
    <section class="rx-mechanism panel"><div class="vl-row"><h2>反应机理</h2><a class="link" href="#lab/reaction/${R.cases.indexOf(hit)}${ortho?'o':''}">▶ 播放机理</a></div>
      <div class="rx-steps">${steps.map((s,i)=>`<button data-step="${i}" aria-pressed="${i===0}"><span>${i+1}</span>${esc(s.title)}</button>`).join('')}</div><div class="rx-step-body"></div></section>
    <div class="rx-sources"><p>${LESSONS.length} 类反应，${R.cases.length} 组教学示例。结果按已收录规则推演，不预测实际收率。</p>
      <div>${[lesson.source,...lesson.extraSources||[]].map(s=>`<a class="link" href="${esc(s.url)}" rel="noopener noreferrer" target="_blank">${esc(s.title)} ${icon('link',14)}</a>`).join('')}</div></div>`;
  $('#rx-copy').onclick=()=>copyText(summary);
  if(switcher)$('#rx-agent').onchange=e=>go(address(a+'与'+e.target.value+'发生'+lesson.title+'反应').slice(1));
  function displayStep(i){
    const s=steps[i];
    $$('[data-step]').forEach((btn,k)=>btn.setAttribute('aria-pressed',String(i===k)));
    $('.rx-step-body').innerHTML=`<div class="rx-figure">${s.art||`<div>${esc(s.figure)}</div>`}<small>${esc(s.caption)}</small></div><div class="rx-narrative"><h3>${esc(s.title)}</h3><p>${esc(s.text)}</p>
      <div class="rx-next"><button type="button" data-prev ${i===0?'disabled':''}>上一步</button><button type="button" data-next>${i===steps.length-1?'回到第一步':'下一步'}</button></div></div>`;
    $('[data-prev]').onclick=()=>displayStep(i-1);$('[data-next]').onclick=()=>displayStep((i+1)%steps.length);
  }
  $$('[data-step]').forEach(btn=>btn.onclick=()=>displayStep(Number(btn.dataset.step)));displayStep(0);
}
