/* Write values into an existing .xlsx without disturbing formatting/formulas (edits input cells only). */
(function (root) {
'use strict';
const NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const RNS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
function colIdx(ref) { const L = ref.match(/^[A-Z]+/)[0]; let n = 0; for (const ch of L) n = n * 26 + ch.charCodeAt(0) - 64; return n; }
function rowNum(ref) { return +ref.match(/\d+$/)[0]; }
function kids(el, name) { const out = []; for (let n = el.firstChild; n; n = n.nextSibling) if (n.nodeType === 1 && (n.localName || n.nodeName.replace(/^.*:/, '')) === name) out.push(n); return out; }
function first(el, name) { return kids(el, name)[0] || null; }
async function patchXlsx(buf, edits, opts) {
  const { JSZip, DOMParser, XMLSerializer } = opts.libs; const onlyBlank = !!opts.onlyBlank;
  const zip = await JSZip.loadAsync(buf);
  const P = s => new DOMParser().parseFromString(s, 'application/xml');
  const wbDoc = P(await zip.file('xl/workbook.xml').async('string'));
  const relDoc = P(await zip.file('xl/_rels/workbook.xml.rels').async('string'));
  const rels = {}; for (const r of relDoc.getElementsByTagName('Relationship')) rels[r.getAttribute('Id')] = r.getAttribute('Target');
  const sheetPath = {};
  for (const s of wbDoc.getElementsByTagName('sheet')) { const rid = s.getAttributeNS(RNS, 'id') || s.getAttribute('r:id'); let t = rels[rid]; if (!t) continue; t = t.startsWith('/') ? t.slice(1) : 'xl/' + t.replace(/^\.\//, ''); sheetPath[s.getAttribute('name')] = t; }
  const report = { written: 0, skippedFormula: [], skippedFilled: [], missingSheet: [], changed: [] };
  const bySheet = {}; for (const e of edits) (bySheet[e.sheet] = bySheet[e.sheet] || []).push(e);
  for (const sheet in bySheet) {
    const path = sheetPath[sheet]; if (!path || !zip.file(path)) { report.missingSheet.push(sheet); continue; }
    const doc = P(await zip.file(path).async('string'));
    const sd = doc.getElementsByTagName('sheetData')[0];
    const rowMap = new Map(); for (const r of kids(sd, 'row')) rowMap.set(+r.getAttribute('r'), r);
    const getRow = n => { let r = rowMap.get(n); if (r) return r; r = doc.createElementNS(NS, 'row'); r.setAttribute('r', n); let after = null; for (const [k, el] of rowMap) if (k > n && (!after || k < +after.getAttribute('r'))) after = el; sd.insertBefore(r, after); rowMap.set(n, r); return r; };
    for (const e of bySheet[sheet]) {
      if (e.v === null || e.v === undefined || e.v === '') continue;
      const rn = rowNum(e.ref), ci = colIdx(e.ref); const row = getRow(rn); row.removeAttribute('spans');
      let c = null, before = null;
      for (const x of kids(row, 'c')) { const xi = colIdx(x.getAttribute('r')); if (xi === ci) { c = x; break; } if (xi > ci) { before = x; break; } }
      if (c && first(c, 'f')) { report.skippedFormula.push(sheet + '!' + e.ref); continue; }
      if (c && onlyBlank && (first(c, 'v') || first(c, 'is'))) { const vv = first(c, 'v'); if (vv && vv.textContent !== '') { report.skippedFilled.push(sheet + '!' + e.ref); continue; } }
      if (!c) {
        c = doc.createElementNS(NS, 'c'); c.setAttribute('r', e.ref);
        // borrow style from the same column 4 rows up (previous day block) or 1 row up
        for (const up of [4, 1, 8]) { const pr = rowMap.get(rn - up); if (!pr) continue; const pc = kids(pr, 'c').find(x => colIdx(x.getAttribute('r')) === ci); if (pc && pc.getAttribute('s')) { c.setAttribute('s', pc.getAttribute('s')); break; } }
        row.insertBefore(c, before);
      }
      while (c.firstChild) c.removeChild(c.firstChild);
      if (typeof e.v === 'number') { c.removeAttribute('t'); const v = doc.createElementNS(NS, 'v'); v.textContent = String(e.v); c.appendChild(v); }
      else { c.setAttribute('t', 'inlineStr'); const is = doc.createElementNS(NS, 'is'); const t = doc.createElementNS(NS, 't'); t.textContent = String(e.v); is.appendChild(t); c.appendChild(is); }
      report.written++;
    }
    zip.file(path, new XMLSerializer().serializeToString(doc));
  }
  // force full recalculation when Excel opens the file
  let calc = wbDoc.getElementsByTagName('calcPr')[0];
  if (!calc) { calc = wbDoc.createElementNS(NS, 'calcPr'); const root = wbDoc.documentElement; const order = ['oleSize', 'customWorkbookViews', 'pivotCaches', 'smartTagPr', 'smartTagTypes', 'webPublishing', 'fileRecoveryPr', 'webPublishObjects', 'extLst']; let ref = null; for (const n of order) { ref = first(root, n); if (ref) break; } root.insertBefore(calc, ref); }
  calc.setAttribute('fullCalcOnLoad', '1');
  zip.file('xl/workbook.xml', new XMLSerializer().serializeToString(wbDoc));
  const out = await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE', compressionOptions: { level: 6 } });
  return { data: out, report };
}
const API = { patchXlsx };
if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.Patch = API;
})(typeof window !== 'undefined' ? window : globalThis);
