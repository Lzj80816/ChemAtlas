'use strict';
// Run with node smoke.cjs <static directory or https URL> <report name>
const path=require('node:path'),fs=require('node:fs'),http=require('node:http'),assert=require('node:assert/strict');
const target=process.argv[2]||'https://chematlas-cn.deed.page/',name=process.argv[3]||'run';
if(!/^[\w-]+$/.test(name))throw Error('Use an ASCII report name');
let pw;for(const id of ['playwright','playwright-core',path.resolve(__dirname,'../build/node_modules/playwright-core')]){try{pw=require(id);break}catch{}}
if(!pw)throw Error('Install playwright and chromium, or run beside ChemAtlas/build');
const reports=path.join(__dirname,'../outputs/regression',name);fs.mkdirSync(reports,{recursive:true});
const data={name,passes:[],failures:[],errors:[],downloads:[],layout:[],tools:[]};
let server,browser,p,base,step='start';
const safe=e=>String(e?.stack||e).replaceAll(__dirname,'…').split('\n').slice(0,5).join('\n').slice(0,700);
const check=async(label,fn)=>{step=label;try{await fn();data.passes.push(label)}catch(e){data.failures.push([label,safe(e)]);if(p)await p.keyboard.press('Escape').catch(()=>{})}};
const shot=id=>p.screenshot({path:path.join(reports,id+'.png')});
const visible=selector=>p.locator(selector).first().waitFor({state:'visible'});
const click=selector=>p.locator(selector).first().click();
const width=async(w,h)=>{await p.setViewportSize({width:w,height:h});await p.waitForTimeout(200)};
async function goto(hash,selector){
 if(!p.url().startsWith(base))await p.goto(base+'#'+hash,{waitUntil:'domcontentloaded',timeout:60000});
 else await p.evaluate(h=>{if(location.hash==='#'+h)window.dispatchEvent(new Event('hashchange'));else location.hash=h},hash);
 await p.waitForFunction(h=>location.hash==='#'+h,hash);
 await visible(selector);await p.waitForTimeout(230);
}
async function fresh(w,h){
 if(p)await p.context().close();
 const ctx=await browser.newContext({viewport:{width:w,height:h},acceptDownloads:true});
 if(!target.startsWith('https://'))await ctx.addInitScript(()=>{
  const mark=()=>document.documentElement.classList.add('hosted');
  if(document.documentElement)mark();else document.addEventListener('DOMContentLoaded',mark,{once:true});
 });
 p=await ctx.newPage();p.setDefaultTimeout(5500);
 p.on('pageerror',e=>data.errors.push([step,'pageerror',safe(e)]));
 p.on('console',m=>{if(m.type()==='error')data.errors.push([step,'console',m.text().slice(0,280)])});
}
async function download(sel,ext,expected){
 const [d]=await Promise.all([p.waitForEvent('download',{timeout:ext==='webm'?35000:7500}),click(sel)]);
 assert.equal(await d.failure(),null);
 const file=d.suggestedFilename(),bytes=fs.readFileSync(await d.path()),str=bytes.toString('utf8');
 const slug=/^[a-zA-Z0-9][a-zA-Z0-9._-]*$/.test(file);
 data.downloads.push({sel,file,bytes:bytes.length,slug});
 assert(file.toLowerCase().endsWith('.'+ext)&&bytes.length>16,file);
 assert(/[\p{L}\p{N}]/u.test(path.parse(file).name),'empty filename '+file);
 if(ext==='png')assert.equal(bytes.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
 if(ext==='svg')assert(str.includes('<svg'));
 if(ext==='sdf')assert(str.includes('$$$$'));
 if(ext==='mol')assert(str.includes('M  END'));
 if(ext==='json')JSON.parse(str);
 if(ext==='csv')assert(str.includes(',')&&str.includes('\n'));
 if(ext==='ris')assert(str.includes('TY  -')&&str.includes('ER  -'));
 if(ext==='xyz')assert.equal(+str.split('\n')[0],str.trim().split('\n').length-2);
 if(ext==='webm')assert.equal(bytes.subarray(0,4).toString('hex'),'1a45dfa3');
 if(sel==='#mx-csv'){assert.equal(bytes.subarray(0,3).toString('hex'),'efbbbf');assert(str.includes('组分')&&str.includes('残差')&&str.includes('反应焓')&&str.includes('总计'));}
 if(expected)assert.equal(file,expected);
}
async function tools(w){
 const cases={buffer:/4\.76/,mass:/18\.015/,balance:/4Fe\s*\+\s*3O2\s*→\s*2Fe2O3/,dilution:/10 mL.*100 mL/,limit:/限量试剂为 B/,yield:/80%/,units:/1000 mg/,gas:/24\.46/,ph:/3\b/};
 for(const [k,re] of Object.entries(cases))await check(w+' '+k,async()=>{
  const sel=['balance','mass'].includes(k)?'#output .answer':'.calc output';
  await goto('tools/'+k,sel);
  const result=(await p.innerText(sel)).trim();data.tools.push({w,k,result});assert.match(result,re);
 });
}
async function layout(w,h){
 await width(w,h);
 for(const [route,sel] of [['library','.filter-row select'],['periodic','.filter-row select'],['reaction','.rx-change select']]){
  await check(w+' '+route,async()=>{
   await goto(route,sel);await shot(route+'-'+w);
   const info=await p.locator(sel).first().evaluate(el=>{
    const style=getComputedStyle(el),sc=document.querySelector('.period-scroll'),last=document.querySelector('[data-el="He"]');
    return {w:innerWidth,appearance:style.appearance,backgroundImage:style.backgroundImage!=='none',height:el.offsetHeight,
     pageOverflow:document.documentElement.scrollWidth-innerWidth,tableOverflow:sc?sc.scrollWidth-sc.clientWidth:0,
     lastRight:last?.getBoundingClientRect().right};
   });
   data.layout.push({route,...info});assert.equal(info.pageOverflow,0);
   assert.equal(Number(info.appearance!=='none')+Number(info.backgroundImage),1,'arrow sources');
   if(w<=375)assert(info.height>=40&&info.height<=46,'mobile select height '+info.height);
   if(w>=1024&&route==='periodic'){assert(info.tableOverflow<=1);assert(info.lastRight<=w);}
  });
 }
 await check(w+' buffer dock',async()=>{
  await goto('tools/buffer','.calc output');
  await p.evaluate(()=>scrollTo(0,document.body.scrollHeight));await p.waitForTimeout(320);
  await shot('buffer-'+w);
  const geo=await p.evaluate(()=>{
   const d=document.querySelector('.dock'),b=d.getBoundingClientRect(),o=document.querySelector('.calc output').getBoundingClientRect();
   const mask=getComputedStyle(d,'::after');
   return {w:innerWidth,navTop:b.top,gap:innerHeight-b.bottom,resultBottom:o.bottom,mask:mask.content==='none'||getComputedStyle(d).overflowY!=='visible'?0:parseFloat(mask.height),hosted:document.documentElement.classList.contains('hosted')};
  });
  data.layout.push({route:'buffer',...geo});
  if(w<761){assert(geo.resultBottom<=geo.navTop-8,'result intersects nav');assert(geo.gap<=geo.mask+1,'uncovered nav gap');}
 });
}
(async()=>{
 if(target.startsWith('https://'))base=target.endsWith('/')?target:target+'/';
 else{
  const root=path.resolve(target);assert(fs.existsSync(path.join(root,'index.html')));
  server=http.createServer((req,res)=>{
   const route=decodeURIComponent(new URL(req.url,'http://localhost').pathname.slice(1))||'index.html';
   const file=path.resolve(root,route);
   if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile())return res.writeHead(404).end();
   res.setHeader('Content-Type',({'.js':'text/javascript','.css':'text/css','.html':'text/html;charset=utf-8','.svg':'image/svg+xml','.webp':'image/webp'})[path.extname(file)]||'application/octet-stream');fs.createReadStream(file).pipe(res);
  });
  await new Promise(ok=>server.listen(0,'127.0.0.1',ok));base='http://127.0.0.1:'+server.address().port+'/';
 }
 const exe=process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe';
 browser=await pw.chromium.launch({headless:true,...(fs.existsSync(exe)?{executablePath:exe}:{})});data.chrome=browser.version();
 await fresh(375,812);await tools(375);await layout(375,812);
 await check('buffer → default flow',async()=>{await goto('lab/flowsheet','.fs-bar');await shot('default-flow');assert.match(await p.innerText('#bench'),/IDEAL/);await visible('.fs-ok')});
 await check('flow → buffer',async()=>{await goto('tools/buffer','.calc output');assert.match(await p.innerText('.calc output'),/4\.76/)});
 await check('Esc after leaving default flow',async()=>{await p.keyboard.press('Escape');await p.waitForTimeout(120);assert.match(await p.innerText('.calc output'),/4\.76/)});
 await fresh(1280,800);await check('fresh default flow',async()=>{await goto('lab/flowsheet','.fs-bar');assert.match(await p.innerText('#bench'),/IDEAL/);await visible('#mx-csv')});
 await tools(1280);await layout(1280,800);
 await check('model routes',async()=>{for(const demo of ['nrtl','sap','multi','octet','acid'])await goto('lab/flowsheet/'+demo,'.fs-ok');});
 await check('flow demo',async()=>{await goto('lab/flowsheet/nrtl','#reflux');await click('#baseA')});
 for(const [id,ext,expect] of [['mx-csv','csv','flowsheet-balance.csv'],['fs-csv','csv','flowsheet-streams.csv'],['fs-export','json','flowsheet-design.json'],['reportAB','csv','ChemAtlas-AB.csv']])await check(id,()=>download('#'+id,ext,expect));
 await check('plant',async()=>{await goto('lab/plant','#pl-download');await download('#pl-download','csv','plant-streams.csv')});
 await check('2D',async()=>{await goto('m/ethanol','#exportM');await download('[data-op=save]','svg')});
 await check('3D',async()=>{await click('[data-mode=space]');await visible('#viewer canvas');await download('[data-op=save]','png')});
 await check('formats',()=>click('#exportM'));
 for(const k of ['SVG','PNG','MOL','SDF','CSV','JSON','XYZ'])await check(k,()=>download('[data-format="'+k+'"]',k.toLowerCase(),'ethanol.'+k.toLowerCase()));
 await p.keyboard.press('Escape');
 await check('RIS',async()=>{await click('#citeM');await download('#ris','ris','ethanol.ris');await p.keyboard.press('Escape')});
 await check('backup',async()=>{await click('.details [data-star]');await goto('favorites','#backup');await download('#backup','json');await click('#takeFiles')});
 for(const k of ['CSV','JSON','SDF'])await check('favorites '+k,()=>download('[data-batch="'+k+'"]',k.toLowerCase()));
 await p.keyboard.press('Escape');
 await check('library',async()=>{await goto('library','#takeFiles');await click('#takeFiles')});
 for(const k of ['CSV','JSON','SDF'])await check('library '+k,()=>download('[data-batch="'+k+'"]',k.toLowerCase()));
 await p.keyboard.press('Escape');
 await check('equation',async()=>{await goto('reaction','#rxExport');await download('#rxExport','svg')});
 await check('movie',async()=>{await goto('lab/reaction','#movie');await download('#movie','webm','SN2-ChemAtlas.webm')});
 await check('quiz',async()=>{await goto('compare/ethanol/dimethyl-ether/quiz','.quiz');await click('#reveal');await visible('.reveal h2')});
 await check('synthesis',async()=>{await goto('synth','[data-catalog]')});
 await check('study',async()=>{await goto('study','.desk-card')});
 await check('dark',async()=>{await click('#theme');await goto('periodic','#trend');await p.selectOption('#trend','2');await p.waitForTimeout(270);await shot('dark-periodic');await width(375,812);await shot('dark-mobile')});
})().catch(e=>data.failures.push(['harness',safe(e)])).finally(async()=>{
 if(browser)await browser.close();if(server)server.close();
 fs.writeFileSync(path.join(reports,'report.json'),JSON.stringify(data,null,2));
 console.log(JSON.stringify({name,passed:data.passes.length,downloads:data.downloads.length,failures:data.failures.map(x=>x[0]),errors:data.errors.map(x=>x[0])}));
 if(data.failures.length||data.errors.length)process.exitCode=1;
});
