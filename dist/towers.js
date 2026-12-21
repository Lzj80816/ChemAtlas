'use strict';
// Stages numbered from top to bottom. up and down are outgoing concentrations.
globalThis.TowerModels=(()=>{
  function distillation({N,j,z,a,R,d}){
    const D=d,B=1-d,L=R*D,V=L+D;
    const y=x=>a*x/(1+(a-1)*x);
    const x=y=>y/(a-(a-1)*y);
    // Match rectifying and stripping sections at the saturated-liquid feed.
    const stages=Array.from({length:N},()=>({}));
    function match(top){
      const bottom=(z-D*top)/B;
      let up=top,down=bottom;
      for(let i=0;i<j;i++){
        stages[i]={up,down:x(up),liquid:L+(i+1>=j?1:0)};
        up=(L*stages[i].down+D*top)/V;
      }
      for(let i=N-1;i>=j-1;i--){
        down=(V*y(down)+B*bottom)/(L+1);
        if(i>=j)stages[i]={up:y(down),down,liquid:L+1};
      }
      return stages[j-1].down-down;
    }
    let lo=z,hi=Math.min(1,z/D);
    for(let k=0;k<62;k++){
      const mid=(lo+hi)/2;
      if(match(mid)<0)lo=mid;else hi=mid;
    }
    const top=(lo+hi)/2,bottom=Math.max(0,(z-D*top)/B);
    match(top);
    return {stages,top,bottom,L,V,D,B,recovery:top*D/z,boil:y(bottom)};
  }
  // Dilute countercurrent cascade with fresh solvent. Geometric sums also
  // cover factor = 1 without cancellation. Ratios are on a solute-free basis.
  function cascade({N,z,r,m},gas){
    const factor=gas?r/m:r*m;
    let sums=[1];
    for(let i=1;i<=N;i++)sums.push(1+factor*sums[i-1]);
    const stages=Array.from({length:N},(_,i)=>{
      const lean=z*sums[gas?i:N-i-1]/sums[N];
      return gas?{up:lean,down:lean/m,liquid:r}:{up:m*lean,down:lean,liquid:1};
    });
    return {stages,top:stages[0].up,bottom:stages[N-1].down,recovery:1-1/sums[N],factor,V:gas?1:r};
  }
  return {distillation,absorption:v=>cascade(v,true),extraction:v=>cascade(v,false)};
})();

