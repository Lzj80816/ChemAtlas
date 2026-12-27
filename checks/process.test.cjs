const assert=require('node:assert/strict');
for(const f of ['lab','towers','thermodata','process','mixture','flowsheet'])require('../dist/'+f+'.js');
const M=FlowModel,H=ProcessPhysics;
const close=(x,y,tol=1e-8)=>assert.ok(Math.abs(x-y)<tol,x+' vs '+y);
const demo=name=>M.validate(JSON.parse(JSON.stringify(M.sample(name))));
assert.equal(M.db.length,211);
assert.equal(new Set(M.db.map(r=>r.id)).size,211);
assert.deepEqual(M.db.filter(d=>d.review).map(d=>d.id),['2207047','10544726']);
for(const d of M.db){
 assert.ok(d.cp>0&&d.formula&&d.mw>0&&d.en&&d.name);
 for(const [a,b] of d.rows)assert.ok(a<b);
 if(d.review)assert.throws(()=>M.psat(d.id,d.tb-273.15),/正常沸点/);
}
const keys=Object.keys(PROCESS_DATA.ip);
assert.equal(keys.length,360);
let count=0,limited=0;
for(const key of keys){
 const pair=key.split(' '),rev=pair.slice().reverse();
 const [a,alpha]=H.params(pair);
 assert.equal(alpha,H.params(rev)[1]);assert.ok(Number.isFinite(a));
 for(const x of [0,.01,.2,.65,.98,1]){
  const q=H.point(pair,65,x,[.5,1.2]);
  const w=H.point(rev,65,1-x,[1.2,.5]);
  close(q.y,1-w.y);close(q.P,w.P);close(q.ga,w.gb);close(q.gb,w.ga);
 }
 if(pair[0]>pair[1])continue;
 let c;
 try{c=H.column(pair,.3,{N:8,d:25,R:2.5,pressure:1.013},M.psat,M.prop);}
 catch(e){assert.match(e.message,/温区|不稳定|未收敛|无适用|正常沸点/);limited++;continue;}
 close(c.top*.25+c.base*.75,.3);
 assert.equal(c.stages.length,8);
 for(const q of c.data){close(q.P,1.013,.00001);assert.ok(q.y>=0&&q.y<=1);}
 count++;
}
assert.ok(count>80);assert.equal(count+limited,180);
const model=demo('nrtl'),r=M.solve(model);
assert.ok(r.ok);close(r.residual,0);
const f=r.results.get(3).vle,c=r.results.get(5).column;
close(f.v,.2291978531,.00001);
close(f.x*(1-f.v)+f.y*f.v,f.z);close(f.y*f.P,f.x*f.gb*f.ps[1]);
close((1-f.y)*f.P,(1-f.x)*f.ga*f.ps[0]);
close(c.azeo[0],.88,.001);assert.ok(c.top<c.azeo[0]);
close(r.results.get(5).out[1].T,c.boil);
const rows=ProcessPanel.check(c.data);
const mae=i=>rows.reduce((sum,row)=>sum+Math.abs(row[i]-row[i+1]),0)/rows.length;
assert.ok(mae(1)<.4&&mae(3)<.009);
assert.throws(()=>H.flash(model.pair,.4,82,3,f.ps),/低压/);
assert.throws(()=>M.validate({...model,pair:[]}));
for(const x of [.08,.2,.32,.55,.95]){
 const pair=model.pair.slice().reverse();
 const s=H.flash(model.pair,x,82,1.013,f.ps),t=H.flash(pair,1-x,82,1.013,f.ps.slice().reverse());
 close(s.v,t.v);close(s.x*(1-s.v)+s.y*s.v,x);
}
for(const [T,k] of [[17,.0660],[22,.0976],[32,.1686]])close(H.rate(T),k);
close(H.rate(22,1),.0932455,.00001);
assert.throws(()=>H.rate(32.1),/17–32/);assert.throws(()=>H.rate(16,1),/17–32/);
for(const a of [.005,.05,.1])for(const b of [.01,.05,.1]){
 const k=.0976,tau=150;
 const d=H.progress(a,b,k,tau,0);close(d,k*tau*(a-d)*(b-d));
 const e=H.progress(a,b,k,tau,1);
 close(e,a===b?a*a*k*tau/(1+a*k*tau):H.progress(b,a,k,tau,1));
 assert.ok(e>d&&e<Math.min(a,b));
 if(a!==b)close(Math.log((a-e)*b/(b-e)/a),(a-b)*k*tau);
}
const g=demo('sap'),v=M.solve(g);
assert.ok(v.ok);close(v.residual,0);
close(v.results.get(5).kin.x,.3292908,.00001);
const [a,b,etoh,salt]=v.results.get(5).out[0].m;
close(a,b);close(etoh,salt);close(a+etoh,.006);close(v.qIn,v.qOut);
g.nodes.find(u=>u.type==='reactor').p.mode=1;
close(M.solve(g).results.get(5).kin.x,.42263279,.00001);
g.nodes.find(u=>u.type==='heat').p.T=35;
assert.equal(M.solve(g).ok,false);
console.log({count,limited,temperatureMAE:mae(1),vapourMAE:mae(3)},'NRTL, kinetics, flows and model exclusions passed');
