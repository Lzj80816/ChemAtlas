'use strict';
const assert = require('node:assert/strict');
for (const name of ['data', 'chem', 'lessons', 'reactions']) require('../dist/' + name + '.js');
const { COMPOUNDS, Chem, LESSONS, Reactions } = globalThis;
const library = new Map(COMPOUNDS.map(c => [c.zh, c.formula]));
const seen = new Set();
const lessonIds = new Set();
const failures = [];

function check(label, fn) {
  try { fn(); }
  catch (err) { failures.push(label + ' — ' + err.message); }
}

function total(names) {
  const atoms = {};
  for (const name of names) {
    if (!name) continue;
    assert.ok(library.has(name), '物质库缺少 ' + name);
    const { counts } = Chem.analyze(library.get(name));
    for (const [symbol, count] of Object.entries(counts)) atoms[symbol] = (atoms[symbol] || 0) + count;
  }
  return atoms;
}

function parse(text, status) {
  const result = Reactions.parse(text);
  assert.equal(typeof result.message, 'string');
  assert.ok(Array.isArray(result.matches));
  assert.equal(result.status, status, text + ' 期望 ' + status + '，得到 ' + result.status + ' ' + result.message);
  if (status === 'ready') assert.equal(result.matches.length, 1, '应唯一匹配');
  if (status === 'choose') assert.ok(result.matches.length > 1, '应给出多个选项');
  if (status === 'error') assert.equal(result.matches.length, 0, '无效输入不应匹配反应');
  return result.matches;
}

assert.ok(LESSONS.length > 0);
for (const lesson of LESSONS) {
  assert.ok(lesson.id && !lessonIds.has(lesson.id), '缺失或重复的反应 ID ' + lesson.id);
  lessonIds.add(lesson.id);
  assert.ok(lesson.title && lesson.cases.length, '空反应 ' + lesson.id);
  for (const entry of lesson.cases) {
    const [a, b, p, q, ortho] = entry;
    const text = a + (b ? '和' + b : '') + '发生' + lesson.title + '反应';
    const label = lesson.id + ' ' + entry.join(' / ');
    check('数据 ' + label, () => {
      assert.ok([4, 5].includes(entry.length) && a && p && entry.every(s => typeof s === 'string'));
      const key = JSON.stringify([lesson.id, ...[a, b].sort(), p, q, ortho || '']);
      assert.ok(!seen.has(key), '重复实例');
      seen.add(key);
      const reactants = total([a, b]);
      assert.deepEqual(total([p, q]), reactants);
      if (ortho) assert.deepEqual(total([ortho, q]), reactants);
    });
    check('解析 ' + text, () => {
      const [hit] = parse(text, 'ready');
      assert.equal(hit.lesson.id, lesson.id);
      assert.deepEqual(hit.entry, entry);
    });
  }
}

check('傅克酰基化缺试剂', () => {
  const options = parse('苯发生傅克酰基化反应', 'choose');
  for (const { entry } of options) assert.equal(entry[0], '苯');
});
check('按反应物自动匹配', () => {
  const [hit] = parse('甲苯+乙酰氯', 'ready');
  assert.deepEqual(hit.entry.slice(0, 2), ['甲苯', '乙酰氯']);
});
check('底物顺序互换', () => {
  const [hit] = parse('乙醇和乙酸酯化', 'ready');
  assert.deepEqual(hit.entry.slice(2, 4), ['乙酸乙酯', '水']);
});
for (const text of ['硝基苯发生傅克酰基化反应', '未知物苯发生傅克酰基化反应',
  '未知物苯+乙酰氯', '不存在的物质甲和不存在的物质乙发生酯化反应']) {
  check(text, () => parse(text, 'error'));
}
assert.equal(failures.length, 0, failures.join('\n'));
console.log('反应测试通过，共 ' + lessonIds.size + ' 类、' + seen.size + ' 个实例。');
