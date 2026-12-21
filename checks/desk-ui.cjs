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
 const load=name=>p.setInputFiles('#desk-file','checks/screens/reader/'+name),click=sel=>p.locator(sel).first().click(),shot=name=>p.screenshot({path:'checks/screens/'+name+'.png'});
 try{
 await p.goto(url+'#study',{waitUntil:'domcontentloaded'});
 await p.waitForSelector('[data-card]');await shot('study');
 console.log('cards',await p.locator('[data-card]').count());
 await click('[data-example]');await p.waitForSelector('.desk-sol');console.log(await p.locator('.desk-sol').first().innerText());
 await load('question.png');await p.waitForFunction(()=>document.querySelector('#desk-text').value.length>0);
 console.log('ocr',await p.inputValue('#desk-text'));await click('[data-submit]');await p.waitForSelector('.desk-answers .desk-card');console.log('answer',(await p.innerText('.desk-answers')).slice(0,90));
 await load('exercise.pdf');await p.waitForFunction(()=>document.querySelector('#desk-text').value.includes('Ethyl'));
 await p.selectOption('.desk-fileinfo select','2');await p.waitForSelector('.desk-preview');
 await load('exercise.docx');await p.waitForFunction(()=>document.querySelector('#desk-text').value.includes('乙酸乙酯'));await click('[data-other]');await p.waitForSelector('[data-confirm="ethyl-acetate"]');
 await click('nav a[href="#synth"]');await p.waitForSelector('[data-target]');console.log('targets',await p.locator('.catalog-list button').count());
 await load('ethyl-acetate.png');await p.waitForSelector('[data-confirm="ethyl-acetate"]');await shot('image');await click('[data-confirm="ethyl-acetate"]');
 await p.waitForSelector('.route-step');console.log('route',await p.locator('.desk-equation').first().innerText());
 await load('three.sdf');await p.waitForSelector('[data-confirm="ethyl-acetate"]');await p.selectOption('.desk-fileinfo select','2');await click('[data-confirm="aspirin"]');
 await p.waitForSelector('.route-step');await shot('route');
 console.log('aspirin',(await p.innerText('.desk-answers')).slice(0,200));
 await p.fill('#desk-text','C2H6O');await click('[data-submit]');await p.waitForSelector('[data-confirm]');assert.ok(await p.locator('[data-confirm]').count()>=2);
 await p.fill('#desk-text','苯乙酮');await click('[data-submit]');await click('[data-confirm]');await p.waitForSelector('.route-step');
 await p.setViewportSize({width:375,height:812});await shot('mobile');
 assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await click('.desk-mech');await p.waitForFunction(()=>location.hash.startsWith('#reaction/'));
 console.log('rx',(await p.innerText('#main')).slice(0,100));
 if(!live){
 await click('nav a[href="#study"]');await click('[data-camera]');await click('[data-shot]');await p.waitForSelector('.desk-preview');await click('[data-reset]');
 }
 assert.deepEqual(errors,[]);console.log('OK',target);
 }catch(e){console.log((await p.locator('body').innerText()).slice(0,400));throw e}
})().catch(e=>{console.error(e.message.slice(0,400));process.exitCode=1;}).finally(async()=>{if(browser)await browser.close();if(server)server.close()});
