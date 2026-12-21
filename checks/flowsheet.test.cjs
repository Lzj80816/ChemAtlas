const assert=require('node:assert/strict');
for(const f of ['lab','towers','thermodata','process','mixture','flowsheet'])require('../dist/'+f+'.js');
const M=FlowModel;
const close=(a,b,tol=1e-7)=>assert.ok(Math.abs(a-b)<tol,a+' vs '+b);
close(M.psat('7732185',25),.0317,.00015);
close(M.psat('64175',78.3),1.013,.008);
close(M.psat('110543',68.7),1.013,.008);
close(M.psat('142825',98.4),1.013,.008);
assert.throws(()=>M.psat('110543',98));
assert.throws(()=>M.validate({...M.sample(),edges:[[1,0,2,0],[1,0,3,0]]}));
assert.throws(()=>M.validate({...M.sample(),edges:[[2,0,2,0]]}));
assert.throws(()=>M.validate({...M.sample(),nodes:[{type:'constructor'}]}));
let cases=0;
for(const a of M.db)for(const b of M.db)if(a!==b){
 for(const T of [35,65,75,90]){
  let ps;try{ps=M.sat([a.id,b.id],T);}catch{continue;}
  for(const z of [.05,.35,.6,.95])for(const P of [.1,.5,1,2,5,(1/((1-z)/ps[0]+z/ps[1])+(1-z)*ps[0]+z*ps[1])/2]){
    const {v,x,y}=M.phase(z,P,ps);assert.ok(v>=0&&v<=1);
    close(z,v*y+(1-v)*x);
    if(v>0&&v<1){close(y*P,x*ps[1]);close((1-y)*P,(1-x)*ps[0]);}
    cases++;
  }
 }
}
for(const kind of ['loop','real','reaction']){
 const g=M.validate(M.sample(kind)),r=M.solve(g);
 assert.ok(r.ok);close(r.input+r.added,r.output);
 if(kind==='loop'){close(r.results.get(2).out[0].F,20);assert.ok(r.iterations>1);}
}
const example=M.sample();example.nodes[1].p.T=115;assert.ok(!M.solve(example).ok);
const loop=M.sample('loop');loop.nodes[3].p.r=1;assert.ok(!M.solve(loop).ok);
console.log(cases,'binary flash balances passed; reference pressures, templates, overflow, invalid ports and recycle tested');
