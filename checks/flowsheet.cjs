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

 await p.goto(url+'#lab/flowsheet',{waitUntil:'domcontentloaded',timeout:80000});
 await p.waitForSelector('.fs-node');
 const sel=key=>p.selectOption('#fs-example',key);
 const center=async sel=>{const box=await p.locator(sel).first().boundingBox();return [box.x+box.width/2,box.y+box.height/2];};
 const drag=async(a,b)=>{await p.mouse.move(...a);await p.mouse.down();await p.mouse.move(...b,{steps:10});await p.mouse.up();};
 const body=()=>p.innerText('.fs-status');
 const check=async()=>assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await check();await shot('flow-editor');console.log(await body());assert.match(await body(),/闭合/);
 await click('[data-id="2"]');const num=p.locator('[data-param="T"]');await num.fill('95');await num.press('Enter');await p.waitForSelector('.fs-bad');assert.match(await p.innerText('#fs-issues'),/无适用/);await click('#fs-undo');await p.waitForSelector('.fs-ok');
 await click('#fs-save');await sel('empty');
 const centerArea=await center('.fs-canvas');
 await drag(await center('[data-add="feed"]'),[centerArea[0]-180,centerArea[1]]);
 await drag(await center('[data-add="heat"]'),[centerArea[0]+95,centerArea[1]]);
 assert.equal(await p.locator('.fs-node').count(),2);
 await drag(await center('.out'),await center('.in'));await p.waitForSelector('.fs-ok');assert.equal(await p.locator('[data-wire]').count(),1);
 const b=await center('[data-id="2"]');await drag(b,[b[0]+65,b[1]+33]);assert.ok((await center('[data-id="2"]'))[0]>b[0]+50);
 await click('[data-pipe]');await p.waitForSelector('.fs-bad');await shot('flow-wire');await p.mouse.click(...await center('.out'));await p.mouse.click(...await center('.in'));await p.waitForSelector('.fs-ok');
 await click('#fs-undo');await p.waitForSelector('.fs-bad');await click('#fs-redo');await p.waitForSelector('.fs-ok');
 await p.reload();await p.waitForSelector('.fs-ok');assert.equal(await p.locator('.fs-node').count(),2);
 await click('#fs-load');assert.equal(await p.locator('.fs-node').count(),5);
 await sel('loop');await p.waitForSelector('.fs-ok');assert.match(await body(),/迭代/);await shot('flow-loop');
 const [dl]=await Promise.all([p.waitForEvent('download'),click('#fs-export')]);const pathJson=await dl.path();
 await sel('reaction');await p.waitForSelector('.fs-ok');await p.setInputFiles('#fs-file',pathJson);await p.waitForFunction(()=>document.querySelector('.fs-status').textContent.includes('迭代'));
 const [csv]=await Promise.all([p.waitForEvent('download'),click('#fs-csv')]);assert.equal(await csv.failure(),null);
 await sel('real');await p.waitForSelector('.fs-ok');await p.selectOption('#fs-b','64175');await p.waitForSelector('.fs-ok');
 await click('#fs-ref');await p.fill('#fs-temp','25');assert.match(await p.innerText('.fs-pressures'),/0.031/);
 await click('#theme');await sel('real');
 for(const width of [390,320,820,1024,1185]){
   await p.setViewportSize({width,height:920});await p.waitForTimeout(200);await check();if(width===390)await shot('flow-mobile');
 }
 await sel('empty');await click('[data-add="feed"]');await click('[data-add="flash"]');
 await p.selectOption('#fs-outgoing','1,0');await p.selectOption('#fs-incoming','2,0');await click('#fs-join');await p.waitForSelector('.fs-ok');
 await click('.vl-tabs a[href="#lab/plant"]');await p.waitForSelector('.pl-map');
 assert.deepEqual(errors,[]);console.log('OK',target);
})().catch(e=>{console.error(e.stack.slice(0,700));process.exitCode=1;}).finally(async()=>{if(browser)await browser.close();if(server)server.close()});

