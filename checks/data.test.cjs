'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('../dist/data.js');
require('../dist/chem.js');

const { ELEMENTS, COMPOUNDS, STRUCTURES, Chem } = globalThis;
const reference = path.join(__dirname, '../build/counts.json');
const rdkit = fs.existsSync(reference) ? JSON.parse(fs.readFileSync(reference, 'utf8')) : null;
const filled = s => typeof s === 'string' && s.trim().length > 0;
const positive = n => Number.isFinite(n) && n > 0;

function unique(rows, key) {
  const seen = new Set();
  for (const row of rows) {
    assert(!seen.has(row[key]), `重复的 ${key}: ${row[key]}`);
    seen.add(row[key]);
  }
}

function checkDrawing(drawing, label) {
  assert(Array.isArray(drawing) && drawing.length === 3, label);
  const [width, height, svg] = drawing;
  assert(positive(width) && positive(height), label);
  assert(filled(svg) && /<path\b[^>]*\bd="M\s*[-.\d]/.test(svg), label);
  assert.doesNotMatch(svg, /NaN|Infinity|undefined|<script|<foreignObject|\son\w+\s*=/i, label);
}

function checkModel(model, expected, id) {
  assert(Array.isArray(model) && model.length === 2, id);
  const [atoms, bonds] = model;
  assert(Array.isArray(atoms) && Array.isArray(bonds), id);
  const counts = {}, points = new Set(), edges = new Set();
  for (const [symbol, ...xyz] of atoms) {
    assert(Object.hasOwn(expected, symbol), `${id} 未知模型元素 ${symbol}`);
    assert(xyz.length === 3 && xyz.every(Number.isFinite), id);
    assert(!points.has(xyz.join(',')), `${id} 原子坐标重叠`);
    points.add(xyz.join(','));
    counts[symbol] = (counts[symbol] || 0) + 1;
  }
  assert.deepEqual(counts, expected, `${id} 模型与化学式不符`);
  for (const [a, b, order] of bonds) {
    assert([a, b].every(i => Number.isInteger(i) && i >= 0 && i < atoms.length), id);
    assert(a !== b && [1, 1.5, 2, 3].includes(order), `${id} 无效化学键`);
    const key = [a, b].sort().join(',');
    assert(!edges.has(key), `${id} 重复化学键 ${key}`);
    edges.add(key);
  }
  assert(atoms.length < 2 || bonds.length > 0, `${id} 模型无键`);
}

assert(ELEMENTS.length > 0 && COMPOUNDS.length > 0);
for (const key of ['symbol', 'number']) unique(ELEMENTS, key);
for (const e of ELEMENTS) {
  assert.match(e.symbol, /^[A-Z][a-z]?$/);
  assert(Number.isInteger(e.number) && e.number > 0 && positive(e.mass), e.symbol);
  assert([e.zh, e.en, e.category].every(filled), e.symbol);
}
for (const key of ['id', 'zh', 'en', 'smiles']) unique(COMPOUNDS, key);
unique(COMPOUNDS.filter(c => c.cas), 'cas');
const ids = COMPOUNDS.map(c => c.id).sort();
assert.deepEqual(Object.keys(STRUCTURES).sort(), ids, '结构索引与物质清单不一致');
if (rdkit) assert.deepEqual(Object.keys(rdkit).sort(), ids, 'RDKit 索引与物质清单不一致');

let models = 0;
for (const c of COMPOUNDS) {
  const { id, cas } = c;
  assert.match(id, /^[a-z0-9-]+$/);
  for (const field of ['zh', 'en', 'formula', 'smiles', 'kind', 'category', 'description']) {
    assert(filled(c[field]), `${id} 缺少 ${field}`);
  }
  assert(Array.isArray(c.aliases) && c.aliases.every(filled), id);
  if (cas !== '') {
    assert.match(cas, /^\d{2,7}-\d{2}-\d$/, id);
    const digits = cas.replaceAll('-', '').split('').reverse().map(Number);
    const checksum = digits.reduce((sum, digit, i) => sum + digit * i, 0) % 10;
    assert.equal(checksum, digits[0], `${id} CAS 校验位错误`);
  }
  const { counts, mass } = Chem.analyze(c.formula);
  assert(positive(mass), id);
  if (rdkit) assert.deepEqual(counts, rdkit[id], `${id} 化学式与 RDKit 元素数不符`);
  const entry = STRUCTURES[id];
  assert(Array.isArray(entry) && entry.length === 3, id);
  const [primary, alternate, model] = entry;
  checkDrawing(primary, id);
  if (alternate !== null) checkDrawing(alternate, id);
  if (model !== null) {
    checkModel(model, counts, id);
    models++;
  }
}
console.log(`通过：${ELEMENTS.length} 个元素，${ids.length} 种物质，${models} 个三维模型。RDKit 元素计数${rdkit ? '已核对' : '未提供，跳过'}。`);
