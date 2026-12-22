const fs=require('node:fs'),z=require('node:zlib');
const files='index.html assets/hero.webp assets/logo.svg style.css data.js chem.js ui.js lessons.js ball.js viewer.js app.js reactions.js mechanism.js reaction-page.js read.js reader-map.js desk.js study.js synthesis.js vision.js vision-index.js retro.js retro-ui.js readers/licenses.txt'.split(' ');
files.push('optical.js','lab.js','towers.js','plant.js','thermodata.js','process.js','mixture.js','flowsheet.js','study-data.js','modes.js');
require('../dist/reader-map.js');
files.push(...Object.values(ATLAS_READERS).map(v=>v[0]));
const assets={};
for(const name of files){
 const type={js:'application/javascript; charset=utf-8',html:'text/html; charset=utf-8',css:'text/css; charset=utf-8',webp:'image/webp',svg:'image/svg+xml',txt:'text/plain; charset=utf-8',gz:'application/octet-stream'}[name.split('.').at(-1)];
 if(!type)throw Error('type');
 const bytes=fs.readFileSync('dist/'+name),zip=!/\.(gz|webp)$/.test(name);
 assets['/'+name]=[type,zip,(zip?z.gzipSync(bytes,{level:9}):bytes).toString('base64')];
}
const code=fs.readFileSync('source/worker.mjs','utf8').replace('/*ATLAS_FILES*/{}',()=>JSON.stringify(assets));
fs.mkdirSync('dist/server',{recursive:true});
if(fs.existsSync('.openai/hosting.json')){
  fs.mkdirSync('dist/.openai',{recursive:true});
  fs.copyFileSync('.openai/hosting.json','dist/.openai/hosting.json');
}
fs.writeFileSync('dist/server/index.js',code);
console.log('worker',files.length,code.length,z.gzipSync(code).length);
