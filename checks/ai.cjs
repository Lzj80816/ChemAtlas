const {chromium}=require('../build/node_modules/playwright-core'),fs=require('node:fs'),path=require('node:path');
const assert=require('node:assert/strict');
const target=process.argv[2]||'outputs/分子图鉴.html';
const remote=target.startsWith('https:');
const net=process.argv.includes('recognize');
let b,server;
(async()=>{
 let url=remote?target:require('node:url').pathToFileURL(path.resolve(target)).href;
 if(target==='server'){
   const {default:worker}=await import('../dist/server/index.js');
   server=require('node:http').createServer(async(req,res)=>{
     const r=await worker.fetch(new Request('https://localhost'+req.url));
     res.writeHead(r.status,Object.fromEntries(r.headers));res.end(Buffer.from(await r.arrayBuffer()));
   });
   await new Promise(ok=>server.listen(0,'127.0.0.1',ok));url='http://127.0.0.1:'+server.address().port+'/';
 }
 b=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
 const p=await b.newPage({viewport:{width:1366,height:890}}),errors=[],requests=[];
 p.on('pageerror',e=>{errors.push(e.message);console.log(e.message,e.stack?.slice(0,200))});
 p.on('request',r=>{if(r.url().includes('/api/structure'))requests.push(r.method());});
 p.on('response',r=>{if(r.url().includes('/api/structure'))console.log('recognition HTTP',r.status())});
 p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,140));});
 const click=sel=>p.locator(sel).first().click(),shot=name=>p.screenshot({path:'checks/screens/'+name+'.png'});
 p.setDefaultTimeout(remote?65000:12000);
 try{
 await p.goto(url+'#synth/ai/patent',{waitUntil:'domcontentloaded'});
 await p.waitForSelector('.retro-counts');console.log('patent',await p.innerText('.retro-counts'));
 assert.match(await p.innerText('.retro'),/实施例 80/);
 await shot('patent');
 const model=await p.evaluate(async()=>{
    const db=await RetroUI.corpus();
    const results=['CCCCC(=O)OCc1ccc(F)cc1','CCNCC','CCCCOc1ccccc1','CC(=O)NCC','c1ccccc1-c1ccccc1','O=C(O)c1ccccc1','C[C@H](O)C(=O)N','C1CCCCC1','C1CCOC1'].map(s=>{
      const r=RetroUI.propose(db,s);
      return [r.exact.length,r.choices.map(c=>[c.type,c.smiles,c.neighbors[0]?.pat])];
    });
    return [db.map.size,db.index.length,results];
 });
 console.log(JSON.stringify(model));assert.equal(model[1],7658);assert.equal(model[2][0][0],0);
 assert.ok(model[2][0][1].length>=2);assert.ok(model[2][0][1][0][2]);assert.equal(model[2][6][1].length,0);
 await p.goto(url+'#synth/ai/paper');await p.waitForSelector('a[href="https://doi.org/10.3762/bjoc.8.122"]');
 assert.match(await p.innerText('.retro'),/4-溴苯甲醚/);
 await p.setInputFiles('#desk-file','checks/screens/reader/new-ester.mol');
 await click('.ai-start');await p.waitForSelector('.retro-precursor');
 console.log('unknown',await p.innerText('.retro-counts'));await shot('ai-ester');
 await click('[data-prev]');await p.waitForSelector('[data-back]');await click('[data-back]');
 await p.setViewportSize({width:375,height:812});
 assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await p.setInputFiles('#desk-file','checks/screens/reader/new-ester.png');
 await p.waitForSelector('.local-read');await p.waitForSelector('.retro-precursor');
 assert.equal(requests.length,0);assert.equal(p.context().pages().length,1);
 assert.ok(await p.evaluate(()=>OCL.Molecule.fromSmiles(document.querySelector('#desk-text').value).getIDCode()===OCL.Molecule.fromSmiles('CCCCC(=O)OCc1ccc(F)cc1').getIDCode()));
 console.log('on-device image',await p.innerText('.retro-counts'));
 await shot('auto-mobile');
 await p.setViewportSize({width:1366,height:890});await p.evaluate(()=>window.scrollTo(0,0));await shot('auto-desktop');
 await click('[data-trace]');await p.waitForSelector('.retro-photo canvas');
 const canvas=p.locator('.retro-photo canvas'),rect=await canvas.boundingBox();
 for(let i=0;i<4;i++)await p.mouse.click(rect.x+rect.width*(.2+.16*i),rect.y+rect.height*(.5+.13*(i%2)));
 await click('[data-accept]');await p.waitForSelector('.ai-start');
 console.log('trace',await p.inputValue('#desk-text'));
 assert.equal(requests.length,0);
 await click('[data-online]');await p.waitForSelector('[data-accept]');assert.equal(requests.length,0);
 if(net){
   await click('[data-accept]');await p.waitForFunction(()=>document.querySelector('.desk-status.warn')||document.querySelector('.ai-start')&&document.querySelector('#desk-text').value&&document.querySelector('#desk-text').value!=='CCCC',null,{timeout:72000});
   console.log('AI read',await p.inputValue('#desk-text'),await p.textContent('.desk-status'));
   assert.ok(await p.evaluate(()=>OCL.Molecule.fromSmiles(document.querySelector('#desk-text').value).getIDCode()===OCL.Molecule.fromSmiles('CCCCC(=O)OCc1ccc(F)cc1').getIDCode()));
   await click('.ai-start');await p.waitForSelector('.retro-precursor');
 }else await click('#modal [data-close]');
 assert.deepEqual(errors,[]);console.log('OK',target);
 }catch(e){console.log((await p.locator('body').innerText()).slice(0,510));throw e;}
})().catch(e=>{console.error(e.message.slice(0,410));process.exitCode=1;}).finally(async()=>{if(b)await b.close();if(server)server.close()});
