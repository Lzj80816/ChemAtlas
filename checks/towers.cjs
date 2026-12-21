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
 await p.goto(url+'#lab/distillation',{waitUntil:'domcontentloaded',timeout:70000});
 await p.waitForSelector('.tw-stage canvas');
 const tab=async k=>{await click('.vl-tabs a[href="#lab/'+k+'"]');await p.waitForSelector('.vl-tabs a[href="#lab/'+k+'"][aria-current]');};
 const photo=async()=>p.locator('canvas').evaluate(el=>el.toDataURL().slice(-5000));
 const check=async()=>assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 for(const k of ['distillation','absorption','extraction']){
  await tab(k);await check();await p.waitForTimeout(300);await shot('tower-'+k);
  const first=await photo();await p.waitForTimeout(230);assert.notEqual(await photo(),first);
  await click('[data-cam=flow]');await p.waitForTimeout(130);
  const frozen=await photo();await p.waitForTimeout(180);assert.equal(await photo(),frozen);
  const b=await p.locator('canvas').boundingBox();
  await p.mouse.move(b.x+b.width/2,b.y+b.height/2);await p.mouse.down();
  await p.mouse.move(b.x+b.width/2+80,b.y+b.height/2-10,{steps:6});await p.mouse.up();
  assert.notEqual(await photo(),frozen);
  await click('[data-cam=plus]');await click('[data-cam=cut]');await click('[data-cam=reset]');
  await click('[data-cam=spin]');await p.waitForTimeout(240);await click('[data-cam=spin]');
  await click('[data-level="0"]');await click('#tw-next');assert.ok((await p.innerText('#tw-level')).includes('2'));
  const before=await p.innerText('#vl-metrics');
  await change('#vl-in-N',12);assert.equal(await p.locator('[data-level]').count(),12);
  await change(k==='distillation'?'#vl-in-R':'#vl-in-r',1.5);
  if(k==='distillation'){await change('#vl-in-j',12);await change('#vl-in-N',4);assert.equal(await p.inputValue('#vl-in-j'),'4');}
  assert.notEqual(await p.innerText('#vl-metrics'),before);
  console.log(k,before.replace(/\n/g,' '));
  if(!file){
   await p.evaluate(()=>{window.copyText=s=>window.linkCheck=s;});await click('#vl-share');
   const link=await p.evaluate(()=>window.linkCheck),data=await p.innerText('#vl-metrics');
   assert.ok(link.startsWith(url+'#lab/'+k+'/'));await p.goto(link);await p.waitForTimeout(190);
   assert.equal(await p.innerText('#vl-metrics'),data);
  }
  await click('#vl-default');assert.equal(await p.innerText('#vl-metrics'),before);
 }
 await click('#theme');
 for(const width of [390,320,1024,1185]){
   await p.setViewportSize({width,height:920});
   for(const k of ['distillation','absorption','extraction']){
    await tab(k);await check();if(width===390)await shot('tower-m-'+k);
   }
 }
 await tab('heat');await p.waitForSelector('#vl-equipment');await tab('reaction');await p.waitForSelector('#vl-go');
 assert.deepEqual(errors,[]);console.log('OK',target);
})().catch(e=>{console.error(e.stack.slice(0,580));process.exitCode=1;}).finally(async()=>{if(browser)await browser.close();if(server)server.close()});

