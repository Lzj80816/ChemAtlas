'use strict';
// Steady-state teaching models. Units follow the controls below.
globalThis.LabModels=(()=>{
  function reactor({V,Q,k}){
    const tau=V/Q,d=k*tau;
    return {tau,d,c:d/(1+d),p:-Math.expm1(-d)};
  }
  function heat({H,C,h,c,U,mode}){
    const m=Math.min(h,c),r=m/Math.max(h,c),n=U/m,b=mode===1;
    const a=-Math.expm1(-n*(1-r));
    const e=b?-Math.expm1(-n*(1+r))/(1+r):r===1?n/(1+n):a/(1-r+r*a);
    const q=e*m*(H-C),hot=H-q/h,cold=C+q/c;
    // x is fractional area measured from the hot inlet.
    function at(x){
      const s=U*((b?-1:1)/c-1/h);
      const w=Math.abs(s)<1e-10?x:Math.expm1(x*s)/Math.expm1(s);
      return [H-q*w/h,b?C+q*w/c:C+q*(1-w)/c];
    }
    return {n,r,e,q,hot,cold,at};
  }
  function flash({F,z,v,a}){
    const eq=x=>a*x/(1+(a-1)*x);
    let lo=0,hi=1;
    for(let i=0;i<52;i++){
      const x=(lo+hi)/2;
      if(v*eq(x)+(1-v)*x<z)lo=x;else hi=x;
    }
    const x=(lo+hi)/2,y=eq(x);
    return {x,y,L:F*(1-v),V:F*v,eq};
  }
  return {reactor,heat,flash};
})();

