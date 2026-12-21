'use strict';
const assert=require('node:assert/strict');
require('../dist/data.js');
require('../dist/chem.js');
require('../dist/lessons.js');
require('../dist/reactions.js');
require('../dist/study.js');
const {cards,search}=Study;
for(const c of cards){
  assert.ok(c.title&&c.explanation&&c.answer&&c.topics.length);
  assert.ok(c.sources.length&&c.sources.every(s=>s.title&&s.url.startsWith('https://')));
  const first=search(c.title)[0];
  assert.equal(first.title,c.title);
  assert.equal(first.exact,true);
}
for(const [q,a] of [
 ['H₂SO₄的摩尔质量是多少','98.072 g/mol'],
 ['摩尔质量：水','18.015 g/mol'],
 ['0.2 mol NaCl 配成 500 mL 溶液，求物质的量浓度','0.4 mol/L'],
 ['25℃时0.01 mol/L盐酸的pH','pH ≈ 2'],
 ['25℃下0.001 mol/L NaOH溶液的pH','pH ≈ 11'],
 ['配平 Fe + O2 = Fe2O3','4Fe + 3O2 → 2Fe2O3'],
 ['18.015 g水的物质的量','1 mol']
]){assert.equal(search(q)[0]?.answer,a);assert.equal(search(q)[0]?.exact,true)}
for(const q of ['','...','0.1 M盐酸与氢氧化钠混合的pH','下列说法不正确的是：催化剂能否使平衡移动','配平 H2 + Cl2 = H2O','25℃时0.00000001 mol/L盐酸的pH','0.2 mol NaCl 配成 0 mL 溶液，求物质的量浓度']){
  assert.ok(!search(q).some(c=>c.exact));
}
assert.ok(search('为什么加入催化剂不会改变化学平衡')[0].title.includes('催化剂'));
console.log('Study tests passed',cards.length,'cards',new Set(cards.map(c=>c.sources[0].url)).size,'sections');
