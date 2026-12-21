'use strict';
globalThis.AtlasRead=(()=>{
  // Load only vetted, pinned on-site readers, never data supplied by a user as script.
  const cache=new Map();
  function once(key,run){
    if(!cache.has(key))cache.set(key,run().catch(e=>{cache.delete(key);throw e;}));
    return cache.get(key);
  }
  async function bytes(key){
    return once('bytes-'+key,async()=>{
      const [path,hash]=ATLAS_READERS[key];
      let payload;
      if(globalThis.ATLAS_LOCAL?.[key]){
        payload=Uint8Array.from(atob(ATLAS_LOCAL[key]),s=>s.charCodeAt(0));
      }else{
        const res=await fetch(path,{cache:'force-cache',credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(120000)});
        if(!res.ok)throw Error('识别组件下载失败。请检查网络，或使用完整离线版。');
        payload=new Uint8Array(await res.arrayBuffer());
      }
      if(payload[0]===31&&payload[1]===139){
        if(!globalThis.DecompressionStream)throw Error('请使用较新版本的 Chrome 或 Edge 打开。');
        payload=new Uint8Array(await new Response(new Blob([payload]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
      }
      if(crypto.subtle){
        const hex=[...new Uint8Array(await crypto.subtle.digest('SHA-256',payload))].map(x=>x.toString(16).padStart(2,'0')).join('');
        if(hex!==hash)throw Error('识别组件校验失败。请刷新后重试。');
      }
      return payload;
    });
  }
  const blob=key=>once('url-'+key,async()=>URL.createObjectURL(new Blob([await bytes(key)],{type:'text/javascript'})));
  const load=(key,name)=>once('load-'+key,async()=>{
    const src=await blob(key);
    return new Promise((ok,no)=>{
      const s=document.createElement('script');
      s.src=src;s.onload=()=>globalThis[name]?ok(globalThis[name]):no(Error('组件启动失败'));
      s.onerror=()=>no(Error('浏览器无法启动本地组件。建议使用最新版 Chrome。'));
      document.head.append(s);
    });
  });
  const canvas=(w,h)=>{const c=document.createElement('canvas');c.width=Math.max(1,Math.round(w));c.height=Math.max(1,Math.round(h));return c;};
  async function raster(file){
    const bitmap=await createImageBitmap(file);
    try{
      const k=Math.min(1,2550/Math.max(bitmap.width,bitmap.height));
      const c=canvas(bitmap.width*k,bitmap.height*k),ctx=c.getContext('2d');
      ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(bitmap,0,0,c.width,c.height);
      return c;
    }finally{bitmap.close();}
  }
  function crop(source,r){
    const [x,y,w,h]=r.map(Math.round);
    const c=canvas(w,h);c.getContext('2d').drawImage(source,x,y,w,h,0,0,w,h);return c;
  }
  function rotate(source){
    const c=canvas(source.height,source.width),ctx=c.getContext('2d');
    ctx.translate(c.width,0);ctx.rotate(Math.PI/2);ctx.drawImage(source,0,0);return c;
  }
  function printCanvas(input){
    const s=Math.min(3,2150/Math.max(input.width,input.height)),w=Math.round(input.width*s),h=Math.round(input.height*s);
    const c=canvas(w+48,h+48),ctx=c.getContext('2d',{willReadFrequently:true});
    ctx.drawImage(input,24,24,w,h);
    const pixels=ctx.getImageData(24,24,w,h),p=pixels.data,hist=new Uint32Array(256);
    for(let i=0;i<p.length;i+=4){p[i]=.30*p[i]+.59*p[i+1]+.11*p[i+2];hist[p[i]]++;}
    function cutoff(f){let n=0;for(let i=0;i<256;i++){if((n+=hist[i])>w*h*f)return i;}return 255;}
    const dark=cutoff(.5)<113,lo=cutoff(.003),hi=cutoff(.997);
    for(let i=0;i<p.length;i+=4){
      const t=255*(p[i]-lo)/Math.max(hi-lo,45);
      p[i]=p[i+1]=p[i+2]=dark?255-t:t;
    }
    ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.height);ctx.putImageData(pixels,24,24);return c;
  }
  function timed(job,ms){
    let t;
    return Promise.race([job,new Promise((_,no)=>{t=setTimeout(()=>no(Error('处理时间较长，请裁剪单题后重试。')),ms);})]).finally(()=>clearTimeout(t));
  }
  async function ocr(input,status,signal){
    status('加载本地中文识别组件，首次约 3.2 MB…');
    // Keep the worker and WASM loader together for browsers with opaque file origins.
    const inlineWorker=once('ocr-worker',async()=>{
      const [engine,worker]=await Promise.all([bytes('engine'),bytes('worker')]);
      return URL.createObjectURL(new Blob([engine,'\n;\n',worker],{type:'text/javascript'}));
    });
    const [T,workerPath,data]=await Promise.all([load('print','Tesseract'),inlineWorker,bytes('chinese')]);
    signal.throwIfAborted();
    let worker;
    const stop=()=>worker?.terminate();
    signal.addEventListener('abort',stop,{once:true});
    try{
      const ready=T.createWorker([{code:'chi_sim',data:data.slice()}],1,{workerPath,workerBlobURL:false,corePath:workerPath+'#engine.js',cacheMethod:'none',logger:m=>{
        if(!signal.aborted)status(m.status==='recognizing text'?'识别题干 · '+Math.round(m.progress*100)+'%':'正在启动本地文字识别…');
      },errorHandler:()=>{}});
      worker=await timed(ready,38000);signal.throwIfAborted();
      await worker.setParameters({tessedit_pageseg_mode:T.PSM.SINGLE_BLOCK,user_defined_dpi:'300'});
      const r=await timed(worker.recognize(printCanvas(input)),55000);
      return r.data.text.trim().replace(/([\u3400-\u9fff])\s+(?=[\u3400-\u9fff])/g,'$1').replace(/([a-zA-Z])\s+(?=[0-9])/g,'$1');
    }finally{signal.removeEventListener('abort',stop);stop();}
  }
  async function pdf(file){
    const js=await once('pdf-reader',async()=>{
      const [a,b]=await Promise.all([blob('pdf'),blob('pages')]);
      const pm=await import(a);pm.GlobalWorkerOptions.workerSrc=b;return pm;
    });
    const doc=await js.getDocument({data:new Uint8Array(await file.arrayBuffer()),isEvalSupported:false,maxImageSize:24000000,useSystemFonts:true,enableXfa:false}).promise;
    return {count:doc.numPages,close:()=>doc.destroy(),async read(n){
      const p=await doc.getPage(n);
      try{
        const b=p.getViewport({scale:1}),v=p.getViewport({scale:Math.min(3,2200/Math.max(b.width,b.height))});
        const c=canvas(v.width,v.height);
        await p.render({canvasContext:c.getContext('2d'),viewport:v,annotationMode:0}).promise;
        const t=await p.getTextContent();
        return {canvas:c,text:t.items.map(i=>(i.str||'')+(i.hasEOL?'\n':'')).join('').slice(0,12000).trim()};
      }finally{p.cleanup();}
    }};
  }
  async function docx(file){
    const lib=await load('unzip','fflate');
    let total=0;
    const docs=lib.unzipSync(new Uint8Array(await file.arrayBuffer()),{filter:entry=>{
      const ok=/^word\/(document\.xml|media\/[^/]+\.(png|jpe?g|webp))$/i.test(entry.name);
      if(ok&&(total+=entry.originalSize)>16000000)throw Error('文档内图片过多，请只保存所需的那一页。');
      return ok;
    }});
    if(!docs['word/document.xml'])throw Error('没有找到 Word 正文。');
    const xml=new TextDecoder().decode(docs['word/document.xml']);
    if(xml.includes('<!DOCTYPE'))throw Error('暂不支持带外部声明的文档。');
    const doc=new DOMParser().parseFromString(xml,'application/xml');
    const text=Array.from(doc.getElementsByTagNameNS('*','p'),n=>Array.from(n.getElementsByTagNameNS('*','t'),e=>e.textContent).join('')).join('\n').slice(0,12000).trim();
    const images=Object.entries(docs).filter(([f])=>f.startsWith('word/media/'));
    return {text,count:images.length,async read(n){return {canvas:await raster(new Blob([images[n-1][1]])),text};}};
  }
  async function molecule(raw,isMol=false){
    const O=await load('chemistry','OCL');
    try{
      if(!raw?.trim()||raw.length>(isMol?140000:500))throw Error();
      if(isMol&&!/V(?:2|3)000/.test(raw))throw Error();
      if(!isMol&&(/\s/.test(raw)||!/^[-A-Za-z0-9.#+%*[\]():\\/@=]+$/.test(raw)))throw Error();
      if(!isMol){
        if(/[.=@#\\/:()-]$/.test(raw)&&!raw.endsWith(')')||/\(\)|[.=@#\\/:()-]\)/.test(raw))throw Error();
        const stack=[];
        for(const x of raw){
          if(x==='('||x==='[')stack.push(x);
          if(x===')'&&stack.pop()!=='('||x===']'&&stack.pop()!=='[')throw Error();
        }
        if(stack.length)throw Error();
      }
      const m=isMol?O.Molecule.fromMolfile(raw):O.Molecule.fromSmiles(raw);
      if(!m||m.getAllAtoms()<1||m.getAllAtoms()>180||m.isFragment())throw Error();
      m.validate();
      const code=m.getIDCode();
      const dict=await once('structure-map',async()=>{
        const map=new Map();
        for(const row of COMPOUNDS){
          const k=O.Molecule.fromSmiles(row.smiles).getIDCode();
          if(!map.has(k))map.set(k,[]);
          map.get(k).push(row.id);
        }
        return map;
      });
      const svg=m.toSVG(330,195,'input-structure');
      const smiles=m.toIsomericSmiles();
      if(O.Molecule.fromSmiles(smiles).getIDCode()!==code)throw Error();
      return {ids:dict.get(code)||[],smiles,src:'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg)};
    }catch{throw Error('结构记录无效，或含有不支持的原子、键、立体标记。请导出标准 MOL 文件后重试。');}
  }
  const parts=text=>text.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n').split(/^\$\$\$\$[ \t]*\n?/m).filter(s=>s.trim());
  return {raster,crop,rotate,ocr,pdf,docx,molecule,parts,bytes,chem:()=>load('chemistry','OCL')};
})();
