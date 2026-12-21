const {chromium}=require('../build/node_modules/playwright-core');
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');
const {pathToFileURL}=require('node:url');
const file=pathToFileURL(path.resolve('dist/index.html')).href;
const base=process.argv[2]&&!process.argv[2].includes('://')?pathToFileURL(path.resolve(process.argv[2])).href:process.argv[2]||file;
(async()=>{
 const errors=[];
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
 try {
 const p=await browser.newPage({viewport:{width:1440,height:1000},acceptDownloads:true});
 p.setDefaultTimeout(4500);
 p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
 p.on('console',m=>{if(m.type()==='error')console.error(m.text())});
 const shot=async(name)=>{await p.waitForTimeout(140);await p.screenshot({path:'checks/screens/'+name+'.png',fullPage:true});};
 const view=async(width,height)=>p.setViewportSize({width,height});
 const noScroll=async()=>assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),'horizontal overflow '+p.url());
 await p.goto(base);
 await shot('home');await noScroll();
 assert.equal(await p.evaluate(()=>COMPOUNDS.every(r=>[r.zh,r.en,r.formula,r.cas].filter(Boolean).every(s=>search(s).exact.includes(r)))),true,'All primary identifiers should roundtrip');
 assert.equal(await p.evaluate(()=>COMPOUNDS.every(r=>[r.zh,r.en,r.cas].filter(Boolean).every(s=>search(s).exact.length===1))),true,'Unique name and CAS lookup');
 await p.fill('#query','C2H5OH');await p.locator('.searchbox .primary').click();await p.locator('.details h2').filter({hasText:'乙醇'}).waitFor();
 await p.fill('#query','咖啡');await p.locator('#suggestions a').first().click();await p.locator('.details h2').filter({hasText:'咖啡因'}).waitFor();
 await p.goto(base+'#home');await p.locator('#query:placeholder-shown').waitFor();
 await p.getByText('3D 模型').click();await shot('model');
 const canvas=p.locator('canvas');
 const start=await canvas.screenshot();const box=await canvas.boundingBox();
 await p.mouse.move(box.x+140,box.y+100);await p.mouse.down();await p.mouse.move(box.x+260,box.y+140,{steps:5});await p.mouse.up();
 await p.waitForTimeout(140);assert.notDeepEqual(start,await canvas.screenshot());
 await p.locator('[data-op=expand]').click();await p.keyboard.press('Escape');
 assert.equal(await p.locator('.expanded').count(),0);
 await p.locator('[data-mode=flat]').click();
 await p.locator('[data-op=hydrogen]').click();
 const gotDownload=p.waitForEvent('download');await p.locator('[data-op=save]').click();
 assert.match((await gotDownload).suggestedFilename(),/\.svg/);
 await p.locator('#theme').click();await shot('dark');await p.locator('#theme').click();
 await view(390,845);await p.reload();await shot('mobile');await noScroll();
 async function search(s,expect){
   await p.fill('#query',s);await p.press('#query','Enter');
   if(expect)await p.locator('.details h2').getByText(expect,{exact:true}).or(p.locator('.details h2').filter({hasText:expect})).first().waitFor();
 }
 await search('C₂H₆O'); await p.locator('.candidates').waitFor();
 assert.equal(await p.locator('.candidates .item').count(),2);await shot('candidates');
 await p.getByText('二甲醚',{exact:true}).first().click();await p.locator('.details h2').waitFor();
 await search('酒精','乙醇');await shot('ethanol');
 await search('64-17-5','乙醇');await search('glucose','葡萄糖');await shot('glucose');
 await search('NaCl','氯化钠');await shot('salt');
 await p.locator('[data-star]').click();await p.locator('.favorites').click();
 await p.locator('.library-card').waitFor();await p.reload();await p.locator('.library-card').waitFor();
 await p.locator('[data-star]').click();await p.locator('.empty').waitFor();
 await p.locator('nav a[href="#home"]').click();await p.locator('.searchbox').waitFor();
 await search('CuSO4·5H2O','五水硫酸铜');await shot('hydrate');await noScroll();
 await search('CO','一氧化碳');await search('Co');
 await p.locator('.symbol').waitFor();assert.equal(await p.locator('.symbol').textContent(),'Co');
 await p.locator('.element[data-el=He]').click();await noScroll();await shot('period-small');
 await view(1350,880);await shot('period');
 await p.locator('[href="#tools"]').click();await p.locator('.answer').waitFor();
 await p.locator('.examples button').last().click();await shot('tools');
 await p.locator('a[href="#tools/balance"]').click();await p.locator('.answer').filter({hasText:'Fe'}).waitFor();
 await p.locator('.examples button').nth(1).click();await shot('balance');
 await p.locator('nav a[href="#library"]').click();await p.locator('.library-card').first().waitFor();await shot('library');
 await p.locator('.filter-row input').fill('甲醇');await p.locator('.item-text strong').getByText('甲醇',{exact:true}).or(p.getByText('甲醇',{exact:true})).first().click();
 await p.locator('.details').waitFor();await search('Xyz000');await p.locator('.empty').waitFor();
 await p.goto(base+'#home');await p.locator('.scene').waitFor();
 for(const w of [320,375,430,480,620,740,820,960,1030,1280,1536,1920]){
   await view(w,840);await noScroll();if([320,820,1280,1920].includes(w))await shot('home'+w);
 }
 assert.deepEqual(errors,[]); console.log('UI checks passed.');
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
