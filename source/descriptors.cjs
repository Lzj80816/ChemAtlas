const fs=require('node:fs'),M=require('../build/node_modules/openchemlib/dist/openchemlib-minimal.js').Molecule;
require('../dist/retro.js');
const opts={noStereo:true,noCoordinates:true},parse=s=>M.fromSmiles(s,opts);
const diffs=[];
let n=0;
for(const [,a,p] of require('../build/learned.json')){
 try{
   const mol=parse(p),options=AtlasRetro.candidates(mol,M);
   if(options.length<=1)continue;
   const left=a.split('.').map(x=>parse(x).getIDCode()).sort().join('|');
   const i=options.findIndex(c=>c.ids.join('|')===left);
   if(i<0)continue;
   const rows=options.map(c=>AtlasRetro.descriptors(mol,c,c.smiles.map(parse)));
   for(const [j,row] of rows.entries())if(j!==i)diffs.push(rows[i].map((x,k)=>Math.round((x-row[k])*1000)/1000));
   n++;
 }catch{}
}
fs.writeFileSync('build/diffs.json',JSON.stringify(diffs));
console.log('training targets',n,'comparisons',diffs.length);