globalThis.TowerLab=(()=>{
  const two=Math.PI*2,clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
  const fmt=(v,n=2)=>Number(v.toFixed(n)).toString(),pc=v=>fmt(v*100,2)+'%';
  const flowBlue='#61c7ff',mint='#52f0c7',amber='#ffb257',pale='#cde4f7';
  const lessons={
    distillation:{
      name:'精馏塔',subtitle:'筛板塔 · 二元精馏',up:'上升蒸气',down:'下降液体',unit:'轻组分摩尔分数',
      controls:[['N','理论塔板数',4,12,1,8,'块'],['j','进料板位置',1,12,1,4,'自上而下'],['R','回流比 R',.3,6,.1,2.5,''],['a','相对挥发度 α',1,4,.1,2.4,''],['z','进料轻组分 z',.15,.85,.01,.45,'%'],['d','馏出比 D/F',.15,.85,.01,.4,'%']],
      scope:'饱和液体进料，恒摩尔溢流，塔顶全凝，塔底部分再沸。再沸器另计一个平衡级。',
      ref:['LearnChemE · 精馏平衡级','https://learncheme.com/quiz-yourself/interactive-self-study-modules/mccabe-thiele-diagrams/mccabe-thiele-diagrams-summary/']
    },
    absorption:{
      name:'吸收塔',subtitle:'板式塔 · 逆流气液接触',up:'上升气体',down:'下降吸收液',unit:'溶质比 · mmol/mol',
      controls:[['N','理论级数',2,12,1,7,'级'],['r','液气比 L/G',.3,3,.05,1.2,''],['m','平衡线斜率 m',.4,3,.05,1.1,''],['z','进气溶质比',2,40,1,20,'mmol/mol']],
      scope:'稀溶质、等温、无反应，塔顶加入纯吸收剂。以每摩尔无溶质载体所含的溶质毫摩尔数表示组成。',
      ref:['LearnChemE · 吸收塔','https://learncheme.com/quiz-yourself/interactive-self-study-modules/absorption-columns/absorption-columns-summary/']
    },
    extraction:{
      name:'萃取塔',subtitle:'筛板塔 · 逆流液液萃取',up:'轻相液滴',down:'重相料液',unit:'溶质比 · g/kg',
      controls:[['N','理论级数',2,12,1,6,'级'],['r','溶剂比 S/F',.15,2,.05,.65,''],['m','分配系数 K',.3,4,.1,1.8,''],['z','进料溶质比',2,50,1,30,'g/kg']],
      scope:'两种载体互不相溶，轻溶剂从底部加入，分配系数恒定。以每千克无溶质载体所含的溶质克数表示组成。',
      ref:['卡内基梅隆大学 · 液液萃取','https://kitchingroup.cheme.cmu.edu/differentiable-flowsheets/docs/unit-operations-chemical.html']
    }
  };
  const ratio=v=>v>0&&v<.001?'<0.001':fmt(v,3);
  const number=(v,dist)=>dist?pc(v):ratio(v);
  function summary(type,v,g,metric){
    const {top,bottom,recovery}=g;
    const dist=type==='distillation',gas=type==='absorption';
    const efficiency=recovery>.99995&&recovery<1?'＞99.99%':pc(recovery);
    if(dist)return {
      metrics:metric('塔顶轻组分',pc(top),'var(--blue)')+metric('塔底轻组分',pc(bottom))+metric('轻组分回收率',efficiency,'var(--aqua)'),
      text:`第 ${v.j} 块板接收进料。塔顶蒸气全部冷凝后，${pc(v.R/(1+v.R))} 返回塔内。${v.a===1?'两组分挥发度相同，无法通过精馏分开。':'提高回流比，观察塔顶纯度和内部蒸气量怎样变化。'}`,
      math:`以进料 100 kmol/h 为基准，馏出 ${fmt(g.D*100)}、釜出 ${fmt(g.B*100)}、塔内蒸气 ${fmt(g.V*100)} kmol/h。<br>y = αx / [1 + (α − 1)x]　·　Fz = Dxᴅ + Bxʙ`
    };
    return {
      metrics:metric(gas?'吸收率':'萃取率',efficiency,'var(--aqua)')+metric(gas?'净气 · mmol/mol':'萃余液 · g/kg',ratio(gas?top:bottom))+metric(gas?'富液 · mmol/mol':'萃取液 · g/kg',ratio(gas?bottom:top),'var(--blue)'),
      text:gas?`气体自下而上穿过液层，溶质进入吸收液。每摩尔惰性气体带入 ${v.z} mmol 溶质，其中约 ${fmt(v.z*recovery,3)} mmol 被吸收。试着增加液气比，比较净气和富液的浓度。`:
        `轻溶剂从塔底分散成液滴，上升时从重相中萃取溶质。每千克进料载体带入 ${v.z} g 溶质，约 ${fmt(v.z*recovery,3)} g 随塔顶轻相流出。增大溶剂比时，留意萃取率和萃取液浓度的差别。`,
      math:(gas?'Y = mX　·　吸收因子 A = L/(mG)':'Y = KX　·　萃取因子 E = KS/F')+` = ${fmt(g.factor,3)}<br>残留比例 = 1 / (1 + ${gas?'A':'E'} + … + ${gas?'A':'E'}<sup>${v.N}</sup>)`
    };
  }

  // A small orthographic 3-D renderer. All coordinates are in the tower frame.
  // A tray is a horizontal disk. Draw lower trays first when looking down.
  function scene(canvas,type,pick){
    const ctx=canvas.getContext('2d'),dist=type==='distillation',gas=type==='absorption',ext=!dist&&!gas;
    const upColor=ext?mint:amber;
    let yaw=-.34,pitch=.165,zoom=1,auto=false,cut=true,time=0,last=0,raf=0;
    let running=!matchMedia('(prefers-reduced-motion: reduce)').matches;
    let model,v,index,coords=[],cx,cy,S,W,H,cp,sp,ca,sa,drag=null,visible=true;
    let uClock=0,dClock=0;
    function xyz(x,y,z){
      const depth=x*sa+z*ca;
      return [cx+(x*ca-z*sa)*S,cy+(y*cp+depth*sp)*S,depth*cp-y*sp];
    }
    const axis=y=>cy+cp*y*S;
    function stroke(points,color,w=1,dash=null,offset=0){
      ctx.beginPath();ctx.moveTo(points[0][0],points[0][1]);
      for(let i=1;i<points.length;i++)ctx.lineTo(points[i][0],points[i][1]);
      ctx.lineWidth=w;ctx.strokeStyle=color;
      if(dash){ctx.setLineDash(dash);ctx.lineDashOffset=offset;}
      ctx.stroke();
      if(dash){ctx.setLineDash([]);ctx.lineDashOffset=0;}
    }
    function ellipse(x,y,w,h,fill,border,thick=1){
      ctx.beginPath();ctx.ellipse(x,y,w,h,0,0,two);
      if(fill){ctx.fillStyle=fill;ctx.fill();}
      if(border){ctx.lineWidth=thick;ctx.strokeStyle=border;ctx.stroke();}
    }
    function grad(radius,stops){
      const g=ctx.createLinearGradient(cx-radius*S,0,cx+radius*S,0);
      stops.forEach(([t,c])=>g.addColorStop(t,c));return g;
    }
    function tube(y,r,height,fill,edge){
      const w=r*S,h=w*sp,top=axis(y),bottom=axis(y+height);
      ctx.beginPath();ctx.ellipse(cx,top,w,h,0,0,Math.PI);
      ctx.lineTo(cx-w,bottom);ctx.ellipse(cx,bottom,w,h,0,Math.PI,0,true);
      ctx.closePath();ctx.fillStyle=fill;ctx.fill();
      if(edge){ctx.lineWidth=.8;ctx.strokeStyle=edge;ctx.stroke();}
    }
    function disk(y,r,fill,edge,thick=1){ellipse(cx,axis(y),r*S,r*sp*S,fill,edge,thick);}
    function label(text,x,y,color,align='left',size=13){
      ctx.font=`600 ${size}px 'Segoe UI','Microsoft YaHei',sans-serif`;
      ctx.textBaseline='middle';ctx.textAlign=align;ctx.fillStyle=color;ctx.fillText(text,x,y);
    }
    function arrow(x,y,dir,color){
      ctx.beginPath();ctx.moveTo(x+dir*6,y);ctx.lineTo(x-dir*5,y-5);ctx.lineTo(x-dir*5,y+5);ctx.fillStyle=color;ctx.fill();
    }
    function pipe(points,color,speed=1,width=9){
      stroke(points,'#446683',width+2);stroke(points,'#193650',width);
      stroke(points,color,width*.38,[9,10],-time*speed*26);
    }
    function port(side,y,enter,title,detail,color,speed=1,nozzle=69){
      const small=W<490,rx=cx+side*nozzle*S,end=side<0?13:W-13;
      if((end-rx)*side<34)return;
      const h=axis(y),pair=[[rx,h],[end,h]],dir=enter?-side:side;
      pipe(enter?pair.reverse():pair,color,speed,small?6:9);
      arrow(enter?rx+side*14:end,h,dir,color);
      const anchor=side<0?'left':'right',pad=side<0?14:W-14;
      label(title,pad,h-16,pale,anchor,small?11:13);
      label(detail,pad,h+18,color,anchor,small?11:13);
    }
    // Colour of the film and number of bright solute tracers encode composition.
    function plate(i,y,gap,metal){
      const row=model.stages[i],active=index===i;
      const tint=clamp(dist?row.down:row.down/(gas?30:50),0,1);
      const film=`rgba(${Math.round(27+25*tint)},${Math.round(123+95*tint)},${Math.round(237-32*tint)},.84)`;
      const thick=Math.min(7,gap*.16)*(dist?.62+Math.min(row.liquid,3)*.13:gas?.55+v.r*.15:.85);
      if(active)disk(y,76,'#57d8ff21','#b6f8ff',2);
      tube(y,67,3.4,metal,'#89a9bf');
      disk(y,67,'#35617f','#c2dbeb');
      tube(y-thick,66,thick,film,'#7ec6f7');
      disk(y-thick,66,film,'#a6ebff',.9);
      for(let a=-3;a<=3;a++)for(let b=-3;b<=3;b++){
        if(a*a+b*b>10)continue;
        const [px,py]=xyz(a*16,y-thick,b*16);
        ellipse(px,py,2.6*S,Math.max(.52,sp*2.6*S),'#092743aa');
      }
      const dir=i%2?-1:1;
      for(let k=0;k<14;k++){
        const phase=(dClock*.52*(dist?Math.sqrt(row.liquid):1)+k*.3819)%1;
        const [x,q]=xyz(dir*(phase*2-1)*48,y-thick-1,(k*37%69)-34);
        ellipse(x,q,S*2.2,S*1.25,((k*5)%14+.5)/14<tint?'#ffe184':'#b5eeff');
      }
      if(!ext){
        // Alternating overflow weirs and downcomers.
        const p=xyz(dir*55,y-thick,0),q=xyz(dir*55,y+(i===v.N-1?23:gap)-3,0);
        stroke([p,q],'#abcde97a',13*S);
        stroke([p,q],'#1c86df',9*S);
        stroke([p,q],'#abf4ff',3*S,[6,6],-dClock*35*Math.sqrt(row.liquid));
        ellipse(p[0],p[1],8*S,Math.max(1,9*sp*S),'#1a567d','#9ecbec');
      }
    }
    function bubbles(i,y,span){
      const row=model.stages[i],n=ext?15:20;
      const load=clamp(dist?row.up:row.up/(gas?40:65),0,1);
      const group=[];
      for(let k=0;k<n;k++){
        const id=k+i*29,angle=id*2.39996;
        const progress=(uClock*(.84+(k%4)*.08)/span+id*.61803)%1;
        const rad=9+id*41%47;
        const [x,q,z]=xyz(rad*Math.cos(angle)+3*Math.sin(uClock*.06+id),y-progress*span,rad*Math.sin(angle));
        const r=S*(ext?3.1+1.25*(id%3):1.6+.57*(id%4));
        group.push([x,q,z,r,(k*7%n+.5)/n<load]);
      }
      group.sort((a,b)=>a[2]-b[2]);
      for(const [x,q,z,r,rich] of group){
        ctx.globalAlpha=.79+.003*z;
        const c=rich?(gas?'#ffc652':ext?'#ffe184':'#ffb350'):ext?mint:'#b9d8f1';
        stroke([[x,q+r],[x,q+2.8*r]],c+'52',r*.55);
        ellipse(x,q,r,r*(ext?1.13:.94),c+(rich?'dc':'55'),c,.85);
        ellipse(x-r*.28,q-r*.31,r*.34,r*.29,'#ffffffcc');
      }
      ctx.globalAlpha=1;
      if(ext){
        for(let k=0;k<9;k++){
          const ph=(dClock*32/span+k*.382)%1;
          const [x,q]=xyz(Math.cos(k*2.4)*52,y-span+ph*span,Math.sin(k*2.4)*52);
          stroke([[x,q-6],[x,q]],flowBlue,1.6);
        }
      }
    }
    function draw(){
      if(!v)return;
      const scale=Math.min(2,window.devicePixelRatio||1);
      W=canvas.clientWidth;H=canvas.clientHeight;
      if(!W||!H)return;
      if(canvas.width!==Math.round(W*scale)||canvas.height!==Math.round(H*scale)){
        canvas.width=Math.round(W*scale);canvas.height=Math.round(H*scale);
      }
      ctx.setTransform(scale,0,0,scale,0,0);ctx.clearRect(0,0,W,H);
      ctx.lineJoin='round';ctx.lineCap='round';
      const gap=254/(v.N-1),ys=Array.from({length:v.N},(_,i)=>-127+gap*i);
      S=Math.min((H-28)/432,W/383)*zoom;
      ca=Math.cos(yaw);sa=Math.sin(yaw);cp=Math.cos(pitch);sp=Math.sin(pitch);
      cx=W/2;cy=H/2-ys[index]*cp*S*(1-1/zoom);
      const steel=grad(76,[[0,'#304d69'],[.09,'#91a8bd'],[.22,'#e2f1ff'],[.34,'#91a9c2'],[.58,'#617d98'],[.85,'#2b4562'],[.97,'#96b6cb'],[1,'#446580']]);
      const glass=grad(70,[[0,'#73c7ff61'],[.07,'#7dd7ff14'],[.16,'#aee2ff22'],[.29,'#5092c403'],[.72,'#3791c70c'],[.94,'#215d913d'],[1,'#a4dcff5c']]);
      const side=cx-70*S;
      coords=ys.map(axis);
      ellipse(cx,axis(203),106*S,13*S,'#01091655');
      for(const x of [-45,45])stroke([xyz(x,171,0),xyz(x,200,0)],'#67839f',11*S);
      tube(196,64,6,steel,'#97adc3');
      // Lower liquid sump and domed head.
      ellipse(cx,axis(168),70*S,27*S,steel,'#aac2d5');
      ellipse(cx,axis(-169),70*S,27*S,steel,'#aac2d5');
      tube(-170,70,340,'#103357','#6996b5');
      disk(-170,70,steel,'#7eb3d6');
      tube(150,68,21,'#1664aa');
      disk(150,68,'#3dacf5','#84ddff');
      if(ext){tube(-168,68,12,'#1a9585');disk(-168,68,'#58debd');}
      for(let k=0;k<6;k++){
        const a=k*two/6;
        stroke([xyz(68*Math.cos(a),-168,68*Math.sin(a)),xyz(68*Math.cos(a),169,68*Math.sin(a))],'#719dbe42',2*S);
      }
      // Draw the inlet stream below the lowest contact.
      for(let i=0;i<12;i++){
        const [x,q]=xyz(i*37%94-47,150-(uClock+i*7.4)%20,i*29%76-38);
        ellipse(x,q,S*2.5,S*2.7,gas?'#ffc45d':ext?mint:amber);
      }
      for(let i=v.N-1;i>=0;i--){
        plate(i,ys[i],gap,steel);
        bubbles(i,ys[i]-6,i?gap-5:29);
      }
      ctx.fillStyle=glass;ctx.fillRect(side,axis(-170),140*S,340*cp*S);
      if(!cut){
        ctx.globalAlpha=.94;tube(-169,70,338,steel);ctx.globalAlpha=1;
        for(const y of [-92,0,92])tube(y,71,4,steel,'#b8cce3');
      }
      for(const y of [-175,164]){
        tube(y,76,10,steel,'#c6dceb');
        for(let k=0;k<18;k++){
          const a=k*two/18,[x,q,z]=xyz(74*Math.cos(a),y+5,74*Math.sin(a));
          if(z+(y+5)*sp>0)ellipse(x,q,2*S,2*S,'#21384f','#c1d6e5',.65);
        }
      }
      // Rotating front inspection ports give the shell a depth cue.
      for(let i=0;i<v.N;i++){
        const [x,q]=xyz(-64,ys[i]-13,29);
        if(-64*sa+29*ca<0)continue;
        ellipse(x,q,4*S,6*S,'#213e57','#a6c2dd',1.4);
        ellipse(x,q,2*S,3*S,'#8deaff');
      }
      if(zoom<1.42){
        if(dist){
          port(-1,ys[v.j-1],true,'饱和液进料','z  '+pc(v.z),mint);
          port(1,-175,false,'塔顶馏出',pc(model.top),flowBlue,1,104);
          port(1,173,false,'塔底釜液',pc(model.bottom),flowBlue);
          // Condensation and reboil loops. Piping symbols stay in the viewing plane.
          const right=cx+104*S,left=cx-108*S,little=W<510;
          pipe([[cx,axis(-193)],[cx,axis(-207)],[right,axis(-207)],[right,axis(-184)]],amber,Math.sqrt(model.V),6);
          pipe([[right,axis(-178)],[right,axis(-151)],[cx+69*S,axis(-151)]],flowBlue,Math.sqrt(v.R)*.72,6);
          pipe([[side,axis(173)],[left,axis(173)],[left,axis(143)],[side,axis(143)]],amber,Math.sqrt(model.V),6);
          for(const [x,py,c,word] of [[right,axis(-182),flowBlue,'全凝回流'],[left,axis(159),amber,'再沸蒸气']]){
            ellipse(x,py,12,12,'#122e4b',c,1.8);
            stroke([[x-8,py+4],[x-4,py-4],[x+3,py+4],[x+7,py-4]],c,1.6);
            if(!little&&x===right)label(word,x+17,axis(-146),c,'left',12);
            if(!little&&x===left&&v.j<v.N)label(word,x-18,py,c,'right',12);
          }
        }else{
          port(-1,-155,true,gas?'新鲜吸收剂':'重相进料',gas?'L/G  '+fmt(v.r):v.z+' g/kg',flowBlue,gas?v.r:1);
          port(-1,153,true,gas?'含溶质气体':'轻相溶剂',gas?v.z+' mmol/mol':'S/F  '+fmt(v.r),upColor,gas?1:v.r);
          port(1,-174,false,gas?'净化气':'萃取液',ratio(model.top)+(gas?' mmol/mol':' g/kg'),upColor);
          port(1,173,false,gas?'富吸收液':'萃余液',ratio(model.bottom)+(gas?' mmol/mol':' g/kg'),flowBlue);
        }
      }
      if(cut&&cx+80*S<W-40){
        const x=cx+78*S;
        for(let i=0;i<v.N;i++){
          const py=coords[i],active=i===index;
          const start=active?x+22:x+8;
          stroke([[x,py],[start,py]],active?'#9af3ff':'#62869f',active?2:1);
          label(active?'第 '+(i+1)+' 级':String(i+1),start+5,py,active?'#a2f7ff':'#94aec6','left',active?13:11);
        }
      }
    }
    function tick(now){
      raf=0;
      if(!visible)return;
      const dt=Math.min(.06,(now-last)/1000);
      if(dt>=.03){
        last=now;
        if(running){
          time+=dt;
          uClock+=dt*(ext?35:47)*Math.sqrt(model.V);
          dClock+=dt*(gas?Math.sqrt(v.r):1);
        }
        if(auto)yaw+=dt*.38;
        draw();
      }
      if(running||auto)raf=requestAnimationFrame(tick);
    }
    function refresh(){
      draw();if(!raf&&visible&&(running||auto))raf=requestAnimationFrame(tick);
    }
    canvas.onpointerdown=e=>{
      if(e.button!==0)return;
      canvas.setPointerCapture(e.pointerId);
      drag=[e.clientX,e.clientY,yaw,pitch];
    };
    canvas.onpointermove=e=>{
      if(!drag)return;
      yaw=drag[2]+(e.clientX-drag[0])*.012;
      pitch=clamp(drag[3]-(e.clientY-drag[1])*.004,.045,.4);draw();
    };
    canvas.onpointerup=e=>{
      if(drag&&Math.hypot(e.clientX-drag[0],e.clientY-drag[1])<6){
        const py=e.clientY-canvas.getBoundingClientRect().top;
        const nearest=coords.reduce((a,q,i)=>Math.abs(py-q)<Math.abs(coords[a]-py)?i:a,0);
        pick(nearest);
      }
      drag=null;
    };
    canvas.onpointercancel=()=>drag=null;
    canvas.onkeydown=e=>{
      if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;
      e.preventDefault();
      if(e.key==='ArrowLeft'||e.key==='ArrowRight')yaw+=e.key==='ArrowLeft'?-.2:.2;
      else pick(clamp(index+(e.key==='ArrowUp'?-1:1),0,v.N-1));
      draw();
    };
    const resize=new ResizeObserver(()=>draw());resize.observe(canvas);
    const watcher=new IntersectionObserver(([e])=>{visible=e.isIntersecting;if(visible)refresh();});watcher.observe(canvas);
    return {
      update(params,res,i){v=params;model=res;index=i;refresh();},
      controls(action){
        if(action==='flow')running=!running;
        if(action==='spin')auto=!auto;
        if(action==='cut')cut=!cut;
        if(action==='plus'||action==='minus')zoom=clamp(zoom+(action==='plus'?.25:-.25),.75,2.25);
        if(action==='reset'){zoom=1;yaw=-.34;pitch=.165;cut=true;auto=false;}
        refresh();return {running,auto,cut,zoom};
      },
      dispose(){visible=false;cancelAnimationFrame(raf);resize.disconnect();watcher.disconnect();}
    };
  }


  function profile(g,i,ex,dist){
    const peak=dist?1:Math.max(...g.stages.flatMap(s=>[s.up,s.down]));
    const row=(name,num,cls)=>`<span class="tw-track ${cls}"><i style="width:${num/peak*100}%"></i><span>${number(num,dist)}</span></span>`;
    return `<div class="tw-table"><div><b>级</b><b>↑ ${ex.up}</b><b>↓ ${ex.down}</b></div>${g.stages.map((s,k)=>`<button data-level="${k}" aria-pressed="${i===k}"><b>${k+1}</b>${row(ex.up,s.up,'tw-up')}${row(ex.down,s.down,'tw-down')}</button>`).join('')}</div>`;
  }
  return function init(type,raw='',helpers){
    const {play,note,metric,source,ico}=helpers;
    const ex=lessons[type],dist=type==='distillation',gas=type==='absorption';
    const data=raw.split(',').map(Number);
    const valid=ex.controls.length===data.length&&ex.controls.every(([,label,min,max,step],i)=>
      data[i]>=min&&data[i]<=max&&Math.abs((data[i]-min)/step-Math.round((data[i]-min)/step))<1e-6)&&(!dist||data[1]<=data[0]);
    const v={};let g,i=valid?Math.floor((data[0]-1)/2):3;
    const arrow=up=>ico(up?'M6 15l6 -6 6 6':'M6 9l6 6 6 -6');
    const local=location.protocol==='file:';
    $('.vl-work').innerHTML=`<div class="tw-layout">
      <section class="panel tw-machine">
      <div class="vl-row vl-cap"><div><h2>${ex.name} <span class="tw-tag">3D</span></h2><span>${ex.subtitle}</span></div><button class="link" data-cam="flow"></button></div>
      <div class="tw-stage">
        <canvas tabindex="0" aria-label="${ex.name}三维剖视图，左右方向键旋转，上下方向键选择平衡级"></canvas>
        <div class="tw-live" aria-live="polite"></div>
        <div class="tw-view"><button data-cam="spin">自动旋转</button><button data-cam="cut">剖视</button>
        <div></div><button aria-label="缩小" data-cam="minus">−</button><button aria-label="放大" data-cam="plus">＋</button><button data-cam="reset">复位</button></div>
        <div class="tw-legend"><span>黄色亮点表示${dist?'轻组分':'溶质'}</span><span>拖动旋转 · 点选塔板</span></div>
      </div>
      <div id="vl-metrics" aria-live="polite"></div>
      </section>
      <aside class="panel vl-params tw-settings"><div class="vl-row"><h3>调整参数</h3><button class="link" id="vl-default">恢复默认</button></div>
        ${ex.controls.map(([k,name,min,max,step,d],idx)=>`<label><span class="vl-row">${name}<output id="vl-out-${k}"></output></span>
         <input type="range" aria-label="${name}" id="vl-in-${k}" min="${min}" max="${max}" step="${step}" value="${valid?data[idx]:d}"></label>`).join('')}
        <button class="soft" id="vl-share">${icon('copy',16)}${local?'复制当前数据':'复制带参数的链接'}</button>
      </aside>
      <article class="panel tw-profile"><div class="vl-row"><h3>逐级组成</h3><span>${ex.unit}</span></div><div id="tw-chart"></div></article>
      <section class="panel vl-learn"><div class="vl-row"><h3 id="tw-level"></h3><div class="tw-step"><button id="tw-prev" aria-label="上一级">${arrow(true)}</button><button id="tw-next" aria-label="下一级">${arrow(false)}</button></div></div>
      <div id="tw-inspect"></div><h3>观察与计算</h3><p></p><div class="vl-math"></div></section>
      </div>${note(ex.scope+' 逐级稳态教学模型，动画速度和液滴尺寸只作示意。',source(...ex.ref))}`;
    const renderer=scene($('.tw-stage canvas'),type,select);
    function select(idx){
      i=clamp(idx,0,v.N-1);renderer.update(v,g,i);
      $$('[data-level]').forEach((el,k)=>el.setAttribute('aria-pressed',String(i===k)));
      $('#tw-level').textContent='第 '+(i+1)+' 级'+(dist&&i===v.j-1?' · 进料板':'');
      $('#tw-prev').disabled=i===0;$('#tw-next').disabled=i===v.N-1;
      const s=g.stages[i],incoming=gas?(g.stages[i+1]?.up??v.z):(g.stages[i-1]?.down??v.z);
      $('.tw-live').innerHTML=`<b>第 ${i+1} 级</b><span style="color:${type==='extraction'?mint:amber}">↑ ${ex.up} ${number(s.up,dist)}</span><span style="color:${flowBlue}">↓ ${ex.down} ${number(s.down,dist)}</span>${dist?'':'<small>'+(gas?'mmol/mol':'g/kg')+'</small>'}`;
      const change=gas?incoming-s.up:incoming-s.down;
      const msg=dist?`蒸气与液体的轻组分摩尔分数相差 ${fmt((s.up-s.down)*100,2)} 个百分点。`:
       gas?`每摩尔惰性气体在本级转移 ${ratio(change)} mmol 溶质到吸收液。`:`每千克重相载体在本级转移 ${ratio(change)} g 溶质到轻相。`;
      $('#tw-inspect').innerHTML=`<div class="vl-row"><b>↑ ${ex.up} ${number(s.up,dist)}</b><b>↓ ${ex.down} ${number(s.down,dist)}</b></div><p>${msg}</p>`;
    }
    function update(reset){
      for(const [k,,,max,,,unit] of ex.controls){
        const input=$('#vl-in-'+k);
        if(k==='j')input.max=v.N;
        v[k]=+input.value;
        const val=unit==='%'?pc(v[k]):k==='j'?'从上往下第 '+v[k]+' 块':v[k]+' '+unit;
        $('#vl-out-'+k).textContent=val;input.setAttribute('aria-valuetext',val);
      }
      g=TowerModels[type](v);
      if(reset)i=dist?v.j-1:Math.floor((v.N-1)/2);
      const details=summary(type,v,g,metric);
      $('#vl-metrics').innerHTML=details.metrics;
      $('.vl-learn>p').textContent=details.text;
      $('.vl-math').innerHTML=details.math;
      $('#tw-chart').innerHTML=profile(g,i,ex,dist);
      select(i);
    }
    function camera(action){
      const {running,auto,cut,zoom}=renderer.controls(action);
      $('[data-cam="flow"]').innerHTML=play(running)+'流动';
      $('[data-cam="spin"]').setAttribute('aria-pressed',String(auto));
      $('[data-cam="cut"]').setAttribute('aria-pressed',String(cut));
      $('[data-cam="plus"]').disabled=zoom>=2.25;
      $('[data-cam="minus"]').disabled=zoom<=.75;
    }
    $$('.tw-machine [data-cam]').forEach(b=>b.onclick=()=>camera(b.dataset.cam));
    $$('.tw-settings input').forEach(input=>input.oninput=()=>update(input.id==='vl-in-j'));
    $('#tw-chart').onclick=e=>{const b=e.target.closest('[data-level]');if(b)select(Number(b.dataset.level));};
    $('#tw-prev').onclick=()=>select(i-1);$('#tw-next').onclick=()=>select(i+1);
    $('#vl-default').onclick=()=>{
      for(const [k,,,max,,d] of ex.controls){
        const elem=$('#vl-in-'+k);elem.max=max;elem.value=d;
      }
      update(true);camera('reset');
    };
    $('#vl-share').onclick=()=>{
      const params=ex.controls.map(([k])=>v[k]).join(',');
      copyText(local?[ex.name,...$$('.tw-settings label').map(l=>l.innerText),$('#vl-metrics').innerText,ex.unit,$('#tw-chart').innerText].join('\n'):
        location.href.split('#')[0]+'#lab/'+type+'/'+params);
    };
    update(true);camera('');
    return ()=>renderer.dispose();
  };
})();

