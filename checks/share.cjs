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
 p.on('response',r=>{if(r.status()>=400)console.log(r.status(),r.url().slice(0,100))});
 await p.goto(base,{waitUntil:'domcontentloaded',timeout:75000});
 await sel('.vQuick').waitFor();
 const fits=()=>p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&document.querySelector('#theme').getBoundingClientRect().right<=innerWidth);
 check('root metadata',await p.evaluate(()=>!!document.querySelector('[property="og:image"]')&&JSON.parse(document.querySelector('[type="application/ld+json"]').textContent)['@type']==='WebSite'&&document.querySelector('[name=theme-color]').content==='#2264ef'));
 const grab=async(s,n)=>{
  const [a]=await Promise.all([p.waitForEvent('download'),click(s)]);
  const f=path.join(out,width+'-'+n);await a.saveAs(f);return fs.readFileSync(f);
 };
 const poster=async(s,n)=>{
  const b=await grab(s,n+'.png');check(n,b.readUInt32BE(16)===1200&&b.readUInt32BE(20)===1600&&b.length>18000)
 };
 await go('m/ethanol','#shareHere');
 await click('#locale');await shot('detailsEN');
 check('EN',!(await txt('.evidence')).includes('正辛醇')&&!(await txt('.evidence')).includes('水 =')&&/Ethanol/i.test(await p.title()));
 for(let i=0;i<5;i++){await click('#locale');check('switch'+i,await fits())}
 check('title restores',(await p.title()).includes('乙醇'));
 await poster('#portrait','ethanol');
 await click('#exportM');
 check('watermark on',(await grab('[data-format=SVG]','signed.svg')).includes('ChemAtlas'));
 if(!await sel('#modal[open]').count())await click('#exportM');
 await click('#modal [data-credit]');
 check('watermark off',!(await grab('[data-format=SVG]','plain.svg')).includes('ChemAtlas'));
 if(!await sel('#modal[open]').count())await click('#exportM');
 await click('#modal [data-credit]');
 const png=await grab('[data-format=PNG]','structure.png');check('2400px',Math.max(png.readUInt32BE(16),png.readUInt32BE(20))===2400);
 await p.keyboard.press('Escape');await click('#measureNow');await sel('#pickMode').waitFor();
 await click('.entry22 [href="#prep/ethanol"]');await sel('#eq').waitFor();
 check('reagent prefill',(await p.inputValue('#eq')).startsWith('C2H6O'));
 await go('spectra/ethanol','#spFilter');await poster('#spCardBtn','ir');await shot('ir');
 const dropdown=async s=>{const h=await sel(s).boundingBox();check(s,Math.abs(h.height-44)<1&&await sel(s).evaluate(x=>getComputedStyle(x).appearance==='none'))};
 await dropdown('#spFilter');await dropdown('#spId');await go('teaching','#spectralM');await dropdown('#spectralM');await shot('teaching');
 await go('compare/ethanol/dimethyl-ether','#shareQuiz');await poster('#portrait','compare');
 await go('m/sulfuric-acid','#labelPrint');check('sulfuric',!(await txt('.risk')).includes(String.fromCharCode(96)));
 await click('#feed22');await p.fill('#feedbackForm textarea:first-of-type >> nth=0','Test');await sel('#feedbackForm').waitFor();
 await ctx.grantPermissions(['clipboard-read','clipboard-write'],{origin:new URL(base).origin});await click('#feedbackForm button');
 check('feedback includes page',await p.evaluate(async()=>{const s=await navigator.clipboard.readText();return s.includes('Test')&&s.includes('#m/sulfuric-acid')&&s.includes(AtlasData.version)}));await p.keyboard.press('Escape');
 await go('m/ethylene','.risk');await p.waitForFunction(()=>document.querySelector('.risk')?.innerText.includes('ICSC'));
 check('ICSC separate',await sel('#labelPrint').count()===0);
 await go('offline','#offPanel');check('zip size',(await txt('#offPanel')).includes('MB')&&(await txt('#zip22')).includes('2026.12.28.1'));
 await go('lab/flowsheet/nrtl','#caseList');
 await click('#caseList');await p.fill('#caseName','A <B>');await click('#cases button.primary');await click('[data-case-action=clone]');
 check('two named slots',await p.locator('[data-case]').count()===2);
 await p.reload({waitUntil:'domcontentloaded'});await click('#caseList');check('slots survive',await p.locator('[data-case]').count()===2);
 p.once('dialog',d=>d.accept('B'));await click('[data-case-action=rename]');check('case rename',(await txt('[data-case] b'))==='B');
 await shot('cases');await click('[data-case-action=load]');
 await p.evaluate(()=>{if(!search('福尔马林').exact.some(x=>x.id==='formaldehyde'))throw Error('Alias')});
 for(const key of ['m/ethanol','prep','paper']){
  await go(key,key==='prep'?'#recipeCSV':key==='paper'?'.v2':'#shareHere');
  if(width===1280)await p.pdf({path:path.join(out,key.split('/')[0]+'.pdf'),format:'A4'});
 }
 await p.goto(base+'m/ethanol.html');await sel('#structure svg').waitFor();
 check('static',await p.evaluate(()=>JSON.parse(document.querySelector('[type="application/ld+json"]').textContent).molecularFormula==='C2H6O'&&!!document.querySelector('meta[name="twitter:card"]')&&document.body.innerText.includes('相对密度')));
 await shot('static');await ctx.close();
 }
 assert.deepEqual(errors,[]);console.log('PASS',record.length);
 }finally{fs.writeFileSync(path.join(out,'report.json'),JSON.stringify({errors,record},null,2));await browser.close();server.close()}
})().catch(e=>{console.error(e);process.exit(1)})
