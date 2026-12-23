
'use strict';
/* ================= constants & defaults ================= */
const KEY = 'nrdRomDash.', VER = 1;
const KINDS = { OPR: 'OPR', CS: 'C&S' };
const MONTHS = ['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'];
const MONTHS_L = ['January','February','March','April','May','June','July','August','September','October','November','December'];
const STATUS_COL = { G: 'var(--G)', LG: 'var(--LG)', A: 'var(--A)', R: 'var(--R)', NA: 'var(--NA)' };
const STATUS_HEX = { G: '#1faa4a', LG: '#86c93a', A: '#e3ad00', R: '#d6404a', NA: '#c3c9d3' };

function defPlants() {
  const cs = (name) => name; // readability
  return [
    { id: 'dcmp', on: true, name: 'Dry plant ROM', site: 'Noamundi', src: 'OPR', tgtKey: 'DCMP', al: 2.20, si: 2.32, p: 0.083, osLabel: 'BD oversize', osTgt: '', tonKind: 'ROM',
      rules: { q: ['quality balance.*(dcmp|ndcmp|dcm|dry).*actual', 'quality balance.*(dcmp|ndcmp|dcm|dry)', 'ndc\\s*-?\\s*20', 'dry\\s*fines'], t: [], os: ['ndc\\s*-?\\s*20', '(bd|dry)\\s*fines', '(dcmp|ndcmp|dcm|dry)'] }, map: {} },
    { id: 'wet', on: true, name: 'Wet plant ROM', site: 'Noamundi', src: 'OPR', tgtKey: 'WET', al: 4.86, si: 3.32, p: 0.118, osLabel: 'Wet fines oversize', osTgt: '', tonKind: 'ROM',
      rules: { q: ['quality balance.*(lrp|wet).*rom.*actual', 'quality balance.*(lrp|wet).*rom', '(lrp|wet).*rom'], t: [], os: ['wet\\s*fines', '\\bw\\s*-?\\s*6\\b', 'classifier\\s*fines'] }, map: {} },
    { id: 'iopp', on: true, name: 'IOPP ROM', site: 'Noamundi', src: 'OPR', tgtKey: 'IOPP', al: 5.20, si: 3.36, p: 0.096, osLabel: 'IOPP fines oversize', osTgt: '', tonKind: 'ROM',
      rules: { q: ['quality balance.*iopp.*rom.*actual', 'quality balance.*iopp.*rom', 'iopp.*rom'], t: [], os: ['iopp\\s*fines', 'iopp'] }, map: {} },
    { id: 'mnim', on: true, name: 'Metso LT ROM', site: 'Noamundi', src: 'CS', tgtKey: 'LT', al: 2.60, si: 2.61, p: 0.082, osLabel: 'Combined fines oversize', osTgt: '', tonKind: 'ROM',
      rules: { q: ['quality balance.*metso.*(nim|noa|\\blt\\b).*combined\\s*rom', 'quality balance.*metso.*(nim|noa|\\blt\\b).*combined\\s*fines', 'metso.*(nim|noa|\\blt\\b).*combined\\s*(rom|fines)'], t: [], os: ['quality balance.*metso.*(nim|noa|\\blt\\b).*combined\\s*fines', 'metso.*(nim|noa|\\blt\\b).*combined\\s*fines', 'metso.*(nim|noa|\\blt\\b)'] }, map: {} },
    { id: 'iss', on: true, name: 'ISS ROM', site: 'Noamundi', src: 'CS', tgtKey: 'NOA CSP', al: 3.78, si: 3.47, p: 0.093, osLabel: 'ISS fines oversize', osTgt: '', tonKind: 'Dispatch',
      rules: { q: ['quality balance.*iss.*combined\\s*rom', 'quality balance.*iss.*combined\\s*fines', 'iss.*combined\\s*(rom|fines)'], t: ['iss.*dispatch'], os: ['quality balance.*iss.*combined\\s*fines', 'iss.*combined\\s*fines', 'iss'] }, map: {} },
    { id: 'sandvik', on: true, name: 'Sandvik combined ROM', site: 'Katamati', src: 'CS', tgtKey: 'KATA CSP', al: 2.72, si: 3.40, p: 0.096, osLabel: 'Combined fines oversize', osTgt: '', tonKind: 'Dispatch',
      rules: { q: ['quality balance.*sandvik.*combined\\s*rom', 'quality balance.*sandvik.*combined\\s*fines', 'sandvik.*combined\\s*(rom|fines)'], t: ['sandvik.*dispatch'], os: ['quality balance.*sandvik.*combined\\s*fines', 'sandvik.*combined\\s*fines', 'sandvik'] }, map: {} },
    { id: 'mktm', on: true, name: 'Metso KTM ROM', site: 'Katamati', src: 'CS', tgtKey: 'KATA CSP', al: 2.72, si: 3.40, p: 0.096, osLabel: 'Combined fines oversize', osTgt: '', tonKind: 'ROM',
      rules: { q: ['quality balance.*metso.*(ktm|kata).*combined\\s*rom', 'quality balance.*metso.*(ktm|kata).*combined\\s*fines', 'metso.*(ktm|kata).*combined\\s*(rom|fines)'], t: [], os: ['quality balance.*metso.*(ktm|kata).*combined\\s*fines', 'metso.*(ktm|kata).*combined\\s*fines', 'metso.*(ktm|kata)'] }, map: {} }
  ];
}
function defSettings() {
  return {
    v: VER,
    plants: defPlants(),
    bands: { lg: 102, a: 105 },             // ≤100% green · ≤lg light green · ≤a amber · above red
    osQ: { Q1: 5.5, Q2: 6.8, Q3: 6.5, Q4: 6.0 },
    osCum: 'weighted',                       // 'weighted' by tonnage or 'simple' average of days
    cols: 4,
    tonDec: 1,                               // decimals for K display
    // monthly tonnage targets (t) by yyyy-mm; carried forward to later months until changed
    ton: { '2026-12': { dcmp: 537000, wet: 604500, iopp: 449500, mnim: 150000, iss: 294500, sandvik: 460000, mktm: '' } }
  };
}

