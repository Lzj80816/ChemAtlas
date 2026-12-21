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

 await p.goto(url+'#lab/flowsheet/nrtl',{waitUntil:'domcontentloaded',timeout:70000});
 await p.waitForSelector('.fs-ok');
 assert.match(await p.innerText('#pp-results .pp-report'),/75.92%/);
 await shot('process');
 await click('#pp-results .pp-report details:nth-of-type(2) summary');
 assert.match(await p.innerText('#pp-results .pp-report'),/0.352/);
 await p.locator('#pp-results .pp-report').scrollIntoViewIfNeeded();await shot('process-chart');
 await click('#pp-ideal');await p.waitForSelector('#pp-results:empty',{state:'attached'});
 await click('#pp-nrtl');await p.waitForSelector('.fs-ok');
 await click('#pp-open');await p.fill('#fs-temp','25');await p.fill('#pp-search','7732-18-5');
 assert.match(await p.innerText('.fs-pressures'),/0.031/);await shot('process-search');
 await p.fill('#pp-search','');await click('#pp-tested');assert.match(await p.innerText('#pp-count'),/93 对/);
 await p.selectOption('#pp-system','64175 7732185');
 await click('#pp-use');await p.waitForSelector('.fs-ok');
 await click('[data-demo=sap]');await p.waitForSelector('.fs-ok');
 assert.match(await p.innerText('#pp-results .pp-report'),/32.93%/);
 await p.selectOption('[data-param=mode]','1');
 assert.match(await p.innerText('#pp-results .pp-report'),/42.26%/);
 await click('[data-id="4"]');await p.fill('[data-param=T]','34');await p.press('[data-param=T]','Enter');await p.waitForSelector('.fs-bad');
 assert.match(await p.innerText('#fs-issues'),/17–32/);
 await click('#fs-undo');await p.waitForSelector('.fs-ok');
 await p.locator('#pp-results .pp-report').scrollIntoViewIfNeeded();await shot('process-sap');
 for(const width of [1024,390,320]){
  await p.setViewportSize({width,height:860});
  for(const demo of ['sap','nrtl']){
   await click('[data-demo='+demo+']');await p.waitForSelector('.fs-ok');
   const extra=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
   assert.ok(extra<2,'overflow '+width+' '+demo+' '+extra);
   if(width===390){await p.locator('.fs-pair').scrollIntoViewIfNeeded();await shot('process-'+demo+'-mobile')}
  }
 }
 await p.goto(url+'#lab/flowsheet/sap');await p.waitForSelector('.fs-ok');assert.match(await p.innerText('#pp-results .pp-report'),/32.93%/);
 assert.deepEqual(errors,[]);console.log('OK',target);
})().catch(e=>{console.error(e.stack.slice(0,700));process.exitCode=1;}).finally(async()=>{if(browser)await browser.close();if(server)server.close()});

