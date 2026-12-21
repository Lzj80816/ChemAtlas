const assert=require('node:assert/strict');
require('../dist/lab.js');
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-8, a+' != '+b);
let runs=0;
for(const mode of [0,1])for(const h of [.5,1.5,2,4])for(const c of [.5,1.5,2,4])for(const U of [.1,3,8]){
 const H=120,C=15,g=LabModels.heat({H,C,h,c,U,mode});
 close(g.q,h*(H-g.hot));close(g.q,c*(g.cold-C));
 close(g.at(0)[0],H);close(g.at(1)[0],g.hot);close(g.at(1-mode)[1],C);close(g.at(mode)[1],g.cold);
 for(let i=0;i<=20;i++){
  const [t,s]=g.at(i/20);assert.ok(t>=s-1e-8);
  close((H-t)*h,(mode?s-C:g.cold-s)*c);
 }
 assert.ok(g.e>0&&g.e<=1);runs++;
}
for(const z of [.05,.4,.95])for(const a of [1,1.1,3,8])for(const v of [.05,.35,.95]){
 const F=100,{x,y,L,V}=LabModels.flash({F,z,a,v});
 close(L+V,F);close(L*x+V*y,F*z);assert.ok(x<=z+1e-9&&y>=z-1e-9&&y<=1);runs++;
}
for(const V of [1,20,100])for(const Q of [1,5,25])for(const k of [.01,.3,1]){
 const {p,c,tau}=LabModels.reactor({V,Q,k});
 close(c*Q,V*k*(1-c));close(1-p,Math.exp(-k*tau));assert.ok(p>=c&&p<=1);runs++;
}
console.log(runs,'steady-state cases passed');
