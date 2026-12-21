const fs=require('node:fs'),{chromium}=require('../build/node_modules/playwright-core');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
 try{
 const p=await b.newPage();
 for(const path of ['build/node_modules/openchemlib/dist/openchemlib-minimal.js','dist/optical.js'])await p.addScriptTag({path});
 const dir='checks/screens/optical/';
 const test=['extra','holdout','blind-list'].includes(process.argv[2]);
 const cases=JSON.parse(fs.readFileSync(dir+(test?process.argv[2]:'list')+'.json')).filter(([f])=>test||!process.argv[2]||f===process.argv[2]).map(([f,s])=>[f,s,'data:image/'+(test?'jpeg':'png')+';base64,'+fs.readFileSync(dir+f).toString('base64')]);
 const rows=await p.evaluate(async cases=>{
   const out=[];
   for(const [name,truth,url] of cases){
     const img=new Image();img.src=url;await img.decode();
     const cv=document.createElement('canvas');cv.width=img.width;cv.height=img.height;cv.getContext('2d').drawImage(img,0,0);
     try{
       const r=Optical.read(cv,OCL.Molecule);
       const match=!!r.smiles&&OCL.Molecule.fromSmiles(r.smiles).getIDCode()===OCL.Molecule.fromSmiles(truth).getIDCode();
       out.push({name,truth,match,...r});
     }catch(e){out.push({name,truth,error:e.message+' '+e.stack?.slice(0,120)});}
   }
   return out;
 },cases);
 if(test){
   fs.writeFileSync(dir+'blind.json',JSON.stringify(rows));console.log('total',rows.length,'matches',rows.filter(r=>r.match).length,'mismatch',rows.filter(r=>r.smiles&&!r.match).length,'no result',rows.filter(r=>!r.smiles).length);
 }else if(process.argv[2])console.log(JSON.stringify(rows));
 else{
  fs.writeFileSync(dir+'results.json',JSON.stringify(rows));
  for(let i=0;i<2;i++){
   const tests=rows.filter(r=>r.name.endsWith('-'+i+'.png'));
   const misses=tests.filter(r=>!r.match);
   console.log(i,'correct',tests.length-misses.length,'of',tests.length,'false',misses.filter(t=>t.smiles).length,'errors',tests.filter(t=>t.error).length);
   console.log(misses.map(r=>r.name.split('-')[0]+' '+(r.smiles||r.reason||r.error?.slice(0,50))).join(' | '));
  }
 }
 }finally{await b.close()}
})().catch(e=>{console.error(e.message.slice(0,400));process.exitCode=1;});
