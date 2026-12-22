'use strict';
// Fictional binary isomerisation. Flow rates kmol/h, duties kW, pressures bar.
// A and B have the same molar heat capacity and constant heat of vaporisation.
globalThis.PlantModel=(()=>{
  const cp=150,latent=30000,reference=378.15;
  function adiabatic(F,z,T,P,a){
    // P = Psat(A) * (1 + (a-1)x). At fixed beta, the material balance
    // determines x, then the bubble point gives the equilibrium temperature.
    function state(v){
      const r=LabModels.flash({F,z,v,a});
      const te=1/(1/reference-8.314/latent*Math.log(P/(1+(a-1)*r.x)))-273.15;
      return {...r,v,T:te,error:te+v*latent/cp-T};
    }
    const bubble=state(0);
    if(bubble.error>=0)return {...bubble,x:z,y:null,T,error:0};
    const dew=state(1);
    if(dew.error<=0)return {...dew,x:null,y:z,T:T-latent/cp,error:0};
    let l=0,h=1;
    for(let i=0;i<48;i++){
      const mid=(l+h)/2;
      if(state(mid).error>0)h=mid;else l=mid;
    }
    return state((l+h)/2);
  }
  const fields=[
    ['kind','反应器',['全混釜','平推流管'],0],
    ['Q','进料流量 Q',[4,24,.5],8,'L/min'],
    ['V','反应体积 V',[5,70,1],30,'L'],
    ['k','速率常数 k',[.03,.6,.01],.24,'min⁻¹'],
    ['mode','换热方式',['逆流','并流','旁路'],0],
    ['H','热源入口温度',[90,190,1],155,'℃'],
    ['U','总传热能力 UA',[.02,1,.01],.28,'kW/K'],
    ['P','闪蒸绝压',[.5,2.5,.05],1,'bar'],
    ['a','相对挥发度 α',[1.2,4,.1],2.4,''],
    ['gas','气相去向',['直接收集','吸收塔'],0],
    ['gn','吸收级数',[2,12,1],6,'级'],
    ['gr','液气比 L/G',[.2,3,.05],1.4,''],
    ['liq','液相去向',['直接收集','精馏塔','萃取塔'],1],
    ['ln','分离级数',[4,12,1],8,'级'],
    ['R','回流比 R',[.3,6,.1],2.5,''],
    ['d','馏出比 D/F',[.1,.85,.01],.35,'%'],
    ['lr','溶剂比 S/F',[.1,2,.05],.6,'']
  ];
  function settings(raw=''){
    const args=raw.split(',').map(Number);
    const valid=args.length===fields.length&&fields.every(([k,label,range],i)=>{
      const x=args[i];
      if(typeof range[0]==='string')return Number.isInteger(x)&&x>=0&&x<range.length;
      const [min,max,step]=range,t=(x-min)/step;
      return x>=min&&x<=max&&Math.abs(t-Math.round(t))<1e-6;
    });
    return Object.fromEntries(fields.map(([k,,,d],i)=>[k,valid?args[i]:d]));
  }
  const encode=v=>fields.map(([k])=>v[k]).join(',');
  function simulate(v){
    const F=v.Q*.6,T0=55,reactor=LabModels.reactor(v),z=v.kind?reactor.p:reactor.c;
    const heatIn={H:v.H,C:T0,h:.7,c:F*cp/3600,U:v.mode===2?0:v.U,mode:v.mode===1?1:0};
    const heat=LabModels.heat(heatIn);
    const flash=adiabatic(F,z,heat.cold,v.P,v.a);
    const streams=[];
    const add=(name,total,b,t=null,solvent=0,out=false,recovered=false)=>{
      const stream={name,total:total+solvent,b,t,solvent,out,recovered};
      streams.push(stream);return stream;
    };
    add('原料 A',F,0,T0);add('反应器出口',F,F*z,T0);
    add(v.mode===2?'旁路出口':'换热器出口',F,F*z,heat.cold);
    const {V,L,x,y,T}=flash;
    const vb=V*(y??0),lb=L*(x??0);
    add('闪蒸气相',V,vb,T,0,!v.gas,!v.gas);
    add('闪蒸液相',L,lb,T,0,!v.liq,false);
    let gas=null,liquid=null;
    if(v.gas&&V>0){
      // All carrier ratios use solute-free molar flows in the process view.
      const carrier=V-vb,solvent=carrier*v.gr;
      gas=TowerModels.absorption({N:v.gn,r:v.gr,m:1.1,z:vb/carrier});
      const captured=vb*gas.recovery;
      add('吸收剂入口',0,0,null,solvent);
      add('净气',V-captured,vb-captured,null,0,true);
      add('富吸收液',captured,captured,null,solvent,true,true);
    }
    if(v.liq===1&&L>0){
      liquid=TowerModels.distillation({N:v.ln,j:Math.ceil(v.ln/2),z:x,a:v.a,R:v.R,d:v.d});
      add('塔顶馏出',L*v.d,L*v.d*liquid.top,null,0,true,true);
      add('塔底釜液',L*(1-v.d),L*(1-v.d)*liquid.bottom,null,0,true);
    }else if(v.liq===2&&L>0){
      const carrier=L-lb,solvent=carrier*v.lr;
      liquid=TowerModels.extraction({N:v.ln,r:v.lr,m:1.8,z:lb/carrier});
      const captured=lb*liquid.recovery;
      add('萃取剂入口',0,0,null,solvent);
      add('萃取液',captured,captured,null,solvent,true,true);
      add('萃余液',L-captured,lb-captured,null,0,true);
    }
    const sum=(test,key)=>streams.reduce((a,s)=>a+(test(s)?s[key]:0),0);
    const product=sum(s=>s.recovered,'b'),bError=sum(s=>s.out,'b')-F*z;
    const error=sum(s=>s.out,'total')-F-sum(s=>!s.out,'solvent');
    return {F,reactor,z,heatIn,heat,flash,gas,liquid,streams,product,bError,error,recovery:product/(F*z)};
  }
  return {fields,settings,encode,simulate,adiabatic};
})();

