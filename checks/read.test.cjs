'use strict';
const fs=require('node:fs'),http=require('node:http'),path=require('node:path');
const assert=require('node:assert/strict');
const {chromium}=require('../build/node_modules/playwright-core');
const {execFileSync}=require('node:child_process');
process.chdir(path.join(__dirname,'..'));
require('../dist/reader-map.js');
const allow=new Set(['/read.js','/data.js','/reader-map.js',...Object.values(ATLAS_READERS).map(([file])=>'/'+file)]);
const seen=[],bad=[];
const server=http.createServer((req,res)=>{
 if(req.url==='/')return res.writeHead(200,{'Content-Type':'text/html;charset=utf-8'}).end('<!doctype html><link rel="icon" href="data:,"><script src="data.js"></script><script src="reader-map.js"></script><script src="read.js"></script>');
 if(!allow.has(req.url)||req.method!=='GET'||req.headers['content-length']){
   bad.push([req.method,req.url]);return res.writeHead(403).end();
 }
 seen.push(req.url);res.writeHead(200,{'Content-Type':req.url.endsWith('.js')?'text/javascript':'application/octet-stream'});
 res.end(fs.readFileSync('dist'+req.url));
});
const dir='checks/screens/reader/';
fs.mkdirSync(dir,{recursive:true});
function fixtures(){
 execFileSync('python',['-c',String.raw`
from pathlib import Path
import sys,zipfile,pymupdf as fitz
sys.path.insert(0,'build/lib')
from rdkit import Chem
from rdkit.Chem import Draw,rdDepictor
out=Path('checks/screens/reader')
entries={'ethyl-acetate':'CC(=O)OCC','aspirin':'CC(=O)Oc1ccccc1C(=O)O','alanine':'N[C@@H](C)C(=O)O'}
sdf=''
for key,s in entries.items():
    m=Chem.MolFromSmiles(s)
    m.SetProp('_Name',key)
    rdDepictor.Compute2DCoords(m)
    if key=='alanine':m.SetIntProp('_MolFileChiralFlag',1)
    text=Chem.MolToMolBlock(m)
    (out/(key+'.mol')).write_text(text)
    (out/(key+'.smi')).write_text(s+' '+key)
    sdf+=text+'$$$$\n'
    d=Draw.MolDraw2DCairo(360,360);d.DrawMolecule(m);d.FinishDrawing()
    (out/(key+'.png')).write_bytes(d.GetDrawingText())
(out/'three.sdf').write_text(sdf)
(out/'question.txt').write_text('乙酸乙酯如何合成？',encoding='utf-8')
pdf=fitz.open()
p=pdf.new_page(width=450,height=270)
p.insert_text((32,54),'Ethyl acetate   CC(=O)OCC',fontsize=20)
p=pdf.new_page(width=450,height=270)
p.insert_image(fitz.Rect(10,10,440,260),filename=str(out/'question.png'))
pdf.save(str(out/'exercise.pdf'))
with zipfile.ZipFile(out/'exercise.docx','w',zipfile.ZIP_DEFLATED) as z:
    z.writestr('[Content_Types].xml','<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="png" ContentType="image/png"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>')
    z.writestr('_rels/.rels','<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>')
    z.writestr('word/document.xml','<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>乙酸乙酯如何合成？</w:t></w:r></w:p></w:body></w:document>')
    z.write(out/'ethyl-acetate.png','word/media/image1.png')
`],{stdio:'inherit'});
}
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const origin='http://127.0.0.1:'+server.address().port;
 let browser;
 try{
   browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
   const page=await browser.newPage({serviceWorkers:'block'});
   await page.context().route('**/*',route=>{
     const url=route.request().url();
     if(url.startsWith(origin+'/')||url.startsWith('blob:')||url.startsWith('data:'))return route.continue();
     bad.push(['blocked',url.slice(0,100)]);return route.abort();
   });
   page.on('pageerror',e=>console.log('Page error:',e.message.slice(0,120)));
   page.on('console',e=>{if(e.type()==='error')console.log('Console error:',e.text().slice(0,120))});
   await page.goto(origin);
   if(process.argv.includes('--debug'))await page.evaluate(()=>{
     window.Worker=class extends Worker{
       constructor(...args){super(...args);this.addEventListener('message',e=>{
          const d=e.data;
          if(d.action)console.error('recv',d.jobId,d.action,d.status,d.status==='reject'?String(d.data).slice(0,100):d.data?.status);
       })}
       postMessage(d,...args){if(d.action)console.error('send',d.jobId,d.action);return super.postMessage(d,...args)}
     };
   });
   const image=await page.evaluate(()=>{
     const c=document.createElement('canvas');c.width=810;c.height=180;
     const ctx=c.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.height);
     ctx.fillStyle='#111';ctx.font='52px "Microsoft YaHei", sans-serif';ctx.fillText('乙酸与乙醇发生什么反应？',55,107);
     return c.toDataURL().split(',')[1];
   });
   fs.writeFileSync(dir+'question.png',Buffer.from(image,'base64'));
   fixtures();
   const samples=Object.fromEntries(['exercise.docx','exercise.pdf','question.png','three.sdf'].map(file=>[file,fs.readFileSync(dir+file,'base64')]));
   const result=await page.evaluate(async samples=>{
     const read=AtlasRead,errors=[],data={};
     const file=name=>new File([Uint8Array.from(atob(samples[name]),c=>c.charCodeAt(0))],name);
     async function test(label,fn){
       try{data[label]=await fn();}catch(e){errors.push([label,e.message.slice(0,140)])}
     }
     await test('SMILES',async()=>{
       const cases=['CC(=O)OCC','CCOC(C)=O','CC(=O)Oc1ccccc1C(=O)O','N[C@@H](C)C(=O)O','N[C@H](C)C(=O)O','NC(C)C(=O)O','C/C=C/C','C/C=C\\C','CC=CC'];
       return Promise.all(cases.map(async s=>(await read.molecule(s)).ids));
     });
     await test('MOL',async()=>{
       const forms=read.parts(await file('three.sdf').text());
       return Promise.all(forms.map(async s=>(await read.molecule(s,true)).ids));
     });
     await test('invalid',async()=>{
       const accepted=[];
       for(const s of ['','not valid','C1CCC','C(C)(C)(C)(C)C','C(', 'CC=','notasmiles','bad V2000']){
         try{const m=await read.molecule(s,s.includes('V2000'));accepted.push([s,m.ids,m.smiles]);}catch{}
       }
       return accepted;
     });
     await test('docx',async()=>{
       const d=await read.docx(file('exercise.docx'));
       return [d.text,d.count,(await d.read(1)).canvas.width];
     });
     await test('pdf',async()=>{
       const d=await read.pdf(file('exercise.pdf'));
       try{return [d.count,(await d.read(1)).text,(await d.read(2)).canvas.width];}finally{await d.close()}
     });
     await test('OCR',async()=>{
       const c=await read.raster(file('question.png'));
       const c2=read.rotate(read.rotate(read.rotate(read.rotate(read.crop(c,[0,0,c.width,c.height])))));
       return read.ocr(c2,()=>{},new AbortController().signal);
     });
     return {data,errors};
   },samples);
   console.log(JSON.stringify({result,seen,bad}));
   assert.deepEqual(bad,[]);
   assert.deepEqual(result.errors,[]);
   const d=result.data;
   assert.deepEqual(d.SMILES,[['ethyl-acetate'],['ethyl-acetate'],['aspirin'],['alanine'],[],[],['trans-2-butene'],['cis-2-butene'],[]]);
   assert.deepEqual(d.MOL,[['ethyl-acetate'],['aspirin'],['alanine']]);
   assert.deepEqual(d.docx,['乙酸乙酯如何合成？',1,360]);
   assert.equal(d.pdf[0],2);assert.match(d.pdf[1],/Ethyl acetate/);assert.ok(d.pdf[2]>0);
   assert.match(d.OCR,/乙酸.*乙醇.*反应/);
   assert.deepEqual(d.invalid,[]);
 }finally{if(browser)await browser.close();server.close()}
})().catch(e=>{console.error(e.message.slice(0,500));process.exitCode=1;});
