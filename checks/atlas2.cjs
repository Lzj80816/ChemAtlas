'use strict';
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium}=require('playwright-core');
const root=process.argv[2],out=process.argv[3]||'outputs/atlas2-test';
fs.mkdirSync(out,{recursive:true});
const remote=root.startsWith('https://');
const server=http.createServer((req,res)=>{
 const name=decodeURIComponent(new URL(req.url,'http://localhost').pathname).slice(1)||'index.html';
 const p=path.resolve(root,name);
 if(!p.startsWith(path.resolve(root)+path.sep)||!fs.existsSync(p)||!fs.statSync(p).isFile()){res.writeHead(404);res.end();return}
 res.writeHead(200,{'Content-Type':({js:'application/javascript',html:'text/html; charset=utf-8',css:'text/css',webmanifest:'application/manifest+json',png:'image/png',svg:'image/svg+xml',gz:'application/gzip',webp:'image/webp'})[path.extname(p).slice(1)]||'application/octet-stream'});
 fs.createReadStream(p).pipe(res)
});
(async()=>{
 if(!remote)await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const base=remote?root:'http://127.0.0.1:'+server.address().port+'/';
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe'});
 const errors=[],record=[];
 try{
 for(const width of [1280,375]){
 const ctx=await browser.newContext({viewport:{width,height:width===375?812:800},acceptDownloads:true});
 const p=await ctx.newPage();p.setDefaultTimeout(remote?30000:6500);
 p.on('pageerror',e=>{console.error('PAGE',e.stack);errors.push(e.message)});
 p.on('console',e=>{if(e.type()==='error'){errors.push(e.text().slice(0,165));console.log('console',e.text().slice(0,165))}});
 await p.addInitScript(()=>localStorage.setItem('atlas.stars','["ethanol"]'));
 const sel=s=>p.locator(s).first(),txt=s=>sel(s).innerText(),click=s=>sel(s).click(),check=(t,x)=>{assert(x,t);record.push([width,t])};
 const go=async(h,s)=>{console.log(width,h);await p.evaluate(h=>location.hash=h,h);await sel(s).waitFor()};
 const shot=t=>p.screenshot({path:path.join(out,t+'-'+width+'.png')});
 const download=async(s,n)=>{const [f]=await Promise.all([p.waitForEvent('download'),click(s)]);check(n,f.suggestedFilename()===n&&fs.statSync(await f.path()).size>40)};
 await p.goto(base,{waitUntil:'domcontentloaded',timeout:65000});
 await sel('.vQuick').waitFor();await shot('home');
 check('version',await p.evaluate(()=>AtlasData.version==='2026.12.28.1'));
 await p.keyboard.press('Control+k');await sel('#fast').waitFor();check('search',Math.abs((await sel('#modal').boundingBox()).width-Math.min(560,.92*width))<2);await p.keyboard.press('Escape');
 await go('favorites','#proofScope');check('favorites',(await txt('#proofScope')).includes('1 / 1'));
 await go('library','[aria-label="物质分类"]');await p.waitForFunction(()=>document.querySelector('#proofScope')?.textContent.includes('203 / 328'));
 await click('.proof summary');check('product SDS',await txt('[data-proof-count=sds]')==='103');await click('[data-proof=reviewed]');
 check('classification', (await txt('.count')).includes('103'));
 await go('prep','#recipeCSV');await shot('prep');
 await p.fill('#eq','H2 + O2 = H2O');await click('#balanceV');await p.fill('#target','0.8');check('prep',/1 mol/.test(await txt('#prepared'))===false&&(await txt('#prepared')).includes('0.8 mol'));
 await p.selectOption('#calcMode','stock');check('stock',(await txt('#prepared')).includes('限量'));
 await download('#recipeCSV','reagents.csv');await click('#recipeMD');check('MD',(await p.inputValue('.v2text')).includes('H2O'));await p.keyboard.press('Escape');
 await p.fill('#yieldV','0');check('zero yield',await sel('#recipeCSV').count()===0);
 await go('draw','#ethV');await click('#ethV');check('ethanol',(await txt('#answerV')).includes('乙醇'));await click('#ringV');check('ring',(await txt('#answerV')).includes('苯'));await shot('draw');await click('#backV');
 await click('#answerV a[href*="synth"]');await sel('#desk-text').waitFor();await p.waitForFunction(()=>document.querySelector('#desk-text')?.value.includes('CCO'));await sel('.desk-import').waitFor();check('SMILES',true);
 await go('m/water','#aiCard');check('water',(await txt('.risk')).includes('无需 GHS'));await click('#aiCard');check('AI',(await p.inputValue('.v2text')).includes('270733'));await p.keyboard.press('Escape');
 await go('m/sulfuric-acid','#labelPrint');await p.waitForFunction(()=>document.querySelector('.risk')?.textContent.includes('95–98'));check('sulfuric',await p.evaluate(()=>document.querySelector('.vMarks img').naturalWidth>0));await click('#labelPrint');await p.waitForFunction(()=>document.querySelector('.vLabel img')?.naturalWidth>0);await shot('label');await download('#saveDoc','ChemAtlas-report.html');await p.keyboard.press('Escape');
 await go('m/water','#aiCard');await p.waitForFunction(()=>document.querySelector('.risk')?.textContent.includes('270733'));await click('#viewer [data-mode=space]');await p.selectOption('#vStyle','cpk');await p.selectOption('#pickMode','3');for(const n of ['1','0','2'])await p.selectOption('#vAtom',n);
 check('angle',(await txt('.v2measure output')).includes('°'));await sel('#viewer').scrollIntoViewIfNeeded();await shot('water');
 await p.selectOption('#pickMode','2');for(const n of ['0','1'])await p.selectOption('#vAtom',n);check('distance',(await txt('.v2measure output')).includes('Å'));await download('#viewer [data-op=save]','water-3D.png');
 await go('spectra/ethanol','#spGraph');
 check('IR initial',(await txt('#spOut')).includes('cm⁻¹'));
 await download('#spCSV','ethanol-ir-ethanol.csv');
 await click('#spZoom');await shot('infrared');await click('#spZoom');
 await click('[data-sp=h]');await sel('#spGraph').press('ArrowLeft');
 check('BMRB',(await txt('.spCard')).includes('bmse000297')&&(await txt('#spOut')).includes('ppm'));
 await click('[data-sp=c]');await download('#spCSV','ethanol-c-bmse000297.csv');
 await p.selectOption('#spId','caffeine');await click('[data-sp=ms]');
 check('MassBank',(await txt('#spMeta')).includes('Caffeine')&&(await txt('#spOut')).includes('m/z'));
 await p.selectOption('#spId','alanine');await p.selectOption('#spRecord','1');
 check('MS record',p.url().endsWith('#spectra/alanine/ms-1')&&(await txt('.spCard')).includes('RP000211'));
 await p.selectOption('#spId','caffeine');
 await click('#locale');await shot('spectra-en');
 check('language',await txt('h1')==='Experimental spectra'&&await p.inputValue('#spId')==='caffeine'&&await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await go('home','.vQuick');await shot('home-en');
 check('en nav',(await txt('.header')).includes('Research')&&await p.evaluate(()=>document.querySelector('#theme').getBoundingClientRect().right<=innerWidth));
 check('EN search',!(await sel('#query').getAttribute('placeholder')).includes('输入'));
 await go('m/ethanol','#aiCard');check('en details',(await txt('.evidence')).includes('Lab reference'));
 await go('library','.proof');check('en library',await txt('h1')==='Library');
 await p.selectOption('.filter-row select','醇类');await click('#locale');
 check('restore',await p.inputValue('.filter-row select')==='醇类'&&await txt('h1')==='物质库');
 await go('teaching','#ms');await click('#ir');await click('#ms');await click('#nmr');await shot('spectra');
 await go('stereo','#stDesc');check('stereo',(await txt('#stDesc')).length>5);
 await go('paper','#pStart');await click('.exam input');await click('#pPrint');check('answer',(await txt('.vPrint')).includes('答案与解析'));await p.keyboard.press('Escape');await click('#pStart');await sel('[data-choice]').waitFor();await click('[data-choice]');await sel('.quizFeedback').waitFor();
 await go('en','#enQuery');await p.fill('#enQuery','64-17-5');check('en',(await txt('#enResults')).includes('Ethanol'));await click('.indexLine');await sel('#enCopy').waitFor();check('english details',(await txt('#main')).includes('64-17-5'));
 await go('lab/flowsheet/nrtl','#sweep');await p.evaluate(()=>window.refCanvas=document.querySelector('.fs-canvas'));
 for(let j=0;j<20;j++)await click('#theme');
 check('theme',await p.evaluate(()=>refCanvas===document.querySelector('.fs-canvas')&&!!refCanvas&&document.documentElement.dataset.theme==='light'));
 await click('#sweep');await sel('#scanCSV').waitFor();check('scan',(await txt('.vScan')).includes('已求解')||(await txt('.vScan')).includes('注意共沸'));await download('#scanCSV','sensitivity.csv');check('scan accuracy',await p.evaluate(()=>{
  const g=FlowModel.validate(FlowModel.sample('nrtl'));const tower=g.nodes.find(n=>n.type==='distillation');tower.p.R=1.2;const s=FlowModel.solve(g).results.get(tower.id).out[0];return Math.abs(+document.querySelector('.vScan td:nth-child(2)').textContent-100*s.b/s.F)<.001
 }));await sel('.vScan').scrollIntoViewIfNeeded();await shot('scan');await click('#flowDoc');await download('#saveDoc','ChemAtlas-report.html');await p.keyboard.press('Escape');
 for(const h of ['mass','balance','limit','dilution','yield','units','gas','ph','buffer']){await go('tools/'+h,'.toolLinks');await p.waitForTimeout(55)}
 await sel('.calc output').waitFor();await sel('.calc output').evaluate(e=>e.scrollIntoView({block:'center'}));await shot('buffer');
 if(width===375){const nav=await sel('.dock').boundingBox(),box=await sel('.calc output').boundingBox();check('dock',nav.y+nav.height===812&&box.y+box.height<=nav.y)}
 await go('offline','#offPanel');await p.waitForFunction(()=>!!navigator.serviceWorker.controller,null,{timeout:remote?65000:10000});
 if(width===1280){await click('#moreOff');await p.waitForFunction(()=>document.querySelector('#offMsg').textContent.includes('9 / 9'),null,{timeout:remote?95000:18000})}
 await ctx.setOffline(true);await p.reload({waitUntil:'domcontentloaded'});await go('prep','#recipeCSV');check('offline',true);await go('spectra/ethanol','#spGraph');check('offline spectrum',(await txt('#spOut')).includes('cm⁻¹'));await ctx.setOffline(false);
 await p.goto(base+'m/ethanol.html');await sel('#structure svg').waitFor();check('seo',(await txt('h1')).includes('乙醇'));await ctx.close();
 }
 assert.deepEqual(errors,[]);console.log('PASS',record.length);
 }finally{fs.writeFileSync(path.join(out,'report.json'),JSON.stringify({errors,record},null,2));await browser.close();server.close()}
})().catch(e=>{console.error(e);process.exit(1)})
