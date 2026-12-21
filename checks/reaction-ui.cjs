'use strict';
const {chromium}=require('../build/node_modules/playwright-core');
const path=require('node:path');
const assert=require('node:assert/strict');
const target=process.argv[2]||'dist/index.html';
const base=target.includes('://')?target:require('node:url').pathToFileURL(path.resolve(target)).href;
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
 try {
 const p=await browser.newPage({viewport:{width:1376,height:880}});
 const errors=[];
 p.on('pageerror',err=>{errors.push(err.message);console.error(err.message);});
 p.setDefaultTimeout(7500);
 const screenshot=async name=>p.screenshot({path:'checks/screens/rx-'+name+'.png',fullPage:true});
 async function checkWidth(){
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'horizontal scroll '+p.url());
 }
 async function query(text,selector){
   await p.fill('#reaction-query',text);
   await p.press('#reaction-query','Enter');
   await p.locator(selector).first().waitFor();
 }
 await p.goto(base,{waitUntil:'domcontentloaded',timeout:30000});
 console.log('Site:',(await p.title()).slice(0,40));
 await p.locator('nav [href="#reaction"]').click();
 await p.locator('.rx-main strong').filter({hasText:'苯乙酮'}).waitFor();await screenshot('default');
 await p.locator('[data-next]').click();await p.locator('.rx-art').waitFor();
 await screenshot('attack');
 await query('甲苯发生傅克酰基化反应','.rx-choice');
 await screenshot('choices');
 await p.getByText('乙酰氯',{exact:true}).click();
 await p.locator('.rx-variant a').last().click();
 await p.locator('.rx-main strong').filter({hasText:'邻甲基苯乙酮'}).waitFor();
 await p.locator('[data-step="2"]').click();await screenshot('ortho');
 await p.selectOption('#rx-agent','乙酸酐');
 await p.locator('.rx-formula').filter({hasText:'CH3COOH'}).waitFor();
 await p.locator('[data-step="3"]').click();await screenshot('complex');
 await p.locator('.rx-main').click();await p.locator('.details').waitFor();
 await p.fill('#query','苯与苯甲酰氯发生傅克酰基化反应');await p.press('#query','Enter');
 await p.locator('.rx-main strong').filter({hasText:'二苯甲酮'}).waitFor();
 await query('硝基苯发生傅克酰基化反应','.rx-help');assert.equal(await p.locator('.rx-scheme').count(),0);
 await p.locator('.browse-rx').click();await p.locator('#modal summary').nth(1).click();await p.locator('#modal .rx-group[open] a').first().click();await p.locator('.rx-scheme').waitFor();
 await query('乙酸乙酯水解','.rx-choice');
 await p.locator('#rx-content .rx-choice').filter({hasText:'氢氧化钠'}).click();
 await p.locator('.rx-main strong').filter({hasText:'乙酸钠'}).waitFor();await screenshot('soap');
 await p.setViewportSize({width:390,height:844});await query('甲苯+乙酰氯','.rx-variant');await p.locator('[data-step="2"]').click();await screenshot('mobile');await checkWidth();
 await p.locator('#theme').click();await screenshot('dark');await p.locator('#theme').click();
 for(const w of [320,375,430,635,660,685,730,801,820,980,1100,1280]){
  await p.setViewportSize({width:w,height:850});await checkWidth();
  if([320,685,820].includes(w))await screenshot(w);
 }
 if(!target.includes('://')){
  for(const w of [360,1280]){
   await p.setViewportSize({width:w,height:810});
   const issues=await p.evaluate(()=>{
      const broken=[];
      for(const hit of Reactions.cases){
        const {lesson,entry:[a,b,p,q,ortho]}=hit;
        for(const pos of ortho?['','ortho']:['']){
          reactionPage(a+(b?'与'+b:'')+'发生'+lesson.title+'反应',pos);
          const product=document.querySelector('.rx-main strong')?.innerText;
          if(product!==(pos?ortho:p))broken.push('Wrong product '+product+' '+p);
          for(const btn of document.querySelectorAll('[data-step]')){
            btn.click();
            if(document.documentElement.scrollWidth>innerWidth)broken.push('overflow '+a+b+' at '+innerWidth);
            if(document.querySelector('.rx-step-body')?.innerText.includes('undefined'))broken.push('missing '+a+b);
          }
        }
      }
      return broken;
   });
   assert.deepEqual(issues,[]);
  }
 }
 assert.deepEqual(errors,[]);console.log('Reaction UI passed');
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
