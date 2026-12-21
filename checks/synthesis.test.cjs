'use strict';
const assert=require('node:assert/strict');
for(const name of ['data','chem','lessons','reactions','synthesis'])require('../dist/'+name);
const {Synthesis:S,Reactions:R,Chem}=globalThis;
const records=new Map(COMPOUNDS.map(r=>[r.id,r]));
const id=name=>R.byName.get(name).id;
const routes=S.targets.flatMap(k=>S.plan(k));
const linear=routes.filter(r=>r.steps.length===1).map(r=>r.steps[0]);
const seen=new Set();
function signature(formulas){
  const counts={};
  for(const [f,n] of formulas){
    for(const [k,v] of Object.entries(Chem.analyze(f).counts))counts[k]=(counts[k]||0)+v*n;
  }
  return counts;
}
function checkSide(text,ids,coeffs,oxygenEquivalent=0){
  const parts=text.split(' + ').map(s=>{
    const [,count,f]=s.match(/^(\d*)(.+)$/);
    return [f.replace(/^(o|p|cis|trans)-/,'').replace(/[=↓↑]/g,''),Number(count||1)];
  });
  const expected=ids.map((k,i)=>[records.get(k).formula,coeffs[i]]);
  if(oxygenEquivalent)expected.push(['O',oxygenEquivalent]);
  assert.deepEqual(signature(parts),signature(expected),text);
  return signature(parts);
}
for(const target of S.targets){
  assert.ok(records.has(target));
  for(const {steps,note} of S.plan(target)){
    assert.ok(note);
    assert.equal(steps.at(-1).product,target);
    assert.equal(new Set(steps.map(s=>s.product)).size,steps.length);
    for(const [i,s] of steps.entries()){
      if(i)assert.ok(s.inputs.includes(steps[i-1].product));
      assert.equal(s.outputs[0],s.product);
      assert.ok(s.title&&s.conditions&&s.note&&s.evidence);
      assert.ok(s.sources.length&&s.sources.every(r=>r.title&&new URL(r.url).protocol==='https:'));
      const [l,r]=s.equation.split(/ [→⇌] /);
      assert.equal(l.includes('[O]'),!!s.oxygenEquivalent);
      if(s.oxygenEquivalent)assert.match(s.note,/氧化当量/);
      assert.deepEqual(checkSide(l,s.inputs,s.inputCounts,s.oxygenEquivalent),checkSide(r,s.outputs,s.outputCounts));
      assert.ok(!s.inputs.some(input=>steps.slice(i).some(t=>t.product===input)),'不可用终点物质或后续中间体作为前面的原料');
      if(s.query){
        const answer=R.parse(s.query);
        assert.equal(answer.status,'ready');
        const hit=answer.matches[0],ortho=s.region==='ortho';
        assert.equal(id(hit.entry[ortho?4:2]),s.product);
        assert.equal(R.equation(hit,ortho),s.equation);
        seen.add(hit.entry);
      }
    }
  }
}
assert.equal(seen.size,R.cases.length);
assert.deepEqual(S.plan('unknown'),[]);
assert.deepEqual(S.plan(id('咖啡因')),[]);
for(const n of ['阿司匹林','乙酸乙酯','乙酸甲酯','丁酸乙酯','丁酮','丙酮','乙醛','苯甲酸','氢氧化钙','氧化铜'])assert.ok(S.plan(id(n)).some(r=>r.steps.length>1));
assert.ok(S.plan(id('苯甲酸')).some(r=>r.steps[0].oxygenEquivalent===3));
assert.equal(S.plan(id('硬脂酸'))[0].steps[0].inputs[0],id('油酸'));
assert.equal(S.plan(id('苯乙酮')).length,2);
assert.equal(S.plan(id('邻甲基苯乙酮'))[0].steps[0].region,'ortho');
for(const step of linear){
  if(step.region==='ortho')assert.match(step.note,/理论分支/);
  if(step.product===id('仲丁醇'))assert.match(step.note,/外消旋体|对映体/);
  if(step.product===id('乙醇')&&step.inputs.includes(id('乙烯')))assert.match(step.conditions,/高温/);
  if(step.product===id('果糖'))assert.deepEqual(step.outputs,[id('果糖'),id('葡萄糖')]);
  if(step.product===id('半乳糖'))assert.deepEqual(step.outputs,[id('半乳糖'),id('葡萄糖')]);
}
console.log(S.targets.length,'targets,',routes.length,'routes,',linear.length,'single,',routes.length-linear.length,'multi');
