'use strict';
globalThis.ProcessPhysics=(()=>{
  const {pure,ip}=PROCESS_DATA;
  const round=(x,d=4)=>Number(x.toFixed(d));
  function extend(db){
    for(const [id,name,en,cp,row,formula,mw,tb,tc,pc,omega,vap] of pure){
      let d=db.find(x=>x.id===id);
      if(!d){d={id,name,cp,rows:[]};db.push(d);}
      d.nist=d.rows.length;
      Object.assign(d,{en,formula,mw,tb,tc,pc,omega,vap});
      d.rows.push(row);
      // Quarantine correlations that miss normal pressure by more than 5% at Tb.
      const at=d.rows.find(([l,h])=>tb>=l&&tb<=h);
      d.review=!!at&&Math.abs(10**(at[2]-at[3]/(tb+at[4]))/1.01325-1)>.05;
    }
  }
  const params=pair=>ip[pair.join(' ')];
  const issue=msg=>{throw Error(msg);};
  function gamma(pair,T,x){
    const p=params(pair);
    if(!p)issue('这对物质无 NRTL 参数。请选择已匹配的组合，或明确切换理想模型。');
    const a=p[0]/(273.15+T),b=ip[pair[1]+' '+pair[0]][0]/(273.15+T);
    const g=Math.exp(-p[1]*a),h=Math.exp(-p[1]*b),w=1-x;
    const d=w+x*h,e=x+w*g;
    return [Math.exp(x*x*(b*(h/d)**2+a*g/(e*e))),Math.exp(w*w*(a*(g/e)**2+b*h/(d*d)))];
  }
  // x and y always denote the second component. Low pressure gamma-phi
  // approximation with ideal vapour and negligible Poynting correction.
  function point(pair,T,x,ps){
    const [ga,gb]=gamma(pair,T,x),a=ps[0]*ga,b=ps[1]*gb,P=a*(1-x)+b*x;
    return {P,y:b*x/P,x,ga,gb,T};
  }
  function checkPressure(P){
    if(P<.5||P>1.5)issue('ChemSep 参数来自常压数据。此模型仅允许 0.5–1.5 bar 的低压估算。');
  }
  const unstable='预测存在液相不稳定区，需要液液或三相平衡求解，当前不输出单液相结果。';
  function flash(pair,z,T,P,ps){
    checkPressure(P);
    const eq=x=>point(pair,T,x,ps);
    let y0=-1;
    for(let j=0;j<=128;j++){
      const y=eq(j/128).y;
      if(y<=y0)issue(unstable);y0=y;
    }
    let lo=0,hi=1;
    for(let j=0;j<55;j++){
      const m=(lo+hi)/2;
      if(eq(m).y<z)lo=m;else hi=m;
    }
    const bubble=eq(z),dew=eq((lo+hi)/2);
    const bounds={bubble:bubble.P,dew:dew.P};
    if(Math.abs(P-bubble.P)<1e-9&&Math.abs(P-dew.P)<1e-9)issue('当前为纯组分饱和点或共沸点，温压不足以确定汽化率。');
    if(P>=bubble.P)return {...bounds,x:z,y:0,v:0};
    if(P<=dew.P)return {...bounds,x:0,y:z,v:1};
    // Along the stable tie line the bubble end is at higher pressure.
    let wet=z,dry=dew.x;
    for(let j=0;j<58;j++){
      const mid=(wet+dry)/2;
      if(eq(mid).P>P)wet=mid;else dry=mid;
    }
    const q=eq((wet+dry)/2),v=(z-q.x)/(q.y-q.x);
    if(!(v>=0&&v<=1)||Math.abs(q.P-P)>1e-7)issue('相平衡未收敛，请核对工况。');
    return {...bounds,...q,v};
  }
  const cache=new Map();
  function envelope(pair,P,psat,prop){
    checkPressure(P);
    const key=pair.join(':')+':'+P;
    if(cache.has(key))return cache.get(key);
    const ds=pair.map(prop);
    const ranges=ds.map(d=>{
      const intervals=[];
      for(const [l,h] of d.rows.slice().sort((a,b)=>a[0]-b[0])){
        const last=intervals.at(-1);
        if(!last||l>last[1])intervals.push([l,h]);else last[1]=Math.max(h,last[1]);
      }
      return intervals.find(([l,h])=>d.tb>=l&&d.tb<=h)||intervals[0];
    });
    const low=Math.max(...ranges.map(r=>r[0]))-273.15;
    const high=Math.min(...ranges.map(r=>r[1]),...ds.map(d=>(d.tc||Infinity)-1e-6))-273.15;
    const sample=(T,x)=>point(pair,T,x,pair.map(id=>psat(id,T)));
    const data=[];
    // Search in short brackets to avoid gaps in tabulated correlations.
    for(let i=0;i<=200;i++){
      const x=i/200;
      let l=low,h=high;
      if(i>0){l=Math.max(low,data[i-1].T-12);h=Math.min(high,data[i-1].T+12);}
      if(!(l<h&&sample(l,x).P<=P&&sample(h,x).P>=P))issue('该压力下无法在物性有效温区内覆盖整条气液平衡线。请检查组分与塔压。');
      for(let k=0;k<32;k++){
        const mid=(l+h)/2;if(sample(mid,x).P<P)l=mid;else h=mid;
      }
      const q=sample((l+h)/2,x);
      if(Math.abs(q.P-P)>1e-5)issue('物性分段边界处泡点未收敛，请调整塔压。');
      if(i&&q.y<=data[i-1].y)issue(unstable);
      data.push(q);
    }
    if(cache.size>12)cache.clear();
    cache.set(key,data);return data;
  }
  function interp(data,x,key='x',value='y'){
    let l=0,r=data.length-1;
    while(r-l>1){const m=(l+r)>>1;if(data[m][key]<x)l=m;else r=m;}
    const a=data[l],b=data[r];
    return a[value]+(b[value]-a[value])*(x-a[key])/(b[key]-a[key]);
  }
  // Solve both sections from the boundaries to the feed. No forced choice
  // of the more volatile component, so a change of volatility order is allowed.
  function column(pair,z,p,psat,prop){
    const data=envelope(pair,p.pressure,psat,prop);
    const D=p.d/100,B=1-D,L=p.R*D,V=L+D,j=Math.ceil(p.N/2);
    const stages=[];
    function residual(top){
      let y=top,base=(z-D*top)/B,x=base;
      for(let i=0;i<j;i++){
        const u=interp(data,y,'y','x');
        stages[i]={x:u,y,T:interp(data,u,'x','T')};
        y=(L*u+D*top)/V;
      }
      for(let i=p.N-1;i>=j-1;i--){
        x=(V*interp(data,x)+B*base)/(L+1);
        if(i>=j)stages[i]={x,y:interp(data,x),T:interp(data,x,'x','T')};
      }
      return stages[j-1].x-x;
    }
    let lo=Math.max(0,(z-B)/D),hi=Math.min(1,z/D);
    for(let i=0;i<60;i++){
      const m=(lo+hi)/2;if(residual(m)<0)lo=m;else hi=m;
    }
    const top=(lo+hi)/2,base=Math.max(0,Math.min(1,(z-D*top)/B));
    if(Math.abs(residual(top))>2e-6)issue('精馏塔迭代未收敛，未输出结果。');
    const azeo=[];
    for(let i=1;i<data.length-1;i++){
      const a=data[i],b=data[i-1],f=a.y-a.x,h=b.y-b.x;
      if(f*h<0)azeo.push(a.x-f*(a.x-b.x)/(f-h));
    }
    return {top,base,stages,data,azeo,boil:interp(data,base,'x','T'),condense:interp(data,top,'x','T')};
  }
  const rates=[[17,.0660],[22,.0976],[32,.1686]];
  function rate(T,fit=0){
    if(T<17-1e-8||T>32+1e-8)issue('乙酸乙酯皂化的实测温区为 17–32 ℃，请调整进料或换热器温度。');
    if(fit)return 10.01e6*Math.exp(-5457.8/(T+273.15));
    const [a,b]=T<=22?rates:rates.slice(1),inv=t=>1/(273.15+t);
    const f=(inv(T)-inv(a[0]))/(inv(b[0])-inv(a[0]));
    return Math.exp(Math.log(a[1])*(1-f)+Math.log(b[1])*f);
  }
  function progress(a,b,k,time,pfr){
    const m=Math.min(a,b),d=Math.abs(a-b),q=k*time;
    if(!m||!q)return 0;
    if(pfr){
      if(d<1e-12)return m*q*m/(1+q*m);
      const w=-Math.expm1(-d*q);
      return m*(m+d)*w/(d+m*w);
    }
    const v=1+q*(a+b);
    return 2*q*a*b/(v+Math.sqrt(1+2*q*(a+b)+(q*d)**2));
  }
  const specs={
    feed:{Q:['溶液流量',.01,200,1,'L/min'],ester:['乙酸乙酯',0,.1,.05,'mol/L'],base:['NaOH',0,.1,.05,'mol/L'],T:['温度',10,45,22,'℃']},
    reactor:{mode:['反应器',['全混釜','平推流管'],0],V:['有效容积',.001,100,5,'L'],fit:['速率常数',['实测值 / 插值','论文 Arrhenius 拟合'],0]},
    heat:{T:['目标温度',10,45,25,'℃']}
  };
  // Solutes in kmol/h. Water is the carrier, its volume flow in L/min.
  function aqueous(u,ins){
    const p=u.p,s=ins[0];
    const make=(Q,T,m)=>({Q,T,m,F:m.reduce((a,b)=>a+b,0),b:m[2],sol:0,phase:'L'});
    const done=(out,title,info,more)=>({out,title,info,converted:0,extra:0,...more});
    if(u.type==='feed')return done([make(p.Q,p.T,[p.ester*p.Q*.06,p.base*p.Q*.06,0,0])],p.Q+' L/min','稀水溶液，体积流量恒定。两个反应物可分开进料。');
    if(u.type==='mix'){
      const a=ins.filter(Boolean),q=a.reduce((t,r)=>t+r.Q,0);
      if(!q)issue('混合器没有有效进料。');
      const T=a.reduce((t,r)=>t+r.T*r.Q,0)/q;
      return done([make(q,T,[0,1,2,3].map(i=>a.reduce((t,r)=>t+r.m[i],0)))],round(q)+' L/min','按等密度、等热容近似混合，出口 '+round(T,2)+' ℃。');
    }
    if(u.type==='split')return done([p.r/100,1-p.r/100].map(r=>make(r*s.Q,s.T,s.m.map(x=>x*r))),p.r+' / '+(100-p.r),'等组成分流。');
    if(u.type==='heat'){
      const duty=s.Q*4.18*(p.T-s.T)/60;
      return done([make(s.Q,p.T,s.m)],round(duty,3)+' kW','按水的密度 1 kg/L、比热 4.18 kJ/(kg·K) 估算显热。反应热在反应器内另计。',{duty});
    }
    if(u.type==='sink')return done([],round(s.Q)+' L/min','乙醇浓度 '+round(s.b/(.06*s.Q),5)+' mol/L。',{sink:s});
    if(u.type!=='reactor')issue('该设备缺少电解质及多组分模型，不能处理皂化液。');
    const k=rate(s.T,p.fit),tau=60*p.V/s.Q,f=.06*s.Q,a=s.m[0]/f,b=s.m[1]/f;
    const extent=progress(a,b,k,tau,p.mode),converted=extent*f;
    const out=make(s.Q,s.T,s.m.map((v,i)=>Math.max(0,v+(i<2?-1:1)*converted)));
    const x=Math.min(a,b)>0?extent/Math.min(a,b):0;
    return done([out],'转化 '+round(100*x,2)+'%',s.T.toFixed(2)+' ℃ · k = '+round(k,5)+' L/(mol·s)，停留 '+round(tau,2)+' s。'+(!a||!b?'缺少反应物。':'按限制反应物计算单程转化率。'),{converted,kin:{a,b,k,tau,x,T:s.T,mode:p.mode}});
  }
  // IAPWS-IF97 (2007), Region 4, eq. 30. Input K, output bar.
  function waterPressure(k){
    if(!(k>=273.15&&k<=647.096))throw RangeError('IF97 R4: 273.15–647.096 K');
    const t=k-.23855557567849/(k-650.17534844798);
    const a=t*t+1167.0521452767*t-724213.16703206;
    const b=-17.073846940092*t*t+12020.824702470*t-3232555.0322333;
    const c=14.915108613530*t*t-4823.2657361591*t+405113.40542057;
    return 10*(2*c/(-b+Math.sqrt(b*b-4*a*c)))**4;
  }
  return {waterPressure,extend,params,point,gamma,flash,column,rate,rates,progress,aqueous,specs};
})();

