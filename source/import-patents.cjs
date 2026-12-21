// Input: DeepChem USPTO_50K.csv. See the references in retro-ui.js.
// Keep a full copy of the reported strings, never infer stoichiometry from these rows.
const fs=require('node:fs'),crypto=require('node:crypto');
const M=require('../build/node_modules/openchemlib/dist/openchemlib-minimal.js').Molecule;
const csv=fs.readFileSync('build/uspto50.csv');
if(crypto.createHash('sha256').update(csv).digest('hex')!=='1d69b90a299bd255b00342ccd15c3bc11d6c3047a3fecefaec539c3d04168dc9')throw Error('dataset version');
const rows=[],seen=new Set();
for(const line of csv.toString().trim().split(/\r?\n/).slice(1)){
 let [pat,cl,rx]=line.split(',');
 if(!/^US\d{8}(?:B[12]|A)?$|^US\d{11}A[12]$/.test(pat)||!rx)continue;
 pat=pat.replace(/^US0(\d{7})$/,'US$1A').replace(/^US0(\d{7})([AB])/,'US$1$2');
 const [a,p]=rx.split('>>');
 if(!a||!p||p.includes('.')||p.length>280||a.length>390||a.split('.').includes(p)||seen.has(pat+' '+rx))continue;
 try{
   const mol=M.fromSmiles(p);mol.validate();
   if(mol.getAllAtoms()<4||mol.getAllAtoms()>72||mol.isFragment()||!/[Cc]/.test(p))continue;
   const code=mol.getIDCode();
   if(M.fromSmiles(mol.toIsomericSmiles()).getIDCode()!==code)continue;
   const left=a.split('.');
   if(left.length>5||left.some(s=>!s||M.fromSmiles(s).getIDCode()===code))continue;
   seen.add(pat+' '+rx);rows.push([code,pat,a,p,+cl]);
 }catch{}
}
fs.writeFileSync('build/patents.json',JSON.stringify(rows));
console.log('usable rows',rows.length,'patents',new Set(rows.map(r=>r[1])).size);
