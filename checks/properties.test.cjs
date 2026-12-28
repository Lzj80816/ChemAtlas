'use strict';
const assert=require('node:assert/strict');
require('../dist/data.js');require('../dist/study-data.js');
const {cards,checks,molecules}=AtlasData,byCAS=new Map(COMPOUNDS.map(r=>[r.cas,r]));
assert.deepEqual(checks,require('../source/property-checks.json'));
assert.deepEqual(cards,require('../source/lab-cards.json'));
const manual=Object.keys(cards),cross=Object.keys(checks);
const coverage=new Set([...manual,...cross]);
assert.equal(coverage.size,203);
assert.equal(manual.length,167);
assert.equal(manual.filter(k=>cards[k].sds&&cards[k].ghs.length).length,87);
for(const cas of manual){
 const c=cards[cas];
 assert.equal(c.name,byCAS.get(cas).zh);
 assert(c.fields.length>0&&c.fields.every(([k,v])=>k&&v));
 assert(c.source.startsWith('https://'));
 if(c.sds)assert(c.sds.startsWith('https://')&&c.ghs.every(k=>/^GHS0[1-9]$/.test(k))&&c.form&&(c.signal||c.classificationStatus==='not_classified'));
}
assert(!cards['58-08-2'].fields.some(([k])=>k==='沸点'));
assert.equal(cards['7732-18-5'].classificationStatus,'not_classified');
assert.equal(cards['67-68-5'].classificationStatus,'classified');
assert.equal(cards['67-68-5'].ghs.length,0);
assert.equal(manual.filter(k=>cards[k].sds).length,103);
assert.equal(manual.filter(k=>cards[k].referenceGhs).length,27);
for(const c of Object.values(cards).filter(x=>x.referenceGhs)){
 assert(!c.sds&&!c.ghs.length&&c.classificationStatus==='not_reviewed');
 assert(c.source.startsWith('https://www.inchem.org/')&&c.referenceGhs.every(x=>/^GHS0[2-9]$/.test(x)));
}
assert.match(cards['7664-93-9'].form,/95–98/);
assert(!cards['7664-93-9'].fields.some(([k])=>k==='沸点'));
let fields=0;
for(const cas of cross){
 const {id,key,values}=checks[cas];
 assert.equal(byCAS.get(cas).id,id);assert.equal(molecules[id].key,key);
 for(const [k,set] of Object.entries(values)){
   const vals=Object.values(set),max={Tm:1.5,Tb:1,dipole_moment:.06}[k];
   assert(vals.length>=2&&vals.every(v=>Number.isFinite(v)&&v>=0));
   assert(Math.max(...vals)-Math.min(...vals)<=max+1e-9,id+' '+k);
   assert(k==='dipole_moment'?('cccbdb' in set&&'poling' in set):('org' in set||'inorg' in set));
   fields++;
 }
}
assert.equal(fields,227);
console.log('Property checks passed',coverage.size,'CAS numbers,',fields,'compared fields,',manual.length,'source cards');