globalThis.ProcessPanel=(()=>{
  const {params,rates,rate,progress}=ProcessPhysics;
  const cas=id=>id.slice(0,-3)+'-'+id.slice(-3,-1)+'-'+id.slice(-1);
  const article='<a href="https://doi.org/10.3390/app9030532" target="_blank" rel="noopener">Borovinskaya 等，2019，表 3 与式 8–9 ↗</a>';
  const ref='<a href="https://www.fkkt.um.si/egradiva/fajli/english/StagewiseProcesses.pdf#page=69" target="_blank" rel="noopener">Stagewise Processes 表 A2 ↗</a>';
  const table=(head,rows)=>`<div class="pl-scroll"><table><thead><tr>${head.map(s=>'<th>'+s+'</th>').join('')}</tr></thead><tbody>${rows.map(row=>'<tr>'+row.map(s=>'<td>'+s+'</td>').join('')+'</tr>').join('')}</tbody></table></div>`;
  function pair(g,change){
    const [a,b]=g.pair,nrtl=g.method==='nrtl',ok=a&&params(g.pair);
    const title='<div class="vl-row"><b>流程物系</b><button id="fs-ref" class="link">查物性 ↗</button></div>';
    const options=(id,other)=>FlowModel.db.map(d=>{
      const match=params([d.id,other]);
      return `<option value="${d.id}" ${d.id===id?'selected':''} ${d.id===other||nrtl&&!match?'disabled':''}>${esc(d.name)}${match?' · NRTL':''}</option>`;
    }).join('');
    $('.fs-pair').innerHTML=title+(g.method==='sap'?`<strong>乙酸乙酯皂化 · 水溶液</strong><small>在进料中调浓度，用换热器调温。反应器支持 17–32 ℃。更换物系请载入其他示例。</small>`:
      `<div class="vl-mode"><button data-real="1" aria-pressed="${!!a}">真实物性</button><button data-real="0" aria-pressed="${!a}">教学 A → B</button></div>${a?`<div class="fs-components"><label>A<select id="fs-a">${options(a,b)}</select></label><label>B<select id="fs-b">${options(b,a)}</select></label></div>
      <div class="vl-mode"><button id="pp-ideal" aria-pressed="${!nrtl}">理想溶液</button><button id="pp-nrtl" aria-pressed="${nrtl}" ${ok?'':'disabled'}>NRTL</button></div>
      <small>${nrtl?'常压参数 · 0.5–1.5 bar 估算。可选配对已筛选，切至理想溶液可任选组分。':ok?'有 NRTL 参数，可比较两种模型。':'暂无该组合的 NRTL 参数，可在物性库选择配对。'}</small>`:'<small>使用自定义挥发度及模拟反应参数。</small>'}`);
    $('#fs-ref').onclick=()=>$('#pp-open').click();
    for(const el of $$('[data-real]'))el.onclick=()=>{
      if(!!a!==!!Number(el.dataset.real))change(()=>{g.method='ideal';g.pair=a?[]:['142825','110543'];});
    };
    if(!a)return;
    ['#fs-a','#fs-b'].forEach((s,i)=>$(s).onchange=e=>change(()=>g.pair[i]=e.target.value));
    for(const k of ['ideal','nrtl'])$('#pp-'+k).onclick=()=>change(()=>{g.method=k;g.nodes.forEach(u=>FlowModel.adapt(u,k));});
  }
  function library(){
    return `<details class="panel pl-meta fs-data"><summary>物性库与计算依据 · 211 种纯物质 / 180 对 NRTL 参数</summary>
    <div class="fs-temp"><input type="search" id="pp-search" aria-label="检索物性" placeholder="中文名、英文名、分子式或 CAS"><label>温度 <input id="fs-temp" type="number" step="any" value="65"> ℃</label><span id="pp-count"></span></div>
    <div class="fs-pressures"></div>
    <p>蒸气压按 log₁₀ P (bar) = A − B / (T + C) 计算，T 用 K。点击物质名称查看各段参数。液相比热取 298.15 K 附近常数。空值与超温区均不外推。</p>
    <div class="pp-choose"><label>非理想组合 <select id="pp-system"></select></label><label><input type="checkbox" id="pp-tested"> 仅看常压精馏预检通过的组合</label><button class="soft" id="pp-use">用于当前二元流程 ↑</button></div><p id="pp-constants"></p>
    <p>预检在 1.013 bar 下计算 201 个气液平衡点，并用 8 块理论板、30% B 进料、25% 馏出比、回流比 2.5 试算。通过仅表示该算例收敛，仍需用实验数据核验。反-1,4-二甲基环己烷和四氧化二氮在正常沸点处的蒸气压偏差超过 5%，暂不参与相平衡计算。</p>
    <p>多组分流程可从含汽化热数据的物质中选 3–8 种，NRTL 多组分模式限甲醇、乙醇、水、丙酮的三元或四元组合。NRTL 采用 ChemSep 常压参数、理想气相及单一液相假设。精馏采用恒摩尔流、泡点进料、全凝器和平衡再沸器。吸收与萃取仍用给定平衡关系。能量估算忽略设备压降、混合热和热损失。</p>
    <p>纯物性取自 <a href="https://webbook.nist.gov/chemistry/" target="_blank" rel="noopener">NIST WebBook</a>（原 10 种优先）与 chemicals 的 <a href="https://chemicals.readthedocs.io/chemicals.vapor_pressure.html" target="_blank" rel="noopener">Poling 蒸气压</a>、<a href="https://chemicals.readthedocs.io/chemicals.heat_capacity.html" target="_blank" rel="noopener">比热表</a>。混合物采用 thermo 的 <a href="https://thermo.readthedocs.io/thermo.interaction_parameters.html" target="_blank" rel="noopener">ChemSep 参数</a>与 <a href="https://thermo.readthedocs.io/thermo.nrtl.html" target="_blank" rel="noopener">NRTL 公式</a>。动力学来源为 ${article}。</p>
    <details><summary>数据许可</summary><pre>${esc(PROCESS_DATA.licenses)}</pre></details></details>`;
  }
  function bind(db,apply){
    const {prop,psat,n}=FlowModel;
    const panel=$('.fs-data'),box=$('#pp-search'),sys=$('#pp-system');
    $('#pp-open').onclick=()=>{panel.open=true;panel.scrollIntoView({block:'start'});box.focus({preventScroll:true});};
    const pairs=Object.keys(PROCESS_DATA.ip).map(s=>s.split(' ')).filter(([a,b])=>a<b).sort(([a],[b])=>prop(a).name.localeCompare(prop(b).name,'zh'));
    const tested=new Map();
    const precheck=pair=>{
      const key=pair.join(' ');
      if(!tested.has(key)){
        try{
          ProcessPhysics.column(pair,.3,{N:8,d:25,R:2.5,pressure:1.013},psat,prop);
          tested.set(key,'');
        }catch(e){tested.set(key,e.message);}
      }
      return tested.get(key);
    };
    const constants=()=>{
      $('#pp-use').disabled=!sys.value;
      if(!sys.value){$('#pp-constants').textContent='当前检索无匹配参数';return;}
      const pair=sys.value.split(' '),[b,alpha]=params(pair);
      const reason=precheck(pair);
      const info=reason?'1.013 bar 下的精馏预检未通过。'+reason:'1.013 bar 下可计算完整平衡线。';
      $('#pp-constants').textContent='τᵢⱼ = bᵢⱼ / T (K)　bAB = '+n(b,3)+' K　bBA = '+n(params(pair.slice().reverse())[0],3)+' K　α = '+n(alpha,4)+'。'+info;
    };
    sys.onchange=constants;
    $('#pp-use').onclick=()=>{if(sys.value)apply(sys.value.split(' '));};
    function search(){
      const T=$('#fs-temp').valueAsNumber,q=box.value.trim().toLowerCase();
      const list=db.filter(d=>[d.name,d.en,d.formula,d.id,cas(d.id)].some(v=>String(v).toLowerCase().includes(q)));
      const testedOnly=$('#pp-tested').checked;
      const filtered=pairs.filter(ids=>ids.some(i=>list.includes(prop(i)))&&(!testedOnly||!precheck(ids)));
      const old=sys.value;
      sys.innerHTML=filtered.map(ids=>`<option value="${ids.join(' ')}">${ids.map(i=>esc(prop(i).name)).join(' / ')}</option>`).join('');
      if(filtered.some(p=>p.join(' ')===old))sys.value=old;
      constants();
      $('#pp-count').textContent=list.length+' 种 · '+filtered.length+' 对';
      const num=(v,d=3)=>v==null?'—':n(v,d);
      $('.fs-pressures').innerHTML=table(['物质 / Psat','CAS','分子式','饱和蒸气压 bar','液相 Cp J/(mol·K)','M g/mol','沸点 K','Tc K','Pc bar','偏心因子'],list.map(d=>{
        let P='—';
        if(Number.isFinite(T))try{const value=psat(d.id,T);P=value<.0001?value.toExponential(3):n(value,6);}catch{P='超出温区';}
        if(d.review)P='沸点校验未通过';
        const rows=d.rows.map(([l,h,A,B,C],i)=>`${i<d.nist?'NIST':'Poling'} · ${l}–${h} K<br>A ${n(A,6)}　B ${B}　C ${C}`).join('<br>');
        return [`<details><summary>${esc(d.name)}</summary>${esc(d.en)}<br>${rows}</details>`,`<a href="https://webbook.nist.gov/cgi/cbook.cgi?ID=C${d.id}&amp;Mask=4" target="_blank" rel="noopener">${cas(d.id)}</a>`,esc(d.formula),P,num(d.cp),num(d.mw),num(d.tb),num(d.tc),num(d.pc?d.pc/1e5:null),num(d.omega,5)];
      }));
    }
    box.oninput=$('#fs-temp').oninput=$('#pp-tested').onchange=search;
    panel.ontoggle=()=>{if(panel.open&&!$('.fs-pressures table'))search();};
  }


  function plot(curves,xlabel,ylabel,dots=[],max=1){
    const X=x=>44+x*395,Y=y=>220-y*186;
    const ticks=[0,.25,.5,.75,1];
    return `<svg class="pp-plot" viewBox="0 0 466 265" role="img" aria-label="${esc(ylabel)}与${esc(xlabel)}">
      <text x="44" y="19">${esc(ylabel)}</text>
      ${ticks.map(t=>`<path stroke="var(--grid)" d="M44 ${Y(t)}H439 M${X(t)} 34V220"/><text x="36" y="${Y(t)+4}" text-anchor="end">${t}</text><text x="${X(t)}" y="238" text-anchor="middle">${FlowModel.n(t*max,3)}</text>`).join('')}
      <text x="242" y="259" text-anchor="middle">${esc(xlabel)}</text>
      ${curves.map((arr,i)=>`<polyline stroke="var(--${i?'aqua':'blue'})" stroke-width="2.8" ${i?'stroke-dasharray="6 4"':''} fill="none" points="${arr.map(([x,y])=>X(x)+','+Y(y)).join(' ')}"/>`).join('')}
      ${dots.map(([x,y])=>`<circle cx="${X(x)}" cy="${Y(y)}" r="5.5" fill="var(--star)" stroke="var(--paper)" stroke-width="2"/>`).join('')}</svg>`;
  }
  function check(data){
    const refPoints=[[.019,95.5,.17],[.0721,89,.3891],[.1661,84.1,.5089],[.3273,81.5,.5826],[.5079,79.8,.6564],[.6763,78.74,.7385]];
    return refPoints.map(([x,T,y])=>{
      const i=Math.floor(x*200),f=x*200-i;
      const calc=k=>data[i][k]*(1-f)+data[i+1][k]*f;
      return [x,T,calc('T'),y,calc('y')];
    });
  }
  function update(g,r,selected){
    const panel=$('#pp-results');
    if(!['sap','nrtl'].includes(g.method)){panel.innerHTML='';return;}
    const {prop,n,pct,label}=FlowModel;
    const pick=k=>[...r.results].find(([id,u])=>id===selected&&u[k])||[...r.results].find(([,u])=>u[k])||[];
    const tag=id=>label(g.nodes.find(u=>u.id===id));
    const stats=pairs=>'<div class="pp-stats">'+pairs.map(([k,v])=>`<span>${k}<b>${v}</b></span>`).join('')+'</div>';
    let title='',note='',more='',chart='',detail='';
    if(g.method==='sap'){
      title='乙酸乙酯皂化 · 二级动力学';
      const [id,res]=pick('kin');
      note='CH₃COOC₂H₅ + NaOH → CH₃COONa + C₂H₅OH';
      if(res){
        const {a,b,k,tau,x,T,mode}=res.kin;
        const limit=Math.min(a,b);
        const curves=[0,1].map(i=>Array.from({length:101},(_,j)=>[j/100,limit?progress(a,b,k,tau*j/50,i)/limit:0]));
        if(limit)chart=plot(curves,'停留时间 τ / s','限制反应物转化率',[[.5,x]],tau*2);
        detail=stats([['反应温度',n(T)+' ℃'],['停留时间',n(tau,3)+' s'],['k · L/(mol·s)',n(k,6)],['单程转化率',limit?pct(x):'缺少反应物']])+`<p>${tag(id)} · ${mode?'平推流管':'全混釜'}，入口乙酸乙酯 ${n(a,6)} mol/L，NaOH ${n(b,6)} mol/L。保持进料和温度不变，改变体积可比较转化率。</p>`;
        if(chart)detail+='<div class="pp-key"><b>全混釜</b><b>平推流管</b><b>当前工况</b></div>';
      }
      more=`<details><summary>实测速率常数与回归值 · 17–32 ℃</summary>
      <p>−r = k c(乙酸乙酯) c(NaOH)。默认在 1/T 与 ln k 上分段线性插值。论文拟合为 k = 1.001 × 10⁷ exp(−5457.8 / T)，T 用 K。速率常数单位为 L/(mol·s)。</p>
      ${table(['温度 ℃','实测均值','论文拟合','相对偏差'],rates.map(([t,k])=>[t,k.toFixed(4),rate(t,1).toFixed(5),pct(rate(t,1)/k-1)]))}
      <p>${article}。表中速率常数来自实验。反应器按理想混合或理想平推流、等温、恒体积稀水溶液求解，不计传质和副反应。</p></details>`;
    }else{
      const [a,b]=g.pair.map(id=>esc(prop(id).name)),[fid,f]=pick('vle'),[id,c]=pick('column');
      title=`${a} / ${b} · NRTL 相平衡`;
      note='B 为'+b+'，组成均为摩尔分数。';
      if(c){
        const {data,stages,top,base,azeo,boil}=c.column;
        const P=g.nodes.find(u=>u.id===id).p.pressure;
        chart=plot([data.map(p=>[p.x,p.y]),[[0,0],[1,1]]],'液相 xB','气相 yB',azeo.map(x=>[x,x]));
        detail=stats([['塔顶 B',pct(top)],['塔底 B',pct(base)],['再沸温度',n(boil)+' ℃'],['共沸点 xB',azeo.length?azeo.map(x=>pct(x)).join(' / '):'未检出']])+`<p>${tag(id)} · ${P} bar，${stages.length} 块理论板。${azeo.length?'平衡线与对角线在共沸点相交，普通恒压精馏受此限制。':'蓝线越接近对角线，气液组成越接近。'}</p><div class="pp-key"><b>平衡线</b><b>y = x</b>${azeo.length?'<b>共沸点</b>':''}</div>`;
        more=`<details><summary>逐板温度与组成 · ${tag(id)}</summary>${table(['塔板（从上到下）','温度 ℃','液相 xB','气相 yB'],stages.map((s,i)=>[i+1,n(s.T,3),n(s.x,5),n(s.y,5)]))}</details>`;
        if(g.pair.join(' ')==='7732185 64175'&&P===1.013){
          const rows=check(data),mae=i=>n(rows.reduce((v,r)=>v+Math.abs(r[i]-r[i+1]),0)/rows.length,4);
          more+=`<details><summary>乙醇与水 · 6 个文献点对照</summary><p>1.013 bar 下，泡点平均绝对误差 ${mae(1)} ℃，气相乙醇摩尔分数平均绝对误差 ${mae(3)}。参考 ${ref}。仅核对该组平衡点。</p>${table(['液相 xB','文献 ℃','计算 ℃','文献 yB','计算 yB'],rows.map(row=>row.map(t=>n(t,5))))}</details>`;
        }
      }
      if(f){
        const v=f.vle;
        note+=` ${tag(fid)} · ${n(v.T)} ℃，${v.P} bar，汽化率 ${pct(v.v)}。${v.ga?'活度系数 γA = '+n(v.ga,4)+'，γB = '+n(v.gb,4)+'。':''}`;
        if(!c)detail=stats([['液相 B',v.v<1?pct(v.x):'—'],['气相 B',v.v>0?pct(v.y):'—'],['泡点压力',n(v.bubble,4)+' bar'],['露点压力',n(v.dew,4)+' bar']]);
      }
      const [val,alpha]=params(g.pair);
      more+=`<details><summary>模型参数与假设</summary><p>τᵢⱼ = bᵢⱼ / T (K)，bAB = ${n(val,4)} K，bBA = ${n(params(g.pair.slice().reverse())[0],4)} K，α = ${n(alpha,4)}。按 yᵢP = xᵢγᵢPᵢˢᵃᵗ 求解。常压拟合，按单液相和理想气相估算。精馏采用恒摩尔流与饱和液体进料假设。</p></details>`;
    }
    const open=[...panel.querySelectorAll('details')].map(el=>el.open);
    panel.innerHTML=`<section class="panel pl-meta pp-report"><div class="${chart?'pp-grid':''}"><div><h3>${title}</h3><p>${note}</p>${detail||'<p>连接对应设备并检查工况后，这里会显示计算结果。</p>'}</div>${chart}</div>${more}</section>`;
    panel.querySelectorAll('details').forEach((el,i)=>el.open=!!open[i]);
  }
  return {pair,library,bind,update,check};
})();

