/* NRD Daily OPR & C&S builder — core engine (no DOM). Works in browser and Node. */
(function (root) {
'use strict';
const SH = ['A', 'B', 'C'];
const CHEM5 = ['Fe', 'SiO2', 'Al2O3', 'P', 'K2O'];
const CHEM7 = ['Fe', 'SiO2', 'Al2O3', 'P', 'Mn', 'K2O', 'TiO2'];
const MONTHS = ['JANUARY','FEBRUARY','MARCH','APRIL','MAY','JUNE','JULY','AUGUST','SEPTEMBER','OCTOBER','NOVEMBER','DECEMBER'];

/* ---------------- basic utils ---------------- */
function isBlank(v) { return v === null || v === undefined || (typeof v === 'string' && v.trim() === ''); }
function num(v) {
  if (v === null || v === undefined) return null;
  if (typeof v === 'number') return isFinite(v) ? v : null;
  if (v instanceof Date) return null;
  let s = String(v).trim().replace(/,/g, '').replace(/\u00a0/g, '');
  if (s === '' || s === '-') return null;
  if (/^-?\d*\.?\d+\s*%$/.test(s)) return parseFloat(s) / 100;
  if (/^-?\d*\.?\d+(e-?\d+)?$/i.test(s)) return parseFloat(s);
  return null;
}
function txt(v) { if (v === null || v === undefined) return ''; if (v instanceof Date) return fmtDate(v); return String(v).trim(); }
function norm(s) { return txt(s).toUpperCase().replace(/[^A-Z0-9]/g, ''); }
function r6(x) { return x === null || x === undefined ? null : Math.round(x * 1e6) / 1e6; }
function rnd(x, d) { if (x === null || x === undefined) return null; const f = Math.pow(10, d); return Math.round(x * f) / f; }
function mean(arr) { const a = arr.filter(x => x !== null && x !== undefined && isFinite(x)); return a.length ? a.reduce((s, x) => s + x, 0) / a.length : null; }
function sum(arr) { const a = arr.filter(x => x !== null && x !== undefined && isFinite(x)); return a.length ? a.reduce((s, x) => s + x, 0) : null; }
function pad(n) { return (n < 10 ? '0' : '') + n; }
function ymd(d) { return d ? d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) : ''; }
function fmtDate(d) { return d ? pad(d.getDate()) + '.' + pad(d.getMonth() + 1) + '.' + d.getFullYear() : ''; }
function sameDay(a, b) { return a && b && a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate(); }
function excelSerialToDate(n) { const ms = Math.round((n - 25569) * 86400 * 1000); const d = new Date(ms); return new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), d.getUTCHours(), d.getUTCMinutes()); }
/* Indian convention: day first. */
function parseDateAny(v, allowSerial) {
  if (v === null || v === undefined || v === '') return null;
  if (v instanceof Date) return isNaN(v) ? null : v;
  if (typeof v === 'number') { if (allowSerial && v > 40000 && v < 60000) return excelSerialToDate(v); return null; }
  const s = String(v).trim();
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
  if (m) return new Date(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0));
  m = s.match(/^(\d{1,2})[.\-\/](\d{1,2})[.\-\/](\d{2,4})(?:\s+(\d{1,2}):(\d{2}))?/);
  if (m) { let y = +m[3]; if (y < 100) y += 2000; return new Date(y, +m[2] - 1, +m[1], +(m[4] || 0), +(m[5] || 0)); }
  m = s.match(/(?:^|,\s*)([A-Za-z]{3,9})\.?\s+(\d{1,2}),?\s+(\d{4})/);
  if (m) { const mi = MONTHS.findIndex(x => x.startsWith(m[1].toUpperCase().slice(0, 3))); if (mi >= 0) return new Date(+m[3], mi, +m[2]); }
  m = s.match(/(\d{1,2})[\s\-]([A-Za-z]{3,9})[\s\-,]+(\d{2,4})/);
  if (m) { const mi = MONTHS.findIndex(x => x.startsWith(m[2].toUpperCase().slice(0, 3))); if (mi >= 0) { let y = +m[3]; if (y < 100) y += 2000; return new Date(y, mi, +m[1]); } }
  return null;
}
function colNum(L) { let n = 0; for (const ch of L) n = n * 26 + (ch.charCodeAt(0) - 64); return n - 1; }
function colLet(n) { let s = ''; n++; while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; }
function colRange(a, b) { const out = []; for (let i = colNum(a); i <= colNum(b); i++) out.push(colLet(i)); return out; }
function cell(g, r, c) { return (g[r] && g[r][c] !== undefined) ? g[r][c] : null; }
function findCells(g, pred, maxRows) {
  const out = []; const R = Math.min(g.length, maxRows || g.length);
  for (let r = 0; r < R; r++) { const row = g[r] || []; for (let c = 0; c < row.length; c++) if (!isBlank(row[c]) && pred(row[c], r, c)) out.push([r, c]); }
  return out;
}

/* ---------------- sample key ---------------- */
/* Canonical key = all letter groups + '#' + last number. Ignores circuit digits, spaces, hyphens and trailing shift tags like " B1". */
function sampleKey(id) {
  let s = txt(id).toUpperCase();
  if (!s) return '';
  s = s.replace(/\s+[ABC][12]\s*$/, '');
  const letters = (s.match(/[A-Z]+/g) || []).join('');
  const nums = s.match(/\d+/g);
  if (!nums || !letters) return '';
  return letters + '#' + parseInt(nums[nums.length - 1], 10);
}
function shiftTag(id) { const m = txt(id).toUpperCase().match(/\s([ABC])([12])\s*$/); return m ? { shift: m[1], half: +m[2] } : null; }
function isNotRunning(v) { const s = norm(v); return /NOTRUN|NOTWORK|SHUTDOWN|NOSAMPLE|BREAKDOWN|^NR$|^NIL$|^NA$/.test(s); }

