'use strict';
const assert = require('node:assert/strict');
globalThis.ELEMENTS = require('../source/elements.json');
require('../dist/chem.js');
const { analyze, balance } = globalThis.Chem;
assert.ok(Math.abs(analyze('H₂O').mass - 18.015) < 1e-10);
assert.deepEqual(analyze('K4[Fe(CN)6]').counts, { K: 4, Fe: 1, C: 6, N: 6 });
assert.deepEqual(analyze('CuSO₄·5H₂O').counts, { Cu: 1, S: 1, O: 9, H: 10 });
assert.deepEqual(analyze('Al2(SO4)3.18H2O').counts, { Al: 2, S: 3, O: 30, H: 36 });
assert.deepEqual(analyze('CH3COOH').counts, { C: 2, H: 4, O: 2 });
assert.deepEqual(analyze('Ca（OH）₂').counts, { Ca: 1, O: 2, H: 2 });
for (const s of ['', null, 'h2O', 'Xx2', 'H0', 'H02', 'Ca(OH]2', '(CH3', 'H2O)',
  '()', 'Na+', 'Fe3+', '2H2O', 'H2O·', '·H', 'H..O', 'H'.repeat(257),
  '('.repeat(17)+'H'+')'.repeat(17), '(H1000000)1000000']) assert.throws(() => analyze(s), Error, String(s));
assert.deepEqual(balance('9H₂ ＋ O₂ → 3H₂O'), {
  left: [{formula:'H2',coefficient:2},{formula:'O2',coefficient:1}],
  right: [{formula:'H2O',coefficient:2}]
});
for (const [s, expected] of [
  ['Fe + O2 = Fe2O3', [4,3,2]],
  ['C2H5OH + O2 -> CO2 + H2O', [1,3,2,3]],
  ['H2 + N2 ⇌ NH3', [3,1,2]],
  ['Al + H2SO4 => Al2(SO4)3 + H2', [2,3,1,3]],
  ['CuSO4.5H2O＝CuSO4+H2O', [1,1,5]],
  ['KMnO4+HCl=KCl+MnCl2+Cl2+H2O', [2,16,2,2,5,8]],
  ['H999999937+O999999929=HO', [999999929,999999937,999999929n*999999937n]]
]) {
  if (expected.some(n => typeof n === 'bigint')) { assert.throws(() => balance(s), /过大/); continue; }
  const {left, right} = balance(s);
  assert.deepEqual([...left,...right].map(r => r.coefficient), expected, s);
}
for (const s of ['', 'Na+Cl2', 'H2=H2O', 'NO+O2=N2', 'C+O2=CO+CO2',
  'H2+O2=H2O+N2', 'H2=H2=H2', 'H2+=H2', '0H2=H2', 'Fe2++Cl-=FeCl2',
  'H2+'.repeat(23)+'H2=H2', 'H'.repeat(1025)]) assert.throws(() => balance(s), Error, s);
console.log('Chem.analyze and Chem.balance checks passed');
