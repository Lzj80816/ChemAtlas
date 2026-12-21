// Optional live checks. No request is made until the PubChem button is clicked.
const {chromium}=require('../build/node_modules/playwright-core');
const path=require('node:path');
const assert=require('node:assert/strict');
const base=require('node:url').pathToFileURL(path.resolve('dist/index.html')).href;
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
 try {
  const page=await browser.newPage({viewport:{width:920,height:850}});
  const calls=[];
  page.on('request',req=>{if(/^https:/.test(req.url()))calls.push(req.url());});
  page.on('requestfailed',req=>console.log('failed',req.failure()));
  page.on('pageerror',err=>console.error(err.message));
  page.on('console',m=>{if(m.type()==='error')console.log(m.text())});
  for(const s of ['nonane','C9H20']){
   const count=calls.length;
   await page.goto(base+'#find/'+s);
   await page.locator('#pubchem:visible').waitFor();
   assert.equal(calls.length,count);await page.locator('#pubchem').click();
   await page.waitForFunction(()=>!document.querySelector('#pubchem')?.disabled&&document.getElementById('online')?.textContent.length,{},{timeout:20000});
   console.log(s,await page.locator('#online').textContent());
   await page.screenshot({path:'checks/screens/online.png',fullPage:true});
   const figure=page.locator('.remote-figure img');
   await figure.waitFor({timeout:4000});
   await figure.evaluate(img=>img.decode());
   assert.equal(await figure.evaluate(img=>img.naturalWidth),500);
   if(s==='C9H20')assert.equal(await page.locator('.remote-tabs button').count(),6);
   await page.screenshot({path:'checks/screens/online.png',fullPage:true});
   await page.goto(base+'#home');
  }
  console.log('PubChem passed',calls.length);
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
