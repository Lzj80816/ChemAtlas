'use strict';
// Mole flow in kmol/h, T in °C, pressure in bar, H and Q in kW.
// Heat reference: separated liquid components at 25 °C.
globalThis.Mixture=(()=>{
  const sum=a=>a.reduce((s,v)=>s+v,0);
  const scale=(a,k)=>a.map(v=>v*k);
  const plus=(a,b)=>a.map((v,i)=>v+b[i]);
  const dot=(a,b)=>sum(a.map((v,i)=>v*b[i]));
  const norm=a=>scale(a,1/sum(a));
  const err=(a,b)=>Math.max(...a.map((v,i)=>Math.abs(v-b[i])));
  const fail=s=>{throw Error(s)};
  const name=id=>FlowModel.prop(id).name;
  const show=(x,p=3)=>Math.abs(x)<1e-12?'0':Math.abs(x)<10**-p?x.toExponential(2):FlowModel.n(x,p);
  const isNew=m=>m==='multi'||m==='acid';
  const eligible=d=>!!(d?.vap&&d.tc>d.vap[0]&&d.vap[1]>0&&d.cp>0&&d.mw>0&&!d.review);
  // Padhi et al., Indian J Chem A 43A (2004), table 5, no surfactant, [HCl]=0.45 M.
  const acid=[
    ['乙酸甲酯','乙酸','甲醇',.251,[6.63,8.32,13.25,15.33],[74.079,18.015,60.052,32.042]],
    ['乙酸乙酯','乙酸','乙醇',.204,[6.30,7.66,12.21,16.61],[88.106,18.015,60.052,46.069]],
    ['丙酸乙酯','丙酸','乙醇',.175,[3.82,5.22,7.67,13.81],[102.133,18.015,74.079,46.069]]
  ];
  function acidK(index,T){
    if(!Number.isFinite(T)||T<25-1e-9||T>40+1e-9)fail('酸水解仅有 25–40 ℃ 的实测数据，请调整温度。');
    const rates=acid[index][4],i=Math.max(0,Math.min(2,Math.floor((T-25)/5))),t=298.15+5*i;
    const f=(1/(T+273.15)-1/t)/(1/(t+5)-1/t);
    return rates[i]*1e-5*(rates[i+1]/rates[i])**f;
  }
  function options(g){
    if(!isNew(g.method))return {};
    const model=g.model??0;
    if(!Number.isInteger(model)||model<0||model>(g.method==='acid'?2:1))fail('模型编号无效。');
    if(g.method==='acid'){
      if(g.pair.length)fail('酸水解采用固定物系。');
      if(g.dh!=null&&(!Number.isFinite(g.dh)||Math.abs(g.dh)>500))fail('请核对反应焓（kJ/mol）。');
      return {model,dh:g.dh??null};
    }
    if(g.pair.length<3||g.pair.length>8||new Set(g.pair).size!==g.pair.length||!g.pair.every(id=>eligible(FlowModel.prop(id))))fail('应选择 3–8 种不同且有汽化热数据的物质。');
    return {model};
  }
  function fields(type,g){
    if(g.method==='acid'){
      return {
        feed:{Q:['溶液流量',.01,100,1,'L/min'],T:['温度',10,60,25,'℃']},
        heat:{T:['目标温度',10,60,35,'℃']},
        reactor:{mode:['反应器',['全混釜','平推流管'],0],V:['有效体积',.1,2000,60,'L']}
      }[type];
    }
    if(g.method!=='multi')return;
    return {
      feed:{F:['进料流量',.001,5000,10,'kmol/h'],T:['液体温度',0,180,25,'℃'],
        ...Object.fromEntries(g.pair.map((id,i)=>['z'+i,[name(id),0,100,1,'份']]))},
      heat:{T:['液体出口',0,180,78,'℃']},
      flash:{P:['闪蒸绝压',.1,3,1.013,'bar'],spec:['热条件',['等温','绝热','指定热负荷'],0],q:['指定热负荷',-10000,10000,10,'kW']},
      distillation:{N:['理论板数',3,20,6,'块'],R:['回流比',.2,8,2,''],d:['馏出比',5,90,35,'%'],pressure:['塔压',.1,3,1.013,'bar']}
    }[type];
  }
  function sample(kind,make){
    if(kind==='octet'){
      const g=sample('multi',make);
      g.model=0;g.pair=['110543','142825','71432','96377','108087','110827','590352','562492'];
      g.pair.forEach((_,i)=>g.nodes[0].p['z'+i]=1);
      g.nodes[1].p.T=81;
      return g;
    }
    const h=kind==='acid';
    const g={v:1,method:kind,pair:h?[]:['67561','64175','7732185'],model:h?0:1};
    g.nodes=h?[make('feed',1,30,140,{Q:1,T:25}),make('heat',2,260,140,{T:35}),make('reactor',3,490,140,{V:60,mode:0}),make('sink',4,720,140)]:
      [make('feed',1,40,165,{z0:25,z1:25,z2:50,T:25}),make('heat',2,260,165,{T:78}),make('flash',3,480,165,{P:1.013,spec:0,q:10}),
       make('sink',4,730,36),make('distillation',5,730,290,{pressure:1.013,N:6,d:30,R:2})];
    g.edges=[[1,0,2,0],[2,0,3,0],[3,0,4,0]];if(!h)g.edges.push([3,1,5,0]);
    return g;
  }
  // NISTIR 5078 table 1, h_fg in kJ/kg, 0.01 °C and 20 °C increments.
  const hvWater=[2500.9,2453.5,2406,2357.7,2308,2256.4,2202.1,2144.3,2082,2014.2,1939.7];
  function latent(d,T){
    if(!eligible(d)||T+273.15>=(d.id==='7732185'?647.096:d.tc))fail(d.name+'缺少可用汽化焓数据或温度达到临界点。');
    if(d.id==='7732185'){
      if(T<0)fail('液态水汽化热模型适用于 0 °C 以上。');
      if(T>200)return d.mw*hvWater[10]*((647.096-T-273.15)/(647.096-473.15))**.38;
      const i=Math.min(9,Math.floor(T/20)),lo=i*20||.01;
      return d.mw*(hvWater[i]+(hvWater[i+1]-hvWater[i])*Math.max(0,T-lo)/(20*(i+1)-lo));
    }
    return d.vap[1]*((d.tc-T-273.15)/(d.tc-d.vap[0]))**.38;
  }
  function enthalpy(ds,v,T,gas=false){
    return sum(v.map((f,i)=>!f?0:f*(ds[i].cp*(T-25)+(gas?latent(ds[i],T):0))))/3600;
  }
  function activity(ids,x,T){
    const k=T+273.15;
    const tau=[],G=[];
    ids.forEach((a,i)=>{
      tau[i]=[];G[i]=[];
      ids.forEach((b,j)=>{
        const p=i===j?[0,0]:ProcessPhysics.params([a,b]);
        if(!p)fail(name(a)+'与'+name(b)+'缺少 NRTL 参数，请换组分或手动选择理想溶液。');
        tau[i][j]=p[0]/k;G[i][j]=Math.exp(-p[1]*tau[i][j]);
      });
    });
    const den=x.map((_,i)=>sum(x.map((v,j)=>v*G[j][i])));
    const avg=x.map((_,i)=>sum(x.map((v,j)=>v*G[j][i]*tau[j][i]))/den[i]);
    return x.map((_,i)=>Math.exp(avg[i]+sum(x.map((v,j)=>v*G[i][j]*(tau[i][j]-avg[j])/den[j]))));
  }
  // Only a single, miscible liquid phase is supported in the multicomponent NRTL path.
  function check(g,P){
    if(!g.model)return;
    if(P<.5||P>1.5)fail('NRTL 仅允许 0.5–1.5 bar。');
    activity(g.pair,g.pair.map(()=>1/g.pair.length),60);
    if(!g.pair.every(x=>['67561','64175','7732185','67641'].includes(x)))fail('多组分 NRTL 暂限甲醇、乙醇、水、丙酮组成的单液相体系，其他体系可能需要液液平衡。');
  }
  function rr(z,K){
    const fun=b=>sum(z.map((zi,i)=>zi*(K[i]-1)/(1+b*(K[i]-1))));
    if(fun(0)<=0)return 0;
    if(fun(1)>=0)return 1;
    let l=0,h=1;
    for(let i=0;i<56;i++){const mid=(l+h)/2;if(fun(mid)>0)l=mid;else h=mid;}
    return (h+l)/2;
  }
  function flash(g,z,T,P){
    const ids=g.pair,ps=ids.map(id=>FlowModel.psat(id,T)/P);
    let x=z.slice();
    for(let j=0;j<100;j++){
      const K=g.model?activity(ids,x,T).map((v,i)=>ps[i]*v):ps;
      if(!K.every(k=>Number.isFinite(k)&&k>0))fail('相平衡常数无效。');
      const v=rr(z,K),next=norm(z.map((a,i)=>a/(1+v*(K[i]-1))));
      if(!g.model||err(next,x)<1e-10){
        if(z.every((a,i)=>!a||Math.abs(K[i]-1)<1e-9))fail('处于饱和或共沸点，请改变压力或温度。');
        const y=norm(next.map((a,i)=>a*K[i]));
        if(err(plus(scale(next,1-v),scale(y,v)),z)>1e-8)fail('气液分配未闭合。');
        return {x:next,y,v,T,P,K};
      }
      x=x.map((a,i)=>.25*a+.75*next[i]);
    }
    fail('多组分闪蒸未收敛，请检查物系与工况。');
  }
  function bounds(ds){
    const l=Math.max(...ds.map(d=>Math.min(...d.rows.map(r=>r[0]))))-273.15;
    const h=Math.min(...ds.map(d=>Math.min(d.tc-.001,Math.max(...d.rows.map(r=>r[1])))))-273.15;
    if(l>=h)fail('组分没有共同的蒸气压温区。');
    return [l,h];
  }
  function root(fn,l,h,tol=1e-8){
    const lo=fn(l),hi=fn(h);
    if(Math.abs(lo)<tol)return l;
    if(Math.abs(hi)<tol)return h;
    if(!(lo<0&&hi>0))fail('给定工况在共同温区内无解，请调整温度、压力或热负荷。');
    for(let j=0;j<56;j++){
      const t=(l+h)/2,v=fn(t);
      if(Math.abs(v)<tol)return t;
      if(v>0)h=t;else l=t;
    }
    fail('遇到物性分段不连续或迭代未收敛。');
  }
  function flashUnit(g,s,p,ds){
    check(g,p.P);
    const z=norm(s.vec),target=p.spec===2?p.q:0;
    function at(T){
      const eq=flash(g,z,T,p.P);
      const vap=scale(eq.y,eq.v*s.F),liq=scale(eq.x,(1-eq.v)*s.F);
      const duty=enthalpy(ds,vap,T,true)+enthalpy(ds,liq,T)-s.H;
      return {...eq,vap,liq,duty};
    }
    if(!p.spec)return at(s.T);
    const [l,h]=bounds(ds);
    const T=root(t=>at(t).duty-target,l,h);
    return {...at(T),duty:target};
  }

  // Constant molar overflow with saturated liquid feed. A total condenser
  // returns reflux of composition y[0]. Stage N is the equilibrium reboiler.
  function column(g,z,p,ds){
    const {N,R,pressure:P}=p,D=p.d/100,B=1-D,L=D*R,V=L+D,j=Math.floor(N/2);
    check(g,P);
    const [low,high]=bounds(ds);
    function bubble(x,guess){
      let T=guess,K;
      for(let t=0;t<16;t++){
        const act=g.model?activity(g.pair,x,T):x.map(()=>1);
        K=ds.map((d,i)=>FlowModel.psat(d.id,T)*act[i]/P);
        const b=dot(x,K);
        if(Math.abs(b-1)<2e-10)return {K,T};
        T=Math.max(low,Math.min(high,T-Math.log(b)*(T+273.15)/12));
      }
      const eq=t=>ds.map((d,i)=>FlowModel.psat(d.id,t)/P*(g.model?activity(g.pair,x,t)[i]:1));
      T=root(t=>dot(x,eq(t))-1,low,high,1e-10);
      return {K:eq(T),T};
    }
    const feed=bubble(z,Math.max(low,Math.min(high,80)));
    let X=Array.from({length:N+1},()=>z.slice()),T=X.map(()=>feed.T);
    for(let step=0;step<180;step++){
      const K=X.map((x,i)=>{const b=bubble(x,T[i]);T[i]=b.T;return b.K;});
      const Y=X.map((x,i)=>x.map((a,k)=>a*K[i][k]));
      const next=X.map(()=>[]);
      for(let k=0;k<z.length;k++){
        const c=[],rhs=[];
        for(let i=0;i<=N;i++){
          const a=i===0?0:-(L+(i>j?1:0));
          const diag=(i===N?B:L+(i>=j?1:0))+(i===0?D:V)*K[i][k];
          const pivot=diag-(i?a*c[i-1]:0);
          c[i]=i===N?0:-V*K[i+1][k]/pivot;
          rhs[i]=((i===j?z[k]:0)-(i?a*rhs[i-1]:0))/pivot;
        }
        for(let i=N;i>=0;i--)next[i][k]=rhs[i]-(i<N?c[i]*next[i+1][k]:0);
      }
      const diff=Math.max(...next.map((x,i)=>err(x,X[i])));
      if(diff<2e-10&&err(plus(scale(Y[0],D),scale(X[N],B)),z)<2e-10){
        const top=Y[0],base=X[N],cond=bubble(top,T[0]);
        return {top,base,Ttop:cond.T,Tbase:T[N],feed:feed.T,V,D,j,steps:step+1,
          stages:X.map((x,i)=>({x,y:Y[i],T:T[i]}))};
      }
      if(!next.every(x=>x.every(a=>a>=0&&Number.isFinite(a))&&sum(x)>0))break;
      X=next.map((x,i)=>plus(scale(norm(x),.68),scale(X[i],.32)));
    }
    fail('逐板物料衡算未收敛，请调整回流比、塔压或馏出比。');
  }
  function unit(u,ins,g){
    const {type,p}=u,s=ins[0],hyd=g.method==='acid',ds=g.pair.map(FlowModel.prop);
    const out=(vec,T,phase='L',Q=0)=>{
      if(!hyd&&ds.some((d,i)=>vec[i]>0&&T+273.15>=d.tc))fail('工况达到组分临界温度，无法按液体或低压蒸气估算。');
      const H=hyd?Q*4.18*(T-25)/60:enthalpy(ds,vec,T,phase==='G');
      if(!Number.isFinite(H)||!vec.every(x=>Number.isFinite(x)&&x>=0))fail('出现无效物流。');
      return {F:sum(vec),vec,T,phase,H,Q,b:vec[1],sol:0};
    };
    const done=(out,title,info,more)=>({out,title,info,converted:0,extra:0,duty:0,...more});
    if(type==='feed'){
      if(hyd){
        const C=acid[g.model][3];
        return done([out(scale([C,55.5,0,0,.45],.06*p.Q),p.T,'L',p.Q)],p.Q+' L/min','采用文献初始浓度，水按 55.5 mol/L 近似。');
      }
      const a=ds.map((_,i)=>p['z'+i]);
      if(!sum(a))fail('摩尔份数不能全部为零。');
      return done([out(scale(norm(a),p.F),p.T)],p.F+' kmol/h','摩尔份数自动归一化为 '+norm(a).map(FlowModel.pct).join(' / ')+'。');
    }
    if(type==='mix'){
      const a=ins.filter(v=>v?.F>0);
      if(!a.length||a.some(v=>v.phase!=='L'))fail('混合器需有液体进料。');
      const vec=a.map(v=>v.vec).reduce(plus),Q=sum(a.map(v=>v.Q));
      const T=25+sum(a.map(v=>v.H))/(hyd?Q*4.18/60:dot(vec,ds.map(d=>d.cp))/3600);
      return done([out(vec,T,'L',Q)],show(T)+' ℃','按绝热混合求出口温度。');
    }
    if(type==='sink')return done([],show(s.F)+' kmol/h','流股焓流 '+show(s.H)+' kW。',{sink:s});
    if(type==='split')return done([p.r/100,1-p.r/100].map(f=>out(scale(s.vec,f),s.T,s.phase,f*s.Q)),p.r+' / '+(100-p.r),'等组成分流。');
    if(!hyd&&s.F<1e-12&&['heat','flash','distillation'].includes(type)){
      const zero=()=>out(s.vec.map(()=>0),s.T);
      return done(type==='heat'?[zero()]:[zero(),zero()],'无流量','该支路无进料，未执行分离。');
    }
    if(s.F<1e-12)fail('没有可处理的流量。');
    if(type==='heat'){
      const t=out(s.vec,p.T,'L',s.Q),duty=t.H-s.H;
      return done([t],show(duty)+' kW',s.phase==='G'?'假设完全冷凝，计入潜热，出口为指定温度的液体。':'按定比热计算显热，假设压力足以维持液相。',{duty});
    }
    if(hyd&&type==='reactor'){
      const k=acidK(g.model,s.T),tau=60*p.V/s.Q,x=p.mode?-Math.expm1(-k*tau):k*tau/(1+k*tau),extent=x*s.vec[0];
      const vec=plus(s.vec,scale([-1,-1,1,1,0],extent));
      const rxn=g.dh==null?null:extent*g.dh/3.6;
      return done([out(vec,s.T,'L',s.Q)],'转化 '+FlowModel.pct(x),'拟一级水解，停留 '+show(tau/60)+' min。'+(rxn==null?'未给定反应焓。':'等温热负荷 '+show(rxn,5)+' kW。'),
        {extent,rxn,duty:rxn??0,hyd:{tau,k,x,T:s.T,mode:p.mode}});
    }
    if(hyd||s.phase!=='L')fail('该单元不支持当前物系或相态。气相可接换热器完全冷凝。');
    if(type==='flash'){
      const f=flashUnit(g,s,p,ds);
      return done([out(f.vap,f.T,'G'),out(f.liq,f.T)],'汽化 '+FlowModel.pct(f.v),
        show(f.T)+' ℃ · '+show(f.duty)+' kW。'+['等温闪蒸','绝热闪蒸','指定热负荷闪蒸'][p.spec],{flash:f,duty:f.duty});
    }
    if(type==='distillation'){
      const c=column(g,norm(s.vec),p,ds);
      const d=out(scale(c.top,s.F*c.D),c.Ttop),b=out(scale(c.base,s.F*(1-c.D)),c.Tbase);
      const duty=d.H+b.H-s.H,pre=enthalpy(ds,s.vec,c.feed)-s.H;
      const vap=scale(c.top,s.F*c.V);
      const cool=enthalpy(ds,vap,c.Ttop)-enthalpy(ds,vap,c.stages[0].T,true);
      return done([d,b],show(c.Ttop,2)+' / '+show(c.Tbase,2)+' ℃','全凝器、饱和液体进料、平衡再沸器，'+c.steps+' 次逐板迭代。',{tower:c,duty,parts:[['进料调温',pre],['全凝器',cool],['再沸器',duty-pre-cool]]});
    }
    fail('此多组分模型支持混合、换热、闪蒸、精馏、分流和收集。反应请切到动力学示例。');
  }


  function names(g){
    if(g.method==='acid'){
      const [a,b,c]=acid[g.model];return [a,'水',b,c,'HCl'];
    }
    return g.method==='sap'?['乙酸乙酯','NaOH','乙醇','乙酸钠']:g.pair.map(name);
  }
  // Audit boundary streams independently of pipe order. A collected stream and
  // an unconnected outlet each leave the control volume exactly once.
  function audit(g,r){
    const sap=g.method==='sap',hyd=g.method==='acid',multi=g.method==='multi';
    if(r.errors.size||!r.results.size||(!g.pair.length&&!sap&&!hyd))return r;
    const ds=g.pair.map(FlowModel.prop);
    if(!sap&&!hyd&&!multi&&(g.nodes.some(u=>['absorption','extraction'].includes(u.type))||!ds.every(eligible)))return r;
    if(!sap&&!hyd&&!multi&&[...r.results.values()].some(v=>v.out.some(s=>ds.some(d=>d.tc<=s.T+273.15))))return r;
    const labels=names(g),mw=sap?[88.106,39.997,46.069,82.034]:hyd?acid[g.model][5].concat(36.458):ds.map(d=>d.mw);
    const zero=()=>labels.map(()=>0),flow=s=>s.vec||s.m||[s.F-s.b,s.b];
    const H=s=>sap?s.Q*4.18*(s.T-25)/60:s.H??enthalpy(ds,flow(s),s.T,s.phase==='G');
    const rx=sap?[-1,-1,1,1]:hyd?[-1,-1,1,1,0]:zero();
    const outputs=new Set(g.edges.map(e=>e[0]+':'+e[1]));
    const getIns=id=>g.edges.filter(e=>e[2]===id).map(([a,i])=>r.results.get(a).out[i]);
    let input=zero(),output=zero(),extent=0,hin=0,hout=0,reaction=0,known=true,units=[],loads=[],maxFlow=0,maxHeat=0;
    const leave=s=>{output=plus(output,flow(s));hout+=H(s);};
    for(const u of g.nodes){
      const v=r.results.get(u.id);
      if(!v)continue;
      if(u.type==='feed'){input=plus(input,flow(v.out[0]));hin+=H(v.out[0]);}
      if(v.sink)leave(v.sink);
      v.out.forEach((s,i)=>{if(!outputs.has(u.id+':'+i))leave(s);});
      if(u.type==='feed'||u.type==='sink')continue;
      const ins=getIns(u.id),before=ins.map(flow).reduce(plus,zero()),after=v.out.map(flow).reduce(plus,zero());
      const e=v.extent||v.converted||0,heat=sap?-53.8*e/3.6:v.rxn??0;
      const missing=v.rxn===null;
      if(missing)known=false;
      extent+=e;reaction+=heat;
      const h0=sum(ins.map(H)),h1=sum(v.out.map(H));
      let q=v.duty??0;
      if(sap&&u.type==='reactor')q=heat;
      if(!isNew(g.method)&&['flash','distillation'].includes(u.type))q=h1-h0;
      const f=err(plus(before,scale(rx,e)),after),de=missing?null:h0+q-h1-heat;
      maxFlow=Math.max(maxFlow,f);maxHeat=Math.max(maxHeat,Math.abs(de??0));
      const tag=FlowModel.label(u);
      units.push({tag,f,h0,h1,q:missing?null:q,heat:missing?null:heat,de});
      if(v.parts)for(const [k,val] of v.parts)loads.push([tag+' '+k,val]);
      else if(!missing&&Math.abs(q)>1e-10)loads.push([tag+' '+FlowModel.types[u.type][0],q]);
    }
    const made=scale(rx,extent),res=plus(plus(input,made),scale(output,-1)),massIn=dot(input,mw),massOut=dot(output,mw);
    const hot=sum(loads.map(a=>Math.max(0,a[1]))),cold=sum(loads.map(a=>Math.max(0,-a[1]))),net=hot-cold;
    const energy=known?hin+net-hout-reaction:null;
    const material=Math.max(maxFlow,...res.map(Math.abs)),massError=massIn-massOut;
    const ok=material<1e-7&&Math.abs(massError)<1e-5&&maxHeat<1e-6&&(!known||Math.abs(energy)<1e-6);
    r.audit={input,output,labels,mw,made,res,massIn,massOut,hin,hout,hot,cold,net,energy,known,units,loads,reaction,material,massError,ok};
    r.duty=net;r.residual=Math.max(r.residual,material);r.ok=r.ok&&ok;
    if(!ok)r.errors.set(g.nodes[0].id,'物料或能量残差超过容差，请核对进料及回流。');
    return r;
  }
  function pair(g,change){
    const hyd=g.method==='acid';
    const ds=FlowModel.db.filter(eligible),ids=g.pair;
    const swapper=(id,i)=>`<div class="mx-row"><select data-comp="${i}" aria-label="组分 ${i+1}">${ds.map(d=>`<option value="${d.id}" ${id===d.id?'selected':ids.includes(d.id)?'disabled':''}>${esc(d.name)}</option>`).join('')}</select><button data-minus="${i}" aria-label="移除组分 ${i+1}" ${ids.length<=3?'disabled':''}>−</button></div>`;
    $('.fs-pair').innerHTML=`<div class="vl-row"><b>${hyd?'酸催化水解':'多组分 · '+ids.length+' 种'}</b><button class="link" id="fs-ref">查物性 ↗</button></div>`+
      (hyd?`<label>反应底物<select id="mx-model">${acid.map(([n],i)=>`<option value="${i}" ${i===g.model?'selected':''}>${n}</option>`).join('')}</select></label>
      <small>${acid[g.model][3]} mol/L 酯 · 0.45 mol/L HCl<br>无表面活性剂 · 25–40 ℃</small>
      <label>反应焓 kJ/mol<input id="mx-dh" type="number" min="-500" max="500" step="any" placeholder="可选，放热填负值" value="${g.dh??''}"></label>`:
      `<select id="mx-model" aria-label="热力学模型"><option value="0">理想溶液 · Raoult</option><option value="1" ${g.model?'selected':''}>非理想 · NRTL</option></select>
      <div class="mx-list">${ids.map(swapper).join('')}</div><button class="link" id="mx-plus" ${ids.length===8?'disabled':''}>＋ 添加组分</button>
      <small>点击进料调摩尔份数。${g.model?'NRTL 限甲醇、乙醇、水、丙酮。':'可选 '+ds.length+' 种含汽化热数据的物质。'}</small>`);
    $('#fs-ref').onclick=()=>$('#pp-open').click();
    $('#mx-model').onchange=e=>change(()=>{g.model=Number(e.target.value);if(hyd)g.dh=null;});
    if(hyd){
      $('#mx-dh').onchange=e=>change(()=>g.dh=e.target.value===''?null:e.target.valueAsNumber);return;
    }
    for(const el of $$('[data-comp]'))el.onchange=()=>change(()=>ids[+el.dataset.comp]=el.value);
    for(const el of $$('[data-minus]'))el.onclick=()=>change(()=>{
      const i=+el.dataset.minus;
      for(const u of g.nodes.filter(u=>u.type==='feed'))for(let k=i;k<ids.length-1;k++)u.p['z'+k]=u.p['z'+(k+1)];
      ids.splice(i,1);
    });
    $('#mx-plus').onclick=()=>change(()=>{
      const d=ds.find(d=>!ids.includes(d.id)&&(!g.model||['67561','64175','7732185','67641'].includes(d.id)))||ds.find(d=>!ids.includes(d.id));
      if(g.model&&ids.length>=4)fail('NRTL 仅支持这四种互溶物质。请切到理想模型后添加。');
      for(const u of g.nodes.filter(u=>u.type==='feed'))u.p['z'+ids.length]=1;
      ids.push(d.id);
    });
  }
  const table=(headers,rows)=>`<div class="pl-scroll"><table><thead><tr>${headers.map(t=>'<th>'+t+'</th>').join('')}</tr></thead><tbody>${rows.map(row=>'<tr>'+row.map(t=>'<td>'+(typeof t==='number'?show(t,6):t??'未计')+'</td>').join('')+'</tr>').join('')}</tbody></table></div>`;
  const stats=items=>'<div class="mx-stats">'+items.map(([k,v])=>`<div>${k}<strong>${v}</strong></div>`).join('')+'</div>';
  const metric=(a,units)=>a===null?'待补参数':show(a,5)+' '+units;
  // Kurihara, Nakamichi & Kojima (1993), Table V. Independent of the column settings.
  function benchmark(){
    const ids=['67561','64175','7732185'];
    const values=[[.015,.009,.098,.084,368.03],[.046,.538,.072,.625,351.78],
      [.122,.349,.205,.468,351.55],[.238,.260,.378,.334,349.91],
      [.418,.228,.580,.227,346.62],[.535,.258,.677,.211,344.36]];
    const rows=values.map(([a,b,u,v,t])=>{
      const x=[a,b,1-a-b],at=T=>activity(ids,x,T).map((y,i)=>y*x[i]*FlowModel.psat(ids[i],T)/1.013);
      const T=root(q=>sum(at(q))-1,60,99,1e-10),y=at(T);
      return [a,b,t-273.15,T,u,y[0],v,y[1]];
    });
    const mae=i=>sum(rows.map(row=>Math.abs(row[i+1]-row[i])))/rows.length;
    return {rows,T:mae(2),methanol:mae(4),ethanol:mae(6)};
  }
  function update(g,r,selected){
    const box=$('#mx-results'),a=r.audit;
    if(!a){box.innerHTML='';return;}
    const hyd=g.method==='acid',multi=g.method==='multi',sap=g.method==='sap';
    const old=[...box.querySelectorAll('details')].filter(t=>t.open).map(t=>t.dataset.key);
    const section=(id,title,html)=>`<details data-key="${id}" ${old.includes(id)?'open':''}><summary>${title}</summary>${html}</details>`;
    const find=k=>[...r.results].find(([id,v])=>id===selected&&v[k])||[...r.results].find(([,v])=>v[k])||[];
    const tag=id=>FlowModel.label(g.nodes.find(u=>u.id===id));
    const frac=x=>FlowModel.pct(x);
    let front='',details='';
    if(multi){
      const [id,f]=find('flash'),[tid,t]=find('tower');
      const colors=['#2563eb','#039a91','#d08816','#8664da','#cc5378','#3e9acd','#77a942','#818e9e'];
      const bar=(k,x)=>`<div class="mx-bar"><span>${k}</span><div>${x.map((v,i)=>`<i style="width:${v*100}%;background:${colors[i]}" title="${esc(a.labels[i])} ${frac(v)}">${v>.135?frac(v):''}</i>`).join('')}</div></div>`;
      front=`<h3>${g.model?'NRTL':'理想溶液'} · 物流组成</h3><div class="mx-legend">${a.labels.map((v,i)=>`<span><i style="background:${colors[i]}"></i>${esc(v)}</span>`).join('')}</div>`;
      if(f){
        const q=f.flash;
        front+=`<p>${tag(id)}　${show(q.T)} ℃　${q.P} bar　汽化率 ${frac(q.v)}　热负荷 ${metric(q.duty,'kW')}</p>`;
        front+=bar('闪蒸进料',norm(plus(q.vap,q.liq)))+(q.v>0?bar('气相',q.y):'')+(q.v<1?bar('液相',q.x):'');
        details+=section('flash','闪蒸分配与平衡常数',table(['组分','气相 kmol/h','液相 kmol/h','气相 y','液相 x','K'],a.labels.map((n,i)=>[esc(n),q.vap[i],q.liq[i],q.v>0?q.y[i]:'—',q.v<1?q.x[i]:'—',q.K[i]])));
      }
      if(t){
        const c=t.tower;
        front+=`<p>${tag(tid)}　塔顶产品 ${show(c.Ttop)} ℃　塔底 ${show(c.Tbase)} ℃　进料板 ${c.j+1}</p>`+bar('塔顶',c.top)+bar('塔底',c.base);
        details+=section('tower','逐板气液组成与温度',table(['理论板','℃',...['x','y'].flatMap(k=>a.labels.map(v=>k+' · '+esc(v)))],c.stages.map((s,i)=>[i===c.stages.length-1?'再沸器':i+1,s.T,...s.x,...s.y])));
      }
      details+=section('hvap','纯物质热力学参数',table(['组分','液相 Cp J/(mol·K)','参考沸点 K','汽化热 kJ/mol','临界温度 K'],g.pair.map(id=>{const d=FlowModel.prop(id);return [esc(d.name),d.cp,d.vap[0],d.vap[1]/1000,d.tc];})));
    }
    if(multi&&g.model&&g.pair.join(' ')==='67561 64175 7732185'){
      const b=benchmark();
      details+=section('vle','三元气液平衡 · 6 组文献对照',`<p>独立基准工况为 101.3 kPa。由文献液相组成求泡点和气相组成。平均绝对误差为 ${show(b.T,4)} ℃，甲醇与乙醇气相摩尔分数分别相差 ${show(100*b.methanol,3)}、${show(100*b.ethanol,3)} 个百分点。参考 <a href="https://doi.org/10.1021/je00011a031" target="_blank" rel="noopener">Kurihara 等，1993，表 V ↗</a>。这些点仅检查相平衡。</p>`+table(['甲醇 x','乙醇 x','实测 ℃','计算 ℃','实测甲醇 y','计算甲醇 y','实测乙醇 y','计算乙醇 y'],b.rows));
    }
    if(hyd){
      const [id,v]=find('hyd'),d=acid[g.model];
      front=`<h3>${d[0]} + 水 → ${d[1]} + ${d[2]}</h3><p>文献初始酯浓度 ${d[3]} mol/L，盐酸 0.45 mol/L，无表面活性剂。假设恒体积、等温、拟一级不可逆反应。高转化率及回流条件未校准。</p>`;
      if(v){
        const {T,tau,k,x}=v.hyd;
        front+=stats([['温度',T+' ℃'],['停留时间',show(tau/60)+' min'],['k / s⁻¹',k.toExponential(4)],['单程转化率',frac(x)]]);
        front+=`<p>${tag(id)} 同温同停留时间对比　全混釜 ${frac(k*tau/(1+k*tau))}　平推流管 ${frac(-Math.expm1(-k*tau))}</p>`;
      }
      details+=section('kin','查看 12 个实测速率常数与文献',table(['底物','25 ℃','30 ℃','35 ℃','40 ℃'],acid.map(d=>[d[0],...d[4]]))+`<p>表中数值乘 10⁻⁵ s⁻¹。温度点之间按 ln k 与 1/T 插值。见 <a href="https://nopr.niscpr.res.in/bitstream/123456789/18099/1/IJCA%2043A%282%29%20258-264.pdf#page=4" target="_blank" rel="noopener">Padhi 等，2004，表 5 ↗</a>。活化焓与反应焓含义不同，需另给反应焓才能核算等温负荷。</p>`);
    }


    const mat=table(['组分','进料','反应净生成','外送','残差 kmol/h','进料 kg/h','外送 kg/h'],a.labels.map((v,i)=>[esc(v),a.input[i],a.made[i],a.output[i],a.res[i],a.input[i]*a.mw[i],a.output[i]*a.mw[i]]));
    const power=table(['设备','最大组分差 kmol/h','入口焓流','出口焓流','热负荷','反应焓流','热残差 kW'],a.units.map(u=>[u.tag,u.f,u.h0,u.h1,u.q,u.heat,u.de]));
    const max=Math.max(1e-12,...a.loads.map(x=>Math.abs(x[1])));
    const loads=a.loads.map(([n,v])=>`<div class="mx-load"><span>${n}</span><div><i style="width:${Math.abs(v)/max*100}%;background:${v>0?'#d78222':'#3379e6'}"></i></div><b>${v>0?'+':''}${show(v,5)}</b></div>`).join('');
    const note=hyd||sap?`溶液显热按水的等效热容估算。${sap?'物料表仅列溶质。皂化焓参考 <a href="https://fileserver-az.core.ac.uk/download/147900339.pdf#page=113" target="_blank" rel="noopener">40 ℃ 量热实验，图 6-3 ↗</a>，以 −53.8 kJ/mol 近似用于模型温区，实际浓度和温度有差异。':'计入水和 HCl 的摩尔流量。反应焓由用户指定，放热为负。'}`:
      '焓基准为 25 ℃ 纯液体，采用定比热，水按 NISTIR 5078 表 1 插值（0–0.01 ℃ 取三相点值，200 ℃ 以上用 Watson 外推），其余采用 CRC 正常沸点汽化热与 <a href="https://chemicals.readthedocs.io/chemicals.phase_change.html#chemicals.phase_change.Watson" target="_blank" rel="noopener">Watson 温度修正 ↗</a>。忽略混合热、压降和热损失。多组分塔按恒摩尔流计算，再沸器负荷由全塔能量差反算。';
    box.innerHTML=`<section class="panel pl-meta pp-report mx-report">${front}<h3>物料与能量衡算</h3>
      ${stats([[sap?'溶质进料':'进料质量',metric(a.massIn,'kg/h')],['外送质量',metric(a.massOut,'kg/h')],['质量残差',metric(a.massError,'kg/h')],['能量残差',metric(a.energy,'kW')]])}
      ${!a.known?'<p class="mx-alert">物料已核算。缺少反应焓，以下仅列已知热负荷，能量衡算待补充。</p>':''}
      <p>供热 +${show(a.hot,5)} kW　移热 ${show(a.cold,5)} kW　${a.known?'净':'已知'}负荷 ${metric(a.net,'kW')}</p>${loads}
      ${section('mass','各组分物料收支',mat)}
      ${section('energy','逐台设备热负荷与闭合误差',power+`<p>焓流单位为 kW。全流程残差 = 进料焓流 ${show(a.hin,6)} + 净供热 ${show(a.net,6)} − 外送焓流 ${show(a.hout,6)} − 反应焓流 ${a.known?show(a.reaction,6):'未知'}。设备热负荷含按进出口焓差反算的项目，残差仅检查计算一致性。</p>`)}
      ${details}<p>${note}</p></section>`;
  }
  return {names,options,isNew,fields,unit,sample,activity,flash,rr,column,acid,acidK,eligible,latent,enthalpy,audit,pair,update,benchmark};
})();

