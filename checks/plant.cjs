const {chromium}=require('../build/node_modules/playwright-core');
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const target=process.argv[2]||'dist',live=target.startsWith('https:'),file=target.endsWith('.html');
let browser,server;
(async()=>{
 let url=live?target:require('node:url').pathToFileURL(path.resolve(target)).href;
 if(!live&&!file){
  const root=path.resolve(target);
  server=http.createServer((req,res)=>{
   const key=new URL(req.url,'http://localhost').pathname.slice(1)||'index.html',p=path.resolve(root,key);
   if(!p.startsWith(root+path.sep)||!fs.existsSync(p))return res.writeHead(404).end();
   res.setHeader('content-type',({'js':'text/javascript','html':'text/html;charset=utf-8','css':'text/css','svg':'image/svg+xml','webp':'image/webp'})[key.split('.').pop()]||'application/octet-stream');
   res.end(fs.readFileSync(p));
  });
  await new Promise(ok=>server.listen(0,'127.0.0.1',ok));url='http://127.0.0.1:'+server.address().port+'/';
 }
 browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream',...(process.argv.includes('direct')?['--no-proxy-server']:[])]});
 const p=await browser.newPage({viewport:{width:1366,height:900}}),errors=[];
 p.setDefaultTimeout(live?65000:7000);
 p.on('pageerror',e=>{errors.push(e.message);console.log(e.message,e.stack?.slice(0,200))});
 p.on('requestfailed',r=>console.log('failed',r.url().slice(0,105),r.failure().errorText));
 p.on('request',r=>{if(live&&r.method()==='POST'&&new URL(r.url()).origin+new URL(r.url()).pathname===url+'cdn-cgi/rum')return;if(r.method()!=='GET'||file&&r.url().startsWith('http'))errors.push('unexpected request '+r.method())});

 const click=sel=>p.locator(sel).first().click(),shot=name=>p.screenshot({path:'checks/screens/'+name+'.png'});

 const change=(sel,v)=>p.locator(sel).evaluate((el,v)=>{el.value=v;el.dispatchEvent(new Event('input'));},v);

 await p.goto(url+'#lab/plant',{waitUntil:'domcontentloaded',timeout:80000});
 await p.waitForSelector('#pl-calc');await p.waitForTimeout(360);
 const tab=async k=>{await click('.vl-tabs a[href="#lab/'+k+'"]');await p.waitForSelector('.vl-tabs a[href="#lab/'+k+'"][aria-current]');};
 const check=async()=>{const a=await p.evaluate(()=>[innerWidth,document.documentElement.scrollWidth,document.querySelector('.vl').innerText.match(/NaN|undefined|Infinity/)]);assert.ok(a[0]>=a[1]&&!a[2],JSON.stringify(a));};
 const node=i=>click('[data-node="'+i+'"]'),set=(k,i)=>click('[data-key="'+k+'"][data-opt="'+i+'"]');
 const result=()=>p.innerText('#vl-metrics');
 await check();await shot('plant');
 console.log('default',(await result()).replace(/\n/g,' '));
 const before=await result();
 await click('[data-train="0"]');assert.equal(await p.locator('tbody tr').count(),5);
 await click('[data-train="2"]');assert.equal(await p.locator('tbody tr').count(),11);
 await click('[data-train="1"]');assert.equal(await result(),before);
 await node(0);await set('kind',1);assert.notEqual(await result(),before);
 await node(1);await set('mode',2);assert.match(await p.innerText('[data-node="2"]'),/0%/);
 await set('mode',0);await change('[data-var=H]',170);
 await node(2);await change('[data-var=P]',.8);
 await node(3);await set('gas',1);await node(4);await set('liq',2);
 await check();await shot('plant-linked');assert.equal(await p.locator('tbody tr').count(),11);
 assert.match(await p.innerText('#pl-balance'),/闭合/);
 await click('#pl-pause');await p.waitForSelector('.pl-stop');
 if(!file){
  await p.evaluate(()=>{window.copyText=s=>window.linkCheck=s;});await click('#pl-share');
  const shared=await p.evaluate(()=>window.linkCheck),current=await result();
  assert.ok(shared.startsWith(url+'#lab/plant/'));await p.goto(shared);await p.waitForTimeout(180);assert.equal(await result(),current);
 }
 const [dl]=await Promise.all([p.waitForEvent('download'),click('#pl-download')]);
 assert.ok(dl.suggestedFilename().endsWith('.csv'));assert.equal(await dl.failure(),null);
 await click('#pl-reset');assert.equal(await result(),before);
 for(const k of ['reactor','heat','flash']){
   await tab(k);await check();await p.waitForTimeout(280);await shot('unit-'+k);
   const img=()=>p.locator('#pl-view canvas').evaluate(el=>el.toDataURL().slice(-3500));
   const a=await img();await p.waitForTimeout(190);assert.ok(a!==await img(),'animation');
   await click('#vl-animate');await p.waitForTimeout(120);const b=await img();await p.waitForTimeout(150);assert.ok(b===await img(),'pause');
   const rect=await p.locator('canvas').boundingBox();
   await p.mouse.move(rect.x+100,rect.y+110);await p.mouse.down();await p.mouse.move(rect.x+180,rect.y+75,{steps:4});await p.mouse.up();assert.ok(await img()!==b,'rotation');
   await click('[data-view=plus]');await click('[data-view=cut]');await click('[data-view=reset]');
   if(k==='reactor'){await click('[data-model=pfr]');await shot('unit-pfr');}
   if(k==='heat')await click('.vl-mode button:last-child');
   await click('#pl-flat');await p.waitForSelector('#vl-equipment svg');await click('#pl-flat');await p.waitForSelector('#pl-view canvas');
   await click('.pl-device a');await p.waitForSelector('.pl-line');
 }
 await click('#theme');
 for(const width of [390,320,768,1024,1185]){
   await p.setViewportSize({width,height:930});
   for(const k of ['reactor','heat','flash','plant']){
     await tab(k);await p.waitForTimeout(80);await check();if(width===390)await shot('unit-m-'+k);
   }
 }
 await tab('distillation');await p.waitForSelector('.tw-machine');await tab('reaction');await p.waitForSelector('#vl-go');
 assert.deepEqual(errors,[]);console.log('OK',target);
})().catch(e=>{console.error(e.stack.slice(0,700));process.exitCode=1;}).finally(async()=>{if(browser)await browser.close();if(server)server.close()});

