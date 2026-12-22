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

 const jump=async(hash,sel)=>{await p.evaluate(h=>location.hash=h,hash);await p.waitForSelector(sel);};
 const width=async(w,tag)=>{await p.setViewportSize({width:w,height:812});await p.waitForTimeout(90);let extra=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);if(extra>1)errors.push([tag,w,extra]);};
 await p.goto(url+'#home',{waitUntil:'domcontentloaded'});await p.waitForSelector('.tasks');await shot('dual-home');
 const variants=[320,375,769,1024,1440];
 for(const w of variants){await width(w,'home');if(w===375)await shot('dual-phone');}
 await p.keyboard.press('Control+k');await p.fill('#fast','C₂H₆O');await p.press('#fast','Enter');await p.waitForSelector('.candidates');assert.equal(await p.locator('.candidates .item').count(),2);
 await click('.candidates .note a[href^="#compare"]');await p.waitForSelector('.pair');await click('#reveal');assert.equal(await p.locator('.pair.quiz').count(),1);
 await jump('m/ethanol','.evidence');await click('[data-mode="space"]');
 await click('[data-view=research]');assert(await p.locator('#viewer canvas').count());await shot('dual-detail');
 assert.match(await p.getAttribute('[data-op=save]','aria-label'),/PNG/);
 await click('#exportM');
 for(const k of ['PNG','MOL','SDF','XYZ']){const wait=p.waitForEvent('download');await click('[data-format="'+k+'"]');assert((await wait).suggestedFilename().endsWith('.'+k.toLowerCase()));}
 await p.keyboard.press('Escape');await click('[data-star]');await jump('favorites','[data-note]');
 for(let i=1;i<3;i++){
  await click('[data-note]');await p.selectOption('#editGroup select','');await p.fill('#editGroup input','课'+i);await p.fill('#editGroup textarea','课堂 '+i);await click('#editGroup .primary');
 }
 assert.equal(await p.locator('#myGroup option').count(),4);const backup=p.waitForEvent('download');await click('#backup');const f=await (await backup).path();await p.setInputFiles('#groupFile',f);await click('#merge');
 await jump('periodic/Xe','#trend');await p.selectOption('#trend','1');assert(await p.locator('.trendVal').count());await shot('dual-period');
 for(const w of variants)await width(w,'period');
 await jump('tools/dilution','.calc');assert.match(await p.innerText('.calc output'),/10 mL/);
 await jump('tools/yield','input[value="8"]');assert.match(await p.innerText('.calc output'),/80%/);
 await jump('lab/flowsheet/nrtl','#reflux');
 await click('#baseA');await p.locator('#reflux').evaluate(el=>{el.value='4';el.dispatchEvent(new Event('change'));});
 assert.match(await p.innerText('#bench'),/0.7729/);await click('[data-view=teach]');assert.equal(await p.inputValue('#reflux'),'4');await shot('dual-flow');
 await click('#recover');assert.equal(await p.inputValue('#reflux'),'2.5');
 for(const w of variants)await width(w,'flow');
 await jump('lab/reaction','#vl-seek');await jump('reaction','.rx-formula');
 await jump('library','.library-card');assert.equal(await p.locator('.thumbnail svg').count(),24);
 await jump('synth','[data-catalog]');await jump('study','.desk-card');await jump('m/neopentane','.evidence');
 await p.waitForSelector('#viewer .structure');
 for(const w of variants)await width(w,'detail');
 await jump('home','.tasks');assert.deepEqual(errors,[]);console.log('OK',target);
})().catch(e=>{console.error(e.stack.slice(0,700));process.exitCode=1;}).finally(async()=>{if(browser)await browser.close();if(server)server.close()});