/* ================= storage ================= */
function lsGet(k, d) { try { const v = localStorage.getItem(KEY + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
function lsSet(k, v) { try { localStorage.setItem(KEY + k, JSON.stringify(v)); return true; } catch (e) { toast('Could not save in this browser (' + e.name + ')'); return false; } }
let S = loadSettings();
function loadSettings() {
  const s = lsGet('settings', null), d = defSettings();
  if (!s || typeof s !== 'object') return d;
  const o = Object.assign({}, d, s);
  o.bands = Object.assign({}, d.bands, s.bands || {});
  o.osQ = Object.assign({}, d.osQ, s.osQ || {});
  if (!Array.isArray(o.plants) || !o.plants.length) o.plants = d.plants;
  o.plants.forEach(p => { p.rules = p.rules || { q: [], t: [], os: [] }; ['q', 't', 'os'].forEach(r => { if (!Array.isArray(p.rules[r])) p.rules[r] = []; }); p.map = p.map || {}; });
  o.ton = o.ton || {};
  return o;
}
function saveSettings() { lsSet('settings', S); }
const DATA = { OPR: lsGet('data.OPR', null), CS: lsGet('data.CS', null) };
const UI = Object.assign({ view: 'both', date: null, tab: 'plants' }, lsGet('ui', {}));
function saveUI() { lsSet('ui', { view: UI.view, date: UI.date, tab: UI.tab }); }

/* ================= helpers ================= */
const $ = s => document.querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const T = v => v == null ? '' : String(v).replace(/\s+/g, ' ').trim();
function num(v) {
  if (v == null || v === '') return null;
  if (typeof v === 'number') return isFinite(v) ? v : null;
  const s = String(v).trim().replace(/,/g, '');
  if (!/^-?\d*\.?\d+(e-?\d+)?$/i.test(s)) return null;
  const n = parseFloat(s); return isFinite(n) ? n : null;
}
const pad = n => (n < 10 ? '0' : '') + n;
const daysIn = (y, m) => new Date(y, m, 0).getDate();
function colL(i) { let s = ''; i++; while (i > 0) { const r = (i - 1) % 26; s = String.fromCharCode(65 + r) + s; i = Math.floor((i - 1) / 26); } return s; }
function toast(m, ms) { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), ms || 2600); }
function busy(on, m) { $('#busy').classList.toggle('on', !!on); if (m) $('#busyMsg').textContent = m; }
function fmtK(t) { if (t == null) return '–'; const k = t / 1000; const d = S.tonDec; return (Math.abs(k) >= 100 ? k.toFixed(0) : k.toFixed(d)).replace(/\.0+$/, '') + 'K'; }
function fmtQ(v, k) { if (v == null) return '–'; return k === 'p' ? v.toFixed(3) : v.toFixed(2); }
function serialToYMD(n) { const d = new Date(Math.round((n - 25569) * 86400000)); return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate() }; }
function ymFromText(s) {
  s = String(s || '');
  const m = /(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*[\s\-_.'’]*(\d{4}|\d{2})(?!\d)/i.exec(s);
  if (!m) return null;
  let y = +m[2]; if (y < 100) y += 2000;
  return { y, m: MONTHS.indexOf(m[1].toLowerCase()) + 1 };
}
function monthOnly(s) { const m = /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b/i.exec(String(s || '')); return m ? MONTHS.indexOf(m[1].toLowerCase()) + 1 : null; }
const ymKey = (y, m) => y + '-' + pad(m);

/* ================= workbook parser ================= */
const isFe = s => /^fe\s*(%|\(%\))?$/i.test(s) || /^fe\s*\(t\)$/i.test(s);
const isSi = s => /^(sio\s*2|sio₂|silica)\b/i.test(s);
const isAl = s => /^(al\s*2\s*o\s*3|al₂o₃|alumina)\b/i.test(s);
const isP = s => /^(p|phos|phosphorus)\s*(%|\(%\))?$/i.test(s);
const HDRWORD = /^(date|day|shift|mt|wmt|dmt|qty|quantity|tonn?age|tonnes?|tons?|fe|sio2|al2o3|p|phos|loi|mn|moisture|sample.*|sl\.?\s*no\.?|%|\(%\)|tph|remarks?)$/i;

function mergeLookup(ws) {
  const map = new Map(), M = ws['!merges'] || [];
  for (const m of M) {
    if (m.s.r > 40) continue;
    const a = ws[XLSX.utils.encode_cell(m.s)]; const v = a ? (a.w != null ? a.w : a.v) : null;
    for (let r = m.s.r; r <= Math.min(m.e.r, 45); r++) for (let c = m.s.c; c <= m.e.c; c++) map.set(r + ',' + c, v);
  }
  return map;
}

function dayInfo(v) {
  if (v == null || v === '') return null;
  if (typeof v === 'number') {
    if (Number.isInteger(v) && v >= 1 && v <= 31) return { d: v };
    if (v > 30000 && v < 80000) { const o = serialToYMD(v); return { d: o.d, y: o.y, m: o.m }; }
    return null;
  }
  const s = T(v);
  let m = /^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})$/.exec(s);
  if (m) { let y = +m[3]; if (y < 100) y += 2000; return { d: +m[1], m: +m[2], y }; }
  m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s); if (m) return { d: +m[3], m: +m[2], y: +m[1] };
  m = /^(\d{1,2})(?:st|nd|rd|th)?[\s\-]?([a-z]{3})[a-z]*[\s\-']*(\d{2,4})?$/i.exec(s);
  if (m && MONTHS.includes(m[2].toLowerCase())) { const o = { d: +m[1], m: MONTHS.indexOf(m[2].toLowerCase()) + 1 }; if (m[3]) { o.y = +m[3]; if (o.y < 100) o.y += 2000; } return o; }
  return null;
}

function parseSheet(ws, sn) {
  const aoa = XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: null, blankrows: true });
  if (aoa.length < 3) return [];
  const ML = mergeLookup(ws);
  const cell = (r, c) => { if (r < 0) return ''; const k = r + ',' + c; if (ML.has(k)) return T(ML.get(k)); const row = aoa[r]; return row ? T(row[c]) : ''; };
  let out = headerBlocks(aoa, cell);
  if (!out.length) out = titledBlocks(aoa, cell);
  return out;
}

