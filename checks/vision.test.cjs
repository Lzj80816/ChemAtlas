'use strict';
const {chromium}=require('../build/node_modules/playwright-core');
const fs=require('node:fs'),z=require('node:zlib'),assert=require('node:assert/strict');
function external(build,alt=false){
 return JSON.parse(require('node:child_process').execFileSync('python',['checks/vision-rdkit.py',...(build?['--build']:[]),...(alt?['--alternate']:[])],{encoding:'utf8',maxBuffer:24e6}));
}
process.chdir(require('node:path').resolve(__dirname,'..'));
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
 try{
  const page=await browser.newPage();
  for(const name of ['data','vision'])await page.addScriptTag({path:'dist/'+name+'.js'});
  await page.evaluate(()=>{
    globalThis.standard=async(uri,deg=0)=>{
      const img=new Image();img.src=uri;await img.decode();
      const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
      canvas.width=canvas.height=420;
      ctx.fillStyle='white';ctx.fillRect(0,0,420,420);
      ctx.translate(210,210);ctx.rotate(deg*Math.PI/180);
      ctx.drawImage(img,-img.width/2,-img.height/2);
      return canvas;
    };
    globalThis.draw=async(id,index=0,angle=0,width=410,margin=15,bg='white')=>{
      const [w,h,path]=STRUCTURES[id][index],img=new Image();
      const k=width/Math.max(w,h),a=angle*Math.PI/180;
      const rw=Math.ceil(k*w),rh=Math.ceil(k*h);
      img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="'+rw+'" height="'+rh+'" viewBox="-4 -4 '+w+' '+h+'">'+path+'</svg>');
      await img.decode();
      const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
      canvas.width=Math.ceil(Math.abs(rw*Math.cos(a))+Math.abs(rh*Math.sin(a)))+margin*2;
      canvas.height=Math.ceil(Math.abs(rw*Math.sin(a))+Math.abs(rh*Math.cos(a)))+margin*2;
      ctx.fillStyle=bg;ctx.fillRect(0,0,canvas.width,canvas.height);
      ctx.translate(canvas.width/2,canvas.height/2);ctx.rotate(a);ctx.drawImage(img,-rw/2,-rh/2);
      return canvas;
    };
  });
  if(process.argv.includes('--generate')){
    const rows=await page.evaluate(async()=>{
      const data=[];
      for(const [id,graphs] of Object.entries(STRUCTURES))for(let i=0;i<2;i++)if(graphs[i]){
        const code=AtlasVision.encode(await draw(id,i));
        if(code)data.push([id,code]);
      }
      return data;
    });
    const supplement=await page.evaluate(async data=>{
      const out=[];
      for(const [id,uri] of Object.entries(data)){
        const code=AtlasVision.encode(await standard(uri));
        if(code)out.push([id.split('|')[0],code]);
      }
      return out;
    },{...external(true),...external(true,true)});
    const seen=new Set(rows.map(r=>r.join(':')));
    for(const entry of supplement)if(!seen.has(entry.join(':')))rows.push(entry);
    for(const row of rows)row[1]=row[1].replace(/A{5,}/g,s=>'!'+s.length+'.');
    const js='globalThis.ATLAS_VISION_INDEX='+JSON.stringify(rows)+';\n';
    fs.writeFileSync('dist/vision-index.js',js);
    console.log(rows.length,new Set(rows.map(r=>r[0])).size,z.gzipSync(js).length);
  }
  await page.addScriptTag({path:'dist/vision-index.js'});
  const report=await page.evaluate(async data=>{
    const misses=[],rank2=[];let total=0;
    for(const [id,uri] of Object.entries(data))for(const deg of [0,37]){
      total++;
      const results=await AtlasVision.rank(await standard(uri,deg));
      if(!results.some(r=>r.id===id))misses.push([id,deg,results[0]?.id]);
      else if(results[0].id!==id)rank2.push([id,deg,results[0].id]);
    }
    return {total,misses,rank2};
  },external(false));
  console.log(JSON.stringify(report));
  assert.equal(report.total,40);
  assert.ok(report.total-report.misses.length-report.rank2.length>=38);
  const stats=await page.evaluate(async()=>{
    const examples=['aspirin','benzene','ethanol','acetophenone','toluene','caffeine','glucose','sodium-chloride','ethyl-acetate','urea','acetic-acid','water'];
    const inputs=[];
    for(let i=0;i<examples.length;i++){
      const id=examples[i];
      inputs.push([id,await draw(id,0,0,266,3)]);
      inputs.push([id,await draw(id,0,(i*37+9)%360,206,81,'#efece8')]);
    }
    inputs.push(['ethanol',await draw('ethanol',1,137,360,0)]);
    const count=new Set(ATLAS_VISION_INDEX.map(r=>r[0])).size;
    globalThis.STRUCTURES=undefined;
    const canvas=document.createElement('canvas');
    const empty=await AtlasVision.rank(canvas);
    const ctx=canvas.getContext('2d');
    ctx.fillText('Here is some text with no skeletal diagram.',10,40);
    const text=await AtlasVision.rank(canvas);
    let first=0,within=0,miss=[];
    const begin=performance.now();
    for(const [id,input] of inputs){
      const result=await AtlasVision.rank(input);
      if(result[0]?.id===id)first++;else miss.push([id,result.slice(0,2)]);
      if(result.some(x=>x.id===id))within++;
    }
    return {first,within,total:inputs.length,miss,empty,text,count,ms:(performance.now()-begin)/inputs.length};
  });
  console.log(JSON.stringify(stats));
  assert.equal(stats.count,328);
  assert.equal(stats.empty.length,0);
  assert.equal(stats.text.length,0);
  assert.ok(stats.first>=22&&stats.within>=24);
 }finally{await browser.close()}
})().catch(err=>{console.error(err.message.slice(0,480));process.exitCode=1;});
