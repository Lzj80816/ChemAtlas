(() => {
  'use strict';
  const masses = new Map(globalThis.ELEMENTS.map(e => [e.symbol, e.mass]));
  const fail = message => { throw new Error(message); };
  const limit = 1000000000;
  function normalize(value, max) {
    if (typeof value !== 'string' || !value.trim()) fail('请输入化学式或方程式');
    if (value.length > max) fail('输入过长，请简化后再试');
    return value.replace(/[₀-₉]/g, c => '₀₁₂₃₄₅₆₇₈₉'.indexOf(c))
      .replace(/[.∙⋅•]/g, '·').replace(/（/g, '(').replace(/）/g, ')')
      .replace(/\s/g, '');
  }
  function analyze(value) {
    const f = normalize(value, 256);
    let i = 0;
    function number() {
      const start = i;
      while (i < f.length && /[0-9]/.test(f[i])) i++;
      if (i === start) return 1;
      const n = Number(f.slice(start, i));
      if (f[start] === '0' || n > limit) fail('下标或结晶水系数应为合理的正整数');
      return n;
    }
    function add(target, term, multiplier) {
      for (const [symbol, count] of Object.entries(term)) {
        const n = (target[symbol] || 0) + count * multiplier;
        if (n > limit) fail('原子数过大，请检查化学式');
        target[symbol] = n;
      }
    }
    function group(depth) {
      if (depth > 16) fail('括号嵌套过深');
      const result = {};
      while (i < f.length && !')]·'.includes(f[i])) {
        let c = f[i++], term;
        if (c === '(' || c === '[') {
          term = group(depth + 1);
          if (f[i++] !== (c === '(' ? ')' : ']')) fail('请检查括号是否配对');
        } else {
          if (!/[A-Z]/.test(c)) fail('请检查化学式，元素符号须以大写字母开头，不含电荷或前置系数');
          if (i < f.length && /[a-z]/.test(f[i])) c += f[i++];
          if (!masses.has(c)) fail('未知元素符号 ' + c + '，请检查大小写');
          term = { [c]: 1 };
        }
        add(result, term, number());
      }
      if (!Object.keys(result).length) fail('请检查是否有空括号或缺失的化学式');
      return result;
    }
    const counts = group(0);
    while (i < f.length) {
      if (f[i++] !== '·') fail('请检查括号是否配对');
      const n = number();
      add(counts, group(0), n);
    }
    const mass = Object.entries(counts).reduce((s, [symbol, n]) => s + n * masses.get(symbol), 0);
    return { mass, counts };
  }

  function gcd(a, b) {
    while (b) [a, b] = [b, a % b];
    return a < 0n ? -a : a;
  }
  function reduce(row) {
    const d = row.reduce(gcd, 0n);
    return d > 1n ? row.map(x => x / d) : row;
  }
  function balance(value) {
    const sides = normalize(value, 1024).replace(/＋/g, '+')
      .split(/<[-=]+>|[-=]+>|=+|[＝→⇌↔⟶⇒⇄⟷]/);
    if (sides.length !== 2 || !sides.every(Boolean)) fail('请用一个等号或箭头分隔反应物和生成物');
    const [left, right] = sides.map(side => side.split('+').map(part => {
      if (!part || /^0/.test(part)) fail('请检查加号和系数，仅支持不带电荷的化学方程式');
      const formula = part.replace(/^\d+/, '');
      if (!formula) fail('系数后缺少化学式');
      return formula;
    }));
    const formulas = left.concat(right), n = formulas.length;
    if (n > 24) fail('方程式最多支持 24 项');
    const counts = formulas.map(f => analyze(f).counts);
    const elements = new Set(counts.flatMap(c => Object.keys(c)));
    const rows = [...elements].map(e => counts.map((c, j) =>
      BigInt(c[e] || 0) * (j < left.length ? 1n : -1n)));
    // Integer row elimination preserves the rational nullspace without rounding.
    const pivots = [];
    for (let col = 0; col < n; col++) {
      const r = pivots.length;
      const pos = rows.findIndex((row, i) => i >= r && row[col] !== 0n);
      if (pos < 0) continue;
      [rows[r], rows[pos]] = [rows[pos], rows[r]];
      for (let i = 0; i < rows.length; i++) {
        if (i === r || !rows[i][col]) continue;
        const a = rows[r][col], b = rows[i][col];
        rows[i] = reduce(rows[i].map((x, j) => a * x - b * rows[r][j]));
      }
      pivots.push(col);
    }
    const impossible = '无法用正整数配平，请检查两侧的物质与化学式';
    if (pivots.length === n) fail(impossible);
    if (pivots.length !== n - 1) fail('无法唯一确定系数，请检查重复或多余的物质');
    const free = formulas.findIndex((_, i) => !pivots.includes(i));
    let scale = 1n;
    pivots.forEach((p, i) => {
      const a = rows[i][p];
      scale *= (a < 0n ? -a : a) / gcd(scale, a);
    });
    const x = Array(n).fill(scale);
    pivots.forEach((p, i) => { x[p] = -rows[i][free] * scale / rows[i][p]; });
    const coeff = reduce(x);
    if (coeff.some(v => v <= 0n)) fail(impossible);
    if (coeff.some(v => v > BigInt(Number.MAX_SAFE_INTEGER))) fail('配平系数过大，请检查输入');
    const result = formulas.map((formula, i) => ({ formula, coefficient: Number(coeff[i]) }));
    return { left: result.slice(0, left.length), right: result.slice(left.length) };
  }
  globalThis.Chem = { analyze, balance };
})();
