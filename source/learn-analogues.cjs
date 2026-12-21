// Fit a non-parametric nearest-neighbour classifier on confirmed precursor sets.
// Only learn from a transformation if *all* reported reactants can be regenerated.
const fs=require('node:fs');
const M=require('../build/node_modules/openchemlib/dist/openchemlib-minimal.js').Molecule;
require('../dist/retro.js');
const examples=[],counts={},used=new Set();
let i=0;
const cap={amide:820,acyl:420,ester:250,esterCl:200,ether:400,acid:180,oxidation:250,alcohol:400,amination:430,suzuki:350};
for(const line of fs.readFileSync('build/uspto50.csv','utf8').trim().split(/\r?\n/).slice(1)){
 let [pat,cl,rx]=line.split(',');
 if(++i%5000===0)console.log(i,examples.length);
 if(![1,2,3,7,8].includes(+cl)||!/^US\d{8}(?:B[12]|A)?$|^US\d{11}A[12]$/.test(pat)||!rx)continue;
 pat=pat.replace(/^US0(\d{7})$/,'US$1A').replace(/^US0(\d{7})([AB])/,'US$1$2');
 const [a,p]=rx.split('>>');
 if(!a||!p||p.includes('.')||p.length>65||a.split('.').length>2||used.has(p)||/[@\\/]/.test(rx))continue;
 if(cl==='2'&&counts.amide>=cap.amide&&counts.acyl>=cap.acyl&&!p.includes('OC(')&&!p.includes(')O'))continue;
 if(cl==='3'&&(!a.includes('B(')||!a.includes('Br')||counts.suzuki>=cap.suzuki))continue;
 try{
   const mol=M.fromSmiles(p,{noCoordinates:true,noStereo:true});
   const code=mol.getIDCode(),left=a.split('.').map(s=>M.fromSmiles(s,{noCoordinates:true,noStereo:true}).getIDCode()).sort().join('/');
   const cand=AtlasRetro.candidates(mol,M);
   for(const c of cand){
     if(counts[c.type]>=cap[c.type]||c.ids.join('/')!==left)continue;
     const bits=AtlasRetro.features(mol);
     used.add(p);counts[c.type]=(counts[c.type]||0)+1;
     examples.push([pat,a,p,c.type,Buffer.from(bits.buffer).toString('base64')]);break;
   }
 }catch{}
}
fs.writeFileSync('build/examples.json',JSON.stringify(examples));console.log(counts);