globalThis.PlantLab=(()=>{
  const tau=2*Math.PI,clamp=(v,l,h)=>Math.min(h,Math.max(l,v));
  const fmt=(n,k=2)=>n==null?'—':Number(n.toFixed(k)).toString(),pct=n=>n==null?'—':fmt(n*100,1)+'%';
  const blue='#62c6ff',green='#46f2c0',warm='#ff9259',gold='#ffd477',snow='#d9efff';
  // Orthographic camera. Draw rings, solids, streams and particles in the same
  // world coordinates, with local depth sorting for the transparent internals.
  function render(canvas,type,v,g,cam,t,small=false){
    const c=canvas.getContext('2d'),W=canvas.clientWidth,H=canvas.clientHeight;
    if(!W||!H)return;
    const ratio=Math.min(devicePixelRatio||1,small?1.35:2);
    if(canvas.width!==Math.round(W*ratio)||canvas.height!==Math.round(H*ratio)){
      canvas.width=Math.round(W*ratio);canvas.height=Math.round(H*ratio);
    }
    c.setTransform(ratio,0,0,ratio,0,0);c.clearRect(0,0,W,H);c.lineCap='round';c.lineJoin='round';
    const yaw=cam.yaw,pitch=cam.pitch,ca=Math.cos(yaw),sa=Math.sin(yaw),sp=Math.sin(pitch),cp=Math.cos(pitch);
    const tube=type==='heat'||type==='pfr';
    const s=cam.zoom*Math.min(W/(small?(tube?470:315):(tube?590:460)),H/(small?(tube?325:344):(tube?370:390))),X=W/2,Y=H/2;
    const p=(x,y,z=0)=>[X+s*(ca*x-sa*z),Y+s*(cp*y+(sa*x+ca*z)*sp),cp*(sa*x+ca*z)-sp*y];
    const ring=(r,ang,y)=>p(r*Math.cos(ang),y,r*Math.sin(ang));
    function path(points,color,width,dash=0,offset=0){
      c.beginPath();c.moveTo(...points[0].slice(0,2));
      for(let i=1;i<points.length;i++)c.lineTo(points[i][0],points[i][1]);
      c.strokeStyle=color;c.lineWidth=Math.max(.5,width*s);
      if(dash){c.setLineDash([dash*s,1.5*dash*s]);c.lineDashOffset=-offset*s;}
      c.stroke();if(dash)c.setLineDash([]);
    }
    function oval([x,y],rx,ry,color,border,w=1){
      c.beginPath();c.ellipse(x,y,rx*s,ry*s,0,0,tau);
      if(color){c.fillStyle=color;c.fill();}
      if(border){c.strokeStyle=border;c.lineWidth=s*w;c.stroke();}
    }
    function tag([x,y],str,color,align='center'){
      if(small||cam.zoom>1.26)return;
      c.font=`600 ${W<470?11:14}px 'Segoe UI','Microsoft YaHei',sans-serif`;
      c.textAlign=align;c.textBaseline='middle';
      const w=c.measureText(str).width;
      const start=clamp(x-(align==='left'?0:align==='right'?w:w/2),6,W-w-6);
      c.textAlign='left';c.lineWidth=4;c.strokeStyle='#0a2039';c.strokeText(str,start,y);
      c.fillStyle=color;c.fillText(str,start,y);
    }
    const steel=['#314e69','#b3d0e6','#ecf8ff','#8aabc6','#597c9d','#364f69','#b3cde0'];
    const glass=['#8ed8ff77','#7ad3ff2b','#e5ffff38','#71caff07','#4f92d014','#1a70bb42','#97e8ff85'];
    function shade(start,end,colors){
      const grad=c.createLinearGradient(start[0],start[1],end[0],end[1]);
      colors.forEach((col,i)=>grad.addColorStop(i/(colors.length-1),col));return grad;
    }
    function cylinder(y,h,r,colors,top,edge='#b8e5ff97'){
      const a=p(0,y),b=p(0,y+h),w=r*s,e=w*sp;
      c.beginPath();c.ellipse(X,b[1],w,e,0,0,Math.PI);
      c.lineTo(X-w,a[1]);c.ellipse(X,a[1],w,e,0,Math.PI,tau);c.closePath();
      c.fillStyle=typeof colors==='string'?colors:shade([X-w,0],[X+w,0],colors);c.fill();
      c.strokeStyle=edge;c.lineWidth=s;c.stroke();
      oval(a,r,r*sp,top,edge);
    }
    function pipe(pts,col=blue,speed=1,d=15){
      const points=pts.map(q=>p(...q));
      path(points,'#8eacc7',d+3);path(points,'#193e5d',d);path(points,col+'55',d-3);
      if(speed)path(points,col,d*.38,10,t*35*speed);
    }
    function sphere(pt,col,r){
      oval(pt,r,r,col+'c9','#d0f5ff87',.6);
      oval([pt[0]-r*s*.3,pt[1]-r*s*.32],r*.34,r*.28,'#ffffffce');
    }
    function flange(y,r){
      cylinder(y,8,r,steel,'#819bae');
      for(let i=0;i<18;i++){
        const a=i*tau/18;
        if(Math.sin(a+yaw)>0)oval(ring(r,a,y+4),1.8,2,'#243c51','#daedff');
      }
    }
    function pad(w,h,y){
      oval(p(0,y),w,h,'#030c1c55');
      for(const a of [.2,2.3,4.4]){
        path([ring(w*.57,a,y-42),ring(w*.63,a,y)],'#8baac4',10);
        oval(ring(w*.63,a,y),12,4,'#92adc3');
      }
    }
    function wall(r,y,h,liquid,color){
      oval(p(0,y+h),r,26,shade([X-r*s,0],[X+r*s,0],steel));
      oval(p(0,y),r,26,shade([X-r*s,0],[X+r*s,0],steel));
      cylinder(y,h,r,'#133757','#749ab6');
      cylinder(liquid,y+h-liquid-1,r-2,color+'52',color+'9e',color+'99');
      for(let i=0;i<6;i++){
        const a=i*Math.PI/3;
        if(Math.sin(a+yaw)<0)path([ring(r,a,y),ring(r,a,y+h)],'#9ec7ed44',2);
      }
    }
    function shell(r,y,h){
      cylinder(y,h,r,cam.cut?glass:steel,shade([X-r*s,0],[X+r*s,0],steel));
      flange(y-3,r+6);flange(y+h-6,r+6);
      const a=Math.PI*.65,port=ring(r,a,y+h*.35);
      if(Math.sin(a+yaw)>.12){
        oval(port,11*Math.sin(a+yaw),11,'#21435e','#bcd9ee',3);
        oval(port,6*Math.sin(a+yaw),6,'#55b6e9');
      }
    }
    function tank(){
      const mixer=type==='reactor',r=mixer?92:78,top=mixer?-80:-116,h=mixer?190:228;
      const level=mixer?-31:37,rate=mixer?Math.sqrt(v.Q/5):Math.sqrt(v.F/100);
      const x=mixer?g.c:g.x;
      const fluid=mixer?`rgb(${Math.round(47-15*x)},${Math.round(127+100*x)},${Math.round(244-55*x)})`:null;
      pad(110,18,157);
      const inlet=mixer?-58:-15;
      pipe([[-203,inlet],[-r,inlet]],blue,rate);
      if(mixer)pipe([[r,84],[204,84]],green,rate);
      else{
        pipe([[0,-134],[0,-165],[190,-165]],gold,g.V?Math.sqrt(g.V/30):0);
        pipe([[0,125],[0,155],[190,155]],blue,g.L?Math.sqrt(g.L/65):0);
      }
      wall(r,top,h,level,mixer?'#26baca':'#338cff');
      if(mixer){
        const ang=t*2.6;
        path([p(0,-130),p(0,80)],'#859eb2',9);path([p(-2,-125),p(-2,80)],'#d9eaff',2);
        if(cam.cut)cylinder(level,1,r-4,'#b0ebff25',fluid);
        for(let k=0;k<4;k++){
          const a=k*Math.PI/2+.3;
          path([ring(84,a,-30),ring(84,a,88)],'#96b7ce88',9);
        }
        for(let i=0;i<4;i++){
          const a=ang+i*tau/4;
          path([ring(3,a,61),ring(56,a,61)],'#c6e1ee',6);
          path([ring(32,a,59),ring(56,a,62)],'#87adcf',14);
          path([ring(32,a,54),ring(56,a,57)],'#dfecfa',2);
        }
        cylinder(51,17,15,steel,'#d9eeff');
        const cloud=Array.from({length:100},(_,i)=>{
          const theta=i*2.39996+t*(.73+.07*(i%7)),phi=i*1.5+t*1.24;
          return [ring(48+29*Math.sin(phi),theta,35+56*Math.cos(phi)+5*Math.sin(theta)),(i*37%100+.5)/100<x?green:blue];
        }).sort((a,b)=>a[0][2]-b[0][2]);
        for(const [pt,col] of cloud)sphere(pt,col,3.6+.01*pt[2]);
        shell(r,top,h);
        cylinder(-164,42,31,steel,'#8aaec9');cylinder(-124,8,37,steel,'#c4d8e5');
        for(let i=0;i<16;i++){
          const a=i*tau/16;if(Math.sin(a+yaw)>0)path([ring(31,a,-160),ring(31,a,-128)],'#446786',3);
        }
        path([p(0,-115),p(0,-94)],'#bfd3e5',12);
        tag(p(-165,inlet-22),'进料 A',blue);tag(p(162,61),'转化 '+pct(x),green);
      }else{
        for(let i=0;i<50;i++){
          const f=(t*rate*.48+i*.618)%1;
          const a=i*2.39996,rad=16+(i*17%49);
          if(g.V>0){
            const pt=ring(rad,a,28-136*f);
            sphere(pt,(i*17%50+.5)/50<g.y?gold:snow,2.3+(i%4)*.5);
          }
          sphere(ring(rad,a+t*.4,44+(i*19%59)+4*Math.sin(t*2+i)),(i*13%50+.5)/50<x?gold:blue,3);
        }
        for(let i=0;i<17;i++){
          const f=(i*.618+t*rate)%1;
          sphere(p(-75+73*f,inlet+47*f*f,(i%5-2)*f*13),blue,2.8);
        }
        cylinder(-87,6,74,'#b4d4e390','#83afc166');
        for(let i=-5;i<=5;i++){
          const z=Math.sqrt(70**2-(i*12)**2);path([p(i*12,-87,z),p(i*12,-87,-z)],'#cfe7f594',1.5);
        }
        shell(r,top,h);
        tag(p(-157,-43),'进料 '+fmt(v.F,1),blue);
        tag(p(144,-136),'气 '+fmt(g.V,2),gold);tag(p(143,132),'液 '+fmt(g.L,2),blue);
      }
    }

    function exchanger(){
      const par=v.mode===1,dir=par?1:-1;
      const edge=(x,a,r)=>p(x,Math.sin(a)*r,Math.cos(a)*r);
      const bar=(x,r)=>Array.from({length:49},(_,k)=>edge(x,k*tau/48,r));
      const ends=[-178,178];
      for(const x of [-117,117]){
        path([p(x,42,0),p(x,90,0)],'#738da6',18);
        path([p(x,90,-42),p(x,90,42)],'#91acc2',12);
      }
      pipe([[-255,0],[255,0]],warm,Math.sqrt(v.h),32);
      pipe([[-dir*205,-130],[-dir*129,-130],[-dir*129,-51]],blue,Math.sqrt(v.c));
      pipe([[dir*129,51],[dir*129,130],[dir*205,130]],blue,Math.sqrt(v.c));
      function surface(radius,colors){
        const a=p(-178,0),b=p(178,0),angle=Math.atan2(b[1]-a[1],b[0]-a[0]);
        const d=Math.hypot(b[0]-a[0],b[1]-a[1]);
        c.save();c.translate(X,Y);c.rotate(angle);
        const r=radius*s;
        c.fillStyle=shade([0,-r],[0,r],colors);
        c.fillRect(-d/2,-r,d,2*r);c.restore();
      }
      function ribbon(a){
        const track=Array.from({length:30},(_,i)=>edge(dir*(i*356/29-178),a,42));
        path(track,'#2bace14d',8);
        path(track,blue,3,8,t*40*Math.sqrt(v.c));
      }
      for(let i=0;i<9;i++)if(Math.cos(i*tau/9)<0)ribbon(i*tau/9);
      surface(22,['#aa512d','#ff935a','#ffcc94','#e55927','#8a4029']);
      for(let i=0;i<32;i++){
        const u=(i/32+t*.25*Math.sqrt(v.h))%1;
        const q=edge(u*356-178,i*1.9,10);
        sphere(q,g.at(u)[0]>(v.H+g.hot)/2?'#ffe5a9':'#ffae79',3.4);
      }
      for(let i=0;i<9;i++)if(Math.cos(i*tau/9)>=0)ribbon(i*tau/9);
      surface(56,cam.cut?glass:steel);
      for(const x of ends){
        path(bar(x,56),'#415c79',14);path(bar(x,56),'#b6cbdc',8);
        path(bar(x+5,54),'#6894af',3);
        for(let k=0;k<10;k++)sphere(edge(x,k*tau/10,57),'#c4d8e8',3);
      }
      tag(p(-218,-37),'热入 '+v.H+'°',warm);
      tag(p(218,-37),'热出 '+fmt(g.hot,1)+'°',warm);
      tag(p(-dir*160,-159),'冷入 '+v.C+'°',blue);
      tag(p(dir*160,157),'冷出 '+fmt(g.cold,1)+'°',blue);
    }
    function coil(){
      // Constant-radius helical PFR. The first-order survival probability
      // of A decreases exponentially with axial residence time.
      const helix=u=>p(345*(u-.5),82*Math.sin(tau*u*5),82*Math.cos(tau*u*5));
      pipe([[-250,0,82],[-172,0,82]],blue,1);
      pipe([[172,0,82],[250,0,82]],green,1);
      const sections=Array.from({length:160},(_,k)=>{
        const u=k/160,a=helix(u),b=helix((k+1)/160);
        return {d:(a[2]+b[2])/2,a,b,u};
      });
      for(const {a,b,u} of sections.sort((a,b)=>a.d-b.d)){
        const x=1-Math.exp(-g.d*u);
        path([a,b],'#8aaec8',24);
        path([a,b],cam.cut?`rgb(41,${Math.round(123+x*94)},${Math.round(242-57*x)})`:'#7899b3',20);
        path([[a[0],a[1]-s*5],[b[0],b[1]-s*5]],'#c8efff65',4);
      }
      if(cam.cut)for(let i=0;i<85;i++){
        const u=(t*.065*Math.sqrt(v.Q/5)+i/85)%1,pt=helix(u);
        if(pt[2]>-10)sphere(pt,(i*37%85)/85<Math.exp(-g.d*u)?'#a7deff':green,4);
      }
      tag(p(-184,-122),'进料 A',blue);tag(p(171,-122),'转化 '+pct(g.p),green);
    }
    function tower(){
      const levels=g?.stages||[];
      pad(102,14,150);wall(67,-122,244,96,'#118bd2');
      for(let i=levels.length-1;i>=0;i--){
        const h=205/levels.length,y=-90+i*h;
        cylinder(y,4,64,steel,'#31b4bd');
        for(let k=0;k<8;k++){
          const a=k*2.4+i,pt=ring(15+k*6,a,y-((t*45+i*13+k*9)%h));
          sphere(pt,type==='extraction'?green:gold,3.6);
        }
      }
      shell(67,-122,244);
    }
    if(type==='heat')exchanger();
    else if(type==='pfr')coil();
    else if(type==='flash'||type==='reactor')tank();
    else tower();
  }
  function engine(host,paint){
    let id=0,t=0,prev=0,inView=true,shown=true,alive=true;
    const cam={yaw:-.29,pitch:.23,zoom:1,cut:true,auto:false,running:!matchMedia('(prefers-reduced-motion: reduce)').matches};
    function tick(now){
      id=0;if(!alive||!shown||!inView)return;
      const dt=Math.min(.075,(now-prev)/1000);
      if(dt>=.032){
        prev=now;
        if(cam.running)t+=dt;
        if(cam.auto)cam.yaw+=dt*.44;
        paint(cam,t);
      }
      if(cam.running||cam.auto)id=requestAnimationFrame(tick);
    }
    function draw(){
      if(!alive||!shown||!inView)return;
      paint(cam,t);
      if(!id&&(cam.running||cam.auto))id=requestAnimationFrame(tick);
    }
    const resize=new ResizeObserver(draw);resize.observe(host);
    const watch=new IntersectionObserver(([e])=>{inView=e.isIntersecting;if(inView)draw();});watch.observe(host);
    return {cam,draw,visible:on=>{shown=on;draw();},dispose:()=>{alive=false;resize.disconnect();watch.disconnect();cancelAnimationFrame(id);}};
  }
  let previous='';
  function device(page){
    const box=$('#pl-view'),rx=page==='reactor';
    box.innerHTML=`<div class="tw-stage pl-device">
      <div class="tw-view">${rx?'<button data-model="reactor">全混釜</button><button data-model="pfr">平推流管</button>':'<b>3D 剖视</b>'}<div></div><a href="#lab/plant">打开生产流程 →</a></div>
      <canvas tabindex="0" aria-label="三维设备，拖动或使用方向键旋转"></canvas>
      <div class="tw-live"></div><div class="tw-view"><button data-view="auto">自动旋转</button><button data-view="cut">剖视</button><div></div><button data-view="minus" aria-label="缩小">−</button><button data-view="plus" aria-label="放大">＋</button><button data-view="reset">复位</button></div>
      <div class="tw-legend"><span>${rx?'蓝色 A · 绿色 B':page==='heat'?'橙色内管热流 · 蓝色环隙冷流':'黄色为轻组分 · 流量 kmol/h'}</span><span>拖动旋转</span></div></div>`;
    const canvas=$('canvas',box);
    let v,g,mode=page,drag;
    const e=engine(canvas,(cam,t)=>{if(v)render(canvas,mode,v,g,cam,t);});
    const cam=e.cam;
    function refresh(){
      if(!g)return;
      $('.tw-live',box).textContent=rx?(mode==='pfr'?'平推流管  '+pct(g.p):'全混釜  '+pct(g.c))+'　·　空间时间 '+fmt(g.tau)+' min':
        page==='heat'?(v.mode?'并流':'逆流')+'　·　换热量 '+fmt(g.q)+' kW　·　效能 '+pct(g.e):
          '进料 '+fmt(v.F)+'　→　气相 '+fmt(g.V)+' ＋ 液相 '+fmt(g.L);
      $$('[data-model]',box).forEach(b=>b.setAttribute('aria-pressed',String(mode===b.dataset.model)));
      for(const k of ['auto','cut'])$('[data-view="'+k+'"]',box).setAttribute('aria-pressed',String(cam[k]));
      $('[data-view="minus"]',box).disabled=cam.zoom<=.75;
      $('[data-view="plus"]',box).disabled=cam.zoom>=2;
      e.draw();
    }
    for(const b of $$('[data-view],[data-model]',box))b.onclick=()=>{
      const k=b.dataset.view;
      if(b.dataset.model)mode=b.dataset.model;
      if(k==='auto'||k==='cut')cam[k]=!cam[k];
      if(k==='plus'||k==='minus')cam.zoom=clamp(cam.zoom+(k==='plus'?.25:-.25),.75,2);
      if(k==='reset')Object.assign(cam,{yaw:-.29,pitch:.23,zoom:1,auto:false,cut:true});
      refresh();
    };
    canvas.onpointerdown=ev=>{
      if(ev.button!==0)return;canvas.setPointerCapture(ev.pointerId);
      drag=[ev.clientX,ev.clientY,cam.yaw,cam.pitch];cam.auto=false;refresh();
    };
    canvas.onpointermove=ev=>{
      if(!drag)return;
      cam.yaw=drag[2]+(ev.clientX-drag[0])*.012;
      cam.pitch=clamp(drag[3]-(ev.clientY-drag[1])*.004,.04,.65);e.draw();
    };
    canvas.onpointerup=canvas.onpointercancel=()=>drag=null;
    canvas.onkeydown=ev=>{
      if(!ev.key.startsWith('Arrow'))return;
      ev.preventDefault();cam.yaw+=(ev.key==='ArrowRight'?1:ev.key==='ArrowLeft'?-1:0)*.18;
      cam.pitch=clamp(cam.pitch+(ev.key==='ArrowUp'?.06:ev.key==='ArrowDown'?-.06:0),.04,.65);e.draw();
    };
    return {...e,run:on=>{cam.running=on;e.draw();},update:params=>{v=params;g=LabModels[page](v);refresh();}};
  }


  function line(raw,{play,source,note,metric,ico}){
    const M=PlantModel,local=location.protocol==='file:';
    let v=M.settings(raw||previous),g,selected=0;
    const groups=[['反应器','kind Q V k'],['换热器','mode H U'],['闪蒸罐','P a'],['气相支路','gas gn gr'],['液相支路','liq ln R d lr']];
    const params=groups.map(([name,keys],idx)=>`<div class="pl-group" data-group="${idx}" hidden>${keys.split(' ').map(key=>{
      const [,label,r]=M.fields.find(([k])=>k===key);
      return typeof r[0]==='string'?`<div class="pl-option"><b>${label}</b><div class="vl-mode">${r.map((x,i)=>`<button data-key="${key}" data-opt="${i}">${x}</button>`).join('')}</div></div>`:
        `<label><span class="vl-row">${label}<output id="pl-o-${key}"></output></span><input type="range" min="${r[0]}" max="${r[1]}" step="${r[2]}" data-var="${key}" aria-label="${label}"></label>`;
    }).join('')}</div>`).join('');
    const nodes=groups.map(([name],i)=>`<button class="pl-node" data-node="${i}" aria-label="配置${name}"><small>${['01','02','03','气相','液相'][i]}</small><strong></strong><canvas aria-hidden="true"></canvas><span></span></button>`).join('');
    $('.vl-work').innerHTML=`<div class="panel pl-line">
      <header class="vl-row vl-cap"><div><h2>连续生产流程 <span class="tw-tag">3D</span></h2><span>原料 A → 轻组分 B　·　点选设备调整工况</span></div>
      <div class="vl-row"><button class="link" id="pl-pause"></button><button class="link" id="pl-share">${icon('copy',16)}${local?'复制数据':'分享工况'}</button></div></header>
      <div class="pl-presets"><b>连接方案</b><button data-train="0">气液收集</button><button data-train="1">气相收集 ＋ 精馏</button><button data-train="2">吸收 ＋ 萃取</button><a class="link" href="#lab/flowsheet">自由搭建流程 →</a></div>
      <div class="pl-map"><svg aria-hidden="true"></svg>${nodes}</div>
      <div id="vl-metrics"></div></div>
      <div class="pl-panels">
        <section class="panel vl-params pl-edit">
          <div class="vl-row"><h3 id="pl-heading"></h3><button class="link" id="pl-reset">重置全流程</button></div>${params}
          <div class="vl-row pl-foot"><button class="link" id="pl-prev">← 上一台</button><button class="link" id="pl-next">下一台 →</button></div>
        </section>
        <article class="panel vl-learn pl-info"><h3>工况分析</h3><p id="pl-desc"></p><div class="vl-math" id="pl-calc"></div>
          <div id="pl-split"></div><div id="pl-balance"></div><p id="pl-target"></p></article>
      </div>
      <section class="panel pl-streams"><div class="vl-row"><h3>物流明细</h3><button class="link" id="pl-download">导出 CSV ↓</button></div>
      <p>流量单位为 kmol/h，浓度按含溶剂的总摩尔流量计算。星号标记计入回收的产品。</p>
      <div class="pl-scroll"><table><thead><tr><th>物流</th><th>总流量</th><th>A</th><th>B</th><th>溶剂</th><th>B 摩尔分数</th><th>温度 / ℃</th></tr></thead><tbody></tbody></table></div></section>
      <details class="panel pl-meta"><summary>模型假设与衡算方法</summary>
      <p>假想二元体系，纯 A 在 55 ℃ 下等温一级异构化为轻组分 B，A、B 为 1∶1 转化。液相摩尔密度取 10 mol/L，热源热容流率取 0.7 kW/K。换热时保持足够压力以维持液相，随后节流至闪蒸压力。</p>
      <p>两组分的定压摩尔热容均取 150 kJ/(kmol·K)，汽化潜热取 30,000 kJ/kmol。A 在 1 bar 的沸点设为 105 ℃，用恒定汽化热的克劳修斯–克拉佩龙关系估算蒸气压，B 的饱和蒸气压为 A 的 α 倍。联立拉乌尔定律、物料衡算和绝热能量衡算求汽化率 β，T出口 = T入口 − 200β。</p>
      <p>精馏前调至饱和液体，进料板取塔中部，全凝、部分再沸。吸收和萃取按无溶质载体摩尔流量计算，假定 A 不转移、溶剂不流失，理想线性平衡比 Y/X 分别为 1.1、1.8。各塔使用新鲜溶剂或独立公用工程。只计算换热器与闪蒸的热量关系，未计算塔器能耗、压降和启动过程。</p>
      <p>总流量衡算包含新增溶剂。回收率分母为反应生成的 B，分子为标星出口中 B 的合计，富溶剂仍需进一步分离。</p>
      </details>${note('假想物系的稳态教学模拟。流动动画表示物流方向，设备切换后重新计算稳态。',source('LearnChemE · 绝热闪蒸衡算','https://learncheme.com/quiz-yourself/interactive-self-study-modules/flash-separations/flash-separations-summary/'))}`;
    const board=$('.pl-map'),buttons=$$('.pl-node'),canvases=buttons.map(b=>$('canvas',b));
    let models=[];
    const e=engine(board,(cam,t)=>{
      models.forEach(([kind,params,result],i)=>{
        const canvas=canvases[i];
        if(!kind){
          const c=canvas.getContext('2d');
          canvas.width=240;canvas.height=120;
          c.clearRect(0,0,240,120);c.lineWidth=5;c.strokeStyle='#97c5de';c.fillStyle='#2d576f';
          if(i===1){
            c.setLineDash([13,7]);c.lineDashOffset=-t*38;
            c.beginPath();c.moveTo(24,60);c.lineTo(207,60);c.stroke();
          }else{
            c.beginPath();c.roundRect(55,22,130,82,16);c.fill();c.stroke();
            c.fillStyle=i===3?'#edb756':'#579eec';c.fillRect(61,60,118,30);
            c.fillStyle='#a8c4dd';c.fillRect(104,4,32,18);
          }
        }else render(canvas,kind,params,result,cam,t,true);
      });
    });
    function connect(){
      const width=board.clientWidth,height=board.clientHeight;
      const rects=buttons.map(b=>({x:b.offsetLeft,y:b.offsetTop,w:b.offsetWidth,h:b.offsetHeight}));
      const svg=$('svg',board);svg.setAttribute('viewBox','0 0 '+width+' '+height);
      svg.innerHTML=[[0,1,green,true],[1,2,green,true],[2,3,gold,g.flash.V>0],[2,4,blue,g.flash.L>0]].map(([a,b,col,active])=>{
        const r=rects[a],q=rects[b],down=q.y>r.y+r.h;
        const x=down?r.x+r.w*(b===3?.33:.68):r.x+r.w,y=down?r.y+r.h:r.y+r.h*(b===3?.29:b===4?.71:.5);
        const u=down?q.x+q.w*.5:q.x,w=down?q.y:q.y+q.h*.5;
        const d=down?`M${x} ${y} V${y+(w-y)*(b===3?.34:.67)} H${u} V${w}`:`M${x} ${y} H${(x+u)/2} V${w} H${u}`;
        const tip=down?`M${u-5} ${w-10}l5 7 5 -7`:`M${u-10} ${w-5}l7 5 -7 5`;
        return `<path d="${d}" stroke="#355775" stroke-width="7"/><path d="${d}" stroke="${active?col:'#52677c'}" stroke-width="3" ${active?'class="pl-run"':''}/><path d="${tip}" stroke="${active?col:'#52677c'}" stroke-width="2.6"/>`;
      }).join('');
    }
    const observer=new ResizeObserver(connect);observer.observe(board);
    const rows=()=>g.streams.map(s=>[(s.recovered?'★ ':'')+s.name,s.total,s.total-s.b-s.solvent,s.b,s.solvent,s.total?s.b/s.total:null,s.t]);
    function panel(){
      const {reactor,heat,flash,gas,liquid}=g;
      const contents=[
        [`纯 A 以 ${v.Q} L/min 进入${v.kind?'平推流管':'全混釜'}，转化为 B。试着切换反应器，观察闪蒸气相的流量和成分变化。`,
          `空间时间 ${fmt(reactor.tau)} min　·　生成 B ${fmt(g.F*g.z,3)} kmol/h<br>同一工况下，全混釜转化 ${pct(reactor.c)}，平推流管转化 ${pct(reactor.p)}。`],
        [v.mode===2?'反应液绕过换热器，直接进入闪蒸罐。切回并流或逆流可以恢复加热。':'反应液在换热器冷侧升温，随后降压闪蒸。增大 UA 或提高热源温度，观察气相流量。',
          `工艺流体 55 → ${fmt(heat.cold)} ℃　·　热负荷 ${fmt(heat.q)} kW<br>${v.mode===2?'旁路已开启':'热源 '+v.H+' → '+fmt(heat.hot)+' ℃　·　换热效能 '+pct(heat.e)}`],
        [flash.V?'闪蒸时，部分液体汽化吸热。气相富集轻组分 B，液相继续送往下游。':'当前进料未达到泡点，气相支路没有流量。降低闪蒸压力或提高换热器出口温度可以促进汽化。',
          `绝热闪蒸 ${fmt(heat.cold)} → ${fmt(flash.T)} ℃　·　汽化率 ${pct(flash.v)}<br>气相 B ${pct(flash.y)}　·　液相 B ${pct(flash.x)}`],
        [!flash.V?'当前无气相进料，吸收塔待机。':gas?'气相 B 被新鲜吸收剂捕集，未吸收的 A 和 B 从塔顶排出。液气比按不含 B 的摩尔流量计算。':'气相直接进入收集罐。切换到吸收塔，可比较气体直接回收与富液捕集的区别。',
          `气相进料 ${fmt(flash.V,3)} kmol/h　·　B 占 ${pct(flash.y)}<br>${gas?'吸收率 '+pct(gas.recovery)+'　·　吸收因子 '+fmt(gas.factor):'气相携带 B '+fmt(flash.V*flash.y,3)+' kmol/h'}`],
        [v.liq===1?'液相经调温后进入精馏塔。回流比和馏出比共同影响塔顶纯度与回收量。':v.liq===2?'液相与新鲜轻溶剂逆流接触。回收的 B 随富溶剂流出，尚未脱除溶剂。':'液相单独收集为残液。选择精馏塔或萃取塔，可进一步回收其中的 B。',
          `液相进料 ${fmt(flash.L,3)} kmol/h　·　B 占 ${pct(flash.x)}<br>${!liquid?'未接分离塔':(v.liq===1?'塔顶 B '+pct(liquid.top):'萃取因子 '+fmt(liquid.factor))+'　·　支路回收率 '+pct(liquid.recovery)}`]
      ];
      $('#pl-heading').textContent=groups[selected][0]+'设置';
      $('#pl-desc').textContent=contents[selected][0];$('#pl-calc').innerHTML=contents[selected][1];
      buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===selected)));
      $$('[data-group]').forEach((el,i)=>el.hidden=i!==selected);
      $('#pl-prev').disabled=selected===0;$('#pl-next').disabled=selected===4;
    }
    function update(){
      g=M.simulate(v);
      previous=M.encode(v);
      for(const btn of $$('[data-train]'))btn.setAttribute('aria-pressed',String(+btn.dataset.train===v.liq&&v.gas===Number(v.liq===2)));
      const {F,z,reactor,heatIn,heat,flash,gas,liquid}=g;
      const hide={H:v.mode===2,U:v.mode===2,gr:!v.gas,gn:!v.gas,ln:!v.liq,lr:v.liq!==2,R:v.liq!==1,d:v.liq!==1};
      for(const b of $$('[data-key][data-opt]'))b.setAttribute('aria-pressed',String(v[b.dataset.key]===Number(b.dataset.opt)));
      for(const [k,,,d,unit] of M.fields){
        const input=$('[data-var="'+k+'"]');if(!input)continue;
        input.closest('label').hidden=!!hide[k];input.value=v[k];
        const val=unit==='%'?pct(v[k]):v[k]+' '+unit;
        $('#pl-o-'+k).textContent=val;input.setAttribute('aria-valuetext',val);
      }
      models=[[v.kind?'pfr':'reactor',v,reactor],[v.mode===2?null:'heat',heatIn,heat],['flash',{F:F*15},flash],
        [gas?'absorption':null,v,gas],[liquid?(v.liq===1?'distillation':'extraction'):null,v,liquid]];
      const labels=[
        [v.kind?'平推流管':'全混釜','转化 '+pct(z)],
        [v.mode===2?'换热旁路':'换热器',fmt(heat.cold,1)+' ℃'],
        ['闪蒸罐','汽化 '+pct(flash.v)],
        [v.gas?'吸收塔':'气相收集',!flash.V?'无气相':gas?'吸收 '+pct(gas.recovery):'B 占 '+pct(flash.y)],
        [['残液收集','精馏塔','萃取塔'][v.liq],liquid?(v.liq===1?'塔顶 B '+pct(liquid.top):'萃取 '+pct(liquid.recovery)):'B 占 '+pct(flash.x)]
      ];
      buttons.forEach((b,i)=>{$('strong',b).textContent=labels[i][0];$('span',b).textContent=labels[i][1];});
      $('#vl-metrics').innerHTML=metric('进料 A · kmol/h',fmt(F))+metric('回收 B · kmol/h',fmt(g.product,3),'var(--blue)')+metric('生成 B 的回收率',pct(g.recovery),'var(--aqua)');
      $('#pl-balance').textContent=Math.max(Math.abs(g.error),Math.abs(g.bError))<1e-7?'✓ 总摩尔流量与 B 衡算闭合':'请核对物流衡算';
      const vap=flash.V*(flash.y??0)*(gas?gas.recovery:1)/(F*z);
      const parts=[['气相回收',vap,'#df9131'],['液相回收',g.recovery-vap,'#039888'],['未回收',1-g.recovery,'#95a9c2']];
      $('#pl-split').innerHTML='<b>生成的 B 去向</b><div class="pl-bar">'+parts.map(([,fraction,color])=>`<i style="width:${Math.max(0,fraction)*100}%;background:${color}"></i>`).join('')+'</div><div class="pl-keys">'+parts.map(([label,fraction,color])=>`<span><i style="background:${color}"></i>${label} ${pct(Math.max(0,fraction))}</span>`).join('')+'</div>';
      $('#pl-target').textContent='回收出口　'+(g.streams.filter(s=>s.recovered&&s.total>0).map(s=>s.name).join('、')||'未收集 B')+'。';
      $('.pl-scroll tbody').innerHTML=rows().map(row=>'<tr>'+row.map((x,i)=>'<td>'+(i===0?x:i===5?pct(x):fmt(x,i===6?1:4))+'</td>').join('')+'</tr>').join('');
      panel();connect();e.draw();
    }
    function run(){
      board.classList.toggle('pl-stop',!e.cam.running);
      $('#pl-pause').innerHTML=play(e.cam.running)+'流动';e.draw();
    }
    buttons.forEach((b,i)=>b.onclick=()=>{selected=i;panel();});
    for(const b of $$('[data-train]'))b.onclick=()=>{
      v.liq=+b.dataset.train;v.gas=Number(v.liq===2);selected=v.liq===2?3:4;update();
    };
    for(const b of $$('[data-key][data-opt]'))b.onclick=()=>{v[b.dataset.key]=Number(b.dataset.opt);update();};
    for(const r of $$('[data-var]'))r.oninput=()=>{v[r.dataset.var]=Number(r.value);update();};
    $('#pl-prev').onclick=()=>{selected--;panel();};$('#pl-next').onclick=()=>{selected++;panel();};
    $('#pl-pause').onclick=()=>{e.cam.running=!e.cam.running;run();};
    $('#pl-reset').onclick=()=>{v=M.settings();selected=0;update();};
    function report(){
      const arr=[['物流','总流量 kmol/h','A kmol/h','B kmol/h','溶剂 kmol/h','B 摩尔分数','温度 ℃'],...rows(),[],['参数','取值','单位'],...M.fields.map(([k,name,r,,unit])=>[name,typeof r[0]==='string'?r[v[k]]:unit==='%'?v[k]*100:v[k],unit||''])];
      return arr.map(row=>row.map(x=>typeof x==='number'?fmt(x,9):x??'').join(',')).join('\r\n');
    }
    $('#pl-share').onclick=()=>copyText(local?report():location.href.split('#')[0]+'#lab/plant/'+M.encode(v));
    $('#pl-download').onclick=()=>{
      const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff',report()],{type:'text/csv;charset=utf-8'}));
      a.download='plant-streams.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1500);
    };
    update();run();
    return ()=>{observer.disconnect();e.dispose();};
  }
  return {device,line,render};
})();

