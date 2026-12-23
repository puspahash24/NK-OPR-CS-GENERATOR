/* Mini Excel formula engine: recalculates only cells that depend on overlaid (new) values.
   Supports the functions used in the OPR and C&S workbooks. Untouched cells keep Excel's cached values. */
(function (root) {
'use strict';
function Err(code) { this.code = code; } Err.prototype.toString = function () { return this.code; };
const E = c => new Err(c); const isErr = v => v instanceof Err;
function Rng(sh, r1, c1, r2, c2) { this.sh = sh; this.r1 = Math.min(r1, r2); this.c1 = Math.min(c1, c2); this.r2 = Math.max(r1, r2); this.c2 = Math.max(c1, c2); }
const colN = L => { let n = 0; for (const ch of L.toUpperCase()) n = n * 26 + ch.charCodeAt(0) - 64; return n - 1; };

/* ---------- tokenizer ---------- */
const SHEET = "(?:'(?:[^']|'')+'|[A-Za-z_\\u00C0-\\uFFFF][\\w.\\u00C0-\\uFFFF()]*?)";
const RE_REF = new RegExp('^(?:(\\[\\d+\\])?(' + SHEET + ')!)?(\\$?[A-Za-z]{1,3}\\$?\\d+(?::\\$?[A-Za-z]{1,3}\\$?\\d+)?|\\$?[A-Za-z]{1,3}:\\$?[A-Za-z]{1,3})(?![\\w(])');
function tokenize(s) {
  const T = []; let i = 0;
  while (i < s.length) {
    const ch = s[i];
    if (ch === ' ' || ch === '\n' || ch === '\r') { i++; continue; }
    const rest = s.slice(i);
    let m;
    if ((m = rest.match(/^\[\d+\]/)) && /^\[\d+\][^!]*!/.test(rest)) { const mm = rest.match(/^\[\d+\]('(?:[^']|'')+'|[^!]+)!\$?[A-Za-z]{1,3}\$?\d+(?::\$?[A-Za-z]{1,3}\$?\d+)?/); T.push({ t: 'ext' }); i += mm ? mm[0].length : m[0].length; continue; }
    if ((m = rest.match(/^'(?:[^']|'')+'!/)) || (m = rest.match(/^[A-Za-z_][\w.]*!/))) {
      const r2 = rest.match(RE_REF); if (r2) { T.push({ t: 'ref', s: r2[0] }); i += r2[0].length; continue; }
    }
    if ((m = rest.match(/^\d+(\.\d+)?(E[+-]?\d+)?/i)) || (m = rest.match(/^\.\d+(E[+-]?\d+)?/i))) { T.push({ t: 'num', v: parseFloat(m[0]) }); i += m[0].length; continue; }
    if (ch === '"') { let j = i + 1, out = ''; while (j < s.length) { if (s[j] === '"') { if (s[j + 1] === '"') { out += '"'; j += 2; continue; } break; } out += s[j++]; } T.push({ t: 'str', v: out }); i = j + 1; continue; }
    if ((m = rest.match(/^#(NULL!|DIV\/0!|VALUE!|REF!|NAME\?|NUM!|N\/A)/))) { T.push({ t: 'err', v: m[0] }); i += m[0].length; continue; }
    if ((m = rest.match(/^[A-Za-z_][\w.]*(?=\()/))) { T.push({ t: 'fn', v: m[0].toUpperCase() }); i += m[0].length; continue; }
    if ((m = rest.match(RE_REF))) { T.push({ t: 'ref', s: m[0] }); i += m[0].length; continue; }
    if ((m = rest.match(/^(TRUE|FALSE)(?![\w(])/i))) { T.push({ t: 'bool', v: m[0].toUpperCase() === 'TRUE' }); i += m[0].length; continue; }
    if ((m = rest.match(/^(<>|<=|>=|[-+*\/^&=<>%(),:;{}])/))) { T.push({ t: 'op', v: m[0] }); i += m[0].length; continue; }
    if ((m = rest.match(/^[A-Za-z_][\w.]*/))) { T.push({ t: 'name', v: m[0] }); i += m[0].length; continue; }
    throw new Error('Unexpected "' + ch + '" in ' + s);
  }
  return T;
}
/* ---------- parser (Pratt) ---------- */
function parse(s) {
  const T = tokenize(s); let p = 0;
  const peek = () => T[p], next = () => T[p++];
  const isOp = (v) => T[p] && T[p].t === 'op' && T[p].v === v;
  const BIN = { '=': 1, '<>': 1, '<': 1, '>': 1, '<=': 1, '>=': 1, '&': 2, '+': 3, '-': 3, '*': 4, '/': 4, '^': 5 };
  function expr(min) {
    let left = unary();
    for (;;) {
      const t = peek(); if (!t || t.t !== 'op' || !(t.v in BIN)) break; const pr = BIN[t.v]; if (pr < min) break;
      next(); const right = expr(t.v === '^' ? pr : pr + 1); left = { k: 'bin', op: t.v, a: left, b: right };
    }
    return left;
  }
  function unary() { if (isOp('-')) { next(); return { k: 'neg', a: unary() }; } if (isOp('+')) { next(); return unary(); } let e = primary(); while (isOp('%')) { next(); e = { k: 'pct', a: e }; } return e; }
  function primary() {
    const t = next(); if (!t) throw new Error('Unexpected end');
    if (t.t === 'num') return { k: 'lit', v: t.v }; if (t.t === 'str') return { k: 'lit', v: t.v }; if (t.t === 'bool') return { k: 'lit', v: t.v }; if (t.t === 'err') return { k: 'lit', v: E(t.v) };
    if (t.t === 'ext') return { k: 'ext' };
    if (t.t === 'ref') return { k: 'ref', s: t.s };
    if (t.t === 'name') return { k: 'lit', v: E('#NAME?') };
    if (t.t === 'fn') { next(); const args = []; if (!isOp(')')) { for (;;) { if (isOp(',') ) { args.push({ k: 'lit', v: null, missing: true }); next(); continue; } args.push(expr(0)); if (isOp(',')) { next(); if (isOp(')')) args.push({ k: 'lit', v: null, missing: true }); continue; } break; } } if (!isOp(')')) throw new Error('Missing )'); next(); return { k: 'fn', f: t.v, args }; }
    if (t.t === 'op' && t.v === '(') { const e = expr(0); if (!isOp(')')) throw new Error('Missing )'); next(); return e; }
    throw new Error('Unexpected token ' + JSON.stringify(t));
  }
  const e = expr(0); if (p < T.length) throw new Error('Trailing tokens'); return e;
}
/* ---------- engine ---------- */
function makeEngine(XLSX, wb, overlay) {
  const memo = new Map(); const astCache = new Map(); const busy = new Set(); const frames = [];
  const sheets = wb.Sheets; const names = new Map(wb.SheetNames.map(n => [n.toUpperCase(), n]));
  const key = (sh, r, c) => sh + '!' + r + ',' + c;
  const stats = { evaluated: 0, recalculated: 0, failed: 0, failList: [] };
  function rawCell(sh, r, c) { const ws = sheets[sh]; return ws ? ws[XLSX.utils.encode_cell({ r, c })] : undefined; }
  function cached(cl) { if (!cl) return null; if (cl.t === 'e') return E(cl.w || '#N/A'); if (cl.v === undefined || cl.v === '') return cl.t === 's' ? '' : null; return cl.v; }
  function val(sh, r, c) {
    const k = key(sh, r, c);
    const top = frames[frames.length - 1];
    if (memo.has(k)) { const m = memo.get(k); if (top && m.d) top.d = true; return m.v; }
    const ok = overlay.get(k);
    if (ok !== undefined) { memo.set(k, { v: ok, d: true }); if (top) top.d = true; return ok; }
    const cl = rawCell(sh, r, c);
    if (!cl || !cl.f) return cached(cl);
    if (busy.has(k)) return cached(cl);
    busy.add(k); frames.push({ d: false }); let v; let fail = false;
    try { let ast = astCache.get(cl.f); if (!ast) { ast = parse(cl.f); astCache.set(cl.f, ast); } v = scalarize(ev(ast, sh, r, c), r, c); if (v === null) v = 0; }
    catch (e) { fail = true; stats.failed++; if (stats.failList.length < 30) stats.failList.push(sh + '!' + XLSX.utils.encode_cell({ r, c }) + ' ' + cl.f.slice(0, 80) + ' :: ' + e.message); }
    const fr = frames.pop(); busy.delete(k); stats.evaluated++;
    const d = fr.d && !fail; const out = d ? v : cached(cl);
    if (d) stats.recalculated++;
    memo.set(k, { v: out, d }); if (top && d) top.d = true;
    return out;
  }
  function sheetOf(s, cur) { if (!s) return cur; let n = s.replace(/!$/, ''); if (n.startsWith("'")) n = n.slice(1, -1).replace(/''/g, "'"); return names.get(n.toUpperCase()) || null; }
  function refToRng(s, cur) {
    const m = s.match(RE_REF); const sh = sheetOf(m[2], cur); if (!sh) return E('#REF!');
    const a = m[3].replace(/\$/g, '');
    let mm = a.match(/^([A-Za-z]{1,3})(\d+)(?::([A-Za-z]{1,3})(\d+))?$/);
    if (mm) return new Rng(sh, +mm[2] - 1, colN(mm[1]), mm[3] ? +mm[4] - 1 : +mm[2] - 1, mm[3] ? colN(mm[3]) : colN(mm[1]));
    mm = a.match(/^([A-Za-z]{1,3}):([A-Za-z]{1,3})$/);
    if (mm) { const ws = sheets[sh]; const R = ws && ws['!ref'] ? XLSX.utils.decode_range(ws['!ref']) : { e: { r: 0 } }; return new Rng(sh, 0, colN(mm[1]), R.e.r, colN(mm[2])); }
    return E('#REF!');
  }
  function toArr(x) { // -> 2D array of values
    if (x instanceof Rng) { const out = []; for (let r = x.r1; r <= x.r2; r++) { const row = []; for (let c = x.c1; c <= x.c2; c++) row.push(val(x.sh, r, c)); out.push(row); } return out; }
    if (Array.isArray(x)) return x; return [[x]];
  }
  function scalarize(x, r, c) {
    if (x instanceof Rng) { if (x.r1 === x.r2 && x.c1 === x.c2) return val(x.sh, x.r1, x.c1); if (x.c1 === x.c2 && r >= x.r1 && r <= x.r2) return val(x.sh, r, x.c1); if (x.r1 === x.r2 && c >= x.c1 && c <= x.c2) return val(x.sh, x.r1, c); return E('#VALUE!'); }
    if (Array.isArray(x)) return x[0][0]; return x;
  }
  function toNum(v) { if (isErr(v)) return v; if (v === null || v === '') return 0; if (typeof v === 'number') return v; if (typeof v === 'boolean') return v ? 1 : 0; const n = Number(String(v).trim()); return String(v).trim() !== '' && isFinite(n) ? n : E('#VALUE!'); }
  function toBool(v) { if (isErr(v)) return v; if (v === null) return false; if (typeof v === 'boolean') return v; if (typeof v === 'number') return v !== 0; const s = String(v).toUpperCase(); if (s === 'TRUE') return true; if (s === 'FALSE') return false; return E('#VALUE!'); }
  function cmp(a, b, op) {
    if (isErr(a)) return a; if (isErr(b)) return b;
    if (a === null) a = typeof b === 'string' ? '' : (typeof b === 'boolean' ? false : 0); if (b === null) b = typeof a === 'string' ? '' : (typeof a === 'boolean' ? false : 0);
    const rank = v => typeof v === 'number' ? 0 : typeof v === 'string' ? 1 : 2;
    let x;
    if (typeof a === 'number' && typeof b === 'number') { a = +a.toPrecision(15); b = +b.toPrecision(15); }
    if (rank(a) !== rank(b)) x = rank(a) - rank(b); else if (typeof a === 'string') { const A = a.toUpperCase(), B = b.toUpperCase(); x = A < B ? -1 : A > B ? 1 : 0; } else x = (a === b) ? 0 : (a < b ? -1 : 1);
    return op === '=' ? x === 0 : op === '<>' ? x !== 0 : op === '<' ? x < 0 : op === '>' ? x > 0 : op === '<=' ? x <= 0 : x >= 0;
  }
  function arith(a, b, op) {
    if (op === '&') { if (isErr(a)) return a; if (isErr(b)) return b; const s = v => v === null ? '' : typeof v === 'boolean' ? (v ? 'TRUE' : 'FALSE') : String(v); return s(a) + s(b); }
    if (op in { '=': 1, '<>': 1, '<': 1, '>': 1, '<=': 1, '>=': 1 }) return cmp(a, b, op);
    a = toNum(a); if (isErr(a)) return a; b = toNum(b); if (isErr(b)) return b;
    switch (op) { case '+': return a + b; case '-': return a - b; case '*': return a * b; case '/': return b === 0 ? E('#DIV/0!') : a / b; case '^': return Math.pow(a, b); }
  }
  function broadcast(A, B, f) {
    const isA = A instanceof Rng || Array.isArray(A), isB = B instanceof Rng || Array.isArray(B);
    if (!isA && !isB) return f(A, B);
    const a = isA ? toArr(A) : null, b = isB ? toArr(B) : null;
    const R = Math.max(a ? a.length : 1, b ? b.length : 1), Cc = Math.max(a ? a[0].length : 1, b ? b[0].length : 1);
    const g = (m, x, i, j) => m ? ((m[m.length === 1 ? 0 : i] || [])[m[0].length === 1 ? 0 : j]) : x;
    const out = []; for (let i = 0; i < R; i++) { const row = []; for (let j = 0; j < Cc; j++) { const av = g(a, A, i, j), bv = g(b, B, i, j); row.push(av === undefined || bv === undefined ? E('#N/A') : f(av, bv)); } out.push(row); } return out;
  }
  function flat(x) { return x instanceof Rng || Array.isArray(x) ? [].concat(...toArr(x)) : [x]; }
  function crit(c) {
    if (isErr(c)) return () => false;
    if (typeof c === 'number' || typeof c === 'boolean') return v => cmp(v === '' ? null : v, c, '=') === true;
    let s = c === null ? '' : String(c); let op = '='; const m = s.match(/^(<=|>=|<>|=|<|>)/); if (m) { op = m[1]; s = s.slice(op.length); }
    const n = s.trim() !== '' && isFinite(Number(s)) ? Number(s) : null;
    if (n !== null) return v => { if (typeof v !== 'number') { if (op === '<>') return true; return false; } return cmp(v, n, op) === true; };
    if (s === '') return op === '=' ? (v => v === null || v === '') : op === '<>' ? (v => !(v === null || v === '')) : (() => false);
    if (/[*?]/.test(s)) { const re = new RegExp('^' + s.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.') + '$', 'i'); return op === '<>' ? v => !re.test(v === null ? '' : String(v)) : v => typeof v === 'string' && re.test(v); }
    return v => (typeof v === 'string' || v === null) ? cmp(v === null ? '' : v, s, op) === true : op === '<>';
  }
  const FN = {
    SUM(a) { let s = 0; for (const x of a) { if (x instanceof Rng || Array.isArray(x)) { for (const v of flat(x)) { if (isErr(v)) return v; if (typeof v === 'number') s += v; } } else { const n = toNum(x); if (isErr(n)) return n; s += n; } } return s; },
    AVERAGE(a) { let s = 0, n = 0; for (const x of a) { if (x instanceof Rng || Array.isArray(x)) { for (const v of flat(x)) { if (isErr(v)) return v; if (typeof v === 'number') { s += v; n++; } } } else { const q = toNum(x); if (isErr(q)) return q; s += q; n++; } } return n ? s / n : E('#DIV/0!'); },
    SUMPRODUCT(a) { const arrs = a.map(toArr); const R = arrs[0].length, Cc = arrs[0][0].length; if (arrs.some(m => m.length !== R || m[0].length !== Cc)) return E('#VALUE!'); let s = 0; for (let i = 0; i < R; i++) for (let j = 0; j < Cc; j++) { let p = 1; for (const m of arrs) { const v = m[i][j]; if (isErr(v)) return v; p *= (typeof v === 'number') ? v : 0; } s += p; } return s; },
    SUMIFS(a) { const sum = flat(a[0]); const conds = []; for (let i = 1; i < a.length; i += 2) conds.push([flat(a[i]), crit(scalar(a[i + 1]))]); if (conds.some(([r]) => r.length !== sum.length)) return E('#VALUE!'); let s = 0; for (let k = 0; k < sum.length; k++) { if (conds.every(([r, f]) => f(r[k]))) { const v = sum[k]; if (isErr(v)) return v; if (typeof v === 'number') s += v; } } return s; },
    AVERAGEIF(a) { const rng = flat(a[0]); const f = crit(scalar(a[1])); const av = a[2] && !(a[2].missing) ? flat(a[2]) : rng; let s = 0, n = 0; for (let k = 0; k < rng.length; k++) if (f(rng[k])) { const v = av[k]; if (isErr(v)) return v; if (typeof v === 'number') { s += v; n++; } } return n ? s / n : E('#DIV/0!'); },
    ROUND(a) { const x = toNum(scalar(a[0])); if (isErr(x)) return x; const n = a.length > 1 ? toNum(scalar(a[1])) : 0; if (isErr(n)) return n; const sg = x < 0 ? -1 : 1; return sg * Number(Math.round(Number(Math.abs(x) + 'e' + n)) + 'e-' + n); },
    ABS(a) { const x = toNum(scalar(a[0])); return isErr(x) ? x : Math.abs(x); },
    ROWS(a) { const x = a[0]; if (x instanceof Rng) return x.r2 - x.r1 + 1; if (Array.isArray(x)) return x.length; return 1; },
    AND(a) { let any = false, res = true; for (const x of a) for (const v of (x instanceof Rng || Array.isArray(x)) ? flat(x) : [x]) { if (isErr(v)) return v; if (v === null || typeof v === 'string') { if (!(x instanceof Rng)) { const b = toBool(v); if (isErr(b)) return b; any = true; res = res && b; } continue; } any = true; res = res && toBool(v); } return any ? res : E('#VALUE!'); },
    OR(a) { let any = false, res = false; for (const x of a) for (const v of flat(x)) { if (isErr(v)) return v; if (v === null || typeof v === 'string') continue; any = true; res = res || toBool(v); } return any ? res : E('#VALUE!'); },
    MAX(a) { const v = a.flatMap(flat).filter(x => typeof x === 'number'); return v.length ? Math.max(...v) : 0; },
    MIN(a) { const v = a.flatMap(flat).filter(x => typeof x === 'number'); return v.length ? Math.min(...v) : 0; },
    COUNT(a) { return a.flatMap(flat).filter(x => typeof x === 'number').length; },
  };
  function scalar(x) { return scalarize(x, -1, -1); }
  function ev(n, sh, r, c) {
    switch (n.k) {
      case 'lit': return n.v;
      case 'ext': throw new Error('external reference');
      case 'ref': return refToRng(n.s, sh);
      case 'neg': { const v = ev(n.a, sh, r, c); if (v instanceof Rng || Array.isArray(v)) return broadcast(v, 0, (x) => { const q = toNum(x); return isErr(q) ? q : -q; }); const q = toNum(v); return isErr(q) ? q : -q; }
      case 'pct': { const q = toNum(scalarize(ev(n.a, sh, r, c), r, c)); return isErr(q) ? q : q / 100; }
      case 'bin': { const one = x => (x instanceof Rng && x.r1 === x.r2 && x.c1 === x.c2) ? val(x.sh, x.r1, x.c1) : x; const a = one(ev(n.a, sh, r, c)), b = one(ev(n.b, sh, r, c)); if (isErr(a) && !(a instanceof Rng)) return n.op === '&' ? a : a; return broadcast(a, b, (x, y) => arith(x, y, n.op)); }
      case 'fn': {
        const f = n.f;
        if (f === 'IF') { const cnd = ev(n.args[0], sh, r, c); if (cnd instanceof Rng || Array.isArray(cnd)) { const A = toArr(cnd); const t = ev(n.args[1] || { k: 'lit', v: true }, sh, r, c), e = n.args[2] ? ev(n.args[2], sh, r, c) : false; return broadcast(broadcast(A, t, (x, y) => [x, y]), e, (xy, z) => { const b = toBool(xy[0]); return isErr(b) ? b : b ? xy[1] : z; }); } const b = toBool(scalarize(cnd, r, c)); if (isErr(b)) return b; if (b) return n.args[1] && !n.args[1].missing ? ev(n.args[1], sh, r, c) : (n.args[1] ? 0 : true); return n.args[2] ? (n.args[2].missing ? 0 : ev(n.args[2], sh, r, c)) : false; }
        if (f === 'IFERROR') { let v; try { v = ev(n.args[0], sh, r, c); } catch (e) { if (/external/.test(e.message)) throw e; v = E('#VALUE!'); } if (v instanceof Rng || Array.isArray(v)) { if (v instanceof Rng && v.r1 === v.r2 && v.c1 === v.c2) v = val(v.sh, v.r1, v.c1); else return broadcast(v, 0, x => isErr(x) ? scalarize(ev(n.args[1], sh, r, c), r, c) : x); } return isErr(v) ? ev(n.args[1], sh, r, c) : v; }
        if (f === 'INDEX') { const R = ev(n.args[0], sh, r, c); const i = toNum(scalar(ev(n.args[1], sh, r, c))); const j = n.args[2] ? toNum(scalar(ev(n.args[2], sh, r, c))) : null; if (isErr(i)) return i; if (j !== null && isErr(j)) return j; if (!(R instanceof Rng)) { const A = toArr(R); const ri = A.length === 1 && j === null ? 0 : i - 1, ci = A.length === 1 && j === null ? i - 1 : (j ? j - 1 : 0); return (A[ri] || [])[ci] === undefined ? E('#REF!') : A[ri][ci]; } let rr, cc; if (j === null) { if (R.r1 === R.r2) { rr = R.r1; cc = R.c1 + i - 1; } else { rr = R.r1 + i - 1; cc = R.c1; } } else { rr = i === 0 ? R.r1 : R.r1 + i - 1; cc = j === 0 ? R.c1 : R.c1 + j - 1; } if (rr > R.r2 || cc > R.c2 || rr < R.r1 || cc < R.c1) return E('#REF!'); return new Rng(R.sh, rr, cc, rr, cc); }
        const fn = FN[f]; if (!fn) return E('#NAME?');
        const args = n.args.map(a => a.missing ? undefined : ev(a, sh, r, c));
        for (const a of args) if (isErr(a) && !['AND', 'OR'].includes(f)) return a;
        return fn(args);
      }
    }
    throw new Error('bad node');
  }
  return { val, stats, parse };
}
/* Apply overlay {sheet: {ref: value}} to a SheetJS workbook read with cellFormula:true; recalc dependent formula cells in place. */
function recalc(XLSX, wb, edits, opts) {
  const overlay = new Map();
  for (const e of edits) { const sh = wb.SheetNames.find(n => n === e.sheet); if (!sh) continue; const a = XLSX.utils.decode_cell(e.ref); overlay.set(sh + '!' + a.r + ',' + a.c, e.v); }
  const eng = makeEngine(XLSX, wb, overlay);
  // write overlay values into the sheet objects
  for (const e of edits) { const ws = wb.Sheets[e.sheet]; if (!ws) continue; const cl = ws[e.ref] || (ws[e.ref] = {}); if (cl.f) continue; cl.v = e.v; cl.t = typeof e.v === 'number' ? 'n' : 's'; delete cl.w; const a = XLSX.utils.decode_cell(e.ref); const R = XLSX.utils.decode_range(ws['!ref']); if (a.r > R.e.r || a.c > R.e.c) { R.e.r = Math.max(R.e.r, a.r); R.e.c = Math.max(R.e.c, a.c); ws['!ref'] = XLSX.utils.encode_range(R); } }
  const only = opts && opts.sheets;
  let changed = 0;
  for (const sh of wb.SheetNames) {
    if (only && !only.includes(sh)) continue;
    const ws = wb.Sheets[sh];
    for (const k in ws) {
      if (k[0] === '!') continue; const cl = ws[k]; if (!cl.f) continue;
      const a = XLSX.utils.decode_cell(k); eng.val(sh, a.r, a.c);
    }
  }
  // second pass: write recalculated values
  for (const sh of wb.SheetNames) {
    if (only && !only.includes(sh)) continue;
    const ws = wb.Sheets[sh];
    for (const k in ws) {
      if (k[0] === '!') continue; const cl = ws[k]; if (!cl.f) continue;
      const a = XLSX.utils.decode_cell(k); const v = eng.val(sh, a.r, a.c);
      const before = cl.v;
      if (isErr(v)) { cl.t = 'e'; cl.w = v.code; cl.v = { '#NULL!': 0, '#DIV/0!': 7, '#VALUE!': 15, '#REF!': 23, '#NAME?': 29, '#NUM!': 36, '#N/A': 42 }[v.code] || 42; }
      else if (typeof v === 'number') { cl.t = 'n'; cl.v = v; delete cl.w; }
      else if (typeof v === 'boolean') { cl.t = 'b'; cl.v = v; delete cl.w; }
      else if (typeof v === 'string') { cl.t = 's'; cl.v = v; delete cl.w; }
      if (before !== cl.v) changed++;
    }
  }
  return Object.assign({ changed }, eng.stats);
}
const API = { parse, tokenize, makeEngine, recalc, Err };
if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.EvalBook = API;
})(typeof window !== 'undefined' ? window : globalThis);
