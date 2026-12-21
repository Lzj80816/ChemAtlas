'use strict';
// Reverse graph edits. This file is shared by the index builder and the browser.
globalThis.AtlasRetro=(()=>{
  function features(m){
    m.ensureHelperArrays(31);
    const bits=new Uint32Array(16),n=m.getAtoms();
    let v=[];
    for(let i=0;i<n;i++)v.push((((m.getAtomicNo(i)*7+m.getConnAtoms(i))*5+m.getImplicitHydrogens(i))*3+Number(m.isAromaticAtom(i)))*3+Number(m.isRingAtom(i)));
    for(let k=0;k<3;k++){
      const next=[];
      for(let i=0;i<n;i++){
        const x=Math.imul(v[i],0x9e3779b1)>>>23;
        bits[x>>>5]|=1<<(x%32);
        const ns=[];
        for(let j=0;j<m.getConnAtoms(i);j++){
          const bond=m.getConnBond(i,j);
          ns.push(Math.imul(v[m.getConnAtom(i,j)],17)+(m.isAromaticBond(bond)?4:m.getBondOrder(bond)));
        }
        next.push(ns.sort((a,b)=>a-b).reduce((a,b)=>Math.imul(a,33)^b,v[i]));
      }
      v=next;
    }
    return bits;
  }
  function candidates(m,M){
    m.ensureHelperArrays(31);
    const count=m.getAtoms(),out=[],seen=new Set();
    if(count>72||count<3||m.getFragments().length!==1)return out;
    const z=i=>m.getAtomicNo(i),ar=i=>m.isAromaticAtom(i),h=i=>m.getImplicitHydrogens(i);
    const adj=i=>Array.from({length:m.getConnAtoms(i)},(_,j)=>m.getConnAtom(i,j));
    const order=(i,j)=>m.getBondOrder(m.getBond(i,j));
    const carbonyl=i=>z(i)===6&&adj(i).some(j=>z(j)===8&&order(i,j)===2);
    const alkyl=i=>z(i)===6&&!ar(i)&&m.getAtomPi(i)===0;
    const plain=(i,j)=>adj(i).every(k=>k===j||z(k)===6);
    const isFreeN=i=>z(i)===7&&!ar(i)&&!m.getAtomCharge(i)&&m.getAtomPi(i)===0&&adj(i).every(j=>z(j)===6&&!carbonyl(j));
    const add=(c,i,a)=>{const j=c.addAtom(a);c.addBond(i,j);return j;};
    function change(type,i,j,op){
      if(out.length>=22||m.getAtomCharge(i)||m.getAtomCharge(j)||m.getAtomMass(i)||m.getAtomMass(j))return;
      const b=m.getBond(i,j);
      if(m.isRingBond(b)||m.isAromaticBond(b))return;
      try{
        const c=m.getCompactCopy();c.ensureHelperArrays(31);
        if(c.getBond(i,j)!==b)return;
        if(op==='up'||op==='down')c.setBondType(b,op==='up'?2:1);
        else if(op==='acid'){c.deleteAtom(j);}
        else{
          c.deleteBond(b);
          if(op==='COOH')add(c,i,8);
          if(op==='COCl')add(c,i,17);
          if(op==='Br')add(c,i,35);
          if(op==='Suzuki'){add(c,i,35);const boron=add(c,j,5);add(c,boron,8);add(c,boron,8);}
          if(op==='imine'){const o=add(c,i,8);c.ensureHelperArrays(31);c.setBondType(c.getBond(i,o),2);}
        }
        c.ensureHelperArrays(31);
        const smiles=c.toIsomericSmiles().split('.').sort();
        if(smiles.length!==(['up','down','acid'].includes(op)?1:2))return;
        const key=type+smiles.join('.');
        if(seen.has(key)||smiles.some(s=>!s))return;
        const ids=smiles.map(s=>{const f=M.fromSmiles(s);f.validate();return f.getIDCode();}).sort();
        if(ids.includes(m.getIDCode())||c.getFragments().map(f=>f.getIDCode()).sort().join('|')!==ids.join('|'))return;
        seen.add(key);out.push({type,smiles,ids,site:[i,j]});
      }catch{}
    }
    for(let i=0;i<count;i++){
      if(z(i)!==6)continue;
      for(const j of adj(i)){
        if(z(j)===8&&order(i,j)===2&&plain(i,j)&&h(i)<=1)change('oxidation',i,j,'down');
        if(order(i,j)!==1)continue;
        if(carbonyl(i)&&adj(i).some(k=>z(k)===6)){
          if(z(j)===7&&!ar(j)&&m.getAtomPi(j)===0&&adj(j).every(k=>k===i||z(k)===6&&!carbonyl(k))){
            change('amide',i,j,'COOH');change('acyl',i,j,'COCl');
          }
          if(z(j)===8){
            const r=adj(j).find(k=>k!==i);
            if(r===undefined&&h(j)===1)change('acid',i,j,'acid');
            if(r!==undefined&&z(r)===6&&!carbonyl(r)){
              change('esterCl',i,j,'COCl');
              if(alkyl(r)&&h(r)>0&&plain(r,j))change('ester',i,j,'COOH');
            }
          }
        }
        if(ar(i)&&ar(j)&&z(j)===6)change('suzuki',i,j,'Suzuki');
        if(!alkyl(i)||!plain(i,j)||h(i)===0)continue;
        if(z(j)===8&&h(j)===1&&h(i)<3)change('alcohol',i,j,'up');
        if(z(j)===8&&h(i)>=2&&adj(j).length===2&&adj(j).every(k=>z(k)===6&&!carbonyl(k))&&
          !adj(i).some(k=>k!==j&&alkyl(k)&&adj(k).length===4))change('ether',i,j,'Br');
        if(isFreeN(j)&&adj(j).length>=2)change('amination',i,j,'imine');
      }
    }
    return out;
  }
  function pop(x){x-=(x>>>1)&0x55555555;x=(x&0x33333333)+((x>>>2)&0x33333333);return ((x+(x>>>4)&0x0f0f0f0f)*0x1010101)>>>24;}
  function similarity(a,b){
    let u=0,v=0;
    for(let i=0;i<16;i++){u+=pop(a[i]&b[i]);v+=pop(a[i]|b[i]);}
    return u/(v||1);
  }
  // Structural descriptors at a proposed disconnection. Shared by fitting and inference.
  function descriptors(m,c,frags){
    m.ensureHelperArrays(31);
    const [a,b]=c.site,n=m.getAtoms(),z=i=>m.getAtomicNo(i);
    const adj=(i,omit)=>Array.from({length:m.getConnAtoms(i)},(_,k)=>m.getConnAtom(i,k)).filter(j=>j!==omit);
    const group=(i,j)=>{
      const xs=adj(i,j),ys=xs.flatMap(x=>adj(x,i));
      const count=(arr,test)=>arr.filter(test).length;
      return [+m.isAromaticAtom(i),+m.isRingAtom(i),m.getImplicitHydrogens(i),m.getAtomPi(i),
        ...[xs,ys].flatMap(arr=>[arr.length,count(arr,x=>m.isAromaticAtom(x)),count(arr,x=>m.isRingAtom(x)),count(arr,x=>z(x)!==6),count(arr,x=>z(x)===7),count(arr,x=>m.getConnAtoms(x)===1),count(arr,x=>m.getAtomPi(x)>0),count(arr,x=>m.getConnAtoms(x)>2)])];
    };
    const halves=frags.map(f=>{f.ensureHelperArrays(31);return f.getAtoms();}).sort((x,y)=>x-y);
    const own=[1,halves[0]/n,halves[0]<=4?1:0,halves[0]<=7?1:0,halves.at(-1)/n,n/25,...group(a,b),...group(b,a)];
    const global=Array.from({length:n},(_,i)=>i);
    for(const test of [i=>z(i)===8,i=>z(i)===7,i=>z(i)===8&&m.getImplicitHydrogens(i)>0,i=>z(i)===7&&m.getImplicitHydrogens(i)>0,i=>m.isAromaticAtom(i),i=>z(i)>9])own.push(global.filter(test).length/3);
    const types=['amide','acyl','esterCl','ester','acid','suzuki','alcohol','oxidation','ether','amination'];
    return [...own,...types.flatMap(type=>own.map(v=>c.type===type?v:0))];
  }
  return {features,candidates,similarity,descriptors};
})();
