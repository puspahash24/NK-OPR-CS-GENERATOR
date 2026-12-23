/* Checker for OPR and C&S workbooks (uses cached values read by SheetJS) */
(function (root) {
'use strict';
const C = (typeof module !== 'undefined' && module.exports) ? require('./core.js') : root.Core;
const { SH, num, txt, colLet, colNum, colRange, sampleKey, rnd, mean } = C;
const RANGE = { Fe: [25, 70], SiO2: [0.1, 30], Al2O3: [0.1, 22], P: [0.003, 0.4], K2O: [0.001, 0.35], Mn: [0.001, 0.3], TiO2: [0.005, 2] };
/* product-family expectations for Fe (warn outside) */
const FE_EXPECT = { SO: [60, 69.5], CLF: [55, 67], WF: [55, 67], SL: [38, 62], JF: [52, 66], JC: [55, 67], JR: [35, 62], HCC: [50, 66], HCF: [38, 64], HCO: [35, 60], HCU: [42, 66],
  IPFO: [55, 67], IPSL: [40, 64], IPLT: [55, 67], IPPSP: [55, 67], IPHCC: [50, 66], IPHCF: [42, 66], IPHCO: [40, 62], IPHCU: [40, 66], IPHDU: [40, 66], NDC20: [58, 67], TPH500: [58, 67], NDC21: [58, 67], WF1: [55, 67],
  CLO: [62, 69.5], CF: [56, 67.5], SF: [55, 67.5] };
function reader(XLSX, wb) {
  return {
    names: wb.SheetNames,
    has: s => !!wb.Sheets[s],
    get: (s, ref) => { const ws = wb.Sheets[s]; if (!ws) return null; const c = ws[ref]; if (!c) return null; if (c.t === 'e') return { err: c.w || '#ERR' }; return { v: c.v, t: c.t }; },
  };
}
function nv(x) { if (!x || x.err) return null; return num(x.v); }
function tv(x) { if (!x || x.err) return ''; return txt(x.v); }

function lastFilledDay(R, sheet, col, rowOf) { let last = 0; for (let d = 1; d <= 31; d++) { for (const sh of SH) { const v = nv(R.get(sheet, col + rowOf(d, sh))); if (v) last = d; } } return last; }

function readGroup(R, sheet, G, d, sh, mtCol) {
  const row = 6 + 4 * (d - 1) + SH.indexOf(sh);
  const o = { row, sample: G.sample ? tv(R.get(sheet, G.sample + row)) : '', mt: mtCol ? nv(R.get(sheet, mtCol + row)) : null, chem: {}, errs: [] };
  for (const k in G.chemCols) { const x = R.get(sheet, G.chemCols[k] + row); if (x && x.err) o.errs.push(G.chemCols[k] + row + ' ' + x.err); o.chem[k] = nv(x); }
  o.moist = G.moist ? nv(R.get(sheet, G.moist + row)) : null; o.pd = G.pd ? nv(R.get(sheet, G.pd + row)) : null; o.solid = G.solid ? nv(R.get(sheet, G.solid + row)) : null;
  const pc = C.colRange(G.psdStart, colLet(colNum(G.psdStart) + G.labels.length - 1)); o.psd = pc.map(c => nv(R.get(sheet, c + row)));
  o.hasChem = o.chem.Fe !== null && o.chem.Fe !== 0; o.hasPsd = o.psd.some(v => v !== null && v !== 0);
  return o;
}
function famOf(stream) { const p = stream.split('.'); return p.length > 1 ? p[1] : stream; }

function checkGroups(R, book, sheetOf, groups, lastDay, mtColOf, F) {
  for (const G of groups) {
    const sheet = sheetOf(G); if (!sheet || !R.has(sheet)) { F.push({ sev: 'warn', book, sheet: G.sheet || G.prefix, msg: 'Sheet not found in workbook' }); continue; }
    const series = []; const seen = new Map();
    for (let d = 1; d <= lastDay; d++) for (const sh of SH) {
      const o = readGroup(R, sheet, G, d, sh, mtColOf(G)); o.d = d; o.sh = sh; series.push(o);
      const loc = { book, sheet, day: d, shift: sh, stream: G.name };
      const at = col => Object.assign({ ref: col + o.row }, loc);
      o.errs.forEach(e => F.push(Object.assign(at(e.split(' ')[0].replace(/\d+$/, '')), { sev: 'error', msg: 'Excel error value ' + e })));
      // mt w/o chem, chem w/o mt — only when the stream has a tonnage column in this sheet
      const mtc = mtColOf(G);
      const composite = ['IPSL', 'IPLT', 'IPPSP', 'IPHCC', 'IPHCF', 'IPHCO', 'IPHCU', 'IPHDU'].includes(G.stream) && sh === 'C';
      if (mtc && o.mt > 0 && !o.hasChem && !composite) F.push(Object.assign(at(G.chemCols.Fe), { sev: 'error', msg: 'Tonnage ' + rnd(o.mt, 1) + ' t but no chemical analysis — daily/monthly weighted averages will be understated' }));
      if (mtc && o.hasChem && !(o.mt > 0)) F.push(Object.assign(at(mtc), { sev: 'warn', msg: 'Chemistry present but tonnage is blank/zero — shift excluded from weighted average (check production figure)' }));
      if (!o.hasChem && !o.hasPsd) continue;
      // ranges
      for (const k in o.chem) { const v = o.chem[k]; const r = RANGE[k]; if (v === null || !r) continue; if (v < r[0] || v > r[1]) F.push(Object.assign(at(G.chemCols[k]), { sev: 'error', msg: k + ' = ' + v + ' outside plausible range ' + r[0] + '–' + r[1] })); }
      if (o.hasChem) {
        const fe = FE_EXPECT[famOf(G.stream)]; if (fe && (o.chem.Fe < fe[0] || o.chem.Fe > fe[1])) F.push(Object.assign(at(G.chemCols.Fe), { sev: 'warn', msg: 'Fe ' + o.chem.Fe + '% unusual for ' + G.name + ' (expected ' + fe[0] + '–' + fe[1] + ')' }));
        const tot = o.chem.Fe * 1.4297 + (o.chem.SiO2 || 0) + (o.chem.Al2O3 || 0) + (o.chem.P || 0) * 2.29;
        if (tot > 101.5) F.push(Object.assign(at(G.chemCols.Fe), { sev: 'error', msg: 'Chemistry does not close: Fe₂O₃+SiO₂+Al₂O₃+P₂O₅ = ' + rnd(tot, 1) + '% (>100%) — likely a typo' }));
        if (o.chem.Mn !== undefined && o.chem.K2O !== null && o.chem.Mn !== null && o.chem.K2O === o.chem.Mn && o.chem.K2O > 0) F.push(Object.assign(at(G.chemCols.K2O), { sev: 'info', msg: 'K2O equals Mn (' + o.chem.K2O + ') — check columns were not shifted' }));
      }
      if (o.hasPsd) { const s = o.psd.reduce((a, b) => a + (b || 0), 0); if (Math.abs(s - 100) > 0.6) F.push(Object.assign(at(G.psdStart), { sev: Math.abs(s - 100) > 3 ? 'error' : 'warn', msg: 'PSD fractions sum to ' + rnd(s, 2) + '% (should be 100)' })); }
      if (o.moist !== null && (o.moist < 0 || o.moist > 25)) F.push(Object.assign(at(G.moist), { sev: 'error', msg: 'Moisture ' + o.moist + '% outside 0–25' }));
      if (o.pd !== null && o.pd !== 0 && (o.pd < 1 || o.pd > 2.2)) F.push(Object.assign(at(G.pd), { sev: 'error', msg: 'Pulp density ' + o.pd + ' g/cc outside 1.0–2.2' }));
      // sample id checks
      if (o.sample) {
        const keys = o.sample.split(/\s*\+\s*/).map(sampleKey).filter(Boolean);
        for (const k of keys) { if (seen.has(k)) F.push(Object.assign(at(G.sample), { sev: 'warn', msg: 'Sample ' + o.sample + ' already used on day ' + seen.get(k).d + ' ' + seen.get(k).sh })); else seen.set(k, { d, sh }); }
        const m = o.sample.toUpperCase().match(/^(CLF|WF)\s*-\s*([ABC])\b/); if (m && G.stream === 'CLF' && m[2] !== sh) F.push(Object.assign(at(G.sample), { sev: 'error', msg: 'Sample ' + o.sample + ' is a ' + m[2] + '-shift sample but entered in ' + sh + ' shift row' }));
      }
    }
    // duplicates & outliers & serial continuity
    const withC = series.filter(o => o.hasChem);
    for (let i = 1; i < withC.length; i++) { const a = withC[i - 1], b = withC[i]; if (['Fe', 'SiO2', 'Al2O3', 'P'].every(k => a.chem[k] === b.chem[k])) F.push({ sev: 'warn', book, sheet, ref: G.chemCols.Fe + b.row, day: b.d, shift: b.sh, stream: G.name, msg: 'Chemistry identical to ' + a.d + '-' + a.sh + ' — possible copy-paste' }); }
    for (const k of ['Fe', 'SiO2', 'Al2O3']) {
      const vals = withC.map(o => o.chem[k]).filter(v => v !== null); if (vals.length < 8) continue;
      const med = median(vals); const mad = median(vals.map(v => Math.abs(v - med))) || 0.05;
      for (const o of withC) { const z = Math.abs(o.chem[k] - med) / (1.4826 * mad); if (z > 5) F.push({ sev: 'warn', book, sheet, ref: G.chemCols[k] + o.row, day: o.d, shift: o.sh, stream: G.name, msg: k + ' ' + o.chem[k] + ' is an outlier for the month (median ' + rnd(med, 2) + ')' }); }
    }
    if (G.sample && ['SO', 'CLF', 'SL', 'JF', 'JC', 'JR', 'HCC', 'HCF', 'HCO', 'IPFO'].includes(G.stream)) {
      let prev = null;
      for (const o of series) { const m = o.sample.match(/(\d+)\s*$/); if (!m) continue; const n = +m[1]; if (prev && n !== prev.n + 1 && n !== prev.n) F.push({ sev: 'info', book, sheet, ref: G.sample + o.row, day: o.d, shift: o.sh, stream: G.name, msg: 'Sample serial ' + o.sample + ' does not follow ' + prev.s + ' (gap or wrong row?)' }); prev = { n, s: o.sample }; }
    }
  }
}
function median(a) { const s = a.slice().sort((x, y) => x - y); const n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; }

function checkOPR(XLSX, wb, opts) {
  const R = reader(XLSX, wb); const F = []; const book = 'OPR';
  if (!R.has('Plant Production')) return [{ sev: 'error', book, msg: 'Sheet "Plant Production" not found — is this the Ore Processing Report?' }];
  const pp = (col, d) => nv(R.get('Plant Production', col + (5 + d)));
  let lastDay = 0; for (let d = 1; d <= 31; d++) if (pp('F', d) || pp('BF', d) || pp('BH', d)) lastDay = d;
  if (opts && opts.uptoDay) lastDay = Math.max(lastDay, opts.uptoDay);
  F.push({ sev: 'info', book, msg: 'Checked days 1–' + lastDay });
  for (let d = 1; d <= lastDay; d++) {
    const at = (ref, msg, sev) => F.push({ sev: sev || 'error', book, sheet: 'Plant Production', ref, day: d, msg });
    const empty = !pp('F', d) && !pp('BF', d) && !pp('BH', d); if (empty) { at('F' + (5 + d), 'No production entered for this day (plant shutdown?)', 'warn'); continue; }
    SH.forEach((sh, i) => {
      const c = k => colLet(colNum(k) + i); const r = 5 + d;
      const rom = pp(c('F'), d), so = pp(c('N'), d), wf = pp(c('Z'), d), jr = pp(c('AP'), d) || 0, tl = pp(c('AD'), d), clf = pp(c('R'), d), hc = pp(c('BB'), d) || 0, jf = pp(c('AH'), d) || 0, jc = pp(c('AL'), d) || 0;
      if (rom) { const bal = (so || 0) + (wf || 0) - jr + (tl || 0); if (Math.abs(bal - rom) > 3) at(c('F') + r, sh + ' shift mass balance: ROM ' + rom + ' ≠ SO ' + so + ' + Wet fines ' + wf + ' − Jig rej ' + jr + ' + Loss ' + tl + ' = ' + bal); }
      if (wf !== null && clf !== null && Math.abs(wf - clf - hc) > 2) at(c('Z') + r, sh + ': Wet fines ' + wf + ' ≠ Classifier fines ' + clf + ' + H.C. recovery ' + hc);
      if (jf && Math.abs(jf - jc - jr) > 2) at(c('AH') + r, sh + ': Jig feed ' + jf + ' ≠ Jig conc ' + jc + ' + Jig reject ' + jr);
      if (rom && so / rom > 0.7) at(c('N') + r, sh + ': Sized-ore recovery ' + rnd(100 * so / rom, 1) + '% looks too high', 'warn');
      if (rom && tl / rom > 0.3) at(c('AD') + r, sh + ': Loss ' + rnd(100 * tl / rom, 1) + '% of ROM looks too high', 'warn');
      const rh = pp(c('B'), d); if (rh > 8) at(c('B') + r, sh + ': LRP run hours ' + rh + ' > 8', 'error');
      const hf = pp(c('CA'), d), hcc = pp(c('CD'), d); if (hf && hcc > hf) at(c('CD') + r, sh + ': IOPP H.C. concentrate ' + hcc + ' > feed ' + hf);
    });
    const bp = nv(R.get('Plant Production', 'BP' + (42 + d))), fines = sumOf([pp('BH', d), pp('BI', d), pp('BJ', d)]), sl = sumOf([pp('BL', d), pp('BM', d), pp('BN', d)]);
    if (bp && fines !== null && Math.abs(bp - fines - sl) > Math.max(5, bp * 0.01)) at('BP' + (42 + d), 'IOPP ROM ' + bp + ' ≠ fines ' + rnd(fines, 1) + ' + slime ' + rnd(sl, 0), 'warn');
    // Quality balance predicted present?
    const qbAct = nv(R.get('Quality Balance ', 'T' + (5 + d))); const qbPred = nv(R.get('Quality Balance ', 'N' + (5 + d)));
    if (qbAct && !qbPred) F.push({ sev: 'warn', book, sheet: 'Quality Balance ', ref: 'N' + (5 + d), day: d, msg: 'Predicted LRP ROM quality not entered' });
    for (const [pc, ac, nm] of [['C', 'I', 'Dry ROM'], ['O', 'U', 'LRP ROM'], ['AA', 'AG', 'IOPP ROM']]) {
      const p = nv(R.get('Quality Balance ', pc + (5 + d))), a = nv(R.get('Quality Balance ', ac + (5 + d)));
      if (p && a && Math.abs(p - a) > 2) F.push({ sev: 'info', book, sheet: 'Quality Balance ', ref: ac + (5 + d), day: d, msg: nm + ': predicted Fe ' + p + ' vs actual ' + a + ' (Δ ' + rnd(a - p, 2) + ')' });
    }
  }
  checkGroups(R, book, G => G.sheet, C.OPR_GROUPS, lastDay, G => G.mt || (G.stream === 'SO' ? 'D' : ['CLF', 'WF', 'SL', 'JF', 'HCC', 'IPFO', 'IPSL'].includes(G.stream) ? 'D' : G.stream === 'JC' ? 'Y' : G.stream === 'JR' ? 'AT' : G.stream === 'IPLT' ? 'AD' : G.stream === 'IPPSP' ? 'BB' : G.stream === 'IPHCC' ? 'D' : G.stream === 'IPHCF' ? 'Z' : null), F);
  // Excel errors in totals/summary rows of key sheets
  for (const [s, rows, cols] of [['Plant Production', [37, 74], colRange('B', 'CI')], ['Quality Balance ', [37], colRange('B', 'CK')]]) for (const r of rows) for (const c of cols) { const x = R.get(s, c + r); if (x && x.err && x.err !== '#REF!') F.push({ sev: 'warn', book, sheet: s, ref: c + r, msg: 'Excel error ' + x.err + ' in total row' }); }
  return F;
}
function sumOf(a) { const b = a.filter(x => x !== null); return b.length ? b.reduce((s, x) => s + x, 0) : null; }

function checkCS(XLSX, wb, date, opts) {
  const R = reader(XLSX, wb); const F = []; const book = 'CS';
  const groups = []; C.CS_PLANTS.forEach(P => P.groups.forEach(G => groups.push(Object.assign({ prefix: P.prefix }, G))));
  const sheetOf = G => C.csSheetName(R.names, G.prefix, date);
  let lastDay = 0;
  for (const G of groups) { const s = sheetOf(G); if (!s) continue; for (let d = 1; d <= 31; d++) for (const sh of SH) { const r = 6 + 4 * (d - 1) + SH.indexOf(sh); if (nv(R.get(s, G.mt + r)) || nv(R.get(s, G.chemCols.Fe + r))) lastDay = Math.max(lastDay, d); } }
  if (opts && opts.uptoDay) lastDay = Math.max(lastDay, opts.uptoDay);
  F.push({ sev: 'info', book, msg: 'Checked ' + C.MONTHS[date.getMonth()] + ' sheets, days 1–' + lastDay });
  checkGroups(R, book, sheetOf, groups, lastDay, G => G.mt, F);
  // monthly averages in Quality Balance
  const qb = R.names.find(n => /QUALITY\s*BALANCE/i.test(n) && n.toUpperCase().includes(C.MONTHS[date.getMonth()].slice(0, 3)));
  if (qb) {
    const pairs = [['C', 'ISS CF'], ['I', 'ISS SF'], ['W', 'Sandvik CLO'], ['AC', 'Sandvik CF'], ['AI', 'Sandvik SF'], ['BC', 'Metso KTM CLO'], ['BI', 'Metso KTM CF'], ['BO', 'Metso KTM SF'], ['CI', 'Metso NIM CF'], ['CO', 'Metso NIM SF']];
    for (const [c, nm] of pairs) { const v = nv(R.get(qb, c + 37)); const fam = nm.split(' ').pop(); const e = FE_EXPECT[fam]; if (v && e && (v < e[0] || v > e[1])) F.push({ sev: 'error', book, sheet: qb, ref: c + 37, msg: 'Monthly average Fe for ' + nm + ' = ' + rnd(v, 2) + '% — distorted (usually a shift with tonnage but missing chemistry, or chemistry with missing tonnage)' }); }
  }
  return F;
}
/* Compare workbook cells against values derived from the source reports for the selected date */
function reconcile(XLSX, wb, cells, book, date) {
  const R = reader(XLSX, wb); const F = [];
  for (const c of cells) {
    if (c.book !== book || c.v === null || c.v === undefined) continue;
    const sheet = book === 'CS' ? C.csSheetName(R.names, c.sheet, date) : c.sheet; if (!sheet) continue;
    const x = R.get(sheet, c.ref); const loc = { book, sheet, ref: c.ref, day: date.getDate(), stream: c.label };
    if (!x || x.v === '' || x.v === null) { continue; }
    if (x.err) { F.push(Object.assign(loc, { sev: 'error', msg: 'Excel error ' + x.err + '; source value ' + c.v })); continue; }
    if (c.kind === 'text') { const a = String(x.v).split(/\s*\+\s*/).map(sampleKey), b = String(c.v).split(/\s*\+\s*/).map(sampleKey); if (a[0] && b[0] && a[0] !== b[0] && !b.includes(a[0])) F.push(Object.assign(loc, { sev: 'warn', msg: 'Sample "' + x.v + '" in report, source lists "' + c.v + '"' })); continue; }
    const a = num(x.v); if (a === null) continue;
    const tol = c.kind === 'mt' ? 1 : c.kind === 'psd' ? 0.06 : c.kind === 'moist' ? 0.06 : 0.0051;
    if (Math.abs(a - c.v) > tol) F.push(Object.assign(loc, { sev: 'error', msg: c.label + ': report has ' + a + ', source gives ' + c.v + ' (' + c.src + ')' }));
  }
  return F;
}
const API = { checkOPR, checkCS, reconcile };
if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.Check = API;
})(typeof window !== 'undefined' ? window : globalThis);
