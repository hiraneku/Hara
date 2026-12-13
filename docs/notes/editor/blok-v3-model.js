/* Helper model untuk 4 blok Catatan V3 (calc, chart, diagram, columns):
   Menjaga docs/notes/note-model.js tetap ramping (< 1000 LOC) & modular. */

import { renderHtmlBlokCalc, evaluasiDokumenCalc } from './blok-calc.js?v=20261213060504';
import { renderHtmlBlokChart } from './blok-chart.js?v=20261213060504';
import { renderHtmlBlokDiagram } from './blok-diagram.js?v=20261213060504';
import { renderHtmlBlokKolom, normalRasioKolom } from './blok-kolom.js?v=20261213060504';
import { renderHtmlBlokQuery, normalMetaQuery } from './blok-query.js?v=20261213060504';

const escAttr = s => String(s ?? '').replace(/"/g, '&quot;');
const stripHtml = s => String(s || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();

export function plainTextBlokV3(b) {
  const m = b.meta || {};
  if (b.type === 'calc') {
    const teks = String(m.teks || '');
    const ringkas = evaluasiDokumenCalc(teks).ringkas;
    return [teks, ringkas].filter(Boolean).join(' = ');
  }
  if (b.type === 'chart') return [m.judul, m.data].filter(Boolean).join('\n');
  if (b.type === 'diagram') return String(m.kode || '');
  if (b.type === 'columns') return (Array.isArray(m.kolom) ? m.kolom : []).map(stripHtml).filter(Boolean).join(' ');
  if (b.type === 'query') return [m.judul, m.tag ? '#' + m.tag : '', m.propK ? `${m.propK}=${m.propV || ''}` : ''].filter(Boolean).join(' ');
  return null;
}

export function blockV3ToHtml(b, { bid, ref, bgAttr, pegangan }) {
  const m = b.meta || {};
  if (b.type === 'calc') {
    const teks = String(m.teks ?? '');
    return `<div class="b-calc" contenteditable="false" data-calc="${escAttr(teks)}"${bid}${ref}${bgAttr}>${renderHtmlBlokCalc(teks)}${pegangan}</div>`;
  }
  if (b.type === 'chart') {
    const tipe = String(m.tipe || 'bar');
    const judul = String(m.judul || '');
    const data = String(m.data ?? '');
    return `<div class="b-chart" contenteditable="false" data-chart-tipe="${escAttr(tipe)}" data-chart-judul="${escAttr(judul)}" data-chart-data="${escAttr(data)}"${bid}${ref}${bgAttr}>${renderHtmlBlokChart({ tipe, judul, data })}${pegangan}</div>`;
  }
  if (b.type === 'diagram') {
    const tipe = String(m.tipe || 'flowchart');
    const kode = String(m.kode ?? '');
    return `<div class="b-diagram" contenteditable="false" data-diag-tipe="${escAttr(tipe)}" data-diag-kode="${escAttr(kode)}"${bid}${ref}${bgAttr}>${renderHtmlBlokDiagram({ tipe, kode })}${pegangan}</div>`;
  }
  if (b.type === 'columns') {
    const rasio = normalRasioKolom(m.rasio);
    const kolom = Array.isArray(m.kolom) ? m.kolom : ['', ''];
    return `<div class="b-cols" contenteditable="false" data-kol-rasio="${escAttr(rasio)}"${bid}${ref}${bgAttr}>${renderHtmlBlokKolom({ rasio, kolom })}${pegangan}</div>`;
  }
  if (b.type === 'query') {
    const q = normalMetaQuery(m);
    const enc = escAttr(JSON.stringify(q));
    return `<div class="b-query" contenteditable="false" data-qry="${enc}"${bid}${ref}${bgAttr}>${renderHtmlBlokQuery(q)}${pegangan}</div>`;
  }
  return null;
}

export function bacaMetaBlokV3(type, el, meta) {
  if (type === 'calc') {
    const ta = el.querySelector?.('[data-calc-ta]');
    meta.teks = ta ? ta.value : (el.getAttribute('data-calc') || '');
    return true;
  }
  if (type === 'chart') {
    const ta = el.querySelector?.('[data-chart-ta]');
    const j = el.querySelector?.('[data-chart-in-j]');
    meta.tipe = el.getAttribute('data-chart-tipe') || 'bar';
    meta.judul = j ? j.value : (el.getAttribute('data-chart-judul') || '');
    meta.data = ta ? ta.value : (el.getAttribute('data-chart-data') || '');
    return true;
  }
  if (type === 'diagram') {
    const ta = el.querySelector?.('[data-diag-ta]');
    meta.tipe = el.getAttribute('data-diag-tipe') || 'flowchart';
    meta.kode = ta ? ta.value : (el.getAttribute('data-diag-kode') || '');
    return true;
  }
  if (type === 'columns') {
    meta.rasio = normalRasioKolom(el.getAttribute('data-kol-rasio'));
    const cells = el.querySelectorAll ? Array.from(el.querySelectorAll('.kol-cell')) : [];
    meta.kolom = cells.map(c => c.innerHTML || '');
    return true;
  }
  if (type === 'query') {
    let base = {};
    try { base = JSON.parse(el.getAttribute('data-qry') || '{}'); } catch {}
    const fields = el.querySelectorAll ? Array.from(el.querySelectorAll('[data-qf]')) : [];
    for (const f of fields) base[f.getAttribute('data-qf')] = f.value;
    Object.assign(meta, normalMetaQuery(base));
    return true;
  }
  return false;
}
