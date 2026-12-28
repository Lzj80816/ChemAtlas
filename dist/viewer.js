'use strict';
function drawingSVG(data,title,save=false){
  const [w,h,paths]=data;
  const factor=save?1200/Math.max(w,h):1;
  return `<svg class="structure" xmlns="http://www.w3.org/2000/svg" width="${Math.ceil(w*factor)}" height="${Math.ceil(h*factor)}" viewBox="-4 -4 ${w} ${h}" role="img" aria-label="${esc(title)}">${paths}</svg>`;
}
function saveBlob(blob,filename){
  const link=document.createElement('a');
  link.href=URL.createObjectURL(blob);link.download=filename;
  document.body.append(link);link.click();link.remove();
  setTimeout(()=>URL.revokeObjectURL(link.href),30000);
}
function viewer(row){
  const [base,full,spatial]=STRUCTURES[row.id];
  const root=$('#viewer'), initial=()=>({yaw:.16,pitch:-.27,zoom:1,x:0,y:0});
  let model=false,expanded=false,pose=initial(),showH=false,frame=0;
  const symbols=Object.keys(row.counts);
  root.innerHTML=`<div class="view-top">
    <div class="segment" aria-label="显示模式">
    <button data-mode="flat" aria-pressed="true">${icon('hex',18)}${spatial?'2D 结构式':'离子组成'}</button>
    ${spatial?`<button data-mode="space" aria-pressed="false">${icon('cube',18)}3D 模型</button>`:''}
    </div>
    <div class="view-actions">${iconButton('download','下载结构式（SVG）','data-op="save"')}${iconButton('expand','全屏查看','data-op="expand"')}</div>
  </div>
  <div class="scene" tabindex="0" aria-label="结构展示区，可使用加减键缩放和方向键移动或旋转"></div>
  <div class="view-foot">
    <div class="view-label"></div>
    <div class="view-controls">${iconButton('minus','缩小','data-op="minus"',18)}${iconButton('plus','放大','data-op="plus"',18)}<i></i>${iconButton('reset','重置视图','data-op="reset"',17)}</div>
  </div>`;
  const scene=$('.scene',root), label=$('.view-label',root);
  const op=name=>$(`[data-op="${name}"]`,root);
  const active=()=>showH && full?full:base;
  let measure;
  function paint(){
    if(!root.isConnected)return;
    if(model){
      drawMolecule($('canvas',scene),spatial,{...pose,...measure?.settings,dark:document.documentElement.dataset.theme==='dark'});
    }else{
      const svg=$('svg',scene);
      svg.style.transform=`translate(${pose.x}px,${pose.y}px) scale(${pose.zoom})`;
      scene.classList.toggle('draggable',pose.zoom>1);
    }
    op('plus').disabled=pose.zoom>=4;op('minus').disabled=pose.zoom<=.5;
  }
  function queue(){cancelAnimationFrame(frame);frame=requestAnimationFrame(paint);}
  function render(){
    pose=initial();measure=null;root.querySelector(".v2measure")?.remove();root.classList.toggle("measuring",model);
    $$('[data-mode]',root).forEach(b=>b.setAttribute('aria-pressed',String((b.dataset.mode==='space')===model)));
    const download=model?'下载模型图片（PNG）':'下载结构式（SVG）';
    op('save').title=download;op('save').setAttribute('aria-label',download);
    scene.classList.toggle('draggable',model);
    if(model){
      label.innerHTML=`<div class="legend">${symbols.map(s=>`<span><i style="background:${ATOM_COLORS[s]||'#91a2ac'}"></i>${s}</span>`).join('')}</div>`;
      scene.innerHTML=`<canvas role="img" aria-label="${esc(row.zh)}三维球棍模型，拖动旋转"></canvas><span class="rotate-hint">拖动旋转</span>`;
      measure=Atlas2.measure(root,spatial,queue);
    }else{
      const data=active();
      scene.innerHTML=drawingSVG(data,row.zh+'结构图');
      const svg=$('svg',scene);
      svg.style.setProperty('--diagram-size',Math.max(165,data[0]*1.65)+'px');
      label.innerHTML=full?`<button class="toggle" role="switch" aria-checked="${showH}" data-op="hydrogen"><span></span>展开氢原子</button>`:
        (!spatial?'仅表示组成比例':'');
    }
    paint();
  }
  function expand(){
    expanded=!expanded;root.classList.toggle('expanded',expanded);
    document.body.classList.toggle('locked',expanded);
    const button=op('expand');button.innerHTML=icon(expanded?'contract':'expand',19);
    button.title=expanded?'退出全屏':'全屏查看';button.setAttribute('aria-label',button.title);
    for(const node of $$('.header,footer,.hero,.details,.more,.related,.candidates'))node.inert=expanded;
    if(expanded)scene.focus({preventScroll:true});else button.focus({preventScroll:true});
    queue();
  }
  function zoom(k){
    const old=pose.zoom;pose.zoom=Math.min(4,Math.max(.5,old*k));
    const scale=pose.zoom<=1?0:pose.zoom/old;
    pose.x*=scale;pose.y*=scale;queue();
  }
  function drag(dx,dy){
    if(model){pose.yaw+=dx*.012;pose.pitch-=dy*.012;}
    else{
      const clamp=(val,n)=>Math.max(-n,Math.min(val,n));
      pose.x=clamp(pose.x+dx,scene.clientWidth*(pose.zoom-1)/2);
      pose.y=clamp(pose.y+dy,scene.clientHeight*(pose.zoom-1)/2);
    }
    queue();
  }
  root.onclick=e=>{
    const button=e.target.closest('button');
    if(!button)return;
    if(button.dataset.mode){model=button.dataset.mode==='space';render();return;}
    switch(button.dataset.op){
      case 'expand': expand();break;
      case 'plus': zoom(1.25);break;
      case 'minus': zoom(.8);break;
      case 'reset': pose=initial();paint();break;
      case 'hydrogen': showH=!showH;render();op('hydrogen').focus({preventScroll:true});break;
      case 'save': if(model){
        paint();
        const picture=$('canvas',scene),copy=document.createElement('canvas');
        copy.width=picture.width;copy.height=picture.height+54;
        const ctx=copy.getContext('2d');ctx.drawImage(picture,0,0);
        ctx.fillStyle='#15375b';ctx.fillRect(0,picture.height,copy.width,54);
        ctx.fillStyle='white';ctx.font='19px sans-serif';
        ctx.fillText(row.zh+' · '+$('.v2measure output',root).textContent+' · ChemAtlas '+AtlasData.version,12,picture.height+33,copy.width-24);
        copy.toBlob(blob=>saveBlob(blob,row.id+'-3D.png'));
      }else saveBlob(new Blob([AtlasShare.stamp(drawingSVG(active(),row.zh,true))],{type:'image/svg+xml;charset=utf-8'}),row.id+'-structure.svg');
    }
  };
  let pointer=null,start;
  scene.onpointerdown=e=>{
    if((!model && pose.zoom<=1)||pointer||e.button!==0)return;
    start=e;pointer=e;scene.setPointerCapture(e.pointerId);
  };
  scene.onpointermove=e=>{
    if(pointer?.pointerId!==e.pointerId)return;
    if(start&&Math.hypot(start.clientX-e.clientX,start.clientY-e.clientY)<5)return;
    start=null;drag(e.clientX-pointer.clientX,e.clientY-pointer.clientY);pointer=e;
  };
  scene.onpointerup=e=>{if(start&&pointer?.pointerId===e.pointerId&&model)measure?.pick(e);start=null};
  scene.onlostpointercapture=()=>{pointer=null;};
  scene.addEventListener('wheel',e=>{
    if(!expanded && !scene.matches(':focus'))return;
    if(e.ctrlKey||e.metaKey)return;
    e.preventDefault();zoom(e.deltaY<0?1.12:1/1.12);
  },{passive:false});
  scene.onkeydown=e=>{
    const keys={ArrowUp:[0,-15],ArrowDown:[0,15],ArrowRight:[15,0],ArrowLeft:[-15,0]};
    if(keys[e.key]&&(model||pose.zoom>1)){e.preventDefault();drag(...keys[e.key]);}
    if(e.key==='+'||e.key==='=')zoom(1.25);
    if(e.key==='-')zoom(.8);
  };
  const key=e=>{if(e.key==='Escape'&&expanded)expand();};
  const resize=new ResizeObserver(queue);resize.observe(scene);
  window.addEventListener('keydown',key);window.addEventListener('atlas-theme',queue);
  render();
  return ()=>{if(expanded)expand();resize.disconnect();cancelAnimationFrame(frame);window.removeEventListener('keydown',key);window.removeEventListener('atlas-theme',queue);};
}
