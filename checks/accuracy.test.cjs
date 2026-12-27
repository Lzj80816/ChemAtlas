'use strict';
const assert=require('node:assert/strict');
for(const f of ['lab','towers','thermodata','process','mixture','flowsheet','study-data','experimental'])require('../dist/'+f+'.js');
const p=ProcessPhysics.waterPressure,w=FlowModel.prop('7732185');
for(const [k,v] of [[300,.0353658941],[500,26.3889776],[600,123.443146]])assert(Math.abs(p(k)/v-1)<1e-7);
for(const k of [270,648,NaN])assert.throws(()=>p(k));
const err=[0,0,0,0];
// Held-out rows from NISTIR 5078, table 1. Temperature (°C), MPa, kJ/kg.
const rows=[[30,.004247,2429.8],[50,.012352,2381.9],[70,.031201,2333],[90,.070182,2282.5],[110,.14338,2229.6],[130,.27028,2173.7],[150,.47616,2113.7],[170,.79219,2048.8],[190,1.2552,1977.9]];
for(const [t,mpa,h] of rows){
 const k=t+273.15,[,,a,b,c]=w.rows.find(([l,u])=>k>=l&&k<=u);
 const rel=[10**(a-b/(k+c))/(10*mpa),FlowModel.psat(w.id,t)/(10*mpa),
 w.vap[1]*((w.tc-k)/(w.tc-w.vap[0]))**.38/(h*w.mw),Mixture.latent(w,t)/(h*w.mw)];
 rel.forEach((x,i)=>err[i]+=100*Math.abs(x-1)/rows.length);
 assert(Math.abs(rel[1]-1)<.0005&&Math.abs(rel[3]-1)<.001);
}
console.log('Water MAPE % [P old, new, Hvap old, new]',err);
assert(err[1]<err[0]&&err[3]<err[2]);
const counts={ir:0,h:0,c:0,ms:0};
for(const [id,d] of Object.entries(Experiments)){
 assert(d.identity&&d.identity===AtlasData.molecules[id].key);
 for(const kind of Object.keys(counts))for(const a of d[kind]||[]){
  counts[kind]++;
  assert(a.xy.length&&a.xy.every(([x,y],i)=>Number.isFinite(x+y)&&(!i||x>=a.xy[i-1][0])));
  if(kind==='ms')assert(['CC BY','CC0'].includes(a.rights)&&a.author&&a.ref.startsWith('MSBNK-'));
  if(kind==='ir')assert(a.count>a.xy.length);
  if(['h','c'].includes(kind))assert(a.peakList&&a.ref.startsWith('bmse'));
 }
}
assert.deepEqual(counts,{ir:11,h:67,c:68,ms:75});
console.log('Experimental records',counts);
