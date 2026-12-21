// Make a document-disjoint benchmark. The original, already fitted index stays in training.
const fs=require('node:fs'),crypto=require('node:crypto'),M=require('../build/node_modules/openchemlib/dist/openchemlib-minimal.js').Molecule;
require('../dist/retro.js');
const all=[...require('../build/literature.json'),...require('../build/patents.json')];
const keyed=new Map(all.map(([code,ref,r,p])=>[ref+'|'+r+'|'+p,code]));
const base=require('../build/examples.json').filter(e=>keyed.has(e.slice(0,3).join('|')));
const usedCodes=new Set(base.map(e=>keyed.get(e.slice(0,3).join('|')))),docs=new Set(base.map(e=>e[0]));
const train=[],hold=[],hash=s=>crypto.createHash('sha256').update(s).digest()[0];
const opts={noStereo:true,noCoordinates:true};
const fp=m=>Buffer.from(AtlasRetro.features(m).buffer).toString('base64');
const parse=s=>M.fromSmiles(s,opts);
const trainRow=(ref,r,p,t,b)=>[ref,r,p,t,b,r.split('.').map(s=>fp(parse(s)))];
for(const e of base)train.push(trainRow(...e));
let i=0;
for(const [code,ref,a,p,cl] of all){
 if(++i%9000===0)console.log(i,train.length,hold.length);
 if(usedCodes.has(code)||![0,1,2,3,7,8].includes(cl)||p.length>65||a.split('.').length>2||/[@\\/]/.test(p+a))continue;
 if(cl===3&&(!a.includes('B(')||!a.includes('Br')))continue;
 const test=!docs.has(ref)&&hash(ref)<48;
 if(test&&hold.length>=850||!test&&train.length>=9000)continue;
 try{
   const mol=parse(p),left=a.split('.').map(s=>parse(s).getIDCode()).sort().join('|');
   if(mol.getIDCode()!==code)continue;
   const hit=AtlasRetro.candidates(mol,M).find(c=>c.ids.join('|')===left);
   if(!hit)continue;
   if(test)hold.push([ref,a,p,hit.type,code]);
   else train.push(trainRow(ref,a,p,hit.type,fp(mol)));
   usedCodes.add(code);
 }catch{}
}
const trainIDs=new Set(train.map(e=>e[0]));
if(hold.some(e=>trainIDs.has(e[0])))throw Error('Document overlap');
fs.writeFileSync('build/learned.json',JSON.stringify(train));fs.writeFileSync('build/held.json',JSON.stringify(hold));
console.log('model',train.length,'DOIs',train.filter(r=>r[0].startsWith('10.')).length,'holdout',hold.length);