/* ---------------- size labels & PSD re-binning ---------------- */
const MESH = { 4: 4.75, 8: 2.36, 10: 2, 14: 1.4, 16: 1.18, 20: 0.85, 30: 0.6, 40: 0.425, 50: 0.3, 60: 0.25, 80: 0.18, 100: 0.15, 150: 0.106, 200: 0.075, 300: 0.053, 325: 0.045, 400: 0.038 };
function sizeOf(label) {
  let s = txt(label).toUpperCase().replace(/\s+/g, '');
  if (!s) return null;
  const mr = s.match(/^-\d+(?:\.\d+)?(?:MM|#|MESH)?\+(\d+(?:\.\d+)?(?:MM|#|MESH))$/); if (mr) s = '+' + mr[1];
  if (s.indexOf('/') >= 0) { const parts = s.split('/'); const plus = parts.find(p => p.startsWith('+')); s = plus ? plus : '-' + parts[parts.length - 1].replace(/^[+\-]/, ''); }
  const m = s.match(/^([+\-])?(\d+(?:\.\d+)?)(MM|#|MESH|M)$/);
  if (!m) return null;
  const n = parseFloat(m[2]); const mesh = m[3] === '#' || m[3] === 'MESH';
  const mm = mesh ? (MESH[n] || (15 / n)) : n;
  return { mm, pass: m[1] === '-', label: txt(label) };
}
function isSizeLabel(v) { return typeof v === 'string' && sizeOf(v) !== null; }
/* src: [{mm,pass,v}] ; tgtLabels: ['+10mm',...] -> values array */
function rebin(src, tgtLabels) {
  if (!src || !src.length || src.every(x => x.v === null)) return null;
  const tgt = tgtLabels.map(sizeOf);
  const out = tgt.map(() => 0);
  const ret = tgt.map((t, i) => ({ t, i })).filter(o => !o.t.pass).sort((a, b) => b.t.mm - a.t.mm);
  const passIdx = tgt.findIndex(t => t.pass);
  for (const s of src) {
    if (s.v === null || !isFinite(s.v)) continue;
    let idx = -1;
    if (s.pass) {
      if (passIdx >= 0 && tgt[passIdx].mm >= s.mm - 1e-9) idx = passIdx;
      else { const cand = ret.filter(o => o.t.mm < s.mm - 1e-9); idx = cand.length ? cand[0].i : passIdx; }
    } else {
      const cand = ret.filter(o => o.t.mm <= s.mm + 1e-9);
      idx = cand.length ? cand[0].i : passIdx;
    }
    if (idx >= 0) out[idx] += s.v;
  }
  return out.map(v => rnd(v, 3));
}
function avgPSD(list) { /* list of [{mm,pass,v}] arrays from same report section -> averaged by position */
  const L = list.filter(x => x && x.some(y => y.v !== null));
  if (!L.length) return null;
  const base = L[0].map(x => ({ mm: x.mm, pass: x.pass, label: x.label }));
  base.forEach((b, i) => { b.v = mean(L.map(a => a[i] ? (a[i].v === null ? 0 : a[i].v) : 0)); });
  return base;
}
function psdSum(vals) { return vals ? vals.reduce((s, x) => s + (x || 0), 0) : null; }

/* ================= PARSERS ================= */
/* Each returns {kind, date, ..., warnings:[]} */

function findDateNear(g, maxRows) {
  for (let r = 0; r < Math.min(g.length, maxRows || 8); r++) {
    const row = g[r] || [];
    for (let c = 0; c < Math.min(row.length, 4); c++) {
      const v = row[c];
      if (v instanceof Date) return v;
      if (typeof v === 'string' && /\d{4}/.test(v) && v.length < 40) { const d = parseDateAny(v); if (d) return d; }
    }
  }
  return null;
}
function findLabelRow(g, fromRow, maxCol, labelNorm, unitNorm, unitCol) {
  for (let r = fromRow; r < g.length; r++) {
    const row = g[r] || [];
    for (let c = 0; c < Math.min(row.length, maxCol); c++) {
      if (norm(row[c]) === labelNorm) {
        if (unitNorm) { const u = norm(unitCol !== undefined ? row[unitCol] : row[c + (unitCol || 0)]); let ok = false; for (let k = c + 1; k < Math.min(row.length, maxCol); k++) if (norm(row[k]).startsWith(unitNorm)) { ok = true; break; } if (!ok) continue; }
        return r;
      }
    }
  }
  return -1;
}
function shiftHeader(g) {
  const h = findCells(g, v => /^A\s*SHIFT$/i.test(txt(v)), 80);
  if (!h.length) return null;
  const [r, cA] = h[0]; const row = g[r];
  let cB = -1, cC = -1;
  for (let c = cA + 1; c < row.length; c++) { if (/^B\s*SHIFT$/i.test(txt(row[c]))) cB = c; if (/^C\s*SHIFT$/i.test(txt(row[c]))) cC = c; }
  if (cB < 0) cB = cA + 1; if (cC < 0) cC = cA + 2;
  return { r, cA, cB, cC, cT: cC + 1 };
}
function rowShiftVals(g, r, H) { return { A: num(cell(g, r, H.cA)), B: num(cell(g, r, H.cB)), C: num(cell(g, r, H.cC)), T: num(cell(g, r, H.cT)) }; }

/* --- 1. PP1 NIM Daily Production Report (day sheet) --- */
function parseDPR(g) {
  const w = []; const H = shiftHeader(g);
  if (!H) return { kind: 'dpr', ok: false, warnings: ['Could not find the "A Shift / B Shift / C Shift" header row.'] };
  const date = findDateNear(g, 8);
  const spec = {
    lrpRunHr: ['RUNHOURS', 'HOURS'], rom: ['WETROMPROCESSED'], oversize: ['OVERSIZEPRODUCED'], sized: ['SIZEOREPRODUCTIONABC'],
    clf: ['CLASSIFIERFINESPRODUCTION'], wetFines: ['CLASSIFIERFINESHCRECOVERY'], jigFeed: ['CLASSIFIERFINESPROCESSED'], jigConc: ['FINESPRODUCTION'],
    jigRej: ['JIGREJECT', 'TONS'], jigRunHr: ['RUNHOURSJIG'], hcRec: ['HYDROCYCLONERECOVERY', 'TONS'], totalLoss: ['TOTALLOSS', 'TONS'], slimeLoss: ['SLIMELOSS', 'TONS'],
    dryRom: ['DRYROMPROCESSEDPRODUCTION'], wetProd: ['WETPRODUCTION']
  };
  const out = { kind: 'dpr', ok: true, date, warnings: w, v: {} };
  for (const k in spec) {
    const r = findLabelRow(g, H.r + 1, H.cA, spec[k][0], spec[k][1]);
    if (r < 0) { w.push('Row "' + k + '" not found'); out.v[k] = null; continue; }
    out.v[k] = rowShiftVals(g, r, H);
  }
  return out;
}
/* --- 2. IOPP NIM Production Report (day sheet) --- */
function parseIoppProd(g) {
  const w = []; const H = shiftHeader(g);
  if (!H) return { kind: 'ioppProd', ok: false, warnings: ['Could not find the "A Shift" header row.'] };
  const date = findDateNear(g, 8);
  const spec = { rom: ['ROMPROCESSED'], fines: ['FINESPRODUCEDWETCIRCUIT'], slime: ['SLIMELOSS', 'TONS'], hcFeed: ['HYDROCYCLONEFEED'], hcConc: ['HYDROCYCLONEPRODUCT'], runHr: ['APRONRUNHOURS'] };
  const out = { kind: 'ioppProd', ok: true, date, warnings: w, v: {} };
  for (const k in spec) { const r = findLabelRow(g, H.r + 1, H.cA, spec[k][0], spec[k][1]); if (r < 0) { w.push('Row "' + k + '" not found'); out.v[k] = null; } else out.v[k] = rowShiftVals(g, r, H); }
  return out;
}
/* --- 3. Logistics NIM daily report (BBIN, day sheet) --- */
function parseBBIN(g) {
  const w = []; const H = shiftHeader(g);
  if (!H) return { kind: 'bbin', ok: false, warnings: ['Could not find the "A SHIFT" header row.'] };
  const date = findDateNear(g, 8);
  const spec = { ndc12: ['BDTODCMPBIN'], tph500: ['BRUTONNAGEC5TONNAGE'], tele1: ['TELESTACKER1'], tele2: ['TELESTACKER2'], plough: ['PLOUGHFEEDER'], dc4: ['DC4TONNAGE'] };
  const out = { kind: 'bbin', ok: true, date, warnings: w, v: {} };
  for (const k in spec) { const r = findLabelRow(g, H.r + 1, H.cA, spec[k][0]); if (r < 0) { if (k !== 'tele2') w.push('Row "' + k + '" not found'); out.v[k] = null; } else out.v[k] = rowShiftVals(g, r, H); }
  return out;
}
/* --- 4. LIMS chemistry export (any SPU) --- */
function parseLIMS(g) {
  const hs = findCells(g, v => /^SAMPLE[_\s]?ID$/i.test(txt(v)), 30);
  if (!hs.length) return { kind: 'lims', ok: false, warnings: ['Header "SAMPLE_ID" not found.'] };
  const [hr] = hs[0]; const hdr = g[hr].map(x => norm(x));
  const ci = n => hdr.findIndex(h => h === n);
  const cols = { id: ci('SAMPLEID'), spu: ci('SPU'), prep: ci('PREPAREDON'), rep: ci('REPORTEDON'), status: ci('STATUS') };
  const el = {}; ['FE', 'SIO2', 'AL2O3', 'P', 'MN', 'K2O', 'TIO2', 'LOI'].forEach(e => el[e] = ci(e));
  const keyName = { FE: 'Fe', SIO2: 'SiO2', AL2O3: 'Al2O3', P: 'P', MN: 'Mn', K2O: 'K2O', TIO2: 'TiO2', LOI: 'LOI' };
  const recs = [];
  for (let r = hr + 1; r < g.length; r++) {
    const row = g[r] || []; const id = txt(row[cols.id]); if (!id) continue;
    const chem = {}; let any = false;
    for (const e in el) if (el[e] >= 0) { const v = num(row[el[e]]); chem[keyName[e]] = v; if (v !== null && e !== 'LOI') any = true; }
    recs.push({ id, key: sampleKey(id), tag: shiftTag(id), spu: txt(row[cols.spu]), prepared: parseDateAny(row[cols.prep], true), reported: parseDateAny(row[cols.rep], true), chem, hasChem: any });
  }
  return { kind: 'lims', ok: true, recs, warnings: [] };
}
function looseKey(k) { const m = k.match(/^([A-Z]+)#(\d+)$/); return m ? m[1].slice(0, 2) + '#' + m[2] : k; }
function limsIndex(list) {
  const m = new Map(); const loose = new Map();
  for (const rec of list) { if (!rec.key || !rec.hasChem) continue; const lk = looseKey(rec.key); const arr = loose.get(lk) || []; if (!arr.some(x => x.key === rec.key)) arr.push(rec); loose.set(lk, arr); }
  m.loose = loose;
  for (const rec of list) { if (!rec.key) continue; const old = m.get(rec.key); if (!old || (rec.hasChem && (!old.hasChem || (rec.reported && old.reported && rec.reported > old.reported)))) m.set(rec.key, rec); }
  return m;
}
/* --- 5/6. Physical (PSD/moisture) reports: OL-1 (LRP + C&S) and IOPP sampling unit --- */
function parsePhys(g, which) {
  const w = []; let date = null;
  const dc = findCells(g, v => /^DATE$/i.test(txt(v)), 8);
  if (dc.length) { const [r, c] = dc[0]; for (let k = c + 1; k < c + 4; k++) { const d = parseDateAny(cell(g, r, k), true); if (d) { date = d; break; } } }
  if (!date) date = findDateNear(g, 8);
  const sections = []; const cs = []; let sec = null; let mode = 'lrp'; let plant = null; let csLabels = null; let csMat = null;
  const plantOf = s => { const n = norm(s); if (!/PLANT/.test(n)) return null; if (/ISS/.test(n)) return 'ISS'; if (/SANDVIK/.test(n)) return 'SANDVIK'; if (/METSO/.test(n) && /KATAMATI|KTM/.test(n)) return 'METSO_KTM'; if (/METSO/.test(n) && /NIM|NOAMUNDI|NOA/.test(n)) return 'METSO_NIM'; if (/METSO/.test(n)) return 'METSO'; return null; };
  for (let r = 0; r < g.length; r++) {
    const row = g[r] || []; const A = txt(row[0]), B = txt(row[1]), C = txt(row[2]);
    if (/CRUSHING\s*&?\s*SCREENING/i.test(A + ' ' + B)) { mode = 'cs'; sec = null; continue; }
    const p = plantOf(A) || plantOf(B);
    if (p) { mode = 'cs'; plant = p; csLabels = null; csMat = null; sec = null; }
    if (mode === 'cs') {
      const labs = []; row.forEach((v, c) => { if (isSizeLabel(v)) labs.push([c, sizeOf(v)]); });
      if (labs.length >= 4) { csLabels = labs; continue; }
      const sh = B.toUpperCase();
      if (plant && csLabels && /^[ABC]$/.test(sh) && !(row[0] instanceof Date)) {
        const m = norm(A); if (m) csMat = /CLO/.test(m) ? 'CLO' : /^CF|CRUSH/.test(m) ? 'CF' : /^SF|SCREEN/.test(m) ? 'SF' : null;
        if (!csMat) continue;
        const nr = isNotRunning(C);
        const psd = csLabels.map(([c, s]) => ({ mm: s.mm, pass: s.pass, label: s.label, v: num(row[c]) }));
        cs.push({ plant, mat: csMat, shift: sh, sample: nr ? null : (C || null), notRunning: nr, moist: num(row[3]), psd: psd.some(x => x.v !== null) ? psd : null });
      }
      continue;
    }
    // LRP / IOPP sections
    if (/SAMPLE/i.test(C) && B) {
      const sub = txt(cell(g, r + 1, 1));
      const D = txt(row[3]), E = txt(row[4]);
      sec = { title: B, sub, name: (B + ' ' + sub).toUpperCase().replace(/\s+/g, ' ').trim(), dKind: /P\.?\s*D/i.test(D) ? 'pd' : 'moist', solidCol: -1, labels: [], rows: [] };
      if (/%\s*OF/i.test(E) || /SOLID/i.test(txt(cell(g, r + 1, 4)))) sec.solidCol = 4;
      const lr = g[r + 1] || []; lr.forEach((v, c) => { if (isSizeLabel(v)) sec.labels.push([c, sizeOf(v)]); });
      sections.push(sec); r++; continue;
    }
    if (!sec) continue;
    if (/TOTAL/i.test(B)) { sec = null; continue; }
    let shift = null; const m = B.toUpperCase().match(/SHIFT\s*-?\s*([ABC])/);
    if (m) shift = m[1];
    else if (!B && C && sec.rows.length) shift = sec.rows[sec.rows.length - 1].shift;
    if (!shift) continue;
    if (!C && row.slice(3).every(isBlank)) continue;
    const nr = isNotRunning(C);
    const psd = sec.labels.map(([c, s]) => ({ mm: s.mm, pass: s.pass, label: s.label, v: num(row[c]) }));
    sec.rows.push({ shift, sample: nr ? null : (C || null), notRunning: nr, d: num(row[3]), solid: sec.solidCol >= 0 ? num(row[sec.solidCol]) : null, psd: psd.some(x => x.v !== null) ? psd : null, raw: B });
  }
  if (!sections.length && !cs.length) w.push('No sample sections recognised.');
  return { kind: which || 'phys', ok: sections.length + cs.length > 0, date, sections, cs, warnings: w };
}
const OL1_MAP = [[/SIZED ORE/, 'SO'], [/WET FINES/, 'WF'], [/CLASSIFIER/, 'CLF'], [/^SLIME|PUMP HOUSE/, 'SL'], [/JIG FEED/, 'JF'], [/JIG CONC/, 'JC'], [/JIG REJ/, 'JR'],
  [/HYDRO.*FEED/, 'HCF'], [/HYDRO.*CONC/, 'HCC'], [/HYDRO.*UNDER/, 'HCU'], [/HYDRO.*OVER/, 'HCO']];
const IOPPPHYS_MAP = [[/P\.?\s*S\.?\s*P/, 'IPPSP'], [/L\.?\s*T\b|\( ?L\.T/, 'IPLT'], [/18TC001/, 'IPFO'], [/HRT|SLIME/, 'IPSL'], [/DEWATER/, 'IPHDU'],
  [/HYDRO.*FEED/, 'IPHCF'], [/HYDRO.*CONC/, 'IPHCC'], [/HYDRO.*UNDER/, 'IPHCU'], [/HYDRO.*OVER/, 'IPHCO']];
function streamOfSection(name, which) { const map = which === 'ioppPhys' ? IOPPPHYS_MAP : OL1_MAP; for (const [re, id] of map) if (re.test(name)) return id; return null; }

/* --- 7. Screen report PRODUCTS (dry fines PSD & moisture, sample-date map) --- */
function parseScreen(g) {
  const w = [];
  let hr = -1;
  for (let r = 0; r < Math.min(g.length, 40); r++) { const row = g[r] || []; const labs = row.filter(isSizeLabel).length; if (labs >= 8 && row.some(v => /MOIST/i.test(txt(v)))) { hr = r; break; } }
  let cDate = 0, cShift = 1, cType = 2, cPoint = 3, cSample = 4, cMoist = 30, pctCols = null;
  if (hr >= 0) {
    const row = g[hr]; const groups = []; let cur = null;
    row.forEach((v, c) => { if (isSizeLabel(v)) { if (!cur) { cur = []; groups.push(cur); } cur.push([c, sizeOf(v)]); } else if (!isBlank(v)) cur = null; });
    const firstEnd = groups.length ? groups[0][groups[0].length - 1][0] : 0;
    const mc = row.findIndex((v, c) => c > firstEnd && /MOIST/i.test(txt(v))); if (mc >= 0) cMoist = mc;
    pctCols = groups.find(gq => gq[0][0] > cMoist && gq.length >= 8) || (groups.length > 1 ? groups[1] : groups[0]) || null;
    const sc = row.findIndex(v => /SAMPLE\s*NO/i.test(txt(v))); if (sc >= 0) cSample = sc;
  } else {
    w.push('Header row not found — assuming standard PRODUCTS column layout (Date in A, % PSD in AF:AS, moisture in AE).');
    const labs = ['+32mm', '+30mm', '+20mm', '+15mm', '+12mm', '+10mm', '+8mm', '+6mm', '+3mm', '+1mm', '+30#', '+60#', '+100#', '-100#'];
    pctCols = labs.map((l, i) => [colNum('AF') + i, sizeOf(l)]);
  }
  const rows = [];
  for (let r = hr + 1; r < g.length; r++) {
    const row = g[r] || []; const d = parseDateAny(row[cDate], true); if (!d) continue;
    const shTxt = txt(row[cShift]).toUpperCase(); const m = shTxt.match(/^([ABC])\s*-?\s*([12])?/); if (!m) continue;
    const psd = pctCols ? pctCols.map(([c, s]) => ({ mm: s.mm, pass: s.pass, label: s.label, v: num(row[c]) })) : null;
    const tot = psd ? psdSum(psd.map(x => x.v)) : 0;
    rows.push({ date: d, shift: m[1], half: m[2] ? +m[2] : null, ptype: txt(row[cType]), point: txt(row[cPoint]), sample: txt(row[cSample]), moist: num(row[cMoist]), psd: tot > 50 ? psd : null });
  }
  return { kind: 'screen', ok: rows.length > 0, rows, warnings: w };
}
function screenStream(r) { const t = norm(r.ptype), p = norm(r.point); if (t === 'BD' || /NDC20/.test(p)) return 'NDC20'; if (/500/.test(t)) return 'TPH500'; return null; }

/* --- 8. C&S shift-wise product report (ISS / BSM-Sandvik / Metso KTM tonnage) --- */
function parseCSProd(g, date) {
  const w = []; const blocks = [];
  let tr = -1;
  for (let r = 0; r < Math.min(g.length, 15); r++) { const row = g[r] || []; const hits = row.map((v, c) => [norm(v), c]).filter(([n]) => n === 'ISS' || n === 'BSM' || n === 'METSO' || n === 'SANDVIK'); if (hits.length >= 2) { tr = r; hits.forEach(([n, c]) => blocks.push({ plant: n === 'BSM' ? 'SANDVIK' : n === 'METSO' ? 'METSO_KTM' : n, c })); break; } }
  if (tr < 0) { w.push('Plant header (ISS / BSM / METSO) not found — assuming the standard layout.'); tr = 1; blocks.push({ plant: 'ISS', c: 0 }, { plant: 'SANDVIK', c: 11 }, { plant: 'METSO_KTM', c: 26 }); }
  blocks.sort((a, b) => a.c - b.c);
  const shRow = g[tr + 1] || [], pRow = g[tr + 2] || [];
  blocks.forEach((b, i) => {
    const end = i + 1 < blocks.length ? blocks[i + 1].c : Math.max(shRow.length, pRow.length);
    b.dateCol = b.c; b.cols = {}; let cur = null;
    for (let c = b.c; c < end; c++) { const s = norm(shRow[c]); if (/^[ABC]$/.test(s)) cur = s; else if (s === 'TOTAL') cur = 'T'; const p = norm(pRow[c]); if (cur && cur !== 'T' && /^(SF|CF|CLO)$/.test(p)) b.cols[cur + '.' + p] = c; }
  });
  const out = { kind: 'csProd', ok: true, warnings: w, byDate: {} };
  for (let r = tr + 3; r < g.length; r++) {
    const row = g[r] || [];
    for (const b of blocks) {
      const d = parseDateAny(row[b.dateCol], true); if (!d) continue;
      const key = ymd(d); out.byDate[key] = out.byDate[key] || {}; const o = out.byDate[key][b.plant] = {};
      for (const k in b.cols) o[k] = num(row[b.cols[k]]);
    }
  }
  if (!Object.keys(out.byDate).length) { out.ok = false; w.push('No dated rows found.'); }
  return out;
}

/* --- 9. Bottom-bin monthly daily report (NDC-20/21, 500TPH, WF-1, IOPP split, shifting fines) --- */
function classifyBBM(g) {
  const head = []; for (let r = 0; r < Math.min(6, g.length); r++) (g[r] || []).forEach(v => { if (!isBlank(v)) head.push(norm(v)); });
  const h = head.join('|');
  if (/PLOUGHFEEDER/.test(h) && /TELESTACKER/.test(h)) return 'IOPP';
  if (/SHIFTINGSOURCE/.test(h)) return 'SHIFTING';
  if (/NDC21/.test(h)) return 'NDC21';
  if (/NDC20/.test(h)) return 'NDC20';
  if (/500TPH/.test(h)) return 'TPH500';
  if (/WF1|RETURNFINES/.test(h)) return 'WF1';
  return null;
}
function parseBBMShiftTable(g) {
  let hr = -1; for (let r = 0; r < Math.min(12, g.length); r++) if ((g[r] || []).some(v => norm(v) === 'FE')) { hr = r; break; }
  if (hr < 0) return null;
  const row = g[hr], up = g[hr - 1] || [];
  const chem = {}; row.forEach((v, c) => { const n = norm(v); const k = { FE: 'Fe', SIO2: 'SiO2', AL2O3: 'Al2O3', P: 'P', K2O: 'K2O' }[n]; if (k && chem[k] === undefined) chem[k] = c; });
  const labs = []; let started = false; row.forEach((v, c) => { if (isSizeLabel(v) && (!started || labs.length < 20)) { if (labs.length && c - labs[labs.length - 1][0] > 1 && labs.length >= 8) return; labs.push([c, sizeOf(v)]); started = true; } });
  let moistCol = up.findIndex(v => /MOIST/i.test(txt(v))); if (moistCol < 0) moistCol = row.findIndex(v => /MOIST/i.test(txt(v)));
  let qtyCol = -1; up.forEach((v, c) => { if (qtyCol < 0 && /QNTY|QTY|QUANTITY|TONAGE|TONNAGE/i.test(txt(v)) && !/R\/H|TPH/i.test(txt(v))) qtyCol = c; });
  if (qtyCol < 0) qtyCol = 2;
  const out = {}; let curDate = null;
  for (let r = hr + 1; r < g.length; r++) {
    const rw = g[r] || []; const d = parseDateAny(rw[0], true); if (d) curDate = d;
    const sh = txt(rw[1]).toUpperCase(); if (!curDate || !/^[ABC]$/.test(sh)) continue;
    const o = { mt: num(rw[qtyCol]), chem: {}, moist: moistCol >= 0 ? num(rw[moistCol]) : null, psd: labs.map(([c, s]) => ({ mm: s.mm, pass: s.pass, label: s.label, v: num(rw[c]) })) };
    for (const k in chem) o.chem[k] = num(rw[chem[k]]);
    if (!o.psd.some(x => x.v !== null)) o.psd = null;
    (out[ymd(curDate)] = out[ymd(curDate)] || {})[sh] = o;
  }
  return out;
}
function parseBBMIopp(g) {
  let tr = -1; for (let r = 0; r < 10; r++) if ((g[r] || []).some(v => /PLOUGH/i.test(txt(v)))) { tr = r; break; }
  if (tr < 0) return null;
  const t = g[tr], s = g[tr + 1] || []; const groups = {};
  t.forEach((v, c) => { const n = norm(v); let k = null; if (/PLOUGHFEEDER/.test(n)) k = 'plough'; else if (/TELESTACKER01|TELESTACKER1(?!\d)/.test(n) && !/NJH/.test(n)) k = 'tele1'; else if (/TELESTACKER2|NJH2/.test(n)) k = 'tele2'; if (k && !groups[k]) groups[k] = c; });
  const out = {};
  for (let r = tr + 2; r < g.length; r++) {
    const rw = g[r] || []; const d = parseDateAny(rw[0], true); if (!d) continue; const o = out[ymd(d)] = {};
    for (const k in groups) { const c0 = groups[k]; o[k] = {}; for (let i = 0; i < 3; i++) { const sh = norm(s[c0 + i]); o[k][/^[ABC]$/.test(sh) ? sh : SH[i]] = num(rw[c0 + i]); } }
  }
  return out;
}
function parseBBMShifting(g) {
  let hr = -1; for (let r = 0; r < 10; r++) if ((g[r] || []).some(v => /SHIFTING SOURCE/i.test(txt(v)))) { hr = r; break; }
  if (hr < 0) return [];
  const H = g[hr].map(norm); const ci = re => H.findIndex(h => re.test(h));
  const c = { date: 0, id: ci(/SAMPLEID/), src: ci(/SHIFTINGSOURCE/), dst: ci(/SHIFTINGDEST/), qty: ci(/^QUANTITY/), fe: ci(/^FE/), si: ci(/^SIO2/), al: ci(/^AL2O3/), p: ci(/^PHOS|^P$/), k: ci(/^K2O/), m: ci(/MOIST/) };
  const rows = [];
  for (let r = hr + 1; r < g.length; r++) { const rw = g[r] || []; const d = parseDateAny(rw[0], true); if (!d) continue; rows.push({ date: d, id: txt(rw[c.id]), source: txt(rw[c.src]), dest: txt(rw[c.dst]), qty: num(rw[c.qty]), chem: { Fe: num(rw[c.fe]), SiO2: num(rw[c.si]), Al2O3: num(rw[c.al]), P: num(rw[c.p]), K2O: num(rw[c.k]) }, moist: num(rw[c.m]) }); }
  return rows;
}
function parseBBM(g) {
  const t = classifyBBM(g);
  if (!t) return { kind: 'bbm', ok: false, warnings: ['Sheet not recognised (expected NDC-20, NDC-21, 500TPH, WF-1, IOPP or SHIFTING FINES sheet).'] };
  const o = { kind: 'bbm', ok: true, sheetType: t, warnings: [] };
  if (t === 'IOPP') o.data = parseBBMIopp(g); else if (t === 'SHIFTING') o.data = parseBBMShifting(g); else o.data = parseBBMShiftTable(g);
  if (!o.data) { o.ok = false; o.warnings.push('Could not read table.'); }
  return o;
}

/* ================= SHEET LAYOUTS (targets) ================= */
const L_CLO = ['+50mm', '+40mm', '+35mm', '+32mm', '+20mm', '+12mm', '+10mm', '+8mm', '-8mm'];
const L_FINES8 = ['+10mm', '+8mm', '+6mm', '+3mm', '+1mm', '+30#', '+100#', '-100#'];
const L_SLIME = ['+3mm', '+2mm', '+1mm', '+30#', '+60#', '+100#', '+200#', '+300#', '-300#'];
const L_F12 = ['+20mm', '+15mm', '+12mm', '+10mm', '+8mm', '+6mm', '+3mm', '+1mm', '+30#', '+60#', '+100#', '-100#'];
const L_F12_5 = ['+20mm', '+15mm', '+12mm', '+10mm', '+8mm', '+5mm', '+3mm', '+1mm', '+30#', '+60#', '+100#', '-100#'];
const L_CS_CLO = ['+40mm', '+35mm', '+32mm', '+20mm', '+12mm', '+10mm', '+8mm', '-8mm'];
const L_CS_F10 = ['+15mm', '+12mm', '+10mm', '+8mm', '+6mm', '+3mm', '+1mm', '+30#', '+100#', '-100#'];
function grp(o) { o.chemCols = o.chemCols || {}; return o; }
function chemMap(startCol, list) { const cols = colRange(startCol, colLet(colNum(startCol) + list.length - 1)); const m = {}; list.forEach((k, i) => m[k] = cols[i]); return m; }
function psdCols(start, labels) { return colRange(start, colLet(colNum(start) + labels.length - 1)); }

const OPR_GROUPS = [
  grp({ sheet: 'CLO W7', stream: 'SO', name: 'Sized Ore (W-7)', sample: 'C', mtFrom: 'PP:N', chemCols: chemMap('E', CHEM5), moist: 'K', psdStart: 'L', labels: L_CLO }),
  grp({ sheet: 'Classifier Fines W3', stream: 'CLF', name: 'Classifier Fines (W-3)', sample: 'C', chemCols: chemMap('E', CHEM5), moist: 'K', psdStart: 'L', labels: L_FINES8 }),
  grp({ sheet: 'Wet Fines W6', stream: 'WF', name: 'Wet Fines (W-6)', sample: null, chemCols: chemMap('E', CHEM5), moist: 'K', psdStart: 'L', labels: L_FINES8 }),
  grp({ sheet: 'LRP Slime', stream: 'SL', name: 'LRP Slime', sample: 'C', chemCols: chemMap('E', CHEM5), solid: 'J', pd: 'K', psdStart: 'L', labels: L_SLIME }),
  grp({ sheet: 'Jig Fines', stream: 'JF', name: 'Jig Feed', sample: 'C', chemCols: chemMap('E', CHEM5), moist: 'K', psdStart: 'L', labels: L_FINES8 }),
  grp({ sheet: 'Jig Fines', stream: 'JC', name: 'Jig Concentrate', sample: 'X', chemCols: chemMap('Z', CHEM5), moist: 'AF', psdStart: 'AG', labels: L_FINES8 }),
  grp({ sheet: 'Jig Fines', stream: 'JR', name: 'Jig Reject', sample: 'AS', chemCols: chemMap('AU', CHEM5), moist: 'BA', psdStart: 'BB', labels: L_FINES8 }),
  grp({ sheet: 'Hydrocyclone', stream: 'HCC', name: 'HC Concentrate', sample: 'C', chemCols: chemMap('E', CHEM5), moist: 'K', psdStart: 'L', labels: L_SLIME }),
  grp({ sheet: 'Hydrocyclone', stream: 'HCF', name: 'HC Feed', sample: 'Z', chemCols: chemMap('AB', CHEM5), pd: 'AH', psdStart: 'AI', labels: L_SLIME }),
  grp({ sheet: 'Hydrocyclone', stream: 'HCO', name: 'HC Overflow', sample: 'AU', chemCols: chemMap('AW', CHEM5), pd: 'BC', psdStart: 'BD', labels: L_SLIME }),
  grp({ sheet: 'Hydrocyclone', stream: 'HCU', name: 'HC Underflow', sample: 'BR', chemCols: chemMap('BT', CHEM5), pd: 'BZ', psdStart: 'CA', labels: L_SLIME }),
  grp({ sheet: 'IOPP Fines (18TC001)', stream: 'IPFO', name: 'IOPP Fines 18TC001', sample: 'C', chemCols: chemMap('E', CHEM5), moist: 'K', psdStart: 'L', labels: L_F12 }),
  grp({ sheet: 'IOPP Slime', stream: 'IPSL', name: 'IOPP Slime', sample: 'C', chemCols: chemMap('E', CHEM5), solid: 'J', pd: 'K', psdStart: 'L', labels: L_SLIME }),
  grp({ sheet: 'IOPP Fines (PSP)', stream: 'IPLT', name: 'IOPP Tele-stacker (IPLT)', sample: 'AC', chemCols: chemMap('AE', CHEM5), moist: 'AK', psdStart: 'AL', labels: L_F12_5 }),
  grp({ sheet: 'IOPP Fines (PSP)', stream: 'IPPSP', name: 'IOPP Plough feeder (IPPSP)', sample: 'BA', chemCols: chemMap('BC', CHEM5), moist: 'BI', psdStart: 'BJ', labels: L_F12 }),
  grp({ sheet: 'Hydro-cyclone IOPP', stream: 'IPHCC', name: 'IOPP HC Concentrate', sample: 'C', chemCols: chemMap('E', CHEM5), moist: 'J', psdStart: 'K', labels: L_SLIME }),
  grp({ sheet: 'Hydro-cyclone IOPP', stream: 'IPHCF', name: 'IOPP HC Feed', sample: 'Y', chemCols: chemMap('AA', CHEM5), pd: 'AF', psdStart: 'AG', labels: L_SLIME }),
  grp({ sheet: 'Hydro-cyclone IOPP', stream: 'IPHCO', name: 'IOPP HC Overflow', sample: 'AS', chemCols: chemMap('AU', CHEM5), pd: 'AZ', psdStart: 'BA', labels: L_SLIME }),
  grp({ sheet: 'Hydro-cyclone IOPP', stream: 'IPHCU', name: 'IOPP HC Underflow', sample: 'BO', chemCols: chemMap('BQ', CHEM5), pd: 'BV', psdStart: 'BW', labels: L_SLIME }),
  grp({ sheet: 'Hydro-cyclone IOPP', stream: 'IPHDU', name: 'IOPP Dewatering U/F', sample: 'CJ', chemCols: chemMap('CL', CHEM5), pd: 'CQ', psdStart: 'CR', labels: L_SLIME }),
  grp({ sheet: 'NDC-20 (BD)', stream: 'NDC20', name: 'NDC-20 Dry Fines (BD)', sample: null, mt: 'C', mtKey: 'ndc20', chemCols: chemMap('D', CHEM5), moist: 'I', psdStart: 'J', labels: L_F12 }),
  grp({ sheet: '500 TPH', stream: 'TPH500', name: '500 TPH Dry Fines', sample: null, mt: 'C', mtKey: 'tph500', chemCols: chemMap('E', CHEM5), moist: 'J', psdStart: 'K', labels: L_F12 }),
  grp({ sheet: 'NDC-21 (BD)', stream: 'NDC21', name: 'NDC-21 Dry Fines', sample: null, mt: 'C', mtKey: 'ndc21', chemCols: chemMap('D', CHEM5), moist: 'J', psdStart: 'K', labels: L_F12 }),
  grp({ sheet: 'WF-1 (RF)', stream: 'WF1', name: 'WF-1 Return Fines', sample: null, mt: 'C', mtKey: 'wf1', chemCols: chemMap('D', CHEM5), moist: 'J', psdStart: 'K', labels: L_F12 }),
];
const CS_PLANTS = [
  { id: 'ISS', prefix: 'ISS_', name: 'ISS (Noamundi)', groups: [
    { mat: 'CF', sample: 'Z', mt: 'AA', chemCols: chemMap('AB', CHEM7), moist: 'AI', psdStart: 'AJ', labels: L_CS_F10 },
    { mat: 'SF', sample: 'AW', mt: 'AX', chemCols: chemMap('AY', CHEM7), moist: 'BF', psdStart: 'BG', labels: L_CS_F10 }] },
  { id: 'SANDVIK', prefix: 'Sandvik_', name: 'Sandvik (Katamati)', groups: [
    { mat: 'CLO', sample: 'C', mt: 'D', chemCols: chemMap('E', CHEM7), moist: 'L', psdStart: 'M', labels: L_CS_CLO },
    { mat: 'CF', sample: 'Z', mt: 'AA', chemCols: chemMap('AB', CHEM7), moist: 'AI', psdStart: 'AJ', labels: L_CS_F10 },
    { mat: 'SF', sample: 'AW', mt: 'AX', chemCols: chemMap('AY', CHEM7), moist: 'BF', psdStart: 'BG', labels: L_CS_F10 }] },
  { id: 'METSO_KTM', prefix: 'Metso(KTM)_', name: 'Metso (Katamati)', groups: [
    { mat: 'CLO', sample: 'C', mt: 'D', chemCols: chemMap('E', CHEM7), moist: 'L', psdStart: 'M', labels: L_CS_CLO },
    { mat: 'CF', sample: 'Z', mt: 'AA', chemCols: chemMap('AB', CHEM7), moist: 'AI', psdStart: 'AJ', labels: L_CS_F10 },
    { mat: 'SF', sample: 'AW', mt: 'AX', chemCols: chemMap('AY', CHEM7), moist: 'BF', psdStart: 'BG', labels: L_CS_F10 }] },
  { id: 'METSO_NIM', prefix: 'Metso(NIM)_', name: 'Metso LT (Noamundi)', groups: [
    { mat: 'CF', sample: 'C', mt: 'D', chemCols: chemMap('E', CHEM7), moist: 'L', psdStart: 'M', labels: L_F12 },
    { mat: 'SF', sample: 'AB', mt: 'AC', chemCols: chemMap('AD', CHEM7), moist: 'AK', psdStart: 'AL', labels: L_F12 }] },
];
CS_PLANTS.forEach(p => p.groups.forEach(gq => { gq.plant = p.id; gq.stream = p.id + '.' + gq.mat; gq.name = p.name + ' ' + gq.mat; }));

/* Plant Production (one row per day: row 5+d) */
const PP_MAP = [
  ['B', 'lrpRunHr', 'A', 1], ['C', 'lrpRunHr', 'B', 1], ['D', 'lrpRunHr', 'C', 1],
  ['F', 'rom', 'A'], ['G', 'rom', 'B'], ['H', 'rom', 'C'],
  ['J', 'oversize', 'A'], ['K', 'oversize', 'B'], ['L', 'oversize', 'C'],
  ['N', 'sized', 'A'], ['O', 'sized', 'B'], ['P', 'sized', 'C'],
  ['R', 'clf', 'A'], ['S', 'clf', 'B'], ['T', 'clf', 'C'],
  ['Z', 'wetFines', 'A'], ['AA', 'wetFines', 'B'], ['AB', 'wetFines', 'C'],
  ['AD', 'totalLoss', 'A'], ['AE', 'totalLoss', 'B'], ['AF', 'totalLoss', 'C'],
  ['AH', 'jigFeed', 'A'], ['AI', 'jigFeed', 'B'], ['AJ', 'jigFeed', 'C'],
  ['AL', 'jigConc', 'A'], ['AM', 'jigConc', 'B'], ['AN', 'jigConc', 'C'],
  ['AP', 'jigRej', 'A'], ['AQ', 'jigRej', 'B'], ['AR', 'jigRej', 'C'],
  ['AT', 'jigRunHr', 'A', 1], ['AU', 'jigRunHr', 'B', 1], ['AV', 'jigRunHr', 'C', 1],
  ['BB', 'hcRec', 'A'], ['BC', 'hcRec', 'B'], ['BD', 'hcRec', 'C'],
];
const PP_LABEL = { lrpRunHr: 'LRP run hours', rom: 'ROM processed (C3B+C3C)', oversize: 'Oversize produced (C6)', sized: 'Sized ore (W-5)', clf: 'Classifier fines (W-4)', wetFines: 'Wet fines (CLF + HC rec.)', totalLoss: 'Slime/total loss', jigFeed: 'Jig feed (FC-11)', jigConc: 'Jig concentrate (FC-12)', jigRej: 'Jig reject', jigRunHr: 'Jig run hours', hcRec: 'H.C. recovery (FC-14)' };

/* ================= COMPUTE ================= */
function newCellList() { return []; }
function addCell(list, book, sheet, col, row, v, src, label, kind) { list.push({ book, sheet, ref: col + row, col, row, v: (typeof v === 'number') ? r6(v) : v, src, label, kind: kind || 'num' }); }

/* Build per-stream shift data from physical + LIMS (+ screen for dry) */
function streamData(ctx) {
  const { phys, lims, screen, date } = ctx; const S = {};
  const lim = ctx.limsIdx;
  const look = id => { if (!lim) return null; const k = sampleKey(id); let r = lim.get(k); if ((!r || !r.hasChem) && lim.loose) { const a = (lim.loose.get(looseKey(k)) || []).filter(x => { const p1 = k.split('#')[0], p2 = x.key.split('#')[0]; return p1 !== p2 && (p1.startsWith(p2) || p2.startsWith(p1)); }); if (a.length === 1) { r = a[0]; r.looseMatch = true; } } return r; };
  const chemFor = ids => { const found = [], miss = []; ids.forEach(id => { const r = look(id); if (r && r.hasChem) found.push(r); else miss.push(id); }); const chem = {}; if (found.length) CHEM7.forEach(k => chem[k] = r6(mean(found.map(f => f.chem[k])))); return { chem: found.length ? chem : null, found, miss }; };
  const put = (id, sh, o) => { S[id] = S[id] || {}; S[id][sh] = o; };
  ['ol1', 'ioppPhys'].forEach(which => {
    const P = phys[which]; if (!P) return;
    for (const sec of P.sections) {
      const id = streamOfSection(sec.name, which); if (!id) continue;
      for (const sh of SH) {
        const rows = sec.rows.filter(r => r.shift === sh); if (!rows.length) continue;
        const ids = rows.map(r => r.sample).filter(Boolean);
        const nr = rows.every(r => r.notRunning);
        const c = chemFor(ids);
        put(id, sh, { samples: ids, notRunning: nr, chem: c.chem, chemMissing: c.miss, d: r6(mean(rows.map(r => r.d))), dKind: sec.dKind, solid: r6(mean(rows.map(r => r.solid))), psd: avgPSD(rows.map(r => r.psd)), src: which });
      }
    }
    for (const r of P.cs || []) {
      const plant = r.plant === 'METSO' ? (which === 'ioppPhys' ? 'METSO_NIM' : 'METSO_KTM') : r.plant;
      const id = plant + '.' + r.mat; const prev = S[id] && S[id][r.shift];
      const ids = (prev ? prev.samples : []).concat(r.sample ? [r.sample] : []);
      const c = chemFor(ids);
      const psdL = (prev && prev._psds ? prev._psds : []).concat(r.psd ? [r.psd] : []);
      const ms = (prev && prev._ms ? prev._ms : []).concat([r.moist]);
      put(id, r.shift, { samples: ids, notRunning: r.notRunning && (!prev || prev.notRunning), chem: c.chem, chemMissing: c.miss, d: r6(mean(ms)), dKind: 'moist', psd: avgPSD(psdL), _psds: psdL, _ms: ms, src: which });
    }
  });
  // Dry fines from screen report (sample->date/shift map) + LIMS
  const dryIds = { NDC20: { A: [], B: [], C: [] }, TPH500: { A: [], B: [], C: [] } }; const dryRows = { NDC20: { A: [], B: [], C: [] }, TPH500: { A: [], B: [], C: [] } };
  let drySrc = null;
  if (screen) {
    drySrc = 'screen';
    for (const r of screen.rows) { if (!sameDay(r.date, date)) continue; const st = screenStream(r); if (!st) continue; if (r.sample) dryIds[st][r.shift].push(r.sample); dryRows[st][r.shift].push(r); }
  } else if (ctx.limsList) {
    drySrc = 'lims-tag';
    // Fallback: LIMS shift tags (A1..C2) + prepared time -> production date
    for (const rec of ctx.limsList) {
      if (!rec.tag || !rec.prepared) continue; const L = (rec.key.match(/^[A-Z]+/) || [''])[0];
      const st = L === 'BD' ? 'NDC20' : (L === 'DF' || L === 'DFN') ? 'TPH500' : null; if (!st) continue;
      const pd = prodDateFromTag(rec.tag, rec.prepared); if (sameDay(pd, date)) dryIds[st][rec.tag.shift].push(rec.id);
    }
  }
  for (const st of ['NDC20', 'TPH500']) for (const sh of SH) {
    const ids = dryIds[st][sh]; const rows = dryRows[st][sh];
    if (!ids.length && !rows.length) continue;
    const c = chemFor(ids);
    let psdRows = rows.filter(r => r.psd); const cnt = r => r.psd.filter(x => x.v !== null && x.v > 0).length; const mx = Math.max(0, ...psdRows.map(cnt)); psdRows = psdRows.filter(r => cnt(r) >= mx - 1);
    const moist = psdRows.length ? mean(psdRows.map(r => r.moist)) : mean(rows.map(r => r.moist));
    put(st, sh, { samples: ids, chem: c.chem, chemMissing: c.miss, d: r6(moist), dKind: 'moist', psd: avgPSD(psdRows.map(r => r.psd)), src: drySrc });
  }
  return S;
}
/* production date from LIMS shift tag + prepared time: sample is prepared after its half-shift ends */
function prodDateFromTag(tag, t) {
  const halfEnd = { A1: 10, A2: 14, B1: 18, B2: 22, C1: 26, C2: 30 }[tag.shift + tag.half];
  const base = new Date(t.getFullYear(), t.getMonth(), t.getDate());
  for (let back = 0; back <= 2; back++) { const D = new Date(base); D.setDate(D.getDate() - back); const end = new Date(D.getTime() + halfEnd * 3600e3); if (end <= new Date(t.getTime() + 30 * 60e3)) return D; }
  return null;
}

function compute(ctx) {
  /* ctx: {date, src:{dpr,ioppProd,bbin,lims:[...],ol1,ioppPhys,screen,csProd,bbm:{...}}, manual:{}} */
  const date = ctx.date; const d = date.getDate(); const src = ctx.src || {}; const man = ctx.manual || {};
  const limsList = [].concat(...(src.lims || []).map(x => x.recs || []));
  const limsIdx = limsIndex(limsList);
  const streams = streamData({ phys: { ol1: src.ol1, ioppPhys: src.ioppPhys }, screen: src.screen, date, limsIdx, limsList });
  const cells = newCellList(); const notes = []; const missing = [];
  const blockRow = s => 6 + 4 * (d - 1) + SH.indexOf(s);
  const ppRow = 5 + d;
  const mv = k => { const v = num(man[k]); return v === null ? null : v; };
  const bbm = src.bbm || {}; const key = ymd(date);

  /* ---- Plant Production ---- */
  const dpr = src.dpr && src.dpr.ok ? src.dpr : null;
  if (!dpr) missing.push({ what: 'PP1 Daily Production Report', impact: 'Plant Production: LRP tonnages, jig, H.C., run hours, DC-4' });
  for (const [col, key2, sh, dp] of PP_MAP) {
    const o = dpr && dpr.v[key2]; let v = o ? o[sh] : null; if (v !== null && dp) v = rnd(v, dp);
    addCell(cells, 'OPR', 'Plant Production', col, ppRow, v === null && dpr ? 0 : v, dpr ? 'Daily Production Report' : 'missing', PP_LABEL[key2] + ' ' + sh);
  }
  { const v = dpr && dpr.v.dryRom ? dpr.v.dryRom.T : null; addCell(cells, 'OPR', 'Plant Production', 'BF', ppRow, v, dpr ? 'Daily Production Report' : 'missing', 'DCM (DC-4) dry ROM, day'); }
  // LD(S) – no source
  SH.forEach((sh, i) => { const v = mv('ld.' + sh); if (v !== null) addCell(cells, 'OPR', 'Plant Production', ['V', 'W', 'X'][i], ppRow, v, 'manual', 'LD (S) ' + sh); });
  // IOPP
  const ip = src.ioppProd && src.ioppProd.ok ? src.ioppProd : null;
  if (!ip) missing.push({ what: 'IOPP Production Report', impact: 'IOPP fines, slime loss, H.C. feed/concentrate, IOPP ROM' });
  const ipv = (k, sh) => ip && ip.v[k] ? ip.v[k][sh] : null;
  SH.forEach((sh, i) => {
    addCell(cells, 'OPR', 'Plant Production', ['BH', 'BI', 'BJ'][i], ppRow, ip ? rnd(ipv('fines', sh) || 0, 1) : null, ip ? 'IOPP Production Report' : 'missing', 'IOPP fines 18TC001 ' + sh);
    addCell(cells, 'OPR', 'Plant Production', ['BL', 'BM', 'BN'][i], ppRow, ip ? rnd(ipv('slime', sh) || 0, 0) : null, ip ? 'IOPP Production Report' : 'missing', 'IOPP slime loss ' + sh);
    addCell(cells, 'OPR', 'Plant Production', ['CA', 'CB', 'CC'][i], ppRow, ip ? rnd(ipv('hcFeed', sh) || 0, 0) : null, ip ? 'IOPP Production Report' : 'missing', 'IOPP H.C. feed ' + sh);
    addCell(cells, 'OPR', 'Plant Production', ['CD', 'CE', 'CF'][i], ppRow, ip ? rnd(ipv('hcConc', sh) || 0, 0) : null, ip ? 'IOPP Production Report' : 'missing', 'IOPP H.C. concentrate ' + sh);
  });
  if (ip) {
    const rom = ip.v.rom && ip.v.rom.T, prod = ip.v.fines && ip.v.fines.T, hc = ip.v.hcConc && ip.v.hcConc.T, sl = ip.v.slime && ip.v.slime.T;
    addCell(cells, 'OPR', 'Plant Production', 'BP', 42 + d, rnd(rom, 0), 'IOPP Production Report', 'IOPP ROM processed (t)');
    addCell(cells, 'OPR', 'Plant Production', 'BQ', 42 + d, rnd(prod, 0), 'IOPP Production Report', 'IOPP production (t)');
    addCell(cells, 'OPR', 'Plant Production', 'BR', 42 + d, rom ? rnd(hc / rom, 4) : null, 'IOPP Production Report', 'IOPP H.C. recovery (fraction of ROM)');
    addCell(cells, 'OPR', 'Plant Production', 'BS', 42 + d, rom ? rnd(sl / rom, 4) : null, 'IOPP Production Report', 'IOPP slime loss (fraction of ROM)');
  }
  // Telestacker / plough feeder: BBIN day sheet, else bottom-bin IOPP sheet, else manual
  const bb = src.bbin && src.bbin.ok ? src.bbin : null; const bbmI = bbm.IOPP && bbm.IOPP[key];
  SH.forEach((sh, i) => {
    let t = null, p = null, ts = 'missing', ps = 'missing';
    const bmHasShift = bbmI && ['tele1', 'tele2', 'plough'].some(k => bbmI[k] && bbmI[k][sh] !== null && bbmI[k][sh] !== undefined);
    if (bmHasShift) { t = ((bbmI.tele1 || {})[sh] || 0) + ((bbmI.tele2 || {})[sh] || 0); p = (bbmI.plough || {})[sh] || 0; ts = ps = 'Bottom-bin Daily Report (IOPP)'; }
    else if (bb) { t = (bb.v.tele1 ? bb.v.tele1[sh] || 0 : 0) + (bb.v.tele2 ? bb.v.tele2[sh] || 0 : 0); p = bb.v.plough ? bb.v.plough[sh] || 0 : 0; ts = ps = 'Logistics (BBIN) Daily Report'; }
    if (mv('tele.' + sh) !== null) { t = mv('tele.' + sh); ts = 'manual'; } if (mv('plough.' + sh) !== null) { p = mv('plough.' + sh); ps = 'manual'; }
    addCell(cells, 'OPR', 'Plant Production', ['BU', 'BV', 'BW'][i], ppRow, t, ts, 'Tele-stacker (IPLT, 18CV007) ' + sh);
    addCell(cells, 'OPR', 'Plant Production', ['BX', 'BY', 'BZ'][i], ppRow, p, ps, 'Plough feeder (IPPSP, 18CV008) ' + sh);
  });
  if (!src.bbm) missing.push({ what: 'Bottom-bin Daily Report', impact: 'NDC-20 & 500 TPH tonnage, chemistry and PSD; NDC-21 / WF-1; IOPP tele-stacker / plough-feeder split' + (bb ? ' (tonnages taken from the BBIN report meanwhile)' : '') });

  /* ---- Quality Balance predicted ROM (no source) ---- */
  [['dry', 'B'], ['lrp', 'N'], ['iopp', 'Z']].forEach(([k, c0]) => {
    const cols = colRange(c0, colLet(colNum(c0) + 5)); const fields = ['mt', 'Fe', 'SiO2', 'Al2O3', 'P', 'K2O'];
    fields.forEach((f, i) => { const v = mv('pred.' + k + '.' + f); addCell(cells, 'OPR', 'Quality Balance ', cols[i], ppRow, v, v === null ? 'missing' : 'manual', 'Predicted ' + k.toUpperCase() + ' ROM ' + f); });
  });

  /* ---- Quality block sheets ---- */
  const dryMT = { ndc20: bb && bb.v.ndc12 ? bb.v.ndc12 : null, tph500: bb && bb.v.tph500 ? bb.v.tph500 : null };
  const bbmT = { NDC20: bbm.NDC20, TPH500: bbm.TPH500, NDC21: bbm.NDC21, WF1: bbm.WF1 };
  for (const G of OPR_GROUPS) {
    for (const sh of SH) {
      const row = blockRow(sh); let S = streams[G.stream] && streams[G.stream][sh];
      let srcName = S ? srcLabel(S.src) : null;
      // bottom-bin daily report is the primary source for dry-plant quality (NDC-20/21, 500 TPH, WF-1); Screen+LIMS is the fallback
      const bm = bbmT[G.stream] && bbmT[G.stream][key] && bbmT[G.stream][key][sh];
      const bmHas = bm && (Object.keys(bm.chem).some(k => bm.chem[k] !== null) || bm.psd);
      if (bmHas) {
        const alt = S; S = { samples: alt ? alt.samples : [], chem: Object.keys(bm.chem).some(k => bm.chem[k] !== null) ? bm.chem : (alt ? alt.chem : null), d: bm.moist !== null ? bm.moist : (alt ? alt.d : null), dKind: 'moist', psd: bm.psd || (alt ? alt.psd : null), chemMissing: [], alt };
        srcName = 'Bottom-bin Daily Report';
      }
      // tonnage for dry sheets
      if (G.mt) {
        let v = null, s2 = 'missing';
        if (bm && bm.mt !== null) { v = bm.mt; s2 = 'Bottom-bin Daily Report'; }
        else if (G.mtKey === 'ndc20' && dryMT.ndc20) { v = dryMT.ndc20[sh] || 0; s2 = 'Logistics (BBIN) Daily Report'; }
        else if (G.mtKey === 'tph500' && dryMT.tph500) { v = dryMT.tph500[sh] || 0; s2 = 'Logistics (BBIN) Daily Report'; }
        if (mv(G.mtKey + '.' + sh) !== null) { v = mv(G.mtKey + '.' + sh); s2 = 'manual'; }
        if (v !== null || G.mtKey === 'ndc20' || G.mtKey === 'tph500') addCell(cells, 'OPR', G.sheet, G.mt, row, v, s2, G.name + ' tonnage ' + sh, 'mt');
      }
      if (!S) continue;
      writeQuality(cells, 'OPR', G, row, sh, S, srcName);
    }
  }

  /* ---- C&S ---- */
  const csp = src.csProd && src.csProd.ok ? src.csProd.byDate[key] : null;
  if (src.csProd && src.csProd.ok && !csp) notes.push('C&S product report has no row for ' + fmtDate(date) + '.');
  for (const P of CS_PLANTS) {
    for (const G of P.groups) {
      for (const sh of SH) {
        const row = blockRow(sh);
        let mt = null, ms = 'missing';
        if (P.id === 'METSO_NIM') { mt = mv('nim.' + G.mat + '.' + sh); ms = mt === null ? 'missing' : 'manual'; }
        else if (csp && csp[P.id]) { const v = csp[P.id][sh + '.' + G.mat]; mt = v === undefined ? null : v; ms = 'C&S Product Report'; }
        if (mv('cs.' + P.id + '.' + G.mat + '.' + sh) !== null) { mt = mv('cs.' + P.id + '.' + G.mat + '.' + sh); ms = 'manual'; }
        addCell(cells, 'CS', P.prefix, G.mt, row, mt, ms, G.name + ' tonnage ' + sh, 'mt');
        const S = streams[G.stream] && streams[G.stream][sh];
        if (S) writeQuality(cells, 'CS', G, row, sh, S, srcLabel(S.src));
      }
    }
  }
  if (!src.csProd) missing.push({ what: 'C&S Product Report (shift-wise)', impact: 'ISS / Sandvik / Metso KTM tonnage' });
  if (!src.ol1) missing.push({ what: 'OL-1 Product Analysis Report', impact: 'LRP + ISS/Sandvik/Metso KTM sample numbers, moisture, PSD' });
  if (!src.ioppPhys) missing.push({ what: 'IOPP Product Analysis Report', impact: 'IOPP + Metso NIM sample numbers, moisture, PSD' });
  if (!limsList.length) missing.push({ what: 'LIMS chemistry reports', impact: 'All chemical analysis' });


  return { date, d, cells, streams, notes, missing, limsCount: limsList.length };
}
function srcLabel(s) { return { ol1: 'OL-1 report + LIMS', ioppPhys: 'IOPP report + LIMS', screen: 'Screen report + LIMS', 'lims-tag': 'LIMS (shift tag)' }[s] || s || ''; }
function writeQuality(cells, book, G, row, sh, S, srcName) {
  const sheet = G.sheet || CS_PLANTS.find(p => p.id === G.plant).prefix;
  if (G.sample && S.samples && S.samples.length) addCell(cells, book, sheet, G.sample, row, S.samples.join(' + '), srcName, G.name + ' sample ' + sh, 'text');
  if (S.chem) for (const k in G.chemCols) addCell(cells, book, sheet, G.chemCols[k], row, S.chem[k] === undefined ? null : S.chem[k], srcName, G.name + ' ' + k + ' ' + sh, 'chem');
  if (G.moist && S.dKind === 'moist' && S.d !== null) addCell(cells, book, sheet, G.moist, row, S.d, srcName, G.name + ' moisture ' + sh, 'moist');
  if (G.pd && S.dKind === 'pd' && S.d !== null) addCell(cells, book, sheet, G.pd, row, S.d, srcName, G.name + ' pulp density ' + sh, 'pd');
  if (G.solid && S.solid !== null && S.solid !== undefined) addCell(cells, book, sheet, G.solid, row, S.solid, srcName, G.name + ' % solid ' + sh, 'solid');
  if (S.psd) { const vals = rebin(S.psd, G.labels); const cols = psdCols(G.psdStart, G.labels); if (vals) vals.forEach((v, i) => addCell(cells, book, sheet, cols[i], row, v, srcName, G.name + ' ' + G.labels[i] + ' ' + sh, 'psd')); }
}
/* Resolve the C&S sheet prefix to the actual sheet name for the month */
function csSheetName(names, prefix, date) {
  const mon = MONTHS[date.getMonth()];
  const cands = names.filter(n => n.toUpperCase().startsWith(prefix.toUpperCase()));
  const hit = cands.find(n => { const suf = n.slice(prefix.length).trim().toUpperCase(); return suf.length >= 3 && mon.startsWith(suf.slice(0, 3)) && mon.startsWith(suf.replace(/[^A-Z]/g, '').slice(0, Math.min(suf.length, mon.length))); });
  return hit || cands.find(n => n.toUpperCase().includes(mon.slice(0, 3))) || null;
}

/* Sheet -> grid (dates as local Date objects, no timezone drift) */
function gridFromSheet(XLSX, ws) {
  if (!ws || !ws['!ref']) return [];
  const R = XLSX.utils.decode_range(ws['!ref']); const g = [];
  for (let r = 0; r <= R.e.r; r++) {
    const row = [];
    for (let c = 0; c <= R.e.c; c++) {
      const cl = ws[XLSX.utils.encode_cell({ r, c })];
      if (!cl || cl.v === undefined || cl.v === null) { row.push(null); continue; }
      let v = cl.v;
      if (cl.t === 'n' && cl.z && XLSX.SSF.is_date(cl.z)) { const p = XLSX.SSF.parse_date_code(v); if (p) v = new Date(p.y, p.m - 1, p.d, p.H, p.M, Math.round(p.S)); }
      else if (cl.t === 'n' && cl.w && v > 20000 && v < 80000 && /[A-Za-z]{3,}.*\d{4}|\d{1,2}[\/.\-]\d{1,2}[\/.\-]\d{2,4}|\d{4}-\d{2}-\d{2}/.test(cl.w)) { const p = XLSX.SSF.parse_date_code(v); if (p) v = new Date(p.y, p.m - 1, p.d, p.H, p.M, Math.round(p.S)); }
      else if (cl.t === 'd' && v instanceof Date) v = new Date(v.getFullYear(), v.getMonth(), v.getDate(), v.getHours(), v.getMinutes());
      else if (cl.t === 'e') v = cl.w || '#ERR';
      row.push(v);
    }
    g.push(row);
  }
  return g;
}
const API = { gridFromSheet, looseKey, SH, CHEM5, CHEM7, num, txt, norm, rnd, r6, mean, sum, ymd, fmtDate, sameDay, parseDateAny, colNum, colLet, colRange, sampleKey, shiftTag, sizeOf, isSizeLabel, rebin, psdSum,
  parseDPR, parseIoppProd, parseBBIN, parseLIMS, limsIndex, parsePhys, parseScreen, parseCSProd, parseBBM, classifyBBM, streamOfSection, prodDateFromTag,
  OPR_GROUPS, CS_PLANTS, PP_MAP, compute, csSheetName, findDateNear, MONTHS, avgPSD };
if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.Core = API;
})(typeof window !== 'undefined' ? window : globalThis);
