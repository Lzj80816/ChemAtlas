const assert=require('node:assert/strict');
require('../dist/towers.js');
let total=0,worst=0;
function close(a,b){
 const err=Math.abs(a-b);
 worst=Math.max(worst,err);
 assert.ok(err<1e-7,a+' != '+b);
}
for(const N of [4,8,12])for(let j=1;j<=N;j++)for(const a of [1,1.2,2.4,4])for(const z of [.15,.45,.85])for(const d of [.15,.4,.85])for(const R of [.3,2.5,6]){
 const {top,bottom,L,V,B,D,boil,stages}=TowerModels.distillation({N,j,z,a,d,R});
 close(z,top*D+bottom*B);close(top,stages[0].up);
 close((L+1)*stages.at(-1).down,B*bottom+V*boil);
 if(a===1)close(top,z);
 for(const [i,s] of stages.entries()){
  assert.ok(s.up>=-1e-10&&s.up<=1+1e-10&&s.down>=-1e-10&&s.down<=1+1e-10);
  close(s.up,a*s.down/(1+(a-1)*s.down));
  const above=stages[i-1],below=stages[i+1];
  close((above?above.down*above.liquid:L*top)+V*(below?below.up:boil)+(j===i+1?z:0),s.up*V+s.liquid*s.down);
 }
 total++;
}
for(const mode of ['absorption','extraction'])for(let N=2;N<=12;N++)for(const m of [.4,1,1.5,3])for(const r of [.3,1,1.5,2])for(const z of [2,20,40]){
 const {top,bottom,stages,factor,recovery}=TowerModels[mode]({N,z,m,r});
 const gas=mode==='absorption',U=gas?1:r,L=gas?r:1;
 close(z,U*top+L*bottom);close(z*recovery,gas?L*bottom:U*top);
 if(factor===1)close(recovery,N/(N+1));
 for(const [i,s] of stages.entries()){
  close(s.up,m*s.down);
  close(U*(stages[i+1]?.up??(gas?z:0))+L*(stages[i-1]?.down??(gas?0:z)),U*s.up+L*s.down);
 }
 total++;
}
console.log(total,'tower operating points passed; largest absolute balance error',worst);
