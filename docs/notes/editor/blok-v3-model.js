/* Pembantu serialisasi blok V3 (Bagian 1, 3, & 4) agar note-model.js tetap ramping (< 1.000 LOC):
   calc · chart · diagram · columns · query · habit · progress · tabs · timeline · richcard · sandbox. */

import { renderHtmlBlokCalc, evaluasiDokumenCalc } from './blok-calc.js?v=20261213161740';
import { renderHtmlBlokChart } from './blok-chart.js?v=20261213161740';
import { renderHtmlBlokDiagram } from './blok-diagram.js?v=20261213161740';
import { renderHtmlBlokKolom, normalRasioKolom } from './blok-kolom.js?v=20261213161740';
import { renderHtmlBlokQuery, normalMetaQuery } from './blok-query.js?v=20261213161740';
import { renderHtmlBlokHabit, normalMetaHabit, renderHtmlBlokProgress, normalMetaProgress } from './blok-habit-progress.js?v=20261213161740';
import { renderHtmlBlokTabs, normalMetaTabs, renderHtmlBlokTimeline, normalMetaTimeline } from './blok-tabs-timeline.js?v=20261213161740';
import { renderHtmlBlokKartu, normalMetaKartu } from './blok-kartu-kaya.js?v=20261213161740';
import { renderHtmlBlokSandbox, normalMetaSandbox } from './blok-sandbox.js?v=20261213161740';

const escAttr = s => String(s ?? '').replace(/"/g, '&quot;');
const stripHtml = s => String(s || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
const parseAttr = (el, attr) => { try { return JSON.parse(el.getAttribute(attr) || '{}'); } catch { return {}; } };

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
  if (b.type === 'habit') return [m.judul, ...(Array.isArray(m.items) ? m.items.map(i => i?.nama) : [])].filter(Boolean).join(' ');
  if (b.type === 'progress') return `${m.judul || ''} ${m.nilai ?? 0}/${m.target ?? 100}${m.satuan || ''}`.trim();
  if (b.type === 'tabs') return (Array.isArray(m.tabs) ? m.tabs : []).map(t => `${t?.judul || ''} ${stripHtml(t?.isi)}`).join(' ').trim();
  if (b.type === 'timeline') return [m.judul, ...(Array.isArray(m.items) ? m.items.map(i => `${i?.tanggal || ''} ${i?.judul || ''} ${i?.catatan || ''}`) : [])].filter(Boolean).join(' ').trim();
  if (b.type === 'richcard') return [m.judul, m.sub, m.bahan, m.langkah, m.tagihan, m.ulasan].filter(Boolean).join(' ').trim();
  if (b.type === 'sandbox') return [m.kodeA, m.kodeB].filter(Boolean).join('\n');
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
    return `<div class="b-query" contenteditable="false" data-qry="${escAttr(JSON.stringify(q))}"${bid}${ref}${bgAttr}>${renderHtmlBlokQuery(q)}${pegangan}</div>`;
  }
  if (b.type === 'habit') {
    const h = normalMetaHabit(m);
    return `<div class="b-habit" contenteditable="false" data-habit="${escAttr(JSON.stringify(h))}"${bid}${ref}${bgAttr}>${renderHtmlBlokHabit(h)}${pegangan}</div>`;
  }
  if (b.type === 'progress') {
    const p = normalMetaProgress(m);
    return `<div class="b-progress" contenteditable="false" data-progress="${escAttr(JSON.stringify(p))}"${bid}${ref}${bgAttr}>${renderHtmlBlokProgress(p)}${pegangan}</div>`;
  }
  if (b.type === 'tabs') {
    const t = normalMetaTabs(m);
    return `<div class="b-tabs" contenteditable="false" data-tabs="${escAttr(JSON.stringify(t))}"${bid}${ref}${bgAttr}>${renderHtmlBlokTabs(t)}${pegangan}</div>`;
  }
  if (b.type === 'timeline') {
    const tl = normalMetaTimeline(m);
    return `<div class="b-timeline" contenteditable="false" data-timeline="${escAttr(JSON.stringify(tl))}"${bid}${ref}${bgAttr}>${renderHtmlBlokTimeline(tl)}${pegangan}</div>`;
  }
  if (b.type === 'richcard') {
    const rc = normalMetaKartu(m);
    return `<div class="b-richcard" contenteditable="false" data-richcard="${escAttr(JSON.stringify(rc))}"${bid}${ref}${bgAttr}>${renderHtmlBlokKartu(rc)}${pegangan}</div>`;
  }
  if (b.type === 'sandbox') {
    const sb = normalMetaSandbox(m);
    return `<div class="b-sandbox" contenteditable="false" data-sandbox="${escAttr(JSON.stringify(sb))}"${bid}${ref}${bgAttr}>${renderHtmlBlokSandbox(sb)}${pegangan}</div>`;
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
    const base = parseAttr(el, 'data-qry');
    const fields = el.querySelectorAll ? Array.from(el.querySelectorAll('[data-qf]')) : [];
    for (const f of fields) base[f.getAttribute('data-qf')] = f.value;
    Object.assign(meta, normalMetaQuery(base));
    return true;
  }
  if (type === 'habit') { Object.assign(meta, normalMetaHabit(parseAttr(el, 'data-habit'))); return true; }
  if (type === 'progress') { Object.assign(meta, normalMetaProgress(parseAttr(el, 'data-progress'))); return true; }
  if (type === 'tabs') {
    const base = normalMetaTabs(parseAttr(el, 'data-tabs'));
    const inputs = el.querySelectorAll ? Array.from(el.querySelectorAll('[data-tb-judul]')) : [];
    const panes = el.querySelectorAll ? Array.from(el.querySelectorAll('[data-tb-pane]')) : [];
    if (inputs.length) base.tabs = inputs.map((inp, i) => ({ judul: inp.value, isi: panes[i]?.innerHTML || '' }));
    Object.assign(meta, normalMetaTabs(base));
    return true;
  }
  if (type === 'timeline') { Object.assign(meta, normalMetaTimeline(parseAttr(el, 'data-timeline'))); return true; }
  if (type === 'richcard') { Object.assign(meta, normalMetaKartu(parseAttr(el, 'data-richcard'))); return true; }
  if (type === 'sandbox') { Object.assign(meta, normalMetaSandbox(parseAttr(el, 'data-sandbox'))); return true; }
  return false;
}
