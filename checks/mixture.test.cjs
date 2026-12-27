'use strict';
const assert=require('node:assert/strict');
for(const f of ['lab','towers','thermodata','process','mixture','flowsheet'])require('../dist/'+f+'.js');
const H=Mixture,M=FlowModel,P=ProcessPhysics;
const close=(a,b,t=1e-7)=>assert.ok(Number.isFinite(a)&&Math.abs(a-b)<t,a+' vs '+b);
const demo=k=>M.validate(JSON.parse(JSON.stringify(M.sample(k))));
const solve=g=>{
  const r=M.solve(M.validate(g));assert.ok(r.ok,JSON.stringify([...r.errors]));
  const a=r.audit;assert.ok(a.ok);close(a.massIn,a.massOut,1e-5);
  a.input.forEach((v,i)=>close(v+a.made[i],a.output[i]));
  if(a.known){close(a.hin+a.hot-a.cold,a.hout+a.reaction,1e-6);close(a.energy,0,1e-6);}
  for(const u of a.units){close(u.f,0);if(u.de!==null)close(u.de,0,1e-6);}
  return r;
};
assert.equal(M.db.filter(H.eligible).length,156);
close(H.latent(M.prop('7732185'),100),2256.4*18.01528);
close(H.rr([.5,.3,.2],[1.685,.742,.532]),.6907302627738,1e-10);
const pair=['7732185','64175'];
for(const x of [0,.2,.6,.9,1])H.activity(pair,[1-x,x],78).forEach((a,i)=>close(a,P.gamma(pair,78,x)[i],1e-10));
const g=demo('multi'),z=[.25,.25,.5],reverse={...g,pair:g.pair.slice().reverse()};
for(const T of [70,76,78,80,82,84,90]){
 const q=H.flash(g,z,T,1.013),b=H.flash(reverse,z.slice().reverse(),T,1.013);
 close(q.v,b.v);
 q.x.forEach((v,i)=>{close(z[i],(1-q.v)*v+q.v*q.y[i]);if(q.v>0&&q.v<1)close(q.y[i],v*q.K[i]);});
}
const b=H.benchmark();assert.equal(b.rows.length,6);assert.ok(b.T<.25&&b.methanol<.005&&b.ethanol<.006);
const nominal=solve(g),f=nominal.results.get(3).flash;
close(f.v,.35237700614);close(nominal.audit.net,49.9575134,.00001);
for(const kind of ['multi','octet']){
 const a=demo(kind),r=solve(a),c=r.results.get(5).tower,st=c.stages;
 assert.equal(st.length,a.nodes[4].p.N+1);assert.equal(st[0].x.length,kind==='multi'?3:8);
 const z=r.results.get(3).out[1],L=c.V-c.D;
 for(const [j,s] of st.entries()){
  const gamma=a.model?H.activity(a.pair,s.x,s.T):s.x.map(()=>1);
  s.x.forEach((x,i)=>{
   close(s.y[i]*1.013,x*gamma[i]*M.psat(a.pair[i],s.T));
   const up=j?st[j-1].x[i]*(L+(j>c.j?1:0)):L*c.top[i];
   const down=j<st.length-1?c.V*st[j+1].y[i]:0;
   const out=j===st.length-1?1-c.D:L+(j>=c.j?1:0);
   close(up+down+(j===c.j?z.vec[i]/z.F:0),out*x+c.V*s.y[i]);
  });
 }
}
for(const spec of [1,2]){
 const t=demo('multi');t.nodes[2].p.spec=spec;t.nodes[2].p.q=f.duty;
 const r=solve(t),v=r.results.get(3);
 if(spec===2)close(v.flash.T,78);else{close(v.duty,0);assert.ok(v.flash.T<78);}
}
const wet=demo('multi');wet.nodes[1].p.T=90;close(solve(wet).results.get(3).flash.v,1);
const loop=demo('multi');loop.nodes=loop.nodes.slice(0,1).concat([M.make('mix',2,1,1),M.make('split',3,1,1),M.make('sink',4,1,1)]);
loop.edges=[[1,0,2,0],[3,1,2,1],[2,0,3,0],[3,0,4,0]];
const recycle=solve(loop);close(recycle.results.get(2).out[0].F,20);assert.ok(recycle.iterations>1);
assert.throws(()=>M.validate({...g,pair:g.pair.slice(0,2)}));
assert.throws(()=>M.validate({...g,pair:['67561','67561','64175']}));
const bad=demo('multi');bad.nodes[0].p.z0=bad.nodes[0].p.z1=bad.nodes[0].p.z2=0;assert.equal(M.solve(bad).ok,false);
bad.nodes[0].p.z0=1;bad.nodes[2].p.P=2;assert.equal(M.solve(bad).ok,false);
assert.throws(()=>H.acidK(0,24));assert.throws(()=>H.acidK(0,41));
const k=[[6.63,8.32,13.25,15.33],[6.3,7.66,12.21,16.61],[3.82,5.22,7.67,13.81]];
for(let model=0;model<3;model++)for(const mode of [0,1])for(const [j,v] of k[model].entries()){
 const a=demo('acid');a.model=model;a.nodes[1].p.T=25+j*5;a.nodes[2].p.mode=mode;
 const r=solve(a),u=r.results.get(3);close(u.hyd.k,v*1e-5,1e-12);
 assert.equal(r.audit.known,false);assert.equal(r.audit.energy,null);
 close(u.hyd.x,mode?1-Math.exp(-.036*v):.036*v/(1+.036*v));
 a.dh=-5;const cooled=solve(a);close(cooled.audit.cold,5*u.extent/3.6);
}
const sap=solve(demo('sap'));close(sap.audit.cold,53.8*sap.converted/3.6);
for(const kind of ['real','nrtl','loop'])solve(demo(kind));
console.log('Mixture: component, mass, enthalpy, stage, recycle, 24 kinetic cases, 6 VLE references passed.');
