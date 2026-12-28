'use strict';
// Serve a release candidate in a clean browser context. Only mock feedback is sent.
const {chromium}=require('playwright-core'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const dir=path.resolve(process.argv[2]),out=process.argv[3]||'outputs/feedback';
const origin='https://chematlas-cn.deed.page';
fs.mkdirSync(out,{recursive:true});
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe'});
 try{
  for(const width of [1280,375]){
   const ctx=await b.newContext({viewport:{width,height:812},serviceWorkers:'block'});
   const p=await ctx.newPage(),sent=[],errors=[];
   p.setDefaultTimeout(7500);p.on('pageerror',e=>errors.push(e.message));
   await p.route('**/*',async r=>{
    const req=r.request(),u=new URL(req.url());
    if(u.origin===origin){
     const file=path.resolve(dir,u.pathname.slice(1)||'index.html');
     if(!file.startsWith(dir+path.sep)||!fs.existsSync(file))return r.abort();
     return r.fulfill({path:file});
    }
    if(u.pathname!=='/feedback')return r.abort();
    const headers={'access-control-allow-origin':origin,'access-control-allow-methods':'POST, OPTIONS','access-control-allow-headers':'content-type'};
    if(req.method()==='OPTIONS')return r.fulfill({status:204,headers});
    const payload=req.postDataJSON();sent.push(payload);
    if(sent.length===1)return r.fulfill({status:503,headers,json:{code:'unavailable'}});
    if(sent.length===2)return r.fulfill({status:200,headers,json:{code:'saved',ticket:'wrong'}});
    await new Promise(r=>setTimeout(r,300));
    return r.fulfill({status:201,headers,json:{code:'saved',ticket:payload.ticket}});
   });
   await p.goto(origin+'/?lang='+(width===375?'zh':'en')+'#find/private-query',{waitUntil:'domcontentloaded'});
   await p.click('#feed22');await p.fill('[name=details]','  ');await p.click('#sendReport');assert.equal(sent.length,0);
   await p.check('[name=category][value=data]');
   await p.fill('[name=details]','[QA] 物性表的测量温度未列出。');
   await p.click('#feedbackForm summary');await p.fill('[name=steps]','Example </textarea> & #1');
   await p.click('#feedbackForm summary');await p.keyboard.press('Escape');await p.click('#feed22');
   assert.equal(await p.inputValue('[name=steps]'),'Example </textarea> & #1');
   assert.equal(await p.inputValue('[name=category]:checked'),'data');
   const shot=name=>p.screenshot({path:path.join(out,name+'-'+width+'.png')});
   const fits=()=>p.evaluate(()=>{const m=document.querySelector('#modal');return m.scrollWidth<=m.clientWidth+1&&m.getBoundingClientRect().right<=innerWidth});
   assert(await fits());await shot('form');
   await ctx.setOffline(true);await p.click('#sendReport');assert.equal(sent.length,0);await ctx.setOffline(false);
   for(let i=0;i<2;i++){
    await p.click('#sendReport');await p.waitForFunction(()=>!!document.querySelector('#fbStatus')?.innerText);
    assert.equal(sent.length,i+1);assert.equal(await p.inputValue('[name=steps]'),'Example </textarea> & #1');
   }
   await p.click('#sendReport');assert(await p.isDisabled('#sendReport'));
   await p.waitForSelector('#feedbackDone');assert(await fits());await shot('receipt');
   assert.equal(sent.length,3);assert(!JSON.stringify(sent).includes('private-query'));
   assert.equal(new Set(sent.map(x=>x.ticket)).size,1);
   assert.equal(await p.innerText('#feedbackDone code'),sent[0].ticket);
   await p.click('#finishFeedback');await p.click('#feed22');assert.equal(await p.inputValue('[name=details]'),'');
   assert.deepEqual(errors,[]);await ctx.close();
   console.log('PASS',width,'validation, draft, private route, offline, error, receipt mismatch, retry, reset');
  }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
