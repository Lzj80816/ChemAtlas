const {chromium}=require(require('fs').existsSync(__dirname+'/../build/node_modules/playwright-core')?'../build/node_modules/playwright-core':'playwright-core');
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
fs.mkdirSync('checks/screens',{recursive:true});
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


 const jump=async(hash,sel)=>{await p.evaluate(h=>location.hash=h,hash);await p.waitForSelector(sel);await p.waitForTimeout(100)};
 const count=async n=>assert.equal(await p.innerText('.subpage .count'),'共 '+n+' 种物质');
 const toggle=k=>click('[data-proof="'+k+'"]');
 const w=async width=>{await p.setViewportSize({width,height:812});await p.waitForTimeout(180);assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))};
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,120))});
 await p.goto(url+'#library',{waitUntil:'domcontentloaded'});await p.waitForSelector('.proof');await click('[data-view=research]');await count(328);
 await toggle('props');await count(203);await shot('verify-library');await toggle('direct');await count(167);await toggle('ghs');await count(114);await toggle('sds');await count(87);
 await p.fill('.field input','水');await p.fill('.field input','7732-18-5');await count(0);await click('#proofClear');await count(1);
 await p.fill('.field input','');await toggle('props');await p.selectOption('.filter-row select','有机物');
 const total=Number((await p.innerText('.subpage .count')).match(/\d+/)[0]);assert(total>24&&total<203);
 await click('#takeFiles');const wait=p.waitForEvent('download');await click('[data-batch="JSON"]');
 const f=await wait,items=JSON.parse(fs.readFileSync(await f.path(),'utf8')).compounds;
 assert(items.length===total&&items.every(r=>r.card||r.checks));await p.keyboard.press('Escape');
 await w(375);await shot('verify-small');await click('[data-view=teach]');await w(320);
 await jump('m/caffeine','#exportM');await click('[data-view=research]');
 assert.match(await p.innerText('.evidence'),/235 ℃/);assert.match(await p.innerText('.risk'),/GHS07/);
 await jump('m/1-propanol','.refItem');assert.match(await p.innerText('.evidence'),/正常沸点/);
 await jump('compare/caffeine/aspirin','.pair');await click('[data-view=teach]');await click('.pair a[href="#quiz"]');
 await p.waitForSelector('#startFive');assert.equal(await p.locator('[data-topic]').count(),4);await w(375);await shot('verify-quiz-home');await click('[data-topic="分子极性"]');await p.waitForSelector('.questionHead');assert.match(await p.innerText('.questionHead'),/分子极性/);await jump('quiz','#startFive');await click('#startFive');await p.waitForSelector('[data-choice]');
 const first=p.url();await w(375);await shot('quiz-small');await click('[data-choice="2"]');await p.waitForSelector('#nextQuestion');
 await p.reload({waitUntil:'domcontentloaded'});await p.waitForSelector('#nextQuestion');assert.equal(await p.locator('[data-choice]:enabled').count(),0);
 await click('#nextQuestion');await click('[data-view=research]');await w(1280);await shot('quiz-large');
 for(let i=1;i<5;i++){await click('[data-choice="0"]');await p.waitForSelector('#nextQuestion');await click('#nextQuestion');}
 await p.waitForSelector('.quizDone');assert.match(await p.innerText('.quizDone'),/跳过 1 题/);await click('#retryWrong');await p.waitForSelector('[data-choice]');assert.notEqual(first,p.url());
 const groups=[
  'ohl-acidr-ketonel-donorr-secondaryl','etherl-aldehyder-alkenel-alkaner-branchl',
  'bp1r-bp2l-bp3l-bp4r-bp5l','polar1l-polar2r-polar3l-polar4r-polar5l'];
 for(const group of groups){
  await jump('quiz/v1/'+group.replaceAll('-','.')+'~check','[data-choice]');let score=0;
  for(let i=0;i<5;i++){
    assert.equal(await p.locator('.quizPair svg').count(),2);
    await click('[data-choice="0"]');assert.equal(await p.locator('.rightChoice').count(),1);
    if(await p.locator('[data-choice="0"].rightChoice').count())score++;
    if(group.startsWith('bp1')&&!i)await shot('verify-answer');
    await click('#nextQuestion');
  }
  await p.waitForSelector('.quizDone');assert.equal(await p.innerText('.quizDone h1'),'答对 '+score+' / 5');
 }
 await jump('quiz/v99/test~bad','.quizPage, .subpage h1');assert.match(await p.innerText('main'),/无效/);
 await jump('quiz','#randomOne');await click('#randomOne');await p.waitForSelector('.questionHead');
 await click('[data-choice="1"]');await click('#nextQuestion');await click('#again');await p.waitForSelector('.questionHead');
 await jump('library/全部/props,sds','.proof');await count(103);
 assert.deepEqual(errors,[]);console.log('OK filters, batch export, 20 questions, resume, retry and links',target);
})().catch(e=>{console.error(e.stack.slice(0,550));process.exitCode=1;}).finally(async()=>{if(browser)await browser.close();if(server)server.close()});
