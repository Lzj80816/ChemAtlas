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
 p.on('request',r=>{if(r.method()!=='GET'||file&&r.url().startsWith('http'))errors.push('unexpected request '+r.method())});

 const click=sel=>p.locator(sel).first().click(),shot=name=>p.screenshot({path:'checks/screens/'+name+'.png'});
 const change=(sel,v)=>p.locator(sel).evaluate((el,v)=>{el.value=v;el.dispatchEvent(new Event('input'));},v);
 const tab=async k=>{await click('.vl-tabs a[href="#lab/'+k+'"]');await p.waitForSelector('.vl-tabs a[href="#lab/'+k+'"][aria-current]');};
 const check=async()=>{const widths=await p.evaluate(()=>[document.documentElement.scrollWidth,innerWidth]);assert.ok(widths[0]<=widths[1],widths.join('/'));};
 await p.goto(url+'#lab/reaction',{waitUntil:'domcontentloaded',timeout:75000});
 await p.waitForSelector('#vl-go');await shot('lab');await click('#vl-go');await p.waitForFunction(()=>+document.querySelector('#vl-seek').value>0);await click('#vl-go');
 await click('[data-vl="2"]');assert.equal(await p.inputValue('#vl-seek'),'500');await shot('lab-s');
 await click('#vl-next');await click('#vl-prev');await change('#vl-seek',1000);assert.ok(await p.isDisabled('#vl-next'));await click('#vl-reset');
 await click('nav a[href="#reaction"]');await click('.rx-mechanism .link');await p.waitForSelector('#vl-cond, .vl-cond');
 await click('#vl-next');await p.waitForSelector('#vl-scene .rx-art');await shot('lab-f');
 console.log('cases',await p.locator('#vl-case option').count());
 if(!live&&!file){
 const bad=await p.evaluate(()=>{
  const bad=[];
  for(const opt of [...document.querySelectorAll('#vl-case option')].slice(1)){
    labPage('reaction',opt.value);
    const link=document.querySelector('.vl-more>.link');
    const [,q]=link.hash.split('/'),hit=Reactions.parse(decodeURIComponent(q));
    if(hit.status!=='ready'||hit.matches[0]!==Reactions.cases[parseInt(opt.value)])bad.push([opt.value,decodeURIComponent(q)]);
    for(const btn of document.querySelectorAll('[data-vl]')){btn.click();if(/undefined|NaN/.test(document.querySelector('.vl').innerText))throw Error(opt.value)}
  }return bad;
 });console.log('back links to fix',bad.length,bad.slice(0,3));
 }
 for(const k of ['reactor','heat','flash']){
  await tab(k);await check();await shot('lab-'+k);
  console.log(k,(await p.innerText('#vl-metrics')).replace(/\n/g,' '));
  await click('#vl-animate');assert.ok(await p.locator('.vl-paused').count());
  const before=await p.innerText('#vl-metrics');
  if(k==='heat')await click('.vl-mode button:last-child');else await change(k==='reactor'?'#vl-in-Q':'#vl-in-a',2);
  assert.notEqual(await p.innerText('#vl-metrics'),before);await click('#vl-default');assert.equal(await p.innerText('#vl-metrics'),before);
 }
 await p.evaluate(()=>location.hash='lab/heat/130,18,2,2,4,1');
 await p.waitForSelector('.vl-mode button:last-child[aria-pressed=true]');assert.equal(await p.inputValue('#vl-in-C'),'18');
 await click('#theme');
 for(const width of [390,320,1024,1185]){
  await p.setViewportSize({width,height:880});
  for(const k of ['reaction','reactor','flash','heat']){
   await tab(k);await check();if(width===390)await shot('lab-m-'+k);
  }
 }
 await click('nav a[href="#home"]');await p.waitForSelector('.hero');
 assert.deepEqual(errors,[]);console.log('OK',target);
})().catch(e=>{console.error(e.stack.slice(0,700));process.exitCode=1;}).finally(async()=>{if(browser)await browser.close();if(server)server.close()});

