'use strict';
const {spawnSync}=require('node:child_process');
const root=require('node:path').resolve(__dirname,'..');
const suites=['chem','data','reactions','study','synthesis','lab','towers','plant','flowsheet','process','mixture','properties','accuracy'];
for (const suite of suites){
  const result=spawnSync(process.execPath,['checks/'+suite+'.test.cjs'],{cwd:root,stdio:'inherit'});
  if(result.error) throw result.error;
  if(result.status!==0) process.exit(result.status||1);
}
console.log('Passed '+suites.length+' offline test suites.');