globalThis.labPage=(()=>{
  const blue='#2875ed',teal='#039888',hot='#eb683c',ink='var(--ink)',sub='var(--sub)';
  const pages={
    flowsheet:['自由搭建','M3 3h7v7H3zM14 14h7v7h-7zM6 10v7h8M14 6h7M17.5 2.5v7'],
    plant:['生产流程','M2 9h6v6H2zM16 3h6v6h-6zM16 15h6v6h-6zM8 12h4V6h4M12 12v6h4'],
    distillation:['精馏塔','M8 20V6Q8 3 12 3T16 6V20ZM8 9H16M8 13H16M8 17H16M3 12H8M16 6H21V2H12'],
    absorption:['吸收塔','M8 21V6Q8 3 12 3T16 6V21ZM3 17H8M16 7H21M12 7V16M10 14L12 16L14 14'],
    extraction:['萃取塔','M8 6Q8 3 12 3T16 6V18Q16 21 12 21T8 18ZM3 7H8M16 17H21M12 8V9M12 12V13M12 16V17'],
    reaction:['反应机理','M4 6l8 -4 8 4v11l-8 5 -8 -5zM8 8l4 -2 4 2M8 15l4 3'],
    reactor:['反应器','M6 5h12q2 0 2 3v9q0 3 -3 3H7q-3 0 -3 -3V8q0 -3 2 -3M12 2v13m-4 -2 8 4M2 9h2m16 7h2'],
    heat:['换热器','M2 7h20M18 3l4 4 -4 4M22 17H2m4 -4 -4 4 4 4'],
    flash:['闪蒸罐','M8 6q0 -3 4 -3t4 3v12q0 3 -4 3t-4 -3zM2 11h6m0 4h8m0 -8h6m-6 11h6']
  };
  const f=(v,n=1)=>Number(v.toFixed(n)).toString(),pct=v=>f(100*v)+'%';
  const ico=d=>`<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
  const play=on=>ico(on?'M8 5v14M16 5v14':'M6 4l13 8 -13 8z')+(on?'暂停':'播放');
  const line=(d,c,w=2,extra='')=>`<path d="${d}" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" fill="none" ${extra}/>`;
  const txt=(x,y,s,c=ink,size=16,anchor='middle')=>`<text x="${x}" y="${y}" text-anchor="${anchor}" fill="${c}" font-size="${size}" font-weight="600">${s}</text>`;
  const dot=(x,y,r,c,extra='')=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" ${extra}/>`;
  const svg=(w,h,s,label)=>`<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(label)}">${s}</svg>`;
  const times=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
  const source=(name,url)=>`<a href="${esc(url)}" class="link" target="_blank" rel="noopener noreferrer">${esc(name)} ↗</a>`;
  const note=(scope,refs)=>`<div class="vl-note"><span>${scope}</span>${refs}</div>`;
  const metric=(key,value,c=ink)=>`<div><span>${key}</span><b style="color:${c}">${value}</b></div>`;
  const chip=(color,s)=>`<span><i style="background:${color}"></i>${s}</span>`;
  function chart(ylabel,xlabel,xmax,ymax,lines,marks=[],extra='',ymin=0){
    const X=x=>45+x/xmax*548,Y=y=>156-(y-ymin)/(ymax-ymin)*116;
    const path=fn=>times(101,i=>(i?'L':'M')+f(X(i*xmax/100))+' '+f(Y(fn(i*xmax/100)))+' ');
    return svg(620,207,txt(10,21,ylabel,sub,15,'start')+txt(592,201,xlabel,sub,15,'end')+
      times(5,i=>line('M45 '+(156-29*i)+'H593','var(--grid)',1)+txt(36,161-29*i,f(ymin+(ymax-ymin)*i/4,2),sub,14,'end')+
      txt(45+137*i,177,f(xmax*i/4,2),sub,14))+
      line('M45 38V156H593',sub,1)+lines.map(([fn,c,dash])=>line(path(fn),c,dash?1.8:3,dash?'stroke-dasharray="6 5"':'')).join('')+
      marks.map(([x,y,c])=>line(`M${X(x)} 156V${Y(y)}H45`,c,1.3,'stroke-dasharray="4 4"')+dot(X(x),Y(y),5.5,c,'stroke="var(--paper)" stroke-width="2"')).join('')+extra,ylabel+' 随 '+xlabel+' 的变化');
  }
  function frame(page){
    document.title=pages[page][0]+'可视化 · 分子图鉴';
    main.innerHTML=`<div class="wrap vl"><header class="vl-row vl-title"><h1>化学可视化</h1>
      <div class="vl-tabs">${Object.entries(pages).map(([key,[label,d]])=>`<a href="#lab/${key}" ${key===page?'aria-current="page"':''}>${ico(d)}${label}</a>`).join('')}</div></header>
      <div class="vl-work"></div></div>`;
  }

  // Orthographic projection of three rotating C-H vectors around the O-C-Br axis.
  function snScene(){
    const colors=[['C','#a0b6d2','#465a76','#162840'],['O','#ffc1ac','#f35843','#b62123'],['H','#fff','#f1f6fd','#adbed5'],['Br','#ffd69c','#cb7133','#80351b']];
    return svg(640,302,`<defs>${colors.map(([id,a,b,c])=>`<radialGradient id="vl${id}" cx=".33" cy=".25" r=".76"><stop stop-color="${a}"/><stop offset=".52" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></radialGradient>`).join('')}</defs>
      ${line('M46 151H594','#99b0cd',1.2,'stroke-dasharray="4 7"')}
      <g id="vl-balls"></g>`,'氢氧根从溴的背面进攻甲基碳，三个氢原子翻转。');
  }
  function moveAtoms(t){
    const turn=Math.tanh((t-.5)*6)/Math.tanh(3);
    const ox=320-(106+120*(1-t)**3-22*turn),br=320+127+97*t**3+17*turn;
    const ball=(id,x,y,r)=>dot(x,y,r,`url(#vl${id})`,'stroke="#46669233"')+txt(x,y+r*.26,id,id==='H'?'#455876':'#fff',r*.78);
    const hydrogen=[0,1,2].map(i=>{
      const angle=2*Math.PI*i/3,z=105*Math.sin(angle)*Math.sqrt(1-turn*turn/9);
      const x=320+35*turn*.866+.5*z,y=151-105*Math.cos(angle)*Math.sqrt(1-turn*turn/9);
      return {z,bond:line(`M320 151L${x} ${y}`,'#8297b6',10+z*.037),atom:ball('H',x,y,17+z*.042)};
    }).sort((a,b)=>a.z-b.z);
    const bond=(x,fraction,c)=>fraction<.035?'':line(`M320 151H${x}`,c,3+fraction*10,fraction<.95?`stroke-dasharray="${4+fraction*15} 9" opacity="${.4+fraction*.6}"`:'');
    const partial=Math.abs(turn)<.93;
    $('#vl-balls').innerHTML=bond(ox,(1+turn)/2,teal)+bond(br,(1-turn)/2,'#bb7b54')+
      line(`M${ox} 151l-33 -53`,'#819bb3',9)+ball('H',ox-33,98,17)+ball('O',ox,151,30)+ball('Br',br,151,39)+
      txt(ox+27,119,partial?'δ−':turn<0?'−':'',ink,22)+txt(br+36,112,partial?'δ−':turn>0?'−':'',ink,22)+
      hydrogen.filter(h=>h.z<0).map(h=>h.bond+h.atom).join('')+hydrogen.filter(h=>h.z>=0).map(h=>h.bond).join('')+
      ball('C',320,151,33)+hydrogen.filter(h=>h.z>=0).map(h=>h.atom).join('')+
      txt(ox,226,turn<-.93?'亲核试剂':turn>.93?'羟基':'C–O 成键',teal,18)+txt(br,226,turn<-.93?'离去基团':turn>.93?'溴离子':'C–Br 断键','#c07132',18)+
      (t<.36?line(`M${ox+12} 75h45l-9 -7m9 7 -9 7`,teal,3):'')+
      txt(320,285,Math.abs(t-.5)<.04?'过渡态 ‡  ·  总电荷 −1':'O ··· C ··· Br',sub,17);
  }
  function reaction(id=''){
    const R=Reactions,keys=R.cases.flatMap((item,i)=>[String(i),...(item.entry[4]?[i+'o']:[])]);
    const hit=keys.includes(id)?R.cases[parseInt(id,10)]:null,ortho=!!hit&&id.endsWith('o'),sn=!hit;
    const steps=sn?[
      ['反应物靠近','氢氧根提供孤对电子。溴甲烷的 C–Br 键有极性，碳原子带部分正电。'],
      ['背面进攻','氧从 C–Br 键的反方向接近碳。沿 O、C、Br 这条轴线观察，三个氢开始翻转。'],
      ['越过过渡态','C–O 键正在形成，C–Br 键同时断裂。虚线表示部分成键，三个氢和中心碳近似共面。过渡态不能分离。'],
      ['溴离子离去','原 C–Br 键的电子对移向溴，C–O 键进一步形成。两者属于同一个协同步骤。'],
      ['得到甲醇','甲基的空间排列像翻伞一样反转。这里的三个氢相同，甲基碳不是手性中心。']
    ].map(([title,text])=>({title,text})):Mechanism.steps(hit,ortho);
    const options=LESSONS.map(l=>`<optgroup label="${esc(l.title)}">${keys.filter(key=>R.cases[parseInt(key)].lesson===l).map(key=>{
      const [a,b,p,,other]=R.cases[parseInt(key)].entry;
      return `<option value="${key}" ${key===id?'selected':''}>${[a,b].filter(Boolean).join(' + ')} → ${key.endsWith('o')?other:p}</option>`;
    }).join('')}</optgroup>`).join('');
    const eq=sn?'HO⁻ + CH₃Br → CH₃OH + Br⁻':R.equation(hit,ortho);
    const energy=t=>.29+.62*Math.sin(t*Math.PI)**2-.15*(t<.5?0:Math.sin((t-.5)*Math.PI)**2);
    const diagram=svg(520,142,txt(8,16,'相对能量',sub,14,'start')+line('M28 27V112H510',sub,1.2)+
       line(times(101,i=>(i?'L':'M')+(44+4.42*i)+' '+f(111-93*energy(i/100))+' '),blue,3)+txt(265,17,'过渡态 ‡',ink,15)+
       txt(42,134,'反应物',sub,14,'start')+txt(265,134,'反应坐标 →',sub,14)+txt(490,134,'生成物',sub,14,'end')+
       dot(44,84,7,teal,'id="vl-spot" stroke="var(--paper)" stroke-width="2"'),'相对能量示意，单步反应只有一个能垒');
    const back=sn?'#reaction':'#reaction/'+encodeURIComponent(hit.entry.slice(0,2).filter(Boolean).join('与')+'发生'+hit.lesson.title+'反应')+(ortho?'/ortho':'');
    $('.vl-work').innerHTML=`<section class="panel vl-rx"><div class="vl-row vl-cap"><h2>${sn?'S<sub>N</sub>2 亲核取代':hit.lesson.title}</h2>
      <select id="vl-case" aria-label="切换反应"><option value="sn2">溴甲烷 + 氢氧根 → 甲醇 + 溴离子</option>${options}</select></div>
      <div class="vl-split"><div class="vl-left"><div class="vl-board">
        <div class="vl-eq">${sn?eq:formula(eq)}</div><div id="vl-scene">${sn?snScene():''}</div>
        <div class="vl-caption">${sn?'球棍示意 · 拖动进度条观察键的变化':''}</div></div>
        <div class="vl-row vl-play"><button class="primary" id="vl-go">${play(false)}</button><input type="range" min="0" max="1000" value="0" id="vl-seek" aria-label="反应进度">
        <select id="vl-rate" aria-label="播放速度"><option>0.5×</option><option selected>1×</option><option>2×</option></select>
        <button id="vl-reset" aria-label="回到起点">${ico('M3 10a9 9 0 1 1 1 7M3 4v6h6')}</button></div></div>
        <aside><div class="vl-row"><b>机理讲解</b><span id="vl-step"></span></div>
        <div class="vl-steps">${steps.map((s,i)=>`<button data-vl="${i}" aria-label="${esc(s.title)}">${i+1}</button>`).join('')}</div>
        <div id="vl-detail" aria-live="polite"></div>${sn?diagram:`<div class="vl-cond"><b>反应条件</b><p>${hit.lesson.conditions.map(formula).join('，')}</p></div>`}
        <div class="vl-row vl-arrows"><button id="vl-prev">← 上一步</button><button id="vl-next">下一步 →</button></div></aside></div></section>
      <div class="vl-row vl-more"><div><b>换个反应</b><a href="#lab/reaction">S<sub>N</sub>2</a>${['friedel','esterification','hydrogenation'].map((type,i)=>`<a href="#lab/reaction/${R.cases.findIndex(v=>v.lesson.id===type&&(i!==1||v.entry[2]==='乙酸乙酯'))}">${['傅克酰基化','乙酸乙酯的生成','烯烃加氢'][i]}</a>`).join('')}</div><a class="link" href="${back}">${sn?'反应生成':'查看完整方程式'} →</a></div>
      ${sn?note('五个观察位置对应同一个基元步骤。播放速度和能量曲线仅作定性示意。',source('OpenStax · 有机化学 11.2','https://openstax.org/books/organic-chemistry/pages/11-2-the-sn2-reaction')):note('分步机理示意，省略部分溶剂与配位细节。',source(hit.lesson.source.title,hit.lesson.source.url))}`;
    let t=0,index=-1,raf=0,prev=0;
    const seek=$('#vl-seek'),go=$('#vl-go'),n=steps.length;
    function draw(x){
      t=Math.min(1,Math.max(0,x));seek.value=Math.round(t*1000);
      if(sn){
        moveAtoms(t);$('#vl-spot').setAttribute('cx',44+442*t);$('#vl-spot').setAttribute('cy',111-93*energy(t));
      }
      const i=sn?Math.round(t*(n-1)):Math.min(n-1,Math.floor(t*n));
      if(index===i)return;
      index=i;const s=steps[i];
      $('#vl-step').textContent='0'+(i+1)+' / 0'+n;
      $('#vl-detail').innerHTML=`<h3>${esc(s.title)}</h3><p>${esc(s.text)}</p>`;
      if(!sn){
        $('#vl-scene').innerHTML=s.art||`<div class="vl-inter">${esc(s.figure)}</div>`;
        $('.vl-caption').textContent=s.caption;
      }
      $('#vl-prev').disabled=!i;$('#vl-next').disabled=i===n-1;
      $$('[data-vl]').forEach((b,k)=>b.setAttribute('aria-pressed',String(k===i)));
    }
    function pause(){cancelAnimationFrame(raf);raf=0;go.innerHTML=play(false);}
    function jump(x){pause();draw(x);}
    function step(i){jump(sn?i/(n-1):i/n);}
    function tick(now){
      const dt=Math.min(90,now-prev);prev=now;
      draw(t+dt*parseFloat($('#vl-rate').value)/(sn?12500:n*5300));
      if(t>=1)pause();else raf=requestAnimationFrame(tick);
    }
    go.onclick=()=>{if(raf)return pause();if(t>=1)draw(0);go.innerHTML=play(true);prev=performance.now();raf=requestAnimationFrame(tick);};
    $('#vl-case').onchange=e=>location.hash='lab/reaction/'+e.target.value;
    $('#vl-prev').onclick=()=>step(index-1);$('#vl-next').onclick=()=>step(index+1);
    $$('[data-vl]').forEach((b,i)=>b.onclick=()=>step(i));
    seek.oninput=()=>jump(+seek.value/1000);$('#vl-reset').onclick=()=>jump(0);
    draw(0);return pause;
  }

  const pipe=(d,c,s=1)=>line(d,'#7f9abb',18)+line(d,'var(--paper)',15)+line(d,c,11,'opacity=".24"')+
    line(d,c,5,`class="vl-flow" stroke-dasharray="10 18" style="animation-duration:${s}s"`);
  const head=(x,y,c,left=false)=>`<path d="M-9 -10L7 0 -9 10Z" fill="${c}" transform="translate(${x} ${y}) scale(${left?-1:1} 1)"/>`;
  const vessel=(x,y,w,h,level,color,id)=>`<defs>
    <linearGradient id="vl-steel"><stop stop-color="#91aecd" stop-opacity=".64"/><stop offset=".23" stop-color="#ecf6ff" stop-opacity=".25"/><stop offset=".6" stop-color="#bdd4e8" stop-opacity=".13"/><stop offset="1" stop-color="#7996ba" stop-opacity=".6"/></linearGradient>
    <clipPath id="vl-vessel"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="43"/></clipPath></defs>
    ${line(`M${x+29} ${y+h-16}v32h-10m${w-48} -32v32h10`,'#8399b4',7)}
    <g clip-path="url(#vl-vessel)"><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="var(--paper)"/>
    <rect x="${x}" y="${level}" width="${w}" height="${h}" fill="${color}" opacity=".28"/>
    <ellipse cx="${x+w/2}" cy="${level}" rx="${w/2}" ry="8" fill="${color}" opacity=".39"/>
    <rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#vl-steel)"/>
    ${times(8,i=>line(`M${x+10} ${y+40+i*(h-80)/7}h${i%2?8:14}`,'#7991ad',2))}</g>
    <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="43" fill="none" stroke="#6889ab" stroke-width="3"/>
    ${txt(x+w/2,y+34,id,ink,16)}`;
  const viz=(s,label)=>svg(640,312,s,label);
  const steel='#738fab';
  function reactor(v){
    const {tau,d,c,p}=LabModels.reactor(v),s=5/(v.Q+3);
    const mix=conv=>`rgb(${f(40-37*conv,0)},${f(117+35*conv,0)},${f(237-101*conv,0)})`;
    const diagram=pipe('M41 95H230',blue,s)+head(205,95,blue)+pipe('M410 164H604',mix(c),s)+head(604,164,mix(c))+
      vessel(230,44,180,151,104,mix(c),'')+
      txt(41,63,'A 进料',blue,18,'start')+txt(41,128,v.Q+' L/min',sub,17,'start')+
      line('M320 33V161',steel,7)+
      `<rect x="297" y="9" width="46" height="30" rx="7" fill="#466b95"/>${times(4,i=>line('M'+(306+i*9)+' 16v16','#c7dbec',3))}
      <g class="vl-spin">${line('M267 153L373 165','#4c709b',10)}${line('M272 151L368 163','#b3cbdf',3)}</g>`+
      times(20,i=>dot(259+i*43%130,117+i*31%60,4.5,((i*13)%20+.5)/20<c?teal:blue,`class="vl-bob" style="animation-delay:-${i*.23}s"`))+
      txt(41,37,'全混釜 CSTR',ink,18,'start')+txt(510,133,'出口  '+pct(c),mix(c),21)+
      txt(41,241,'平推流管 PFR',ink,18,'start')+txt(510,241,'出口  '+pct(p),mix(p),21)+
      `<defs><linearGradient id="vl-gr" gradientUnits="userSpaceOnUse" x1="46" x2="592">${times(11,i=>`<stop offset="${i/10}" stop-color="${mix(1-Math.exp(-d*i/10))}"/>`)}</linearGradient></defs>
      ${line('M46 274H592',steel,44)}${line('M46 274H592','var(--paper)',38)}
      ${line('M46 274H592','url(#vl-gr)',33,'opacity=".74"')}${line('M47 274H590','white',4,`class="vl-flow" stroke-dasharray="10 18" style="animation-duration:${s}s"`)}
      ${head(602,274,teal)}${times(7,i=>line('M'+(67+i*83)+' 256v36',steel,2))}`;
    const max=Math.max(4,Math.ceil(tau/4)*4);
    return {
      diagram:viz(diagram,'等体积全混釜和平推流管并列比较，入口均为纯 A'),
      data:metric('空间时间 τ',f(tau,2)+' min')+metric('全混釜转化率',pct(c),blue)+metric('平推流转化率',pct(p),teal),
      legend:chip(blue,'全混釜')+chip(teal,'平推流管'),
      chart:chart('转化率 X / %','空间时间 τ / min',max,100,[[x=>100*v.k*x/(1+v.k*x),blue],[x=>-100*Math.expm1(-v.k*x),teal]],[[tau,100*c,blue],[tau,100*p,teal]]),
      insight:`两台设备分别处理相同的进料。此时平推流管的转化率高 ${f((p-c)*100,2)} 个百分点。试着增大进料流量，观察停留时间缩短时两条曲线上的工作点。`,
      formula:`τ = V / Q　·　Da = kτ = ${f(d,3)}<br>X<sub>CSTR</sub> = Da / (1 + Da)　·　X<sub>PFR</sub> = 1 − exp(−Da)`
    };
  }
  function heat(v){
    const {q,hot:ho,cold:co,e,n,r,at}=LabModels.heat(v),parallel=!!v.mode;
    const valve=(x)=>line(`M${x} 96v121`,steel,7)+line(`M${x} 98v116`,'#d7e2f1',2);
    const diagram=pipe(parallel?'M40 56H160V104':'M600 56H480V104',blue,1/v.c)+
      pipe(parallel?'M480 208V261H600':'M160 208V261H40',blue,1/v.c)+
      head(parallel?105:535,56,blue,!parallel)+head(parallel?600:40,261,blue,!parallel)+
      `<rect x="116" y="100" width="408" height="113" rx="16" fill="var(--paper)" stroke="${steel}" stroke-width="3"/>
       <rect x="116" y="100" width="408" height="113" rx="16" fill="${blue}" opacity=".17"/>`+
      [122,190].map(y=>line(`M${parallel?153:487} ${y}H${parallel?487:153}`,blue,4,`class="vl-flow" stroke-dasharray="10 18" style="animation-duration:${1/v.c}s"`)+head(320,y,blue,!parallel)).join('')+
      pipe('M39 156H600',hot,1/v.h)+head(600,156,hot)+head(320,156,hot)+valve(125)+valve(515)+
      txt(40,132,'热侧入口',hot,17,'start')+txt(40,190,v.H+' ℃',hot,19,'start')+
      txt(606,132,'热侧出口',hot,17,'end')+txt(606,190,f(ho)+' ℃',hot,19,'end')+
      txt(parallel?40:600,30,'冷侧入口  '+v.C+' ℃',blue,18,parallel?'start':'end')+
      txt(parallel?600:40,296,'冷侧出口  '+f(co)+' ℃',blue,18,parallel?'end':'start')+
      txt(320,67,parallel?'并流':'逆流',ink,20)+txt(320,269,'传热量  '+f(q)+' kW',ink,18);
    const alt=LabModels.heat({...v,mode:1-v.mode});
    return {
      diagram:viz(diagram,'套管式换热器，热流体走内管，冷流体走环隙'),
      data:metric('换热效能 ε',pct(e))+metric('热侧出口',f(ho)+' ℃',hot)+metric('冷侧出口',f(co)+' ℃',blue),
      legend:chip(hot,'热流体')+chip(blue,'冷流体'),
      chart:chart('温度 / ℃','沿热流方向的面积占比 / %',100,Math.ceil(v.H/20)*20,[[x=>at(x/100)[0],hot],[x=>at(x/100)[1],blue]],[[100,ho,hot],[parallel?100:0,co,blue]]),
      insight:`${parallel?'两股流体都从左侧进入，沿程温差逐渐减小。':'冷流体从右侧进入，请从右向左读蓝线。'}保持参数不变，切换为${parallel?'逆流':'并流'}，换热量${parallel?'增加':'减少'}约 ${f(Math.abs(q-alt.q),2)} kW。`,
      formula:`NTU = UA / Cₘᵢₙ = ${f(n,2)}　·　Cᵣ = Cₘᵢₙ / Cₘₐₓ = ${f(r,2)}<br>${parallel?'ε = [1 − exp(−NTU(1 + Cᵣ))] / (1 + Cᵣ)':r===1?'ε = NTU / (1 + NTU)　（两侧热容流率相等）':'E = exp[−NTU(1 − Cᵣ)]　·　ε = (1 − E) / (1 − CᵣE)'}<br>Q = ε Cₘᵢₙ (Tₕ,ᵢₙ − Tc,ᵢₙ) = ${f(v.h*(v.H-ho),2)} kW`
    };
  }
  function flash(v){
    const {L,V,x,y,eq}=LabModels.flash(v);
    const diagram=pipe('M37 147H239',steel,45/v.F)+head(205,147,steel)+
      pipe('M320 58V22H598',teal,35/(V+4))+head(598,22,teal)+
      pipe('M320 248V293H598',blue,35/(L+4))+head(598,293,blue)+
      vessel(237,47,166,207,164,blue,'平衡级')+
      times(14,i=>dot(273+i*37%105,100+i*29%58,4+i%3,teal,`class="vl-bob" style="animation-delay:-${i*.35}s"`))+
      times(16,i=>dot(269+i*21%109,180+i*19%55,4.8,blue,`class="vl-bob" style="animation-delay:-${i*.29}s"`))+
      txt(36,82,'进料 F',ink,20,'start')+txt(36,117,v.F+' kmol/h',sub,18,'start')+txt(36,190,'z = '+pct(v.z),ink,18,'start')+
      txt(443,68,'气相 V',teal,20,'start')+txt(443,96,f(V,2)+' kmol/h',sub,18,'start')+txt(443,124,'y = '+pct(y),teal,18,'start')+
      txt(443,199,'液相 L',blue,20,'start')+txt(443,227,f(L,2)+' kmol/h',sub,18,'start')+txt(443,255,'x = '+pct(x),blue,18,'start');
    const X=x=>45+548*x,Y=y=>156-116*y;
    const tie=line(`M${X(x)} ${Y(x)}V${Y(y)}H${X(y)}`,blue,1.5,'stroke-dasharray="4 4"')+dot(X(v.z),Y(v.z),4.5,hot);
    return {
      diagram:viz(diagram,'二元混合物在闪蒸罐中达到气液平衡，轻组分在气相富集'),
      data:metric('轻组分回收至气相',pct(V*y/(v.F*v.z)))+metric('气相摩尔分数 y',pct(y),teal)+metric('液相摩尔分数 x',pct(x),blue),
      legend:chip(teal,'平衡曲线')+chip(hot,'进料组成'),
      chart:chart('气相 y','液相 x',1,1,[[x=>x,sub,true],[eq,teal]],[[x,y,teal]],tie),
      insight:`轻组分在气相中占 ${pct(y)}，在液相中占 ${pct(x)}。${v.a===1?'相对挥发度为 1，两相组成相同，无法富集。':'试着提高汽化率，观察气相中轻组分的纯度和回收率如何变化。'}`,
      formula:`y = αx / [1 + (α − 1)x]　·　z = (1 − β)x + βy<br>F = L + V = ${v.F} kmol/h　·　Fz = Lx + Vy = ${f(L*x+V*y,3)} kmol/h`
    };
  }


  const experiments={
    reactor:{title:'全混釜与平推流管',calc:reactor,tag:'等温 · 一级反应 A → B',plot:'转化率曲线',
      inputs:[['V','反应体积 V',1,100,1,20,'L'],['Q','体积流量 Q',1,25,.5,5,'L/min'],['k','速率常数 k',.01,1,.01,.3,'min⁻¹']],
      scope:'稳态、恒密度、不可逆一级反应。两台设备独立比较，蓝色表示 A，绿色表示 B。',
      ref:()=>source('密歇根大学 · 反应器设计','https://websites.umich.edu/~elements/course/lectures/two/')},
    heat:{title:'套管式换热器',calc:heat,tag:'稳态 · ε–NTU 法',plot:'沿程温度',
      inputs:[['H','热侧入口',65,160,1,120,'℃'],['C','冷侧入口',5,55,1,20,'℃'],['h','热侧热容流率',.5,4,.1,2,'kW/K'],['c','冷侧热容流率',.5,4,.1,1.5,'kW/K'],['U','总传热能力 UA',.1,8,.1,3,'kW/K']],
      scope:'两股单相流体的热容流率和总传热系数恒定，忽略对外散热与轴向导热。',
      ref:()=>source('传热学 · 换热效能公式','https://www.cee.msstate.edu/wp-content/uploads/fe-handbook-10-0-1.pdf#page=220')},
    flash:{title:'二元混合物闪蒸',calc:flash,tag:'单级 · 气液平衡',plot:'气液平衡图',
      inputs:[['F','进料流量 F',10,200,5,100,'kmol/h'],['z','进料轻组分 z',.05,.95,.01,.4,'%'],['v','汽化率 β',.05,.95,.01,.35,'%'],['a','相对挥发度 α',1,8,.1,3,'']],
      scope:'假设相对挥发度恒定，给定汽化率求两相组成。图中液位固定，未计算温压和热负荷。',
      ref:()=>source('LearnChemE · 闪蒸分离','https://learncheme.com/quiz-yourself/interactive-self-study-modules/flash-separations/flash-separations-introduction/')}
  };
  function engineering(page,config=''){
    const ex=experiments[page],heatMode=page==='heat',values=config.split(','),v={mode:0};
    const valid=values.length===ex.inputs.length+Number(heatMode)&&ex.inputs.every(([,label,min,max,step],i)=>{
      const num=Number(values[i]);
      return num>=min&&num<=max&&Math.abs((num-min)/step-Math.round((num-min)/step))<1e-6;
    })&&(!heatMode||['0','1'].includes(values.at(-1)));
    if(valid&&heatMode)v.mode=Number(values.at(-1));
    let active=!matchMedia('(prefers-reduced-motion: reduce)').matches;
    $('.vl-work').innerHTML=`<section class="vl-engine"><article class="panel vl-machine">
      <div class="vl-row vl-cap"><div><h2>${ex.title}</h2><span>${ex.tag}</span></div><div class="vl-row"><button class="link" id="pl-flat">看平面图</button><button class="link" id="vl-animate"></button></div></div>
      <div id="pl-view"></div><div class="vl-board" id="vl-equipment" hidden></div><div id="vl-metrics"></div></article>
      <aside class="panel vl-params"><div class="vl-row"><h3>调整参数</h3><button class="link" id="vl-default">恢复默认</button></div>
        ${heatMode?'<div class="vl-mode"><button>逆流</button><button>并流</button></div>':''}
        ${ex.inputs.map(([id,label,min,max,step,d,unit],i)=>`<label><span class="vl-row">${label}<output id="vl-out-${id}"></output></span>
          <input aria-label="${label}" id="vl-in-${id}" type="range" min="${min}" max="${max}" step="${step}" value="${valid?Number(values[i]):d}"></label>`).join('')}
        <button class="soft" id="vl-share">${icon('copy',16)}${location.protocol==='file:'?'复制当前数据':'复制带参数的链接'}</button></aside>
      <section class="panel vl-graph"><div class="vl-row"><h3>${ex.plot}</h3><div class="vl-key"></div></div><div id="vl-plot"></div></section>
      <section class="panel vl-learn"><h3>观察与计算</h3><p></p><div class="vl-math"></div></section></section>
      ${note(ex.scope+' 流动动画仅作示意，计算结果供教学使用。',ex.ref())}`;
    const view=PlantLab.device(page);
    $('#pl-flat').onclick=()=>{
      $('#pl-view').hidden=!$('#pl-view').hidden;
      $('#vl-equipment').hidden=!$('#pl-view').hidden;
      $('#pl-flat').textContent=$('#pl-view').hidden?'返回 3D':'看平面图';
      view.visible(!$('#pl-view').hidden);
    };
    function animate(){
      view.run(active);
      $('#vl-animate').innerHTML=play(active)+'流动';
      $('#vl-equipment').classList.toggle('vl-paused',!active);
    }
    function update(){
      for(const [id,,,,,,unit] of ex.inputs){
        const input=$('#vl-in-'+id);
        v[id]=+input.value;
        const display=unit==='%'?pct(v[id]):v[id]+' '+unit;
        $('#vl-out-'+id).textContent=display;
        input.setAttribute('aria-valuetext',display);
      }
      $$('.vl-mode button').forEach((b,i)=>b.setAttribute('aria-pressed',String(i===v.mode)));
      const result=ex.calc(v);
      view.update(v);
      $('#vl-equipment').innerHTML=result.diagram;$('#vl-metrics').innerHTML=result.data;
      $('#vl-plot').innerHTML=result.chart;$('.vl-key').innerHTML=result.legend;
      $('.vl-learn p').textContent=result.insight;$('.vl-math').innerHTML=result.formula;
    }
    for(const input of $$('.vl-params input'))input.oninput=update;
    $$('.vl-mode button').forEach((b,i)=>b.onclick=()=>{v.mode=i;update();});
    $('#vl-animate').onclick=()=>{active=!active;animate();};
    $('#vl-default').onclick=()=>{
      for(const [id,,,,,d] of ex.inputs)$('#vl-in-'+id).value=d;
      v.mode=0;update();
    };
    $('#vl-share').onclick=()=>{
      const str=ex.inputs.map(([id])=>v[id]).concat(heatMode?[v.mode]:[]).join(',');
      const local=[ex.title,heatMode?['逆流','并流'][v.mode]:'',...$$('.vl-params label').map(l=>l.innerText),$('#vl-metrics').innerText,$('.vl-math').innerText].filter(Boolean).join('\n');
      copyText(location.protocol==='file:'?local:location.href.split('#')[0]+'#lab/'+page+'/'+str);
    };
    update();animate();return view.dispose;
  }
  return (type,id)=>{
    const page=Object.hasOwn(pages,type)?type:'reaction';
    frame(page);
    if(page==='flowsheet')return FlowEditor(id);
    if(page==='plant')return PlantLab.line(id,{play,source,note,metric,ico});
    if(['distillation','absorption','extraction'].includes(page))return TowerLab(page,id,{ico,play,source,metric,note});
    return page==='reaction'?reaction(id):engineering(page,id);
  };
})();
