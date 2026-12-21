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

 await p.goto(url+'#lab/flowsheet/multi',{waitUntil:'domcontentloaded',timeout:70000});
 await p.waitForSelector('.fs-ok');
 assert.match(await p.innerText('.mx-report'),/35.08%/);
 await shot('mx-canvas');
 await p.locator('.mx-report h3').first().evaluate(el=>el.scrollIntoView({block:'start'}));
 await p.mouse.wheel(0,-115);await p.waitForTimeout(300);await shot('mx-report');
 const [dl]=await Promise.all([p.waitForEvent('download'),click('#mx-csv')]);
 assert.match(fs.readFileSync(await dl.path(),'utf8'),/再沸器/);
 await p.selectOption('#fs-example','octet');await p.waitForSelector('.fs-ok');assert.equal(await p.locator('[data-comp]').count(),8);
 await click('[data-demo=multi]');
 await click('[data-key=tower] summary');assert.equal(await p.locator('[data-key=tower] tbody tr').count(),7);
 await p.selectOption('[data-param=spec]','1');await p.waitForSelector('.fs-ok');
 assert.match(await p.innerText('.mx-report'),/76.506/);
 await p.selectOption('[data-param=spec]','2');await p.fill('[data-param=q]','12');await p.press('[data-param=q]','Enter');
 assert.match(await p.innerText('.mx-report'),/热负荷 12 kW/);
 await click('[data-demo=multi]');await click('#mx-plus');
 assert.equal(await p.locator('[data-comp]').count(),4);await p.waitForSelector('.fs-ok');
 await click('[data-id="1"]');await p.fill('[data-param=z3]','2');await p.press('[data-param=z3]','Enter');await p.waitForSelector('.fs-ok');
 await click('[data-minus="3"]');await p.waitForSelector('.fs-ok');
 await p.selectOption('#mx-model','0');await p.selectOption('#mx-model','1');await p.waitForSelector('.fs-ok');
 await click('[data-demo=acid]');await p.waitForSelector('.fs-ok');assert.match(await p.innerText('.mx-report'),/32.3%/);
 await p.selectOption('#mx-model','2');assert.match(await p.innerText('.mx-report'),/丙酸乙酯/);
 await p.selectOption('[data-param=mode]','1');
 await p.fill('#mx-dh','-6');await p.press('#mx-dh','Enter');await p.waitForSelector('.fs-ok');
 assert.match(await p.innerText('.fs-status'),/能量闭合/);
 await click('[data-key=kin] summary');await shot('mx-acid');
 for(const width of [1024,390,320]){
  await p.setViewportSize({width,height:860});
  for(const demo of ['multi','acid']){
   await click('[data-demo='+demo+']');await p.waitForSelector('.fs-ok');
   const extra=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
   assert.ok(extra<2,'overflow '+width+' '+demo+' '+extra);
   if(width===390){await p.locator('.mx-report').scrollIntoViewIfNeeded();await shot('mx-'+demo+'-mobile')}
  }
 }
 await p.goto(url+'#lab/flowsheet/acid');await p.waitForSelector('.fs-ok');assert.match(await p.innerText('.mx-report'),/乙酸甲酯/);
 assert.deepEqual(errors,[]);console.log('OK',target);
})().catch(e=>{console.error(e.stack.slice(0,700));process.exitCode=1;}).finally(async()=>{if(browser)await browser.close();if(server)server.close()});

