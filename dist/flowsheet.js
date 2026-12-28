'use strict';
// NIST Chemistry WebBook, SRD 69. CAS digits, name, Cp(l,298.15 K) J/mol/K,
// [Tmin(K), Tmax(K), A,B,C] for log10(P/bar)=A-B/(T+C). No extrapolation.
// Water Cp from the liquid Shomate equation; other Cp are individual measurements.
globalThis.FlowModel=(()=>{
  const db=[
    ["110543","正己烷",195.52,[[286.18,342.69,4.00266,1171.53,-48.784]]],
    ["142825","正庚烷",224.64,[[299.07,372.43,4.02832,1268.636,-56.199]]],
    ["108883","甲苯",157.09,[[273.13,297.89,4.23679,1426.448,-45.957],[308.52,384.66,4.07827,1343.943,-53.773],[273,323,4.14157,1377.578,-50.507]]],
    ["67561","甲醇",80.24,[[288.1,356.83,5.20409,1581.341,-33.5],[353.5,512.63,5.15853,1569.613,-34.846]]],
    ["64175","乙醇",112.4,[[273,351.7,5.37229,1670.409,-40.191],[292.77,366.63,5.24677,1598.673,-46.424],[364.8,513.91,4.92531,1432.526,-61.819]]],
    ["7732185","水",75.375,[[273,303,5.40221,1838.675,-31.737],[304,333,5.20389,1733.926,-39.485],[334,363,5.0768,1659.793,-45.854],[344,373,5.08354,1663.125,-45.622],[379,573,3.55959,643.748,-198.043],[293,343,6.20963,2354.731,7.559]]],
    ["67641","丙酮",125.45,[[259.16,507.6,4.42448,1312.253,-32.445]]],
    ["67630","异丙醇",154.75,[[329.92,362.41,4.861,1357.427,-75.814],[395.1,508.24,4.57795,1221.423,-87.474]]],
    ["71432","苯",135.69,[[287.7,354.07,4.01814,1203.835,-53.226],[333.4,373.5,4.72583,1660.652,-1.461],[421.56,554.8,4.60362,1701.073,20.806]]],
    ["141786","乙酸乙酯",168.94,[[288.73,348.98,4.22809,1245.702,-55.189]]]
  ].map(([id,name,cp,rows])=>({id,name,cp,rows}));

  const phys=ProcessPhysics;phys.extend(db);
  const lookup=new Map(db.map(d=>[d.id,d]));
  const prop=id=>lookup.get(id);
  const n=(x,d=2)=>Number(x.toFixed(d)).toString(),pct=x=>n(100*x,2)+'%';
  function psat(id,T){
    const d=prop(id),k=T+273.15,row=d.rows.find(([l,h])=>k>=l-1e-9&&k<=h+1e-9);
    if(d.review)throw Error(d.name+'的蒸气压与正常沸点数据不一致，暂不用于相平衡计算。');
    if(!row||d.tc&&k>=d.tc)throw Error(d.name+'在 '+n(T)+' ℃ 无适用蒸气压参数，请调节上游温度或更换物系。');
    if(id==='7732185'&&k>=273.15)return phys.waterPressure(k);
    return 10**(row[2]-row[3]/(k+row[4]));
  }
  function sat(pair,T){
    if(!pair.length){
      const p=Math.exp(30000/8.314*(1/378.15-1/(T+273.15)));
      return [p,p*2.4];
    }
    return pair.map(id=>psat(id,T));
  }
  function phase(z,P,[a,b]){
    const k=a/P,l=b/P;
    const rr=v=>(1-z)*(k-1)/(1+v*(k-1))+z*(l-1)/(1+v*(l-1));
    if(rr(0)<=0)return {v:0,x:z,y:0};
    if(rr(1)>=0)return {v:1,x:0,y:z};
    let low=0,high=1;
    for(let i=0;i<56;i++){const v=(low+high)/2;if(rr(v)>0)low=v;else high=v;}
    const v=(low+high)/2,x=z/(1+v*(l-1));
    return {v,x,y:l*x};
  }
  const types={
    feed:['进料','F',[],['出'],{F:['进料流量',.1,500,10,'kmol/h'],z:['B 摩尔分数',0,100,45,'%'],T:['温度',0,180,30,'℃'],phase:['相态',['液相','气相'],0]}],
    reactor:['反应器','R',['入'],['出'],{mode:['类型',['全混釜','平推流管'],0],V:['反应体积',1,10000,80,'L'],k:['一级速率常数',.001,2,.22,'min⁻¹']}],
    heat:['换热器','E',['入'],['出'],{T:['目标出口温度',0,180,65,'℃']}],
    flash:['闪蒸罐','V',['入'],['气','液'],{P:['闪蒸绝压',.01,15,.55,'bar']}],
    distillation:['精馏塔','D',['入'],['顶','底'],{N:['理论塔板数',4,12,8,'块'],R:['回流比',.3,6,2.5,''],d:['馏出比',10,85,35,'%']}],
    absorption:['吸收塔','A',['气'],['净','富'],{N:['理论级数',2,12,6,'级'],r:['液气比',.1,5,1.35,''],m:['平衡斜率',.1,8,1.1,'']}],
    extraction:['萃取塔','X',['液'],['萃','余'],{N:['理论级数',2,12,6,'级'],r:['溶剂比',.1,5,.65,''],m:['分配系数',.1,8,1.8,'']}],
    mix:['混合器','M',['①','②'],['出'],{}],
    split:['分流器','S',['入'],['①','②'],{r:['出口 ① 比例',1,99,50,'%']}],
    sink:['产品罐','P',['入'],[],{}]
  };
  const make=(type,id,x,y,extra={})=>({type,id,x,y,p:{...Object.fromEntries(Object.entries(types[type][4]).map(([k,a])=>[k,Array.isArray(a[1])?a[2]:a[3]])),...extra}});
  const label=u=>types[u.type][1]+'-'+String(u.id).padStart(2,'0');
  function fields(type,method,g){
    if(Mixture.isNew(method))return Mixture.fields(type,g)||types[type][4];
    if(method==='sap'&&phys.specs[type])return phys.specs[type];
    if(method==='nrtl'&&type==='distillation')return {...types[type][4],pressure:['塔压',.5,1.5,1.013,'bar']};
    return types[type][4];
  }
  function adapt(u,method,g){
    for(const [k,a] of Object.entries(fields(u.type,method,g)))if(u.p[k]==null)u.p[k]=Array.isArray(a[1])?a[2]:a[3];
    return u;
  }
  function sample(kind='real'){
    if(kind==="octet"||Mixture.isNew(kind))return Mixture.sample(kind,make);
    if(kind==='sap')return {v:1,method:'sap',pair:[],nodes:[
      make('feed',1,36,40,{Q:1,ester:.1,base:0,T:22}),make('feed',2,36,264,{Q:1,ester:0,base:.1,T:22}),
      make('mix',3,248,150),make('heat',4,460,150,{T:22}),make('reactor',5,672,150,{V:5,fit:0}),make('sink',6,884,150)
    ],edges:[[1,0,3,0],[2,0,3,1],[3,0,4,0],[4,0,5,0],[5,0,6,0]]};
    if(kind==='nrtl')return {v:1,method:'nrtl',pair:['7732185','64175'],nodes:[
      make('feed',1,40,165,{z:32,T:30}),make('heat',2,260,165,{T:82}),make('flash',3,480,165,{P:1.013}),
      make('sink',4,730,36),make('distillation',5,730,290,{pressure:1.013,d:25})
    ],edges:[[1,0,2,0],[2,0,3,0],[3,0,4,0],[3,1,5,0]]};
    const pair=kind==='reaction'?[]:['142825','110543'];
    if(kind==='empty')return {v:1,pair,nodes:[],edges:[]};
    if(kind==='loop')return {v:1,pair,nodes:[
      make('feed',1,50,120),make('mix',2,260,120),make('heat',3,480,120),make('split',4,700,120),
      make('sink',5,920,45),make('heat',6,474,360,{T:30})],
      edges:[[1,0,2,0],[2,0,3,0],[3,0,4,0],[4,0,5,0],[4,1,6,0],[6,0,2,1]]};
    if(kind==='reaction')return {v:1,pair,nodes:[
      make('feed',1,40,175,{z:0}),make('reactor',2,250,175),make('heat',3,460,175,{T:85}),make('flash',4,670,175,{P:.95}),make('absorption',5,900,40),make('extraction',6,900,310)],
      edges:[[1,0,2,0],[2,0,3,0],[3,0,4,0],[4,0,5,0],[4,1,6,0]]};
    return {v:1,pair,nodes:[
      make('feed',1,40,165),make('heat',2,260,165),make('flash',3,480,165),make('sink',4,730,36),make('distillation',5,730,290)],
      edges:[[1,0,2,0],[2,0,3,0],[3,0,4,0],[3,1,5,0]]};
  }
  function validate(g){
    const fail=msg=>{throw Error(msg||'流程文件格式不正确');};
    if(!g||g.v!==1||!Array.isArray(g.nodes)||!Array.isArray(g.edges)||!Array.isArray(g.pair)||g.nodes.length>48||g.edges.length>96)fail();
    const method=g.method??'ideal';
    const opts=Mixture.options(g);
    if(!Mixture.isNew(method)){
      if(g.pair.length&&!(g.pair.length===2&&g.pair[0]!==g.pair[1]&&g.pair.every(id=>prop(id))))fail('物系无效，请选两种不同组分。');
      if(!['ideal','nrtl','sap'].includes(method)||method==='sap'&&g.pair.length||method==='nrtl'&&!phys.params(g.pair))fail('模型与物系不匹配，或缺少双向参数。');
    }
    const seen=new Map(),inputs=new Set(),outputs=new Set();
    const nodes=g.nodes.map(u=>{
      if(!u||typeof u.type!=='string'||!Object.hasOwn(types,u.type)||!Number.isInteger(u.id)||u.id<1||u.id>999999||seen.has(u.id)||![u.x,u.y].every(x=>Number.isFinite(x)&&Math.abs(x)<50000))fail();
      const clean={type:u.type,id:u.id,x:u.x,y:u.y,p:{}};
      for(const [k,a] of Object.entries(fields(u.type,method,g))){
        const v=u.p?.[k],choice=Array.isArray(a[1]);
        if(!Number.isFinite(v)||(choice?(!Number.isInteger(v)||v<0||v>=a[1].length):v<a[1]||v>a[2]||k==='N'&&!Number.isInteger(v)))fail('设备参数超出范围');
        clean.p[k]=v;
      }
      seen.set(u.id,clean);return clean;
    });
    const edges=g.edges.map(e=>{
      if(!Array.isArray(e)||e.length!==4||!e.every(Number.isInteger))fail();
      const [a,i,b,j]=e;
      if(!seen.has(a)||!seen.has(b)||a===b||!types[seen.get(a).type][3][i]||!types[seen.get(b).type][2][j])fail('不能自连，或端口无效。');
      const out=a+':'+i,into=b+':'+j;
      if(outputs.has(out)||inputs.has(into))fail('端口已连接。请先断开，或加入分流器和混合器。');
      outputs.add(out);inputs.add(into);
      return e.slice();
    });
    return {v:1,method,...opts,pair:g.pair.slice(),nodes,edges};
  }
  // Every stream carries total molar flow, B amount and added solvent as
  // separate conserved quantities. Product sinks and free ports are boundaries.
  function unit(u,ins,pair,method){
    if(method==='sap')return phys.aqueous(u,ins);
    const {type,p}=u,s=ins[0],F=s?.F||0,z=F?s.b/F:0,T=s?.T;
    const cp=x=>pair.length?(1-x)*prop(pair[0]).cp+x*prop(pair[1]).cp:150;
    const stream=(F,b,T,phase='L',sol=0)=>({F,b,T,phase,sol});
    const done=(out,title,info,other)=>({out,title,info,extra:0,converted:0,...other});
    if(type==='feed')return done([stream(p.F,p.F*p.z/100,p.T,p.phase?'G':'L')],n(p.F)+' kmol/h','进料 B 占 '+n(p.z)+'%，温度 '+p.T+' ℃。');
    if(type==='sink')return done([],n(F,3)+' kmol/h','收集 B '+n(s.b,4)+' kmol/h。',{sink:s});
    if(type==='split')return done([p.r/100,1-p.r/100].map(q=>stream(F*q,s.b*q,T,s.phase,s.sol*q)),n(p.r)+' / '+n(100-p.r),'两出口组成和温度与入口相同。');
    if(type==='mix'){
      const a=ins.filter(s=>s&&s.F>1e-14);
      if(!a.length)return done([stream(0,0,25)],'无流量','入口流量为零。');
      if(a.some(s=>s.phase!=='L'||s.sol>0))throw Error('混合器仅支持两股无外加溶剂的液体。');
      const total=a.reduce((f,s)=>f+s.F,0),b=a.reduce((f,s)=>f+s.b,0);
      const t=a.reduce((f,s)=>f+s.F*cp(s.b/s.F)*s.T,0)/(total*cp(b/total));
      return done([stream(total,b,t)],n(total)+' kmol/h','绝热混合，按定热容加权。出口 '+n(t)+' ℃。');
    }
    if(F<1e-14)return done(types[type][3].map(()=>stream(0,0,T||25)),'无流量','上游没有该相流量。');
    if(s.sol>0)throw Error('富溶剂为第三组分物流，只能接产品罐或分流器。');
    if(type==='absorption'?s.phase!=='G':s.phase!=='L')throw Error(type==='absorption'?'吸收塔需要气相入口。':'此单元需要液相入口，当前接入了气相。');
    if(type==='reactor'){
      if(pair.length)throw Error('该物系没有绑定反应动力学。可选择“皂化动力学”示例，或切到教学 A → B。');
      const r=LabModels.reactor({V:p.V,Q:F/.6,k:p.k}),X=p.mode?r.p:r.c,converted=(F-s.b)*X;
      return done([stream(F,s.b+converted,T)],'转化 '+pct(X),'假想 1∶1 反应，10 mol/L，等温。停留时间 '+n(r.tau)+' min。',{converted});
    }
    if(type==='heat'){
      const duty=F*cp(z)*(p.T-T)/3600;
      return done([stream(F,s.b,p.T)],n(duty)+' kW','设定出口温度，按恒定液相热容 '+n(cp(z))+' J/(mol·K) 估算显热。假设压力足以维持液相。',{duty});
    }
    if(type==='flash'){
      if(method==='nrtl'){
        const ps=sat(pair,T),r=phys.flash(pair,z,T,p.P,ps),v=F*r.v;
        return done([stream(v,v*r.y,T,'G'),stream(F-v,(F-v)*r.x,T)],'汽化 '+pct(r.v),
          'NRTL 等温闪蒸，泡点压力 '+n(r.bubble,4)+'、露点压力 '+n(r.dew,4)+' bar。'+(r.v===0?'全液相。':r.v===1?'全气相。':'液相 B '+pct(r.x)+'，气相 B '+pct(r.y)+'。'),{beta:r.v,vle:{...r,z,T,P:p.P,ps}});
      }
      const ps=sat(pair,T),r=phase(z,p.P,ps),gas=F*r.v;
      return done([stream(gas,gas*r.y,T,'G'),stream(F-gas,(F-gas)*r.x,T)],'汽化 '+pct(r.v),
      '等温闪蒸，外界补充或移除热量。'+n(T)+' ℃ 下饱和蒸气压 A / B 为 '+ps.map(x=>n(x,4)).join(' / ')+' bar。'+(r.v===0?'当前为全液相，可降低压力。':r.v===1?'当前为全气相，可升高压力。':''),{beta:r.v});
    }
    if(type==='distillation'){
      if(method==='nrtl'){
        const r=phys.column(pair,z,p,psat,prop),d=p.d/100;
        return done([stream(F*d,r.top*F*d,r.condense),stream(F*(1-d),r.base*F*(1-d),r.boil)],'塔顶 B '+pct(r.top),
          'NRTL 逐级泡点 · 塔顶 '+n(r.stages[0].T)+' ℃，再沸器 '+n(r.boil)+' ℃。'+(r.azeo.length?'共沸组成 B '+r.azeo.map(pct).join('、')+'。':'')+'两股液体按各自泡点外送。',{column:r});
      }
      const [pa,pb]=sat(pair,T),light=pb>=pa,d=p.d/100,alpha=light?pb/pa:pa/pb;
      const r=TowerModels.distillation({N:p.N,j:Math.ceil(p.N/2),z:light?z:1-z,a:alpha,R:p.R,d});
      const top=light?r.top:1-r.top,base=light?r.bottom:1-r.bottom;
      return done([stream(F*d,top*F*d,T),stream(F*(1-d),base*F*(1-d),T)],'塔顶 B '+pct(top),
        '轻组分 '+(light?'B':'A')+'，按进料温度估算固定相对挥发度 '+n(alpha,3)+'。中部饱和液体进料，出口调回进料温度。',{alpha});
    }
    const gas=type==='absorption';
    if(z>=1-1e-10)throw Error('缺少载体 A，请降低入口 B 含量。');
    const r=TowerModels[type]({N:p.N,r:p.r,m:p.m,z:z/(1-z)}),sol=(F-s.b)*p.r,amount=s.b*r.recovery;
    const rich=stream(sol+amount,amount,T,'L',sol),lean=stream(F-amount,s.b-amount,T,s.phase);
    return done(gas?[lean,rich]:[rich,lean],(gas?'吸收 ':'萃取 ')+pct(r.recovery),'加入新鲜溶剂 '+n(sol,4)+' kmol/h。采用指定的线性平衡参数，未接入实测分配数据。',{extra:sol});
  }

  function solve(g){
    const incoming=new Map(),used=new Set(),errors=new Map();
    for(const [a,i,b,j] of g.edges){incoming.set(b+':'+j,[a,i]);used.add(a+':'+i);}
    const ins=u=>types[u.type][2].map((_,j)=>incoming.get(u.id+':'+j));
    const plan=[],left=new Set(g.nodes),sorted=new Set(),tears=[];
    while(left.size){
      let u=[...left].find(x=>ins(x).every(e=>!e||sorted.has(e[0])));
      if(!u){
        u=[...left].find(x=>x.type==='mix'&&ins(x).some(e=>e&&sorted.has(e[0])));
        if(!u){for(const x of left)errors.set(x.id,'循环管线需要外部进料与混合器，请检查连接。');break;}
        tears.push(...ins(u).filter(e=>e&&!sorted.has(e[0])));
      }
      plan.push(u);sorted.add(u.id);left.delete(u);
    }
    let last=new Map(),results=new Map(),iterations=0,stable=!tears.length;
    for(let pass=0;pass<(tears.length?180:1);pass++){
      results=new Map();iterations++;
      for(const u of plan){
        const inputs=ins(u);
        if(inputs.some(e=>!e)){errors.set(u.id,'请接入所有入口。');continue;}
        if(inputs.some(([id])=>errors.has(id))){errors.set(u.id,'上游未就绪。');continue;}
        try{
          const ports=inputs.map(([id,i])=>(results.get(id)||last.get(id))?.out[i]);
          const r=Mixture.isNew(g.method)?Mixture.unit(u,ports,g):unit(u,ports,g.pair,g.method);
          if(r.out.some(s=>![s.F,s.T,s.b,s.sol].every(Number.isFinite)||s.F>1e8||s.F< -1e-8||s.b< -1e-8||s.b+s.sol>s.F+1e-7))throw Error('流量异常，请检查循环比例。');
          results.set(u.id,r);
        }catch(e){errors.set(u.id,e.message);}
      }
      if(!tears.length)break;
      stable=tears.every(([id,i])=>{
        const a=results.get(id)?.out[i],b=last.get(id)?.out[i];
        return a&&b&&['F','b','sol','T'].every(k=>Math.abs(a[k]-b[k])<1e-9)&&(!a.m||Math.abs(a.Q-b.Q)<1e-9&&a.m.every((x,i)=>Math.abs(x-b.m[i])<1e-10))&&(!a.vec||Math.abs(a.Q-b.Q)<1e-9&&a.vec.every((x,i)=>Math.abs(x-b.vec[i])<1e-10));
      });
      if(stable)break;
      last=results;
    }
    if(!stable){
      for(const u of plan)if(!errors.has(u.id))errors.set(u.id,'回流未收敛。请检查上游、分流比例与出口。');
      results.clear();
    }
    let input=0,output=0,added=0,bIn=0,bOut=0,converted=0,duty=0;
    const diff=[0,0,0,0];let qIn=0,qOut=0;
    const exit=s=>{output+=s.F;bOut+=s.b;if(s.m){qOut+=s.Q;s.m.forEach((x,i)=>diff[i]+=x);}};
    for(const u of plan){
      const r=results.get(u.id);if(!r)continue;
      if(u.type==='feed'){const s=r.out[0];input+=s.F;bIn+=s.b;if(s.m){qIn+=s.Q;s.m.forEach((x,i)=>diff[i]-=x);}}
      if(r.sink)exit(r.sink);
      added+=r.extra;converted+=r.converted;duty+=r.duty||0;
      r.out.forEach((s,i)=>{if(!used.has(u.id+':'+i))exit(s);});
    }
    const residual=Mixture.isNew(g.method)?Math.abs(input-output):Math.max(Math.abs(input+added-output),Math.abs(bIn+converted-bOut),Math.abs(qIn-qOut),...(g.method==='sap'?diff.map((x,i)=>Math.abs(x+(i<2?converted:-converted))):[]));
    return Mixture.audit(g,{results,errors,input,output,added,bOut,converted,duty,residual,iterations,qIn,qOut,ok:(input>0||qIn>0)&&errors.size===0&&residual<1e-6});
  }
  return {types,db,make,sample,psat,phase,sat,validate,solve,label,prop,n,pct,fields,adapt};
})();