// Blocks that have a header row with Fe · SiO2 · Al2O3 · P (OPR stream sheets, C&S sheets)
function headerBlocks(aoa, cell) {
  let h = -1;
  for (let r = 0; r < Math.min(30, aoa.length); r++) if ((aoa[r] || []).some((c, i) => isFe(cell(r, i)))) { h = r; break; }
  if (h < 0) return [];
  const width = Math.max(...aoa.slice(0, Math.min(aoa.length, h + 40)).map(r => (r || []).length));
  const fe = [];
  for (let i = 0; i < width; i++) {
    if (!isFe(cell(h, i))) continue;
    let si = -1, al = -1, p = -1;
    for (let k = i + 1; k <= i + 7 && k < width; k++) {
      const s = cell(h, k); if (isFe(s)) break;
      if (si < 0 && isSi(s)) si = k; else if (al < 0 && isAl(s)) al = k; else if (p < 0 && isP(s)) p = k;
    }
    if (al >= 0) fe.push({ c: i, si, al, p, end: Math.max(i, si, al, p) });
  }
  if (!fe.length) return [];
  // global date column (first block's)
  let gDate = -1;
  for (let k = 0; k < fe[0].c; k++) if (/^(date|day)\b/i.test(cell(h, k)) || /^(date|day)\b/i.test(cell(h - 1, k))) { gDate = k; break; }
  if (gDate < 0) gDate = 0;
  const blocks = [];
  fe.forEach((b, bi) => {
    const lo = bi ? fe[bi - 1].end + 1 : 0, hi = bi < fe.length - 1 ? fe[bi + 1].c - 1 : width - 1;
    const hdr = k => cell(h, k) + ' ' + cell(h - 1, k);
    let tc = -1, dc = -1, sc = -1, oc = -1;
    for (let k = b.c - 1; k >= lo; k--) { if (tc < 0 && /(^|\s)(mt|wmt|dmt|qty|quantity|tonn?age|tonnes?|tons?|production|dispatch(ed)?)(\s|$|\.|\()|\(t\)|\(mt\)/i.test(hdr(k))) tc = k; }
    for (let k = lo; k < b.c; k++) { const s = hdr(k); if (dc < 0 && /^(date|day)\b/i.test(cell(h, k) || cell(h - 1, k))) dc = k; if (sc < 0 && /^shift/i.test(cell(h, k) || cell(h - 1, k))) sc = k; }
    // +10mm = sum of the retained size fractions coarser than 10 mm (+20, +15, +12.5, +10 …)
    const osCols = [];
    const sizeOf = k => {              // lower size bound (mm) of a size-fraction header, or null
      for (const s of [cell(h, k), cell(h - 1, k), cell(h - 2, k)]) {
        if (!s || /#|mesh|µ|micron|\bum\b/i.test(s)) continue;
        if (/over\s*-?\s*size|\bo\/s\b/i.test(s)) return { lb: 10, cum: true };
        const all = [...s.matchAll(/\+\s*(\d+(?:\.\d+)?)/g)];   // "+20", "-20+15", "-12.5 +10 mm" → last "+N" is the lower bound
        if (all.length) return { lb: +all[all.length - 1][1], cum: /cum|total/i.test(s) };
      }
      return null;
    };
    const scan = (from, to, stp) => {
      const got = [];
      for (let k = from; stp > 0 ? k <= to : k >= to; k += stp) {
        if ([b.c, b.si, b.al, b.p, tc].includes(k)) continue;
        const z = sizeOf(k); if (z) got.push({ k, ...z });
        else if (got.length && cell(h, k) && !/^\s*-/.test(cell(h, k))) break; // left the size block
      }
      return got;
    };
    let fr = scan(b.end + 1, hi, 1);
    if (!fr.length) fr = scan(b.c - 1, Math.max(lo, tc + 1), -1);
    const cum = fr.find(x => x.cum && x.lb === 10);
    if (cum) osCols.push(cum.k);
    else fr.filter(x => x.lb >= 10).forEach(x => osCols.push(x.k));
    oc = osCols.length ? osCols[0] : -1;
    if (dc < 0) dc = gDate;
    // title from the rows above the header (merged cells resolved)
    const parts = [];
    for (let r = Math.max(0, h - 5); r < h; r++) {
      let s = cell(r, b.c);
      if (!s) { const bound = r >= h - 2 ? lo : 0; for (let k = b.c - 1; k >= bound && !s; k--) s = cell(r, k); }
      if (!s && dc >= 0) s = cell(r, dc);
      if (s && /\b(report|balance|analysis)\b/i.test(s) && s.length > 20 && !/\b(rom|predicted|actual)\b/i.test(s)) s = ''; // keep group headings such as "LRP ROM Predicted vs. Mass Balance"
      if (s && !HDRWORD.test(s) && !/^-?[\d.]+$/.test(s) && s.length <= 70 && !parts.some(x => x.toLowerCase() === s.toLowerCase())) parts.push(s);
    }
    blocks.push({ col: b.c, title: parts.join(' › ') || ('Block at ' + colL(b.c)), cols: { t: tc, Fe: b.c, Si: b.si, Al: b.al, P: b.p, os: oc, osCols, date: dc, shift: sc }, h });
  });
  blocks.forEach(b => readRows(aoa, b, cell));
  return blocks;
}

// Fallback: "LRP ROM" title, next row "Predicted | Actual", data below, MT Fe SiO2 Al2O3 P in fixed order (OPR Quality Balance style)
function titledBlocks(aoa, cell) {
  const out = [], seen = new Set();
  for (let r = 0; r < Math.min(14, aoa.length); r++) {
    const row = aoa[r] || [];
    for (let c = 0; c < row.length; c++) {
      const s = cell(r, c); if (!s || s.length > 40 || !/\b(rom|fines|feed)\b/i.test(s)) continue;
      for (let k = c; k < c + 16; k++) {
        const lab = cell(r + 1, k);
        if (!/^(actual|predicted|pred\.?|suggested)$/i.test(lab) || seen.has(k)) continue;
        if (cell(r + 1, k - 1) === lab) continue; // merged label: use its first column only
        seen.add(k);
        const b = { col: k, title: (cell(r, k) || s) + ' › ' + lab, cols: { t: k, Fe: k + 1, Si: k + 2, Al: k + 3, P: k + 4, os: -1, osCols: [], date: 0, shift: -1 }, h: r + 1 };
        readRows(aoa, b, cell);
        const fes = Object.values(b.days).map(x => x.Fe).filter(x => x != null);
        if (fes.length && fes.filter(x => x > 30 && x < 72).length >= fes.length * 0.7) out.push(b);
      }
    }
  }
  return out;
}

function readRows(aoa, b, cell) {
  const C = b.cols, days = {};
  let cur = null, ym = null, nDays = 0;
  const get = (row, k) => k >= 0 ? num(row[k]) : null;
  const vals = row => {
    const o = { t: get(row, C.t), Fe: get(row, C.Fe), Si: get(row, C.Si), Al: get(row, C.Al), P: get(row, C.P), os: null };
    if (C.osCols && C.osCols.length) { const xs = C.osCols.map(k => get(row, k)).filter(x => x != null); if (xs.length) o.os = xs.reduce((a, x) => a + x, 0); }
    if (!(o.Al > 0 && o.Al < 40)) { o.Al = null; o.Si = null; o.P = null; o.Fe = null; }
    if (o.Si != null && !(o.Si > 0 && o.Si < 60)) o.Si = null;
    if (o.P != null && !(o.P > 0 && o.P < 2)) o.P = null;
    if (o.os != null && !(o.os >= 0 && o.os <= 100)) o.os = null;
    if (o.t != null && o.t < 0) o.t = null;
    return o;
  };
  for (let r = b.h + 1; r < aoa.length; r++) {
    const row = aoa[r] || [];
    const dv = row[C.date];
    if (/^date$/i.test(T(dv)) || isFe(T(row[C.Fe]))) break;   // next table
    const di = dayInfo(dv);
    let lab = ''; for (let k = Math.max(0, Math.min(C.date, C.shift < 0 ? C.date : C.shift)); k < C.Fe; k++) lab += ' ' + T(row[k]);
    const sh = C.shift >= 0 ? T(row[C.shift]).toUpperCase() : '';
    if (di) {
      if (cur && di.d < cur.d && nDays > 3) break;          // wrapped into another month
      if (!cur || di.d !== cur.d) { cur = di; nDays++; }
      if (di.y && !ym) ym = { y: di.y, m: di.m };
    }
    const isSum = /\b(tot|total|avg|average|cum|mtd|month)/i.test(lab);
    if (/^[ABC]$/.test(sh)) {
      if (!cur) continue;
      const o = days[cur.d] = days[cur.d] || {}; (o.sh = o.sh || []).push(vals(row)); continue;
    }
    if (isSum && !di) {
      if (C.shift >= 0 && cur && days[cur.d] && days[cur.d].sh && !days[cur.d].sum) { days[cur.d].sum = vals(row); continue; }
      b.monthRow = vals(row); break;
    }
    if (di) { const o = days[di.d] = days[di.d] || {}; if (!o.row) o.row = vals(row); }
  }
  // finalise per day
  const fin = {};
  for (const d in days) {
    const o = days[d]; let v = Object.assign({}, o.sum || o.row || {});
    if (o.sh && o.sh.length) {
      const st = o.sh.reduce((a, x) => a + (x.t > 0 ? x.t : 0), 0);
      if (!(v.t > 0) && st > 0) v.t = st;
      for (const k of ['Fe', 'Si', 'Al', 'P', 'os']) if (v[k] == null) {
        const xs = o.sh.filter(x => x[k] != null); if (!xs.length) continue;
        const W = xs.reduce((a, x) => a + (x.t > 0 ? x.t : 0), 0);
        v[k] = W > 0 ? xs.reduce((a, x) => a + (x.t > 0 ? x.t : 0) * x[k], 0) / W : xs.reduce((a, x) => a + x[k], 0) / xs.length;
      }
    }
    if (v.t === 0 && v.Al == null) v.os = null;
    if (v.t == null && v.Al == null && v.os == null) continue;
    fin[d] = v;
  }
  b.days = fin; b.ymData = ym;
}

function parseWorkbook(wb, kind, fileName) {
  const blocks = [];
  const fileYM = ymFromText(fileName);
  for (const sn of wb.SheetNames) {
    const ws = wb.Sheets[sn]; if (!ws || !ws['!ref']) continue;
    let bs = [];
    try { bs = parseSheet(ws, sn); } catch (e) { console.warn('sheet', sn, e); continue; }
    for (const b of bs) {
      let ym = b.ymData;
      if (!ym) { const sm = monthOnly(sn); if (sm) { let y = fileYM ? fileYM.y : new Date().getFullYear(); if (fileYM) { const fyStart = fileYM.m >= 4 ? fileYM.y : fileYM.y - 1; y = sm >= 4 ? fyStart : fyStart + 1; } ym = { y, m: sm }; } }
      if (!ym && fileYM) ym = fileYM;
      const nm = sn.trim();
      const base = nm.replace(/[\s_\-]*\(?\s*\b(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?[\s'’\-]*(\d{2,4})?\s*\)?/ig, '').trim() || nm;
      const nDays = Object.keys(b.days).length;
      if (!nDays) continue;
      blocks.push({
        key: kind + '|' + base.toLowerCase() + '|' + b.title.toLowerCase() + '|' + colL(b.col),
        kind, sheet: nm, title: b.title, colL: colL(b.col),
        label: KINDS[kind] + ' › ' + nm + ' › ' + b.title + ' [' + colL(b.col) + ']',
        ym: ym ? ymKey(ym.y, ym.m) : null,
        has: { q: b.cols.Al >= 0, t: b.cols.t >= 0, os: b.cols.osCols.length > 0 },
        colsTxt: Object.entries(b.cols).filter(([k, v]) => typeof v === 'number' && v >= 0 && !['date', 'shift', 'os'].includes(k)).map(([k, v]) => k + ':' + colL(v)).join(' ') + (b.cols.osCols.length ? ' +10mm:' + b.cols.osCols.map(colL).join('+') : ''),
        days: b.days, nDays
      });
    }
  }
  return blocks;
}

function classify(wb, name) {
  const sn = wb.SheetNames.join('|').toLowerCase();
  if (/plant\s*production|hydro\s*-?\s*cyclone|classifier|clo\s*w/.test(sn)) return 'OPR';
  if (/\biss\b|sandvik|metso/.test(sn)) return 'CS';
  if (/c\s*&?\s*s|csp/i.test(name)) return 'CS';
  if (/opr|ore\s*processing/i.test(name)) return 'OPR';
  return null;
}

async function loadFile(file, kindHint) {
  busy(true, 'Reading ' + file.name + ' …');
  await new Promise(r => setTimeout(r, 30));
  try {
    const buf = await file.arrayBuffer();
    const wb = XLSX.read(buf, { type: 'array', cellDates: false, cellNF: false, cellStyles: false });
    let kind = kindHint || classify(wb, file.name);
    if (!kind) kind = confirm(file.name + '\n\nIs this the OPR? (OK = OPR, Cancel = C&S plant report)') ? 'OPR' : 'CS';
    const blocks = parseWorkbook(wb, kind, file.name);
    if (!blocks.length) { toast('No quality tables (Fe · SiO₂ · Al₂O₃ · P) found in ' + file.name, 4500); return; }
    DATA[kind] = { file: file.name, at: new Date().toISOString(), blocks };
    lsSet('data.' + kind, DATA[kind]);
    UI.date = null;
    toast(KINDS[kind] + ': ' + blocks.length + ' tables read from ' + file.name);
    renderAll();
  } catch (e) { console.error(e); alert('Could not read ' + file.name + ':\n' + e.message); }
  finally { busy(false); }
}

/* ================= resolving plant data ================= */
function blocksOf(kind) { return DATA[kind] ? DATA[kind].blocks : []; }
function compileRules(arr) { return (arr || []).map(s => { try { return new RegExp(s, 'i'); } catch (e) { return null; } }).filter(Boolean); }
function pickYm(list, ym) { return list.find(b => b.ym === ym) || null; }
function resolve(p, role, ym) {
  const cap = role === 'q' ? 'q' : role === 't' ? 't' : 'os';
  const all = blocksOf(p.src).filter(b => b.has[cap]);
  const sel = p.map && p.map[role];
  if (sel && sel !== 'auto') {
    if (sel === 'none') return null;
    const same = all.filter(b => b.key === sel);
    return pickYm(same, ym) || (same.length === 1 && !same[0].ym ? same[0] : null);
  }
  let rules = p.rules[role] || [];
  if (role === 't') rules = rules.concat(p.rules.q || []);
  for (const re of compileRules(rules)) {
    const hit = all.filter(b => re.test(b.label));
    const b = pickYm(hit, ym) || hit.find(x => !x.ym);
    if (b) return b;
  }
  return null;
}
function osTarget(p, m) {
  if (p.osTgt !== '' && p.osTgt != null && !isNaN(+p.osTgt)) return +p.osTgt;
  const q = m >= 4 && m <= 6 ? 'Q1' : m >= 7 && m <= 9 ? 'Q2' : m >= 10 ? 'Q3' : 'Q4';
  const v = +S.osQ[q]; return isFinite(v) && v > 0 ? v : null;
}
function tonTarget(p, y, m) {
  const k = ymKey(y, m);
  const months = Object.keys(S.ton).filter(x => x <= k).sort();
  for (let i = months.length - 1; i >= 0; i--) { const v = S.ton[months[i]][p.id]; if (v !== '' && v != null && +v > 0) return { t: +v, from: months[i] }; }
  return null;
}
function wavg(rows, k, wk) {
  let s = 0, w = 0, n = 0, ss = 0;
  for (const r of rows) { if (r[k] == null) continue; n++; ss += r[k]; const ww = wk && r[wk] > 0 ? r[wk] : 0; s += ww * r[k]; w += ww; }
  if (!n) return null;
  return w > 0 ? s / w : ss / n;
}
function plantValues(p, y, m, d) {
  const ym = ymKey(y, m);
  const qb = resolve(p, 'q', ym), tb = resolve(p, 't', ym), ob = resolve(p, 'os', ym);
  const res = { qb, tb, ob, on: {}, cum: {} };
  const rng = (b) => { const a = []; if (b) for (let i = 1; i <= d; i++) if (b.days[i]) a.push(b.days[i]); return a; };
  if (qb) {
    const x = qb.days[d] || {};
    res.on.al = x.Al; res.on.si = x.Si; res.on.p = x.P;
    const rows = rng(qb).filter(r => r.Al != null);
    const wk = qb.has.t ? 't' : null;
    res.cum.al = wavg(rows, 'Al', wk); res.cum.si = wavg(rows, 'Si', wk); res.cum.p = wavg(rows, 'P', wk);
  }
  if (tb) {
    const x = tb.days[d]; res.on.t = x && x.t != null ? x.t : null;
    const rows = rng(tb).filter(r => r.t != null); res.cum.t = rows.length ? rows.reduce((a, r) => a + r.t, 0) : null;
  }
  if (ob) {
    const x = ob.days[d]; res.on.os = x ? x.os : null;
    const rows = rng(ob).filter(r => r.os != null);
    res.cum.os = wavg(rows, 'os', S.osCum === 'weighted' && ob.has.t ? 't' : null);
  }
  const tt = tonTarget(p, y, m), dim = daysIn(y, m);
  res.tgt = { al: +p.al || null, si: +p.si || null, p: +p.p || null, os: osTarget(p, m), tOn: tt ? tt.t / dim : null, tCum: tt ? tt.t / dim * d : null, tFrom: tt && tt.from };
  return res;
}
function status(v, t) {
  if (v == null || !t) return 'NA';
  const r = v / t * 100;
  if (r <= 100) return 'G'; if (r <= +S.bands.lg) return 'LG'; if (r <= +S.bands.a) return 'A'; return 'R';
}
function availableDates() {
  const set = new Set();
  for (const p of S.plants.filter(x => x.on)) {
    for (const role of ['q', 't', 'os']) {
      const cap = role;
      const cand = blocksOf(p.src).filter(b => b.has[cap]);
      // collect from whichever block would be resolved in each month present
      const yms = [...new Set(cand.map(b => b.ym).filter(Boolean))];
      for (const ym of yms) {
        const b = resolve(p, role, ym); if (!b) continue;
        for (const d in b.days) { const x = b.days[d]; if ((x.t > 0) || x.Al != null || (role === 'os' && x.os != null)) set.add(ym + '-' + pad(+d)); }
      }
    }
  }
  return [...set].filter(s => { const [y, m, d] = s.split('-').map(Number); return d <= daysIn(y, m); }).sort();
}

/* ================= rendering ================= */
function gauge(v, t, o) {
  o = o || {};
  const top = o.big ? 20 : 14;  // room above the arc for the target label, inside the SVG so image export keeps it
  const w = o.w || 170, sw = o.sw || 22, r = (w - sw) / 2 - (o.pad || 14), cx = w / 2, cy = r + sw / 2 + (o.pad || 14) + 4 + top, hgt = cy + (o.big ? 6 : 4);
  const st = status(v, t), col = STATUS_HEX[st];
  let max = t ? t * 2 : (v ? v * 1.6 : 1); if (v != null && v > max * 0.97) max = v * 1.08;
  const frac = v == null ? 0 : Math.max(0, Math.min(1, v / max));
  const pt = (f, rr) => { const a = Math.PI * (1 - f); return [cx + rr * Math.cos(a), cy - rr * Math.sin(a)]; };
  const arc = (f0, f1, rr) => { const [x0, y0] = pt(f0, rr), [x1, y1] = pt(f1, rr); return `M${x0.toFixed(1)} ${y0.toFixed(1)} A${rr} ${rr} 0 0 1 ${x1.toFixed(1)} ${y1.toFixed(1)}`; };
  let s = `<svg width="${w}" height="${hgt}" viewBox="0 0 ${w} ${hgt}">`;
  s += `<path d="${arc(0, 1, r)}" stroke="#ececec" stroke-width="${sw}" fill="none"/>`;
  if (frac > 0.002) s += `<path d="${arc(0, frac, r)}" stroke="${col}" stroke-width="${sw}" fill="none"/>`;
  if (t) {
    const tf = Math.min(1, t / max), [ax, ay] = pt(tf, r - sw / 2 - 1), [bx, by] = pt(tf, r + sw / 2 + 1);
    s += `<line x1="${ax.toFixed(1)}" y1="${ay.toFixed(1)}" x2="${bx.toFixed(1)}" y2="${by.toFixed(1)}" stroke="#1d2a8a" stroke-width="2.2"/>`;
    const [lx, ly] = pt(tf, r + sw / 2 + (o.big ? 12 : 10));
    s += `<text x="${lx.toFixed(1)}" y="${Math.max(o.big ? 15 : 12, ly - 1).toFixed(1)}" text-anchor="${tf < 0.4 ? 'end' : tf > 0.6 ? 'start' : 'middle'}" font-size="${o.big ? 15 : 13}" font-weight="${o.big ? 700 : 500}" fill="${o.big ? '#d6338a' : '#444'}">${fmtQ(t, o.k)}</text>`;
  }
  s += `<text x="${cx}" y="${cy - 1}" text-anchor="middle" font-size="${o.big ? 20 : 14.5}" font-weight="800" fill="${o.big ? '#2b3f9e' : '#3a3f4a'}">${v == null ? '–' : fmtQ(v, o.k)}</text>`;
  return s + '</svg>';
}

function tileHTML(p, R, mode, idx, cols) {
  const V = mode === 'on' ? R.on : R.cum;
  const osSt = status(V.os, R.tgt.os);
  const tTar = mode === 'on' ? R.tgt.tOn : R.tgt.tCum;
  const disp = p.tonKind === 'Dispatch';
  const tl = mode === 'on' ? (disp ? 'Total Dispatch' : 'Total ROM') : (disp ? 'Cumulative Dispatch tonnage' : 'Cumulative tonnage');
  const tgtL = disp ? 'Dispatch Target' : 'Target';
  let tv = '–', tcol = '#777', mark = '', tline = '';
  if (V.t != null) {
    tv = fmtK(V.t);
    if (tTar) { const ok = V.t >= tTar; tcol = ok ? '#1f9d47' : '#d6404a'; mark = ok ? '✓' : '!'; const pc = (V.t / tTar - 1) * 100; tline = `${tgtL}: ${fmtK(tTar)} <b>(${pc >= 0 ? '+' : ''}${pc.toFixed(2)}%)</b>`; }
    else { tcol = '#222'; tline = '<span style="color:#999">No target set</span>'; }
  } else tline = '<span style="color:#999">No tonnage for this date</span>';
  const lastc = (idx % cols) === cols - 1 ? ' lastc' : '';
  const noq = !R.qb ? '<div class="nodata">Quality table not found — check ⚙ Settings › Data map</div>' : (V.al == null ? '<div class="nodata">No analysis for this ' + (mode === 'on' ? 'date' : 'period') + '</div>' : '');
  return `<div class="tile${lastc}" data-id="${esc(p.id)}">
    <div class="hd"><div class="nm">${esc(p.name)}<small>Alumina</small></div><span class="site${/kat/i.test(p.site) ? ' k' : ''}">${esc(p.site)}</span></div>
    <div class="toprow">
      <div class="os" style="--c:${STATUS_HEX[osSt]}"><div class="oh" title="${esc(p.osLabel)}">${esc(p.osLabel)}</div><div class="ob"><span>(+10mm%)</span><b>${V.os == null ? '–' : V.os.toFixed(2)}</b></div></div>
      <div class="gwrap">${gauge(V.al, R.tgt.al, { w: 190, sw: 26, big: true, k: 'al' })}</div>
    </div>
    ${noq}
    <div class="lbls"><div class="lbl">Silica</div><div class="lbl">Phos</div></div>
    <div class="lbls"><div class="gwrap">${gauge(V.si, R.tgt.si, { w: 128, sw: 17, pad: 16, k: 'si' })}</div><div class="gwrap">${gauge(V.p, R.tgt.p, { w: 128, sw: 17, pad: 16, k: 'p' })}</div></div>
    <div class="ton"><div class="tl">${tl}</div><div class="tv" style="color:${tcol}">${tv}<i>${mark}</i></div><div class="tt">${tline}</div></div>
  </div>`;
}

function boardHTML(mode, y, m, d, list) {
  const cols = Math.max(1, Math.min(6, +S.cols || 4));
  const title = mode === 'on' ? 'Ondate figure' : 'Monthly cumulative (Till)';
  const dstr = pad(d) + ' ' + MONTHS_L[m - 1] + ' ' + y;
  // departmental (OPR) plants on top, C&S plants in their own row(s) at the bottom
  const groups = S.csBottom === false ? [list] : [list.filter(x => x.p.src !== 'CS'), list.filter(x => x.p.src === 'CS')].filter(g => g.length);
  const tiles = groups.map((g, gi) => {
    const n = Math.min(cols, g.length);
    const lab = groups.length > 1 ? `<div class="grp">${gi === 0 ? 'Departmental plants' : 'C&amp;S plants'}</div>` : '';
    return lab + `<div class="grid" style="--cols:${n}">` + g.map((x, i) => tileHTML(x.p, x.R, mode, i, n)).join('') + '</div>';
  }).join('');
  const files = ['OPR', 'CS'].filter(k => DATA[k]).map(k => KINDS[k] + ': ' + esc(DATA[k].file)).join(' · ');
  const leg = `<span class="leg"><span><i style="background:${STATUS_HEX.G}"></i>≤ target</span><span><i style="background:${STATUS_HEX.LG}"></i>≤ ${S.bands.lg}%</span><span><i style="background:${STATUS_HEX.A}"></i>≤ ${S.bands.a}%</span><span><i style="background:${STATUS_HEX.R}"></i>&gt; ${S.bands.a}% of target</span></span>`;
  const note = mode === 'cum' ? `Day 1–${d}: quality tonnage-weighted · tonnage summed · oversize ${S.osCum === 'weighted' ? 'tonnage-weighted' : 'average of days'}` : 'Values for ' + dstr;
  return `<div class="board" data-mode="${mode}"><div class="bhead">${title}</div><div class="bdate">${dstr}</div>${tiles}<div class="bfoot">${leg}<span>${note}</span><span>${files}</span></div></div>`;
}

function tableHTML(y, m, d, list) {
  const c = (v, t, k) => { const st = status(v, t); return `<td class="c-${st}">${fmtQ(v, k)}</td>`; };
  const tc = (v, t) => v == null ? '<td>–</td>' : `<td class="${t ? (v >= t ? 'c-G' : 'c-R') : ''}">${Math.round(v).toLocaleString('en-IN')}</td>`;
  let h = `<tr><th class="l" rowspan="2">Plant</th><th class="l" rowspan="2">Site</th><th colspan="6">On-date ${pad(d)}-${pad(m)}-${y}</th><th colspan="6">Cumulative 1–${d}</th><th colspan="4">Targets</th></tr>
  <tr><th>Al₂O₃</th><th>SiO₂</th><th>P</th><th>+10mm</th><th>Tonnes</th><th>Target t</th><th>Al₂O₃</th><th>SiO₂</th><th>P</th><th>+10mm</th><th>Tonnes</th><th>Target t</th><th>Al₂O₃</th><th>SiO₂</th><th>P</th><th>+10mm</th></tr>`;
  for (const { p, R } of list) {
    const t = R.tgt;
    h += `<tr><td class="l"><b>${esc(p.name)}</b></td><td class="l">${esc(p.site)}</td>${c(R.on.al, t.al, 'al')}${c(R.on.si, t.si, 'si')}${c(R.on.p, t.p, 'p')}${c(R.on.os, t.os, 'os')}${tc(R.on.t, t.tOn)}<td>${t.tOn ? Math.round(t.tOn).toLocaleString('en-IN') : '–'}</td>${c(R.cum.al, t.al, 'al')}${c(R.cum.si, t.si, 'si')}${c(R.cum.p, t.p, 'p')}${c(R.cum.os, t.os, 'os')}${tc(R.cum.t, t.tCum)}<td>${t.tCum ? Math.round(t.tCum).toLocaleString('en-IN') : '–'}</td><td>${fmtQ(t.al)}</td><td>${fmtQ(t.si)}</td><td>${fmtQ(t.p, 'p')}</td><td>${fmtQ(t.os)}</td></tr>`;
  }
  return `<div class="fl" style="margin-bottom:8px"><button class="btn" id="copyTbl">⧉ Copy table for Excel</button><button class="btn" id="csvTbl">⬇ CSV</button></div><div class="tblwrap"><table class="tbl" id="valTbl">${h}</table></div>`;
}

function curDate() {
  const dates = availableDates();
  if (!dates.length) return null;
  let s = UI.date && /^\d{4}-\d{2}-\d{2}$/.test(UI.date) ? UI.date : dates[dates.length - 1];
  const [y, m, d] = s.split('-').map(Number);
  return { y, m, d, s, dates };
}

function renderSources() {
  for (const k of ['OPR', 'CS']) {
    const z = $('#z' + k), D = DATA[k];
    z.classList.toggle('ok', !!D);
    if (D) {
      const yms = [...new Set(D.blocks.map(b => b.ym).filter(Boolean))].sort().map(x => MONTHS_L[+x.slice(5) - 1].slice(0, 3) + ' ' + x.slice(0, 4));
      $('#s' + k).innerHTML = `${esc(D.file)} · ${D.blocks.length} tables · ${yms.join(', ') || 'month ?'} · loaded ${new Date(D.at).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}`;
      $('#s' + k).title = D.file;
    }
  }
}

function renderAll() {
  renderSources();
  document.querySelectorAll('#viewSeg button').forEach(b => b.classList.toggle('on', b.dataset.v === UI.view));
  const W = [];
  const main = $('#main');
  if (!DATA.OPR && !DATA.CS) {
    $('#warns').innerHTML = '';
    main.innerHTML = `<div class="empty"><h2>Upload the OPR and the C&amp;S plant report</h2><p>Drop both workbooks on the boxes above. The app reads every quality table it finds, builds the on-date and month-to-date ROM dashboard for each plant and colours it against your targets.</p><p>Everything stays on this computer. The last files you loaded are remembered.</p></div>`;
    $('#dInfo').textContent = ''; return;
  }
  const cd = curDate();
  if (!cd) { main.innerHTML = `<div class="empty"><h2>No dated values found</h2><p>Open ⚙ Settings › Data map to see which tables were read and pick the right ones for each plant.</p></div>`; return; }
  const { y, m, d, dates } = cd;
  $('#dPick').value = cd.s; $('#dPick').min = dates[0]; $('#dPick').max = dates[dates.length - 1];
  $('#dInfo').textContent = `Data available ${fmtD(dates[0])} – ${fmtD(dates[dates.length - 1])}`;
  const list = S.plants.filter(p => p.on).map(p => ({ p, R: plantValues(p, y, m, d) }));
  if (!DATA.OPR) W.push('OPR not loaded — Dry, Wet and IOPP tiles will be empty.');
  if (!DATA.CS) W.push('C&amp;S plant report not loaded — Metso, ISS and Sandvik tiles will be empty.');
  const miss = list.filter(x => DATA[x.p.src] && !x.R.qb).map(x => esc(x.p.name));
  if (miss.length) W.push('Quality table not matched for: <b>' + miss.join(', ') + '</b>. Pick it in <a href="#" data-open="map">⚙ Settings › Data map</a>.');
  const carry = list.filter(x => x.R.tgt.tFrom && x.R.tgt.tFrom !== ymKey(y, m)).map(x => esc(x.p.name));
  if (carry.length) W.push('Tonnage targets for ' + MONTHS_L[m - 1] + ' not set for ' + carry.join(', ') + ' — using an earlier month\'s. Update in <a href="#" data-open="ton">⚙ Settings › Tonnage targets</a>.');
  $('#warns').innerHTML = W.map(w => `<div class="warnbox">${w}</div>`).join('');
  let h = '';
  if (UI.view === 'table') h = tableHTML(y, m, d, list);
  else { h = '<div class="boards" id="boards">'; if (UI.view !== 'cum') h += boardHTML('on', y, m, d, list); if (UI.view !== 'on') h += boardHTML('cum', y, m, d, list); h += '</div>'; }
  main.innerHTML = h;
  if (UI.view === 'table') bindTable();
}
function fmtD(s) { const [y, m, d] = s.split('-'); return d + ' ' + MONTHS_L[+m - 1].slice(0, 3) + ' ' + y; }

function tableTSV() {
  const rows = [...document.querySelectorAll('#valTbl tr')].map(tr => [...tr.children].map(td => td.textContent.trim()));
  return rows.map(r => r.join('\t')).join('\n');
}
function bindTable() {
  $('#copyTbl').onclick = async () => { try { await navigator.clipboard.writeText(tableTSV()); toast('Copied — paste into Excel'); } catch (e) { toast('Copy blocked by the browser'); } };
  $('#csvTbl').onclick = () => download(new Blob([tableTSV().replace(/\t/g, ',')], { type: 'text/csv' }), 'ROM_dashboard_' + (curDate() || {}).s + '.csv');
}
function download(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500); }

async function snapshot() {
  const el = $('#boards');
  if (!el) { toast('Switch to On-date, Monthly or Both to export the image'); return null; }
  busy(true, 'Making image…');
  try {
    el.style.width = Math.max(1300, el.offsetWidth) + 'px';
    return await html2canvas(el, { scale: 2, backgroundColor: '#ffffff', logging: false });
  } finally { el.style.width = ''; busy(false); }
}

/* ================= settings ================= */
function openSettings(tab) { if (tab) UI.tab = tab; $('#mSet').classList.add('on'); renderSettings(); }
function closeSettings() { $('#mSet').classList.remove('on'); saveSettings(); saveUI(); renderAll(); }
function renderSettings() {
  document.querySelectorAll('#setTabs button').forEach(b => b.classList.toggle('on', b.dataset.t === UI.tab));
  const f = { plants: setPlants, ton: setTon, os: setOs, map: setMap, io: setIO }[UI.tab] || setPlants;
  $('#setBody').innerHTML = f();
  bindSettings();
}
function setPlants() {
  let h = `<h3>Plants shown on the dashboard</h3><p class="note">Order here is the order of tiles. <b>Target-table name</b> is the plant name used in your target workbook (DCMP, WET, IOPP, LT, NOA CSP, KATA CSP …) — used when you import targets. Quality colours: ≤ target green, ≤ ${S.bands.lg}% light green, ≤ ${S.bands.a}% amber, above that red.</p>
  <div style="overflow:auto"><table class="st"><tr><th>Show</th><th>Tile name</th><th>Site</th><th>Source</th><th>Target-table name</th><th>Al₂O₃</th><th>SiO₂</th><th>P</th><th>Oversize box label</th><th>+10mm target<br><span style="font-weight:400">blank = quarter</span></th><th>Tonnage is</th><th></th></tr>`;
  S.plants.forEach((p, i) => {
    h += `<tr data-i="${i}">
      <td><input type="checkbox" class="chk" data-f="on" ${p.on ? 'checked' : ''}></td>
      <td><input data-f="name" value="${esc(p.name)}" style="min-width:150px"></td>
      <td><select data-f="site"><option ${p.site === 'Noamundi' ? 'selected' : ''}>Noamundi</option><option ${p.site === 'Katamati' ? 'selected' : ''}>Katamati</option>${!/^(Noamundi|Katamati)$/.test(p.site) ? `<option selected>${esc(p.site)}</option>` : ''}</select></td>
      <td><select data-f="src"><option value="OPR" ${p.src === 'OPR' ? 'selected' : ''}>OPR</option><option value="CS" ${p.src === 'CS' ? 'selected' : ''}>C&amp;S</option></select></td>
      <td><input data-f="tgtKey" value="${esc(p.tgtKey || '')}" style="width:96px"></td>
      <td><input class="n" data-f="al" value="${p.al ?? ''}"></td><td><input class="n" data-f="si" value="${p.si ?? ''}"></td><td><input class="n" data-f="p" value="${p.p ?? ''}"></td>
      <td><input data-f="osLabel" value="${esc(p.osLabel || '')}" style="min-width:140px"></td>
      <td><input class="n" data-f="osTgt" value="${p.osTgt ?? ''}"></td>
      <td><select data-f="tonKind"><option ${p.tonKind !== 'Dispatch' ? 'selected' : ''}>ROM</option><option ${p.tonKind === 'Dispatch' ? 'selected' : ''}>Dispatch</option></select></td>
      <td style="white-space:nowrap"><button class="ibtn" data-act="up" title="Move up">↑</button> <button class="ibtn" data-act="dn" title="Move down">↓</button> <button class="ibtn del" data-act="del" title="Remove">✕</button></td></tr>`;
  });
  h += `</table></div><div class="fl" style="margin-top:10px"><button class="btn pri" data-act="add">+ Add plant</button><button class="btn" data-act="resetPlants">Restore default plants</button></div>
  <p class="note">After adding a plant, open <b>Data map</b> to choose which table in the OPR or C&amp;S report holds its ROM quality, tonnage and +10mm.</p>`;
  return h;
}
function setTon() {
  const cd = curDate(); const cur = cd ? ymKey(cd.y, cd.m) : ymKey(new Date().getFullYear(), new Date().getMonth() + 1);
  const ym = UI.tonYm || cur;
  const row = S.ton[ym] || {};
  const prev = tonPrevMonth(ym);
  let h = `<h3>Monthly tonnage targets</h3><p class="note">Enter the month's target in tonnes. On-date target = month ÷ days in month; cumulative target = that × days elapsed. A month left blank uses the last month you filled.</p>
  <div class="fl" style="margin-bottom:10px"><label>Month <input type="month" id="tonYm" value="${ym}" style="border:1px solid var(--line);border-radius:6px;padding:4px 6px"></label>${prev ? `<button class="btn" data-act="tonCopy">Copy from ${fmtYm(prev)}</button>` : ''}</div>
  <table class="st" style="max-width:720px"><tr><th>Plant</th><th>Tonnage is</th><th>Month target (t)</th><th>Per day (t)</th></tr>`;
  const dim = daysIn(+ym.slice(0, 4), +ym.slice(5));
  for (const p of S.plants) {
    const v = row[p.id] ?? '';
    h += `<tr><td>${esc(p.name)}</td><td>${esc(p.tonKind)}</td><td><input class="n" style="width:120px" data-ton="${esc(p.id)}" value="${v}"></td><td class="note">${v !== '' && +v > 0 ? Math.round(v / dim).toLocaleString('en-IN') : ''}</td></tr>`;
  }
  h += `</table><p class="note" style="margin-top:12px">Months with targets: ${Object.keys(S.ton).sort().map(fmtYm).join(', ') || 'none'}.</p>
  <p class="note">The December 2026 figures were worked back from the current Power BI cards (e.g. Dry plant 104K for 6 days) — please overwrite them with the exact ABP numbers.</p>`;
  return h;
}
function tonPrevMonth(ym) { const ks = Object.keys(S.ton).filter(k => k < ym).sort(); return ks[ks.length - 1]; }
function fmtYm(ym) { return MONTHS_L[+ym.slice(5) - 1].slice(0, 3) + ' ' + ym.slice(0, 4); }
function setOs() {
  return `<h3>+10mm oversize targets (all plants, by FY quarter)</h3><p class="note">Used for every plant whose own +10mm target is blank in the Plants tab.</p>
  <div class="fl">${['Q1', 'Q2', 'Q3', 'Q4'].map(q => `<label>${q} <span class="note">${{ Q1: 'Apr–Jun', Q2: 'Jul–Sep', Q3: 'Oct–Dec', Q4: 'Jan–Mar' }[q]}</span><input class="n" data-os="${q}" value="${S.osQ[q] ?? ''}"></label>`).join('')}</div>
  <h3>Month-to-date oversize</h3>
  <div class="fl"><label><input type="radio" name="osc" value="weighted" ${S.osCum === 'weighted' ? 'checked' : ''}> Tonnage-weighted (when the table has a tonnage column)</label><label><input type="radio" name="osc" value="simple" ${S.osCum === 'simple' ? 'checked' : ''}> Simple average of the days</label></div>
  <h3>Colour bands for quality and oversize (% of target)</h3>
  <div class="fl"><label>Light green up to <input class="n" data-band="lg" value="${S.bands.lg}">%</label><label>Amber up to <input class="n" data-band="a" value="${S.bands.a}">%</label><span class="note">Below target is green; above the amber limit is red. Tonnage is green when at or above target, red below.</span></div>
  <h3>Layout</h3>
  <div class="fl"><label>Tiles per row <input class="n" data-lay="cols" value="${S.cols}"></label><label><input type="checkbox" id="csBot" ${S.csBottom !== false ? 'checked' : ''}> C&amp;S plants in a separate bottom row</label><label>Decimals in K tonnes <input class="n" data-lay="tonDec" value="${S.tonDec}"></label></div>`;
}
function blockOpts(p, role, sel) {
  const cap = role;
  const list = blocksOf(p.src).filter(b => b.has[cap]);
  const seen = new Map(); for (const b of list) if (!seen.has(b.key)) seen.set(b.key, b);
  let o = `<option value="auto" ${!sel || sel === 'auto' ? 'selected' : ''}>Auto (match rules)</option><option value="none" ${sel === 'none' ? 'selected' : ''}>— none —</option>`;
  for (const [k, b] of seen) o += `<option value="${esc(k)}" ${sel === k ? 'selected' : ''}>${esc(b.label.replace(/^[^›]+›\s*/, ''))}</option>`;
  return o;
}
function setMap() {
  const cd = curDate();
  let h = `<h3>Where each tile's numbers come from</h3><p class="note">For each plant, the app needs three tables: <b>Quality</b> (ROM Al₂O₃, SiO₂, P), <b>Tonnage</b> and <b>+10mm</b>. "Auto" picks the first table whose name matches the plant's rules; choose a table yourself if the auto pick is wrong. Previews are for ${cd ? fmtD(cd.s) : 'the selected date'}.</p>`;
  if (!DATA.OPR && !DATA.CS) h += '<div class="warnbox">Upload the OPR and C&amp;S report first — the lists fill from the tables found in them.</div>';
  S.plants.forEach((p, i) => {
    const R = cd ? plantValues(p, cd.y, cd.m, cd.d) : null;
    const pv = (b, txt) => b ? `<span class="pv ok" title="${esc(b.label)} · ${esc(b.colsTxt)}">✓ ${txt}</span>` : `<span class="pv bad">✕ not found</span>`;
    h += `<div class="mapcard" data-i="${i}"><h4>${esc(p.name)} <span class="pill">${KINDS[p.src]}</span>${!p.on ? '<span class="pill">hidden</span>' : ''}</h4>
      <div class="mrow"><span>Quality</span><select data-map="q">${blockOpts(p, 'q', p.map.q)}</select>${pv(R && R.qb, R ? `Al ${fmtQ(R.on.al)} · Si ${fmtQ(R.on.si)} · P ${fmtQ(R.on.p, 'p')}` : '')}</div>
      <div class="mrow"><span>Tonnage</span><select data-map="t">${blockOpts(p, 't', p.map.t)}</select>${pv(R && R.tb, R ? `${R.on.t != null ? Math.round(R.on.t).toLocaleString('en-IN') + ' t' : '–'} · MTD ${R.cum.t != null ? Math.round(R.cum.t).toLocaleString('en-IN') + ' t' : '–'}` : '')}</div>
      <div class="mrow"><span>+10mm</span><select data-map="os">${blockOpts(p, 'os', p.map.os)}</select>${pv(R && R.ob, R ? `${fmtQ(R.on.os)} % · MTD ${fmtQ(R.cum.os)} %` : '')}</div>
      ${R && R.qb ? `<div class="note" style="font-size:11.5px">Quality from: ${esc(R.qb.label)}${R.tb ? '<br>Tonnage from: ' + esc(R.tb.label) : ''}${R.ob ? '<br>+10mm from: ' + esc(R.ob.label) : ''}</div>` : ''}
      <details class="rules"><summary>Auto-match rules (advanced)</summary><div class="rl">${['q', 't', 'os'].map(r => `<div><span>${{ q: 'Quality', t: 'Tonnage (then quality rules)', os: '+10mm' }[r]} — one pattern per line, first match wins</span><textarea data-rule="${r}">${esc((p.rules[r] || []).join('\n'))}</textarea></div>`).join('')}</div><p class="note">Patterns are tested (case-insensitive regular expressions) against "Report › Sheet › Table title [column]", as listed below.</p></details>
    </div>`;
  });
  for (const k of ['OPR', 'CS']) if (DATA[k]) {
    h += `<h3>Tables found in the ${KINDS[k]} (${esc(DATA[k].file)})</h3><div class="blist">${DATA[k].blocks.map(b => `<div>${esc(b.label)} <span class="pill">${b.ym || '?'}</span> <span class="pill">${b.nDays} days</span> <span class="pill">${esc(b.colsTxt)}</span></div>`).join('')}</div>`;
  }
  return h;
}
function setIO() {
  return `<h3>Import quality targets from Excel</h3><p class="note">Pick your target workbook (columns Parameter · Plant · Target, e.g. Alumina · DCMP · 2.2). Each table found is listed; apply the one you want. Rows "Q1 Oversize" … "Q4 Oversize" update the quarterly +10mm targets. Plants are matched on the <b>Target-table name</b> in the Plants tab.</p>
  <label class="btn">Choose target workbook<input type="file" id="impTgt" accept=".xlsx,.xlsm,.xls" style="display:none"></label><div id="impList"></div>
  <h3>Backup</h3><p class="note">Saves plants, targets, data map and colour settings to a small file — useful to move to another computer or share with a colleague.</p>
  <div class="fl"><button class="btn" data-act="exp">⬇ Export settings</button><label class="btn">⬆ Import settings<input type="file" id="impSet" accept=".json" style="display:none"></label><button class="btn" data-act="clearData">Forget loaded reports</button><button class="btn" data-act="resetAll" style="color:var(--R)">Reset everything</button></div>`;
}
let IMP = null;
function readTargetBook(wb) {
  const tables = [];
  for (const sn of wb.SheetNames) {
    const aoa = XLSX.utils.sheet_to_json(wb.Sheets[sn], { header: 1, raw: true, defval: null, blankrows: true });
    for (let r = 0; r < aoa.length; r++) {
      const row = aoa[r] || [];
      const pc = row.findIndex(c => /^parameter$/i.test(T(c))); if (pc < 0) continue;
      const lc = row.findIndex(c => /^plant$/i.test(T(c))), tc = row.findIndex(c => /^target$/i.test(T(c)));
      if (lc < 0 || tc < 0) continue;
      const rows = [];
      for (let k = r + 1; k < aoa.length; k++) {
        const x = aoa[k] || []; const par = T(x[pc]), pl = T(x[lc]), tv = num(x[tc]);
        if (/^parameter$/i.test(par)) break;
        if (!par && !pl) { if (rows.length) break; else continue; }
        if (par && tv != null) rows.push({ par, pl, t: tv });
      }
      if (rows.length) tables.push({ sheet: sn, r: r + 1, rows });
    }
  }
  return tables;
}
function applyTargets(tb) {
  const parKey = s => /alum|al2o3/i.test(s) ? 'al' : /silica|sio2/i.test(s) ? 'si' : /^phos|^p$/i.test(s) ? 'p' : null;
  const done = [];
  for (const p of S.plants) {
    const key = T(p.tgtKey).toLowerCase(); if (!key) continue;
    const got = [];
    for (const r of tb.rows) if (T(r.pl).toLowerCase() === key) { const k = parKey(r.par); if (k) { p[k] = r.t; got.push(k); } }
    if (got.length) done.push(p.name);
  }
  let q = 0; for (const r of tb.rows) { const m = /^q\s*([1-4])\s*over\s*size/i.exec(r.par); if (m) { S.osQ['Q' + m[1]] = r.t; q++; } }
  saveSettings();
  toast(`Targets applied to ${done.length} plant(s)${q ? ' and ' + q + ' quarterly oversize targets' : ''}`, 3500);
}
function bindSettings() {
  const body = $('#setBody');
  body.querySelectorAll('tr[data-i] [data-f]').forEach(el => el.onchange = () => {
    const p = S.plants[+el.closest('tr').dataset.i], f = el.dataset.f;
    let v = el.type === 'checkbox' ? el.checked : el.value;
    if (['al', 'si', 'p'].includes(f)) v = v === '' ? null : +v;
    if (f === 'src' && p.src !== v) p.map = {};
    p[f] = v; saveSettings();
  });
  body.querySelectorAll('[data-act]').forEach(b => b.onclick = e => {
    e.preventDefault();
    const a = b.dataset.act, tr = b.closest('tr'), i = tr ? +tr.dataset.i : -1;
    if (a === 'up' && i > 0) [S.plants[i - 1], S.plants[i]] = [S.plants[i], S.plants[i - 1]];
    if (a === 'dn' && i < S.plants.length - 1) [S.plants[i + 1], S.plants[i]] = [S.plants[i], S.plants[i + 1]];
    if (a === 'del' && confirm('Remove ' + S.plants[i].name + '?')) S.plants.splice(i, 1);
    if (a === 'add') { const id = 'p' + Date.now().toString(36); S.plants.push({ id, on: true, name: 'New plant ROM', site: 'Noamundi', src: 'CS', tgtKey: '', al: null, si: null, p: null, osLabel: 'Fines oversize', osTgt: '', tonKind: 'ROM', rules: { q: [], t: [], os: [] }, map: {} }); }
    if (a === 'resetPlants' && confirm('Replace the plant list with the 7 default plants? Your targets and data map for them will be reset.')) S.plants = defPlants();
    if (a === 'tonCopy') { const ym = $('#tonYm').value, pv = tonPrevMonth(ym); if (pv) S.ton[ym] = Object.assign({}, S.ton[pv]); }
    if (a === 'exp') download(new Blob([JSON.stringify(S, null, 1)], { type: 'application/json' }), 'ROM_dashboard_settings.json');
    if (a === 'clearData' && confirm('Forget the loaded OPR and C&S report?')) { DATA.OPR = DATA.CS = null; lsSet('data.OPR', null); lsSet('data.CS', null); }
    if (a === 'resetAll' && confirm('Reset all settings and targets to the defaults?')) S = defSettings();
    if (a === 'applyTgt') { applyTargets(IMP[+b.dataset.k]); }
    saveSettings(); renderSettings();
  });
  const cb = $('#csBot'); if (cb) cb.onchange = () => { S.csBottom = cb.checked; saveSettings(); };
  const ty = $('#tonYm'); if (ty) ty.onchange = () => { UI.tonYm = ty.value; renderSettings(); };
  body.querySelectorAll('[data-ton]').forEach(el => el.onchange = () => { const ym = $('#tonYm').value; S.ton[ym] = S.ton[ym] || {}; S.ton[ym][el.dataset.ton] = el.value === '' ? '' : +String(el.value).replace(/,/g, ''); saveSettings(); renderSettings(); });
  body.querySelectorAll('[data-os]').forEach(el => el.onchange = () => { S.osQ[el.dataset.os] = +el.value; saveSettings(); });
  body.querySelectorAll('[name=osc]').forEach(el => el.onchange = () => { S.osCum = el.value; saveSettings(); });
  body.querySelectorAll('[data-band]').forEach(el => el.onchange = () => { S.bands[el.dataset.band] = +el.value; saveSettings(); });
  body.querySelectorAll('[data-lay]').forEach(el => el.onchange = () => { S[el.dataset.lay] = +el.value; saveSettings(); });
  body.querySelectorAll('.mapcard [data-map]').forEach(el => el.onchange = () => { const p = S.plants[+el.closest('.mapcard').dataset.i]; p.map[el.dataset.map] = el.value; saveSettings(); renderSettings(); });
  body.querySelectorAll('.mapcard [data-rule]').forEach(el => el.onchange = () => { const p = S.plants[+el.closest('.mapcard').dataset.i]; p.rules[el.dataset.rule] = el.value.split('\n').map(s => s.trim()).filter(Boolean); saveSettings(); renderSettings(); });
  const it = $('#impTgt'); if (it) it.onchange = async () => {
    const f = it.files[0]; if (!f) return;
    const wb = XLSX.read(await f.arrayBuffer(), { type: 'array' });
    IMP = readTargetBook(wb);
    $('#impList').innerHTML = IMP.length ? IMP.map((t, k) => {
      const byPlant = {}; t.rows.forEach(r => (byPlant[r.pl] = byPlant[r.pl] || []).push(r.par.replace(/alumina/i, 'Al').replace(/silica/i, 'Si').replace(/phos/i, 'P') + ' ' + r.t));
      return `<div class="imp-t"><button class="btn pri" data-act="applyTgt" data-k="${k}">Apply</button><div><b>${esc(t.sheet)}</b> · table at row ${t.r} · ${t.rows.length} targets<pre>${esc(Object.entries(byPlant).map(([a, b]) => a + ': ' + b.join(', ')).join('\n'))}</pre></div></div>`;
    }).join('') : '<p class="warnbox">No table with Parameter · Plant · Target headers found.</p>';
    $('#impList').querySelectorAll('[data-act=applyTgt]').forEach(b => b.onclick = () => { applyTargets(IMP[+b.dataset.k]); b.textContent = 'Applied ✓'; });
  };
  const is = $('#impSet'); if (is) is.onchange = async () => {
    try { const o = JSON.parse(await is.files[0].text()); if (!o || !Array.isArray(o.plants)) throw new Error('not a settings file'); localStorage.setItem(KEY + 'settings', JSON.stringify(o)); S = loadSettings(); toast('Settings imported'); renderSettings(); }
    catch (e) { alert('Could not import: ' + e.message); }
  };
}

/* ================= events ================= */
document.querySelectorAll('.src').forEach(z => {
  const kind = z.dataset.kind;
  z.querySelector('input').onchange = e => { const f = e.target.files[0]; if (f) loadFile(f, kind); e.target.value = ''; };
  z.addEventListener('dragover', e => { e.preventDefault(); z.classList.add('drag'); });
  z.addEventListener('dragleave', () => z.classList.remove('drag'));
  z.addEventListener('drop', e => { e.preventDefault(); e.stopPropagation(); z.classList.remove('drag'); const f = e.dataTransfer.files[0]; if (f) loadFile(f, kind); });
});
document.addEventListener('dragover', e => e.preventDefault());
document.addEventListener('drop', async e => { e.preventDefault(); for (const f of e.dataTransfer.files) await loadFile(f, null); });
document.querySelectorAll('#viewSeg button').forEach(b => b.onclick = () => { UI.view = b.dataset.v; saveUI(); renderAll(); });
$('#dPick').onchange = e => { UI.date = e.target.value; saveUI(); renderAll(); };
function step(n) { const cd = curDate(); if (!cd) return; const i = cd.dates.indexOf(cd.s); const j = i < 0 ? cd.dates.length - 1 : Math.max(0, Math.min(cd.dates.length - 1, i + n)); UI.date = cd.dates[j]; saveUI(); renderAll(); }
$('#dPrev').onclick = () => step(-1); $('#dNext').onclick = () => step(1);
$('#dLatest').onclick = () => { UI.date = null; saveUI(); renderAll(); };
$('#bSet').onclick = () => openSettings();
$('#setClose').onclick = closeSettings;
$('#mSet').addEventListener('click', e => { if (e.target.id === 'mSet') closeSettings(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('#mSet').classList.contains('on')) closeSettings(); });
document.querySelectorAll('#setTabs button').forEach(b => b.onclick = () => { UI.tab = b.dataset.t; renderSettings(); });
$('#warns').addEventListener('click', e => { const a = e.target.closest('[data-open]'); if (a) { e.preventDefault(); openSettings(a.dataset.open); } });
$('#bPrint').onclick = () => window.print();
$('#bPng').onclick = async () => { const c = await snapshot(); if (!c) return; const cd = curDate(); c.toBlob(b => download(b, `ROM_Dashboard_${cd ? cd.s : ''}_${UI.view}.png`)); };
$('#bCopy').onclick = async () => {
  const c = await snapshot(); if (!c) return;
  c.toBlob(async b => { try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': b })]); toast('Image copied — paste it in mail or chat'); } catch (e) { toast('This browser blocked copying — use ⬇ PNG instead'); } });
};

window.__feed = function (wb, kind, name) { const blocks = parseWorkbook(wb, kind, name); if (!blocks.length) return 0; DATA[kind] = { file: name, at: new Date().toISOString(), blocks }; lsSet('data.' + kind, DATA[kind]); renderAll(); return blocks.length; };
window.__setDate = function (s) { UI.date = s; saveUI(); renderAll(); };
renderAll();
