// Compare the previous product-only method against the new combined ranker.
// Run source/expand-model.cjs first. Count unsupported queries as misses for both versions.
const assert=require('node:assert/strict');
const M=require('../build/node_modules/openchemlib/dist/openchemlib-minimal.js').Molecule;
require('../dist/retro.js');
require('../dist/retro-ui.js');
const fs=require('node:fs'),z=require('node:zlib');
const dataset=JSON.parse(z.gunzipSync(fs.readFileSync('dist/readers/evidence.gz')));
global.AtlasRead={chem:()=>({Molecule:M}),bytes:()=>Buffer.from(JSON.stringify(dataset))};
const hold=require('../build/held.json');
function baseline(db,s){
 const m=M.fromSmiles(s),id=m.getIDCode(),fp=AtlasRetro.features(m);
 const allowed=m.getAtoms()<=72&&m.getFragments().length===1&&Array.from({length:m.getAtoms()},(_,i)=>i).every(i=>
   [6,7,8,9,16,17,35,53].includes(m.getAtomicNo(i))&&!m.getAtomCharge(i)&&!m.getAtomMass(i)&&!m.getAtomRadical(i));
 if(!allowed||/[@\\/]/.test(s))return [];
 const choices=AtlasRetro.candidates(m,M);
 const buckets=new Map(choices.map(c=>[c.type,[]]));
 for(const n of db.index.slice(0,3503)){
   const nn=buckets.get(n.t);if(!nn)continue;
   const sim=AtlasRetro.similarity(n.fp,fp);
   if(sim<.28||n.code===id)continue;
   if(nn.length===5&&nn[4]>=sim)continue;
   nn.push(sim);nn.sort((a,b)=>b-a);nn.length=Math.min(5,nn.length);
 }
 for(const c of choices)c.support=buckets.get(c.type).reduce((sum,n)=>sum+n*n,0);
 return choices.sort((a,b)=>b.support-a.support);
}
(async()=>{
 const db=await RetroUI.corpus();
 const sources=new Set(db.index.map(r=>r.pat)),products=new Set(db.index.map(r=>r.code));
 const score={total:0,old:0,current:0,oldTop3:0,currentTop3:0,invalid:0,uncovered:0};
 for(const [doc,a,p,kind,id] of hold){
   assert.ok(!sources.has(doc)&&!products.has(id));score.total++;
   const left=a.split('.').map(v=>M.fromSmiles(v).getIDCode()).sort().join('|');
   const find=list=>list.findIndex(c=>c.ids.join('|')===left);
   let i=-1,j=-1;
   try{
     M.fromSmiles(p).validate();
     const before=baseline(db,p),after=RetroUI.propose({...db,map:new Map()},p).choices;
     assert.equal(before.length,after.length);
     if(!before.length)score.uncovered++;
     i=find(before);j=find(after);
   }catch(e){if(e.code==='ERR_ASSERTION')throw e;score.invalid++;}
   if(i===0)score.old++;if(j===0)score.current++;
   if(i>=0&&i<3)score.oldTop3++;if(j>=0&&j<3)score.currentTop3++;
 }
 console.log(score);
 fs.writeFileSync('build/ranking.json',JSON.stringify(score));
 assert.ok(score.current>score.old);
})().catch(e=>{console.error(e.message.slice(0,200));process.exitCode=1;});
