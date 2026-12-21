'use strict';
const assert=require('node:assert/strict');
for(const file of ['lab','towers','plant'])require('../dist/'+file+'.js');
const M=PlantModel,defaults=M.settings();
assert.deepEqual(M.settings('0,-2,400000'),defaults);
assert.deepEqual(M.settings(M.encode(defaults)),defaults);
let runs=0,max=0;
function close(a,b){const err=Math.abs(a-b);assert.ok(err<1e-7,JSON.stringify([a,b]));max=Math.max(max,err);}
for(const kind of [0,1])for(const Q of [4,8,24])for(const mode of [0,1,2])for(const gas of [0,1])for(const liq of [0,1,2])
for(const a of [1.2,2.4,4])for(const P of [.5,1,2.5])for(const [H,U,V,k] of [[190,1,70,.6],[90,.02,5,.03],[155,.28,30,.24]]){
 const v={...defaults,kind,Q,mode,gas,liq,a,P,H,U,V,k};
 const {F,z,heat,flash,bError,error,streams,product,recovery}=M.simulate(v);
 assert.ok(product>=0&&recovery>=0&&recovery<=1+1e-9);
 close(bError,0);close(error,0);
 close(heat.q,(heat.cold-55)*F*150/3600);close(heat.q,(v.H-heat.hot)*.7);
 close(heat.cold,flash.T+flash.v*200);
 close(flash.V+flash.L,F);close(flash.V*flash.y+flash.L*flash.x,F*z);
 if(flash.V>0&&flash.L>0){
  const psat=Math.exp((1/378.15-1/(flash.T+273.15))*30000/8.314);
  close(P,psat*(1+(a-1)*flash.x));close(flash.y*P,flash.x*a*psat);
 }
 for(const s of streams)assert.ok(s.total>=-1e-8&&s.b>=-1e-8&&s.total>=s.b+s.solvent-1e-8);
 runs++;
}
console.log(runs,'production cases passed, maximum absolute residual',max);