globalThis.FlowEditor=function(demo=''){
  const {types,db,make,sample,validate,solve,label,prop,n,pct}=FlowModel;
  const W=148,H=116,key='atlas.flow.v1',slot='atlas.savedFlow.v1',clone=x=>JSON.parse(JSON.stringify(x));
  let g=validate(sample()),draft=false;
  try{const raw=localStorage.getItem(key);if(raw){g=validate(JSON.parse(raw));draft=true;}}catch{}
  const shared=globalThis.Modes?.flowLink(demo);
  const isDemo=!!shared||["sap","nrtl","multi","acid","octet"].includes(demo),sap=()=>g.method==="sap",special=()=>Mixture.isNew(g.method);
  if(isDemo){g=shared||validate(sample(demo));draft=false;}
  const undo=[],redo=[];
  let selected=g.nodes.find(u=>u.type==='flash')?.id||g.nodes[0]?.id||null,edge=-1,from=null,gesture=null,zoom=1,dx=0,dy=0,result,alive=true;
  const symbols={
    feed:'M2 12H21M15 6L21 12L15 18',reactor:'M5 6H19V18Q19 21 16 21H8Q5 21 5 18ZM12 2V16M8 14L16 17',heat:'M2 7H22L17 3M22 17H2L7 21',flash:'M8 5Q8 2 12 2T16 5V19Q16 22 12 22T8 19ZM3 11H8M16 6H21M16 17H21',distillation:'M8 4H16V21H8ZM8 9H16M8 14H16M8 18H16M2 11H8M16 5H21V1H12',absorption:'M7 4H17V20H7ZM12 7V16M10 13L12 16L14 13M2 16H7M17 8H22',extraction:'M7 4H17V20H7ZM12 7V8M12 11V12M12 15V16M2 8H7M17 16H22',mix:'M2 5H6L13 12L6 19H2M13 12H22',split:'M2 12H10L17 5H22M10 12L17 19H22',sink:'M4 7Q4 4 8 4H16Q20 4 20 7V17Q20 20 16 20H8Q4 20 4 17ZM4 12H20'
  };
  const svg=k=>`<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${symbols[k]}"/></svg>`;
  const water='7732185';

  $('.vl-work').innerHTML=`<section class="fs panel">
    <div class="pp-start"><button data-demo="multi">多组分 · 热量衡算</button><button data-demo="acid">酯类水解 · 动力学</button><button data-demo="nrtl">二元精馏</button><button data-demo="sap">皂化动力学</button><button id="pp-open">211 种物性 · 180 对 NRTL ↗</button></div>
    <div class="fs-bar"><h2>流程画布</h2><select aria-label="新建或载入示例" id="fs-example"><option value="">新建 / 示例</option><option value="multi">三组分分离</option><option value="octet">八组分烃类分离</option><option value="acid">酸催化水解</option><option value="sap">皂化动力学</option><option value="nrtl">乙醇与水 · NRTL</option><option value="empty">空白画布</option><option value="real">正己烷与正庚烷分离</option><option value="reaction">反应与两相回收</option><option value="loop">混合与循环回流</option></select>
      <button id="fs-undo">↶ 撤销</button><button id="fs-redo">↷ 重做</button><i></i>
      <button id="fs-load">读取存档</button><button id="fs-save">保存</button>
      <button id="fs-import">导入</button><input hidden id="fs-file" type="file" accept="application/json,.json"><button class="soft" id="fs-export">导出流程</button></div>
    <div class="fs-tray">${Object.entries(types).map(([k,a])=>`<button data-add="${k}" title="拖到画布或点击添加">${svg(k)}${a[0]}</button>`).join('')}</div>
    <div class="fs-layout">
      <div class="fs-canvas" tabindex="0" aria-label="自定义流程画布">
        <div class="fs-world"><svg class="fs-wires" width="1" height="1"></svg><div class="fs-items"></div></div>
        <div class="fs-tip"></div>
        <div class="fs-zoom"><button data-scale="-1" aria-label="缩小">−</button><span></span><button data-scale="1" aria-label="放大">＋</button><button data-scale="0">适应画布</button></div>
      </div>
      <aside class="fs-side"><div class="fs-pair"></div><div class="fs-config"></div></aside>
    </div>
    <div class="fs-connect"><b>快速接管</b><select id="fs-outgoing" aria-label="起点出口"></select><span>→</span><select id="fs-incoming" aria-label="终点入口"></select><button id="fs-join" class="soft">连接</button><select id="fs-pick" aria-label="按名称选择设备"></select></div>
    <div class="fs-status" aria-live="polite"></div>
  </section>
<div id="pp-results"></div><div id="mx-results"></div>
  <section class="panel fs-stream"><div class="vl-row" style="flex-wrap:wrap"><h3>物流与衡算</h3><button class="link" id="mx-csv">衡算 CSV ↓</button><button class="link" id="fs-csv">物流 CSV ↓</button></div><div id="fs-issues"></div><div class="pl-scroll"></div>
  <p>流量单位为 kmol/h。未连接的出口与产品罐均计入外送，溶剂按额外进料核算。回流请接入带新鲜进料的混合器，并留出外送支路。</p></section>
  ${ProcessPanel.library()}`;
  const area=$('.fs-canvas'),world=$('.fs-world'),items=$('.fs-items'),wires=$('.fs-wires'),tip=$('.fs-tip');
  const node=id=>g.nodes.find(u=>u.id===id);
  const names=()=>g.pair.length?g.pair.map(x=>prop(x).name):['假想 A','假想 B'];
  const setTip=str=>tip.textContent=str||(from?'点选目标设备左侧入口，按 Esc 取消':'拖入设备 · 右出左入 · 拖动空白平移');
  const fail=msg=>{setTip(msg);notify(msg);};
  function controls(){
    $('#fs-undo').disabled=!undo.length;$('#fs-redo').disabled=!redo.length;
    $('#fs-csv').disabled=!result.ok;
    $('#mx-csv').style.display=result.ok&&result.audit?'':'none';
  }
  function persist(){
    try{if(!isDemo)localStorage.setItem(key,JSON.stringify(g));}catch{setTip('本机存储不可用，请导出流程。');}
    controls();
  }
  function remember(old){
    if(JSON.stringify(old)===JSON.stringify(g))return;
    undo.push(old);if(undo.length>60)undo.shift();redo.length=0;persist();
  }
  function change(fn){
    const old=clone(g);
    try{fn();g=validate(g);}catch(e){g=old;from=null;fail(e.message);draw();return;}
    edge=-1;from=null;setTip();draw();remember(old);
  }
  function history(back){
    const stack=back?undo:redo;if(!stack.length)return;
    (back?redo:undo).push(g);g=stack.pop();from=null;selected=null;edge=-1;draw();fit();persist();setTip();
  }
  function coord(e){
    const b=area.getBoundingClientRect();return [(e.clientX-b.left-dx)/zoom,(e.clientY-b.top-dy)/zoom];
  }
  function transform(){
    world.style.transform=`translate(${dx}px,${dy}px) scale(${zoom})`;
    area.style.backgroundPosition=`${dx}px ${dy}px`;area.style.backgroundSize=`${22*zoom}px ${22*zoom}px`;
    $('.fs-zoom span').textContent=Math.round(zoom*100)+'%';
  }
  function fit(){
    const xs=g.nodes.map(u=>u.x),ys=g.nodes.map(u=>u.y);
    if(!xs.length){dx=dy=0;zoom=1;}else{
      const a=Math.min(...xs),b=Math.min(...ys),w=Math.max(...xs)-a+W,h=Math.max(...ys)-b+H;
      zoom=Math.max(.13,Math.min(1.22,(area.clientWidth-65)/w,(area.clientHeight-125)/h));
      dx=(area.clientWidth-w*zoom)/2-a*zoom;dy=(area.clientHeight-h*zoom)/2-b*zoom-4;
    }
    transform();
  }
  function scale(z,x=area.clientWidth/2,y=area.clientHeight/2){
    const ratio=Math.min(2,Math.max(.13,z))/zoom;dx=x-(x-dx)*ratio;dy=y-(y-dy)*ratio;zoom*=ratio;transform();
  }
  const offset=(u,out,i)=>types[u.type][out?3:2].length===1?H/2:i?H*.73:H*.33;
  const point=(u,out,i)=>[u.x+(out?W:0),u.y+offset(u,out,i)];
  function curve([x,y],[a,b]){
    if(a>x+28){const h=Math.max(24,(a-x)*.5);return `M${x} ${y}C${x+h} ${y} ${a-h} ${b} ${a} ${b}`;}
    const mid=Math.abs(y-b)>H?y+(b-y)*.68:Math.max(y,b)+H*.95;
    return `M${x} ${y}C${x+48} ${y} ${x+48} ${mid} ${x+16} ${mid}H${a-16}C${a-48} ${mid} ${a-48} ${b} ${a} ${b}`;
  }
  function paths(end){
    wires.innerHTML=g.edges.map(([a,i,b,j],k)=>{
      const d=curve(point(node(a),true,i),point(node(b),false,j)),s=result.results.get(a)?.out[i];
      const color=edge===k?'#fff':!s||s.F===0?'#8597b3':s.phase==='G'?'#ffbb63':'#47e3c2';
      return `<g data-wire="${k}"><path d="${d}" stroke="transparent" stroke-width="20" class="fs-hit"/><path d="${d}" stroke="${color}" stroke-width="${edge===k?5:3}" opacity=".6"/><path d="${d}" stroke="${color}" stroke-width="3.5" ${s?.F?'class="pl-run"':''}/></g>`;
    }).join('')+(from&&end?`<path stroke="#fff" stroke-dasharray="5 5" stroke-width="3" d="${curve(point(node(from[0]),true,from[1]),end)}"/>`:'');
  }


  function thumbnail(el,u){
    const canvas=$('canvas',el);if(!canvas)return;
    const t=u.type,p=u.p;
    let model={},args={};
    if(t==='reactor'){args={Q:8};model={c:.45,d:1.7};}
    else if(t==='heat'){args={h:1,c:1,H:95,C:30};model={hot:51,at:()=>[90,40]};}
    else if(t==='flash'){args={F:80};model={x:.25,y:.75,V:30,L:50};}
    else model.stages=Array(6).fill({});
    PlantLab.render(canvas,t==='reactor'&&p.mode?'pfr':t,args,model,{zoom:1,yaw:-.29,pitch:.23,cut:true},.8,true);
  }
  function nodes(){
    items.innerHTML=g.nodes.map(u=>{
      const [title,,inputs,outputs]=types[u.type],err=result.errors.get(u.id);
      const pin=(text,i,out)=>`<button class="fs-pin ${out?'out':'in'}" data-port="${i}" aria-label="${label(u)} ${out?'出口':'入口'} ${text}" style="top:${offset(u,out,i)}px">${text}</button>`;
      return `<div data-id="${u.id}" class="fs-node ${err?'invalid':''}" style="left:${u.x}px;top:${u.y}px">
        <div class="fs-title"><b>${title}</b><span>${label(u)}</span></div>
        ${['feed','sink','mix','split'].includes(u.type)?svg(u.type):'<canvas></canvas>'}
        <div class="fs-value">${err?'待处理':esc(result.results.get(u.id)?.title||'—')}</div>
        ${inputs.map((x,i)=>pin(x,i,false)).join('')}${outputs.map((x,i)=>pin(x,i,true)).join('')}</div>`;
    }).join('');
    for(const el of $$('.fs-node'))thumbnail(el,node(+el.dataset.id));
    mark();
  }
  function mark(){
    for(const el of $$('.fs-node')){
      const id=+el.dataset.id;el.classList.toggle('picked',selected===id);
      for(const b of $$('.out',el))b.classList.toggle('armed',from?.[0]===id&&from[1]===+b.dataset.port);
    }
    area.classList.toggle('fs-linking',!!from);
  }
  function pair(){
    if(special())Mixture.pair(g,change);else ProcessPanel.pair(g,change);
    for(const el of $$('[data-demo]'))el.setAttribute('aria-pressed',el.dataset.demo===g.method);
  }
  function stream(s){
    if(s?.vec)return n(s.F,4)+' kmol/h · '+n(s.T,3)+' ℃ · '+n(s.H,5)+' kW';
    if(s?.m)return n(s.Q,3)+' L/min · 乙醇 '+n(s.b/(.06*s.Q),5)+' mol/L · '+n(s.T)+' ℃';
    return s?n(s.F,3)+' kmol/h · B '+(s.F?pct(s.b/s.F):'—')+' · '+n(s.T)+' ℃':'无有效物流';
  }
  const route=([a,i,b,j])=>label(node(a))+' '+types[node(a).type][3][i]+' → '+label(node(b))+' '+types[node(b).type][2][j];
  function removeEdge(k){change(()=>g.edges.splice(k,1));}
  function inspect(){
    const root=$('.fs-config'),u=node(selected);
    $('#fs-pick').value=selected||'';
    if(edge>=0){
      const e=g.edges[edge];
      root.innerHTML=`<h3>选中管道</h3><p>${route(e)}</p><p>${stream(result.results.get(e[0])?.out[e[1]])}</p><button class="fs-remove">断开管道</button>`;
      $('.fs-remove').onclick=()=>removeEdge(edge);return;
    }
    if(!u){
      root.innerHTML='<h3>搭建流程</h3><p>拖动上方设备到画布，也可以点一下添加。先点右侧绿色出口，再点目标设备左侧蓝色入口。</p><p>点选设备修改参数，点选连线可断开。拖动空白平移，滚轮缩放。</p>';return;
    }
    const [title]=types[u.type],fields=FlowModel.fields(u.type,g.method,g),err=result.errors.get(u.id),r=result.results.get(u.id);
    root.innerHTML=`<div class="vl-row"><h3>${title} · ${label(u)}</h3><button class="fs-remove">移除</button></div>
    ${Object.entries(fields).filter(([k])=>k!==`q`||u.p.spec===2).map(([k,a])=>{
      const [name,range,max,d,unit]=a,val=u.p[k];
      return `<label>${name}${Array.isArray(range)?`<select data-param="${k}">${range.map((x,i)=>`<option value="${i}" ${i===val?'selected':''}>${x}</option>`).join('')}</select>`:
        `<span><input type="number" data-param="${k}" min="${range}" max="${max}" step="${k==='N'?1:'any'}" value="${val}"> ${unit}</span>`}</label>`;
    }).join('')}
    <p class="${err?'fs-warn':''}">${esc(err||r?.info||'')}</p>
    <div class="fs-ports">${g.edges.map((e,i)=>e[0]===u.id||e[2]===u.id?`<button data-pipe="${i}">${route(e)}<b>断开</b></button>`:'').join('')}</div>`;
    $('.fs-remove').onclick=removeSelected;
    for(const b of $$('[data-pipe]'))b.onclick=()=>removeEdge(+b.dataset.pipe);
    for(const field of $$('[data-param]')){
      field.onchange=()=>{
        const k=field.dataset.param,val=Number(field.value);
        if(field.value===''||!field.checkValidity()){field.value=u.p[k];fail('有效范围为 '+fields[k][1]+' 至 '+fields[k][2]);return;}
        if(val!==u.p[k])change(()=>u.p[k]=val);
      };
      field.onkeydown=e=>{if(e.key==='Enter')field.blur();};
    }
  }
  function table(){
    const rows=[];
    for(const u of g.nodes){
      const r=result.results.get(u.id);if(!r)continue;
      r.out.forEach((s,i)=>{
        const link=g.edges.find(e=>e[0]===u.id&&e[1]===i);
        if(s.vec){rows.push([label(u)+' '+types[u.type][3][i],link?label(node(link[2])):'外送',s.phase==='G'?'气':'液',s.F,...s.vec,s.T,s.H]);return;}
        if(s.m){rows.push([label(u)+' '+types[u.type][3][i],link?label(node(link[2])):'外送',s.Q,...s.m.map(x=>1000*x),s.T]);return;}
        rows.push([label(u)+' '+types[u.type][3][i],link?label(node(link[2])):'外送',s.phase==='G'?'气':'液',s.F,s.F-s.b-s.sol,s.b,s.sol,s.F?s.b/s.F:null,s.T]);
      });
    }
    return rows;
  }
  const headers=()=>special()?['来源','去向','相态','总流量 kmol/h',...Mixture.names(g),'温度 / ℃','焓流 kW']:sap()?['来源','去向','流量 L/min','乙酸乙酯 mol/h','NaOH mol/h','乙醇 mol/h','乙酸钠 mol/h','温度 / ℃']:['来源','去向','相态','总流量',...names(),'溶剂','B 摩尔分数','温度 / ℃'];
  function report(){
    const r=result;
    globalThis.Modes?.flow(g,r,open,()=>report(),change);
    ProcessPanel.update(g,r,selected);Mixture.update(g,r,selected);
    $('.fs-stream>p').textContent=special()?'各组分流量为 kmol/h，焓流以 25 ℃ 液体为基准。未连接出口和产品罐均计入外送。':sap()?'四种溶质流量单位为 mol/h。水按恒体积载体计，计入估算皂化热，忽略混合热。':'流量单位为 kmol/h。未连接的出口和产品罐均计入外送。回流请接入有新鲜进料的混合器。';
    const options=(out)=>g.nodes.flatMap(u=>types[u.type][out?3:2].map((title,i)=>{
      if(g.edges.some(e=>out?e[0]===u.id&&e[1]===i:e[2]===u.id&&e[3]===i))return '';
      return `<option value="${u.id},${i}">${label(u)} ${types[u.type][0]} · ${title}</option>`;
    })).join('');
    $('#fs-outgoing').innerHTML='<option value="">选择可用出口</option>'+options(true);
    $('#fs-incoming').innerHTML='<option value="">选择可用入口</option>'+options(false);
    $('#fs-pick').innerHTML='<option value="">按名称选设备</option>'+g.nodes.map(u=>`<option value="${u.id}">${label(u)} ${types[u.type][0]}</option>`).join('');
    $('#fs-pick').value=selected||'';
    $('.fs-status').innerHTML=`<b class="${r.ok?'fs-ok':'fs-bad'}">${r.ok?(r.audit?.known?'✓ 物料与能量闭合':r.audit?.known===false?'物料闭合 · 缺反应焓':'✓ 物料闭合'):r.errors.size?r.errors.size+' 台设备待处理':'请添加进料'}</b>
      ${r.ok&&sap()?`<span>进液 ${n(r.qIn)} L/min</span><span>出液 ${n(r.qOut)} L/min</span><span>乙醇 ${n(1000*r.bOut,4)} mol/h</span><span>负荷 ${n(r.duty,4)} kW</span>`:r.ok?`<span>进料 ${n(r.input,3)}</span><span>${special()?Mixture.names(g).length+` 组分`:`溶剂 `+n(r.added,3)}</span><span>外送 ${n(r.output,3)} kmol/h</span><span>${r.audit?.known===false?`已知负荷`:`净热负荷`} ${n(r.duty,4)} kW</span>${r.iterations>1?'<span>回流迭代 '+r.iterations+' 次</span>':''}`:'<span>请检查下方提示</span>'}<small>${g.nodes.length} 台设备 · ${g.edges.length} 条管道</small>`;
    $('#fs-issues').innerHTML=Array.from(r.errors,([id,msg])=>`<button data-err="${id}">${label(node(id))}　${esc(msg)}</button>`).join('');
    $$('[data-err]').forEach(b=>b.onclick=()=>{selected=+b.dataset.err;edge=-1;fit();refresh();area.scrollIntoView({block:'center'});});
    $('.fs-stream .pl-scroll').innerHTML=`<table><thead><tr>${headers().map(x=>'<th>'+x+'</th>').join('')}</tr></thead><tbody>${table().map(row=>'<tr>'+row.map((x,i)=>'<td>'+(x==null?'—':special()?typeof x===`number`?n(x,7):esc(x):i<2?x:sap()?n(x,5):i===2?x:i===7?pct(x):n(x,4))+'</td>').join('')+'</tr>').join('')}</tbody></table>`;
  }
  function draw(){
    result=solve(g);pair();nodes();paths();inspect();report();controls();
  }
  function refresh(){mark();paths();inspect();ProcessPanel.update(g,result,selected);Mixture.update(g,result,selected);}
  function removeSelected(){
    if(edge>=0)return removeEdge(edge);
    if(selected==null)return;
    change(()=>{g.edges=g.edges.filter(e=>e[0]!==selected&&e[2]!==selected);g.nodes=g.nodes.filter(u=>u.id!==selected);selected=null;});
  }
  function add(type,pos){
    if(g.nodes.length>=48)return fail('单张画布最多放置 48 台设备。');
    const id=Math.max(0,...g.nodes.map(u=>u.id))+1;
    let x=pos?pos[0]-W/2:(area.clientWidth/2-dx)/zoom-W/2,y=pos?pos[1]-H/2:(area.clientHeight/2-dy)/zoom-H/2;
    if(!pos){
      const choices=Array.from({length:225},(_,i)=>[i%15-7,Math.floor(i/15)-7]).sort((a,b)=>Math.hypot(...a)-Math.hypot(...b));
      const [i,j]=choices.find(([a,b])=>g.nodes.every(u=>Math.abs(u.x-x-a*210)>W+18||Math.abs(u.y-y-b*155)>H+8))||[0,0];x+=i*210;y+=j*155;
    }
    selected=id;change(()=>g.nodes.push(FlowModel.adapt(make(type,id,Math.round(x),Math.round(y),sap()&&type==='heat'?{T:22}:g.method==='acid'?{T:35,V:60}:{}),g.method,g)));
    if(!pos)fit();
  }
  function link(to,j){
    if(!from)return fail('先点绿色出口，再点蓝色入口。');
    const [a,i]=from;selected=to;
    change(()=>g.edges.push([a,i,to,j]));
  }
  function begin(e){
    if(e.button!==0||gesture||e.target.closest('.fs-zoom'))return;
    const addBtn=e.target.closest('[data-add]'),el=e.target.closest('.fs-node'),pin=e.target.closest('.fs-pin'),wire=e.target.closest('[data-wire]');
    const id=el?+el.dataset.id:null;
    if(addBtn){gesture={kind:'add',type:addBtn.dataset.add};}
    else if(pin){
      if(pin.classList.contains('in')){link(id,+pin.dataset.port);return;}
      from=[id,+pin.dataset.port];selected=id;edge=-1;refresh();setTip();gesture={kind:'wire'};
    }else if(wire){
      from=null;edge=+wire.dataset.wire;selected=null;refresh();setTip();return;
    }else if(el){
      selected=id;edge=-1;from=null;refresh();setTip();
      gesture={kind:'move',u:node(id),el,old:clone(g),x:node(id).x,y:node(id).y};
    }else{
      from=null;selected=null;edge=-1;refresh();setTip();gesture={kind:'pan',x:dx,y:dy};
    }
    e.preventDefault();
    Object.assign(gesture,{pointer:e.pointerId,start:[e.clientX,e.clientY]});
  }
  function move(e){
    const h=gesture;if(!h||h.pointer!==e.pointerId)return;
    const x=e.clientX-h.start[0],y=e.clientY-h.start[1];
    if(!h.moved&&Math.hypot(x,y)<4)return;
    h.moved=true;
    if(h.kind==='pan'){dx=h.x+x;dy=h.y+y;transform();}
    if(h.kind==='move'){
      h.u.x=Math.round(h.x+x/zoom);h.u.y=Math.round(h.y+y/zoom);
      h.el.style.left=h.u.x+'px';h.el.style.top=h.u.y+'px';paths();
    }
    if(h.kind==='wire')paths(coord(e));
    if(h.kind==='add'){
      if(!h.ghost){h.ghost=document.createElement('div');h.ghost.className='fs-ghost';h.ghost.textContent=types[h.type][0];document.body.append(h.ghost);}
      h.ghost.style.left=e.clientX+'px';h.ghost.style.top=e.clientY+'px';
    }
  }
  function finish(e){
    const h=gesture;if(!h||h.pointer!==e.pointerId)return;
    gesture=null;h.ghost?.remove();
    const el=document.elementFromPoint(e.clientX,e.clientY);
    if(e.type==='pointercancel'){if(h.old)g=h.old;from=null;draw();setTip();return;}
    if(h.kind==='add'){
      if(!h.moved)add(h.type);
      else if(area.contains(el))add(h.type,coord(e));
    }
    if(h.kind==='move'&&h.moved)remember(h.old);
    if(h.kind==='wire'){
      const b=el?.closest('.fs-pin.in');
      if(b)link(+b.closest('.fs-node').dataset.id,+b.dataset.port);
      else paths();
    }
  }
  area.onpointerdown=begin;$('.fs-tray').onpointerdown=begin;
  $('.fs-tray').onclick=e=>{if(!e.detail&&e.target.closest('[data-add]'))add(e.target.closest('[data-add]').dataset.add);};
  items.onclick=e=>{
    if(e.detail||!e.target.matches('.fs-pin'))return;
    const id=+e.target.closest('.fs-node').dataset.id,i=+e.target.dataset.port;
    if(e.target.classList.contains('in'))link(id,i);else{from=[id,i];mark();setTip();}
  };
  area.onwheel=e=>{e.preventDefault();const b=area.getBoundingClientRect();scale(zoom*(e.deltaY>0?.9:1.1),e.clientX-b.left,e.clientY-b.top);};
  $$('[data-scale]').forEach(b=>b.onclick=()=>{const dir=+b.dataset.scale;dir?scale(zoom*(dir>0?1.2:1/1.2)):fit();});
  function keyboard(e){
    if(e.target.closest('input,select,textarea')||gesture)return;
    if(e.key==='Escape'){from=null;refresh();setTip();}
    if(e.key==='Delete')removeSelected();
    if((e.ctrlKey||e.metaKey)&&['z','y'].includes(e.key.toLowerCase())){e.preventDefault();history(e.key.toLowerCase()==='z'&&!e.shiftKey);}
  }
  $('#fs-pick').onchange=e=>{selected=+e.target.value||null;edge=-1;from=null;setTip();refresh();};
  $('#fs-join').onclick=()=>{
    const a=$('#fs-outgoing').value,b=$('#fs-incoming').value;
    if(!a||!b)return fail('请先选择一个出口和一个入口。');
    from=a.split(',').map(Number);link(...b.split(',').map(Number));
  };
  ProcessPanel.bind(db,ids=>{
    if(sap()||special()){fail('请先载入二元流程，再应用这对物质。');return;}
    change(()=>{g.method='nrtl';g.pair=ids;g.nodes.forEach(u=>FlowModel.adapt(u,g.method));});
    $('.fs').scrollIntoView({block:'start'});
  });
  for(const b of $$('[data-demo]'))b.onclick=()=>open(sample(b.dataset.demo));
  const handlers={pointermove:move,pointerup:finish,pointercancel:finish,keydown:keyboard};
  function open(data){
    if(!alive)return;
    try{
      const clean=validate(data);selected=clean.nodes.find(u=>u.type===(['sap','acid'].includes(clean.method)?'reactor':'flash'))?.id||clean.nodes[0]?.id||null;
      change(()=>g=clean);fit();
    }catch(e){fail(e.message);}
  }
  $('#fs-example').onchange=e=>{if(e.target.value)open(sample(e.target.value));e.target.value='';};
  $('#fs-undo').onclick=()=>history(true);$('#fs-redo').onclick=()=>history(false);
  AtlasShare.slots(()=>g,open,validate);
  $('#fs-save').onclick=()=>{try{localStorage.setItem(slot,JSON.stringify(g));notify('已存到当前浏览器，可用“读取存档”恢复');}catch{fail('无法保存，请导出流程文件。');}};
  $('#fs-load').onclick=()=>{try{const s=localStorage.getItem(slot);if(s)open(JSON.parse(s));else fail('这个浏览器还没有存档。');}catch{fail('存档读取失败');}};
  function download(filename,content,type){
    const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([content],{type}));a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);
  }
  $('#fs-export').onclick=()=>download('flowsheet-design.json',JSON.stringify(g,null,2),'application/json');
  $('#mx-csv').onclick=()=>{
    const a=result.audit;
    const rows=[
      ['组分','进料 kmol/h','净生成 kmol/h','外送 kmol/h','残差 kmol/h','进料 kg/h','外送 kg/h'],
      ...a.labels.map((v,i)=>[v,a.input[i],a.made[i],a.output[i],a.res[i],a.input[i]*a.mw[i],a.output[i]*a.mw[i]]),
      [],['设备','最大组分残差 kmol/h','进料焓流 kW','外送焓流 kW','供热 kW','反应焓流 kW','残差 kW'],
      ...a.units.map(u=>[u.tag,u.f,u.h0,u.h1,u.q,u.heat,u.de]),
      ['总计',a.material,a.hin,a.hout,a.known?a.net:null,a.known?a.reaction:null,a.energy],
      [],['热负荷明细','kW'],...a.loads
    ];
    download('flowsheet-balance.csv','\ufeff'+rows.map(row=>row.map(v=>'"'+String(v??'未知').replaceAll('"','""')+'"').join(',')).join('\r\n'),'text/csv;charset=utf-8');
  };
  $('#fs-import').onclick=()=>$('#fs-file').click();
  $('#fs-file').onchange=async e=>{
    const file=e.target.files[0];e.target.value='';if(!file)return;
    try{if(file.size>150000)throw Error();open(JSON.parse(await file.text()));}catch{if(alive)fail('请选择有效的流程 JSON 文件。');}
  };
  $('#fs-csv').onclick=()=>download('flowsheet-streams.csv','\ufeff'+[headers(),...table().map(row=>row.map((x,i)=>!sap()&&!special()&&i===7&&x!=null?pct(x):typeof x==='number'?n(x,9):x))].map(r=>r.map(v=>'"'+String(v??'').replaceAll('"','""')+'"').join(',')).join('\r\n'),'text/csv;charset=utf-8');
  if(isDemo&&!shared)selected=g.method==='sap'?5:3;draw();fit();setTip(isDemo?'独立示例 · 请手动保存或导出':draft?'已恢复本机草稿 · 右出左入':'');
  let previousWidth=area.clientWidth,fitFrame=0;
  const resize=new ResizeObserver(()=>{
    cancelAnimationFrame(fitFrame);
    fitFrame=requestAnimationFrame(()=>{
      if(!alive||!area.isConnected||area.clientWidth<=65||area.clientHeight<=125)return;
      if(previousWidth===area.clientWidth)return;
      previousWidth=area.clientWidth;
      fit();
    });
  });
  resize.observe(area);
  for(const [name,fn] of Object.entries(handlers))window.addEventListener(name,fn);
  return ()=>{alive=false;cancelAnimationFrame(fitFrame);resize.disconnect();gesture?.ghost?.remove();for(const [name,fn] of Object.entries(handlers))window.removeEventListener(name,fn);};
};

