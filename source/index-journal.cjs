const fs=require('node:fs'),M=require('../build/node_modules/openchemlib/dist/openchemlib-minimal.js').Molecule;
const rows=[],seen=new Set();
for(const [doi,a,p] of require('../build/academic.json')){
 try{
   const mol=M.fromSmiles(p);mol.validate();
   if(mol.getAllAtoms()<4||mol.getAllAtoms()>72||mol.isFragment())continue;
   const code=mol.getIDCode();
   if(M.fromSmiles(mol.toIsomericSmiles()).getIDCode()!==code)continue;
   const inputs=a.split('.').map(x=>M.fromSmiles(x).getIDCode()).sort();
   const key=JSON.stringify([doi.toLowerCase(),inputs,code]);
   if(inputs.includes(code)||seen.has(key))continue;
   rows.push([code,doi,a,p,0]);seen.add(key);
 }catch{}
}
fs.writeFileSync('build/literature.json',JSON.stringify(rows));console.log('indexed DOI',rows.length,new Set(rows.map(r=>r[1])).size,rows[0]);
