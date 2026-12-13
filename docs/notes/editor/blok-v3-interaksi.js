/* Interaksi & Pemasangan Blok Catatan V3:
   - C3.5 /calc  (Kalkulator & Konverter Pintar Inline)
   - C3.6 /chart (Grafik & Chart Otomatis dari Tabel / Data Manual)
   - C3.7 /diagram (Diagram SVG Offline: Flowchart, Mindmap, Timeline, Sequence)
   - C3.8 /columns (Tata Letak Multi-Kolom Responsif)
   - C3.9 Klik tombol kutipan PDF tertaut halaman asal ([data-pdf-cit-blob]) */

import { docEl, ensureCaret, caretEnd } from './caret.js?v=20261213161740';
import { makeBlock, blockToHtml, elToBlock } from '../note-model.js?v=20261213161740';
import { pastikanKolomAkhir } from './blocks.js?v=20261213161740';
import { refresh } from './cleanup.js?v=20261213161740';
import { snap } from './history.js?v=20261213161740';
import { ambilBlob } from '../../core/blobs.js?v=20261213161740';
import { toast } from '../../core/toast.js?v=20261213161740';
import { esc } from '../../core/dom.js?v=20261213161740';
import { t as tr } from '../../core/i18n.js?v=20261213161740';
import { muatPenampilPdf } from '../lazy-loader.js?v=20261213161740';
import { CONTOH_CALC, evaluasiDokumenCalc, renderIsiCalcHtml } from './blok-calc.js?v=20261213161740';
import { CONTOH_CHART, TIPE_CHART, parseDataChart, dataChartDariTabel, renderSvgChart } from './blok-chart.js?v=20261213161740';
import { TEMPLAT_DIAGRAM, TIPE_DIAGRAM, renderSvgDiagram } from './blok-diagram.js?v=20261213161740';
import { RASIO_KOLOM, normalRasioKolom } from './blok-kolom.js?v=20261213161740';
import { QUERY_BAWAAN, normalMetaQuery, renderHasilQueryHtml, daftarKonteksQuery } from './blok-query.js?v=20261213161740';
import { pasangInteraksiBlokV4 } from './blok-v4-interaksi.js?v=20261213161740';
import { state } from '../../core/store.js?v=20261213161740';
import { terlihat } from '../kunci.js?v=20261213161740';
import { daftarRuang, turunanRuang } from '../ruang.js?v=20261213161740';

daftarKonteksQuery({ getState: () => state, terlihat, daftarRuang, turunanRuang });

function sisipBlokV3(blk, setelahEl = null) {
  const d = docEl();
  if (!d) return null;
  let target = setelahEl;
  if (!target) {
    const r = ensureCaret();
    if (r) {
      let n = r.startContainer;
      while (n && n !== d && n.parentNode !== d) n = n.parentNode;
      if (n && n.parentNode === d) target = n;
    }
  }
  snap();
  const w = document.createElement('div');
  w.innerHTML = blockToHtml(blk);
  const el = w.firstElementChild;
  if (!setelahEl && target && (target.textContent || '').trim() === '' && !target.querySelector('img')) {
    target.replaceWith(el);
  } else if (target && target.nextSibling) {
    d.insertBefore(el, target.nextSibling);
  } else {
    d.appendChild(el);
  }
  pastikanKolomAkhir(d);
  refresh();
  const sesudah = el.nextElementSibling;
  if (sesudah) caretEnd(sesudah);
  return el;
}

export function insertCalcBlock(teks = CONTOH_CALC) {
  const el = sisipBlokV3(makeBlock({ type: 'calc', content: '', meta: { teks } }));
  if (el) {
    const ta = el.querySelector('[data-calc-ta]');
    if (ta) { ta.hidden = false; ta.focus(); }
  }
  return el;
}

export function insertChartBlock({ tipe = 'bar', judul = '', data = CONTOH_CHART } = {}, setelahEl = null) {
  return sisipBlokV3(makeBlock({ type: 'chart', content: '', meta: { tipe, judul, data } }), setelahEl);
}

export function buatChartDariTabelEl(tblWrap) {
  if (!tblWrap) return null;
  const blk = elToBlock(tblWrap);
  const items = dataChartDariTabel(blk?.meta);
  if (!items.length) {
    toast(tr('Tabel belum memiliki kolom angka untuk dibuat grafik'));
    return null;
  }
  const data = items.map(it => `${it.label}: ${it.nilai}`).join('\n');
  const header0 = Array.isArray(blk?.meta?.rows?.[0]) ? blk.meta.rows[0] : [];
  const judul = (header0[1] || header0[0] || tr('Grafik Tabel')).trim();
  const el = insertChartBlock({ tipe: 'bar', judul, data }, tblWrap);
  toast(tr('Grafik dibuat dari tabel'));
  return el;
}

export function insertDiagramBlock({ tipe = 'flowchart', kode = TEMPLAT_DIAGRAM.flowchart } = {}) {
  return sisipBlokV3(makeBlock({ type: 'diagram', content: '', meta: { tipe, kode } }));
}

export function insertColumnsBlock(rasio = '50-50') {
  const rk = normalRasioKolom(rasio);
  const n = RASIO_KOLOM[rk].n;
  return sisipBlokV3(makeBlock({ type: 'columns', content: '', meta: { rasio: rk, kolom: Array(n).fill('') } }));
}

export function insertQueryBlock(meta = QUERY_BAWAAN) {
  const el = sisipBlokV3(makeBlock({ type: 'query', content: '', meta: normalMetaQuery(meta) }));
  if (el) {
    const ed = el.querySelector('[data-qry-ed]');
    if (ed) ed.hidden = false;
  }
  return el;
}

/** Sisipkan kartu kutipan PDF tertaut halaman asal (C3.9) ke catatan yang sedang terbuka. */
export function sisipKutipanPdf({ namaPdf, blobId, halaman, kutipan }) {
  const d = docEl();
  if (!d) return false;
  const hal = Math.max(1, parseInt(halaman, 10) || 1);
  const teksKutipan = String(kutipan || '').trim() || tr('Kutipan dari halaman {n}', { n: hal });
  const kontenHtml = `${esc(teksKutipan)}<br><span class="pdf-cit-ref" contenteditable="false" data-pdf-cit-blob="${esc(blobId || '')}" data-pdf-cit-nama="${esc(namaPdf || 'PDF')}" data-pdf-cit-hal="${hal}"><svg class="ico-sm" aria-hidden="true"><use href="#i-note"/></svg> ${esc(namaPdf || 'PDF')} · ${esc(tr('Buka Hal. {n}', { n: hal }))}</span>`;
  const blk = makeBlock({ type: 'quote', content: kontenHtml });
  sisipBlokV3(blk);
  return true;
}

let terpasang = false;

/** Pasang delegasi klik & input global untuk semua blok Catatan V3 di dalam .ed-doc. */
export function pasangEventBlokV3() {
  if (terpasang) return;
  terpasang = true;
  pasangInteraksiBlokV4();

  document.addEventListener('click', async e => {
    const doc = docEl();
    if (!doc) return;

    /* 1. Blok Kalkulator (/calc): tombol Sunting / Selesai */
    const btnCalc = e.target.closest?.('[data-calc-edit]');
    if (btnCalc) {
      const box = btnCalc.closest('.b-calc');
      const ta = box?.querySelector('[data-calc-ta]');
      if (!box || !ta) return;
      e.preventDefault();
      ta.hidden = !ta.hidden;
      btnCalc.textContent = ta.hidden ? tr('Sunting') : tr('Selesai');
      if (!ta.hidden) ta.focus();
      else {
        box.setAttribute('data-calc', ta.value);
        refresh();
      }
      return;
    }

    /* 2. Blok Chart (/chart): ganti tipe atau buka editor data */
    const btnChartTipe = e.target.closest?.('[data-chart-tipe]');
    if (btnChartTipe) {
      const box = btnChartTipe.closest('.b-chart');
      if (!box) return;
      e.preventDefault();
      const tipe = TIPE_CHART.includes(btnChartTipe.dataset.chartTipe) ? btnChartTipe.dataset.chartTipe : 'bar';
      box.setAttribute('data-chart-tipe', tipe);
      box.querySelectorAll('[data-chart-tipe]').forEach(b => b.classList.toggle('on', b.dataset.chartTipe === tipe));
      const data = box.querySelector('[data-chart-ta]')?.value || box.getAttribute('data-chart-data') || '';
      const body = box.querySelector('[data-chart-body]');
      if (body) body.innerHTML = renderSvgChart({ tipe, items: parseDataChart(data) });
      refresh();
      return;
    }
    const btnChartEdit = e.target.closest?.('[data-chart-edit]');
    if (btnChartEdit) {
      const box = btnChartEdit.closest('.b-chart');
      const ed = box?.querySelector('[data-chart-ed]');
      if (!box || !ed) return;
      e.preventDefault();
      ed.hidden = !ed.hidden;
      btnChartEdit.classList.toggle('on', !ed.hidden);
      if (!ed.hidden) box.querySelector('[data-chart-ta]')?.focus();
      return;
    }

    /* 3. Tombol "Grafik" di bilah tabel -> buat chart otomatis dari tabel */
    const btnTblChart = e.target.closest?.('[data-tbl-act="chart"]');
    if (btnTblChart) {
      const tbl = btnTblChart.closest('.b-table');
      if (tbl) {
        e.preventDefault();
        buatChartDariTabelEl(tbl);
      }
      return;
    }

    /* 4. Blok Diagram (/diagram): ganti tipe atau buka editor kode */
    const btnDiagTipe = e.target.closest?.('[data-diag-tipe]');
    if (btnDiagTipe) {
      const box = btnDiagTipe.closest('.b-diagram');
      if (!box) return;
      e.preventDefault();
      const lama = box.getAttribute('data-diag-tipe') || 'flowchart';
      const baru = TIPE_DIAGRAM.includes(btnDiagTipe.dataset.diagTipe) ? btnDiagTipe.dataset.diagTipe : 'flowchart';
      const ta = box.querySelector('[data-diag-ta]');
      let kode = ta ? ta.value : (box.getAttribute('data-diag-kode') || '');
      /* Bila kode masih persis templat lama atau kosong, otomatis ganti ke templat baru */
      if (!kode.trim() || kode.trim() === (TEMPLAT_DIAGRAM[lama] || '').trim()) {
        kode = TEMPLAT_DIAGRAM[baru];
        if (ta) ta.value = kode;
      }
      box.setAttribute('data-diag-tipe', baru);
      box.setAttribute('data-diag-kode', kode);
      box.querySelectorAll('[data-diag-tipe]').forEach(b => b.classList.toggle('on', b.dataset.diagTipe === baru));
      const body = box.querySelector('[data-diag-body]');
      if (body) body.innerHTML = renderSvgDiagram(kode, baru);
      refresh();
      return;
    }
    const btnDiagEdit = e.target.closest?.('[data-diag-edit]');
    if (btnDiagEdit) {
      const box = btnDiagEdit.closest('.b-diagram');
      const ed = box?.querySelector('[data-diag-ed]');
      if (!box || !ed) return;
      e.preventDefault();
      ed.hidden = !ed.hidden;
      btnDiagEdit.classList.toggle('on', !ed.hidden);
      if (!ed.hidden) box.querySelector('[data-diag-ta]')?.focus();
      return;
    }

    /* 5. Blok Kolom (/columns): ganti rasio 50/50, 35/65, 65/35, 3 Kolom */
    const btnKol = e.target.closest?.('[data-kol-rasio]');
    if (btnKol) {
      const box = btnKol.closest('.b-cols');
      const grid = box?.querySelector('[data-kol-grid]');
      if (!box || !grid) return;
      e.preventDefault();
      const rk = normalRasioKolom(btnKol.dataset.kolRasio);
      const spec = RASIO_KOLOM[rk];
      box.setAttribute('data-kol-rasio', rk);
      grid.style.setProperty('--kol-tpl', spec.tpl);
      box.querySelectorAll('[data-kol-rasio]').forEach(b => b.classList.toggle('on', b.dataset.kolRasio === rk));
      const cells = [...grid.querySelectorAll('.kol-cell')];
      while (cells.length < spec.n) {
        const div = document.createElement('div');
        div.className = 'kol-cell';
        div.setAttribute('contenteditable', 'true');
        div.setAttribute('data-kol-i', String(cells.length));
        div.setAttribute('data-ph', tr('Kolom {n}…', { n: cells.length + 1 }));
        grid.appendChild(div);
        cells.push(div);
      }
      /* Bila turun dari 3 ke 2 kolom, gabungkan isi kolom ke-3 ke kolom ke-2 agar tak ada teks hilang */
      while (cells.length > spec.n) {
        const akhir = cells.pop();
        const prev = cells[cells.length - 1];
        if (akhir && prev && akhir.innerHTML.trim()) {
          prev.innerHTML = prev.innerHTML.trim() ? `${prev.innerHTML}<br>${akhir.innerHTML}` : akhir.innerHTML;
        }
        akhir?.remove();
      }
      refresh();
      return;
    }

    /* 6. C3.15 Blok Query Dinamis (/query): Filter, Segarkan, & Klik Hasil */
    const btnQryEd = e.target.closest?.('[data-qry-edit]');
    if (btnQryEd) {
      const box = btnQryEd.closest('.b-query');
      const ed = box?.querySelector('[data-qry-ed]');
      if (!box || !ed) return;
      e.preventDefault();
      ed.hidden = !ed.hidden;
      btnQryEd.classList.toggle('on', !ed.hidden);
      return;
    }
    const btnQryRef = e.target.closest?.('[data-qry-refresh]');
    if (btnQryRef) {
      const box = btnQryRef.closest('.b-query');
      if (!box) return;
      e.preventDefault();
      let q = {};
      try { q = JSON.parse(box.getAttribute('data-qry') || '{}'); } catch {}
      const body = box.querySelector('[data-qry-body]');
      if (body) body.innerHTML = renderHasilQueryHtml(q);
      return;
    }
    const btnQryGo = e.target.closest?.('[data-qry-go]');
    if (btnQryGo) {
      e.preventDefault();
      const noteId = btnQryGo.dataset.qryGo;
      const bid = btnQryGo.dataset.qryBid || '';
      import('../model.js?v=20261213161740').then(({ openNote }) => {
        openNote(noteId);
        if (bid) {
          setTimeout(() => {
            import('../lompat-tautan.js?v=20261213161740').then(({ lompatKe }) => lompatKe(noteId, bid)).catch(() => {});
          }, 90);
        }
      });
      return;
    }

    /* 7. C3.9 Klik chip kutipan PDF tertaut halaman asal */
    const cit = e.target.closest?.('[data-pdf-cit-blob]');
    if (cit) {
      e.preventDefault();
      const blobId = cit.getAttribute('data-pdf-cit-blob') || '';
      const nama = cit.getAttribute('data-pdf-cit-nama') || 'PDF';
      const hal = Math.max(1, parseInt(cit.getAttribute('data-pdf-cit-hal'), 10) || 1);
      if (!blobId) {
        toast(tr('Lampiran PDF tidak tertaut ke berkas lokal'));
        return;
      }
      try {
        const blob = await ambilBlob(blobId);
        if (!blob) { toast(tr('Berkas PDF tidak ditemukan di perangkat')); return; }
        const data = await blob.arrayBuffer();
        const { bukaPenampilPdf } = await muatPenampilPdf();
        await bukaPenampilPdf(data, nama, { blobId, halaman: hal });
      } catch {
        toast(tr('Gagal membuka halaman PDF'));
      }
    }
  });

  /* Live input untuk textarea / input di blok /calc, /chart, /diagram */
  document.addEventListener('input', e => {
    const taCalc = e.target.closest?.('[data-calc-ta]');
    if (taCalc) {
      const box = taCalc.closest('.b-calc');
      if (!box) return;
      const teks = taCalc.value;
      box.setAttribute('data-calc', teks);
      const view = box.querySelector('[data-calc-view]');
      const sum = box.querySelector('[data-calc-sum]');
      if (view) view.innerHTML = renderIsiCalcHtml(teks);
      if (sum) sum.textContent = evaluasiDokumenCalc(teks).ringkas;
      refresh();
      return;
    }
    const taChart = e.target.closest?.('[data-chart-ta],[data-chart-in-j]');
    if (taChart) {
      const box = taChart.closest('.b-chart');
      if (!box) return;
      const tipe = box.getAttribute('data-chart-tipe') || 'bar';
      const data = box.querySelector('[data-chart-ta]')?.value || '';
      const judul = box.querySelector('[data-chart-in-j]')?.value || '';
      box.setAttribute('data-chart-data', data);
      box.setAttribute('data-chart-judul', judul);
      const tEl = box.querySelector('[data-chart-title]');
      if (tEl) tEl.textContent = judul || tr('Grafik Data');
      const body = box.querySelector('[data-chart-body]');
      if (body) body.innerHTML = renderSvgChart({ tipe, items: parseDataChart(data) });
      refresh();
      return;
    }
    const taDiag = e.target.closest?.('[data-diag-ta]');
    if (taDiag) {
      const box = taDiag.closest('.b-diagram');
      if (!box) return;
      const tipe = box.getAttribute('data-diag-tipe') || 'flowchart';
      const kode = taDiag.value;
      box.setAttribute('data-diag-kode', kode);
      const body = box.querySelector('[data-diag-body]');
      if (body) body.innerHTML = renderSvgDiagram(kode, tipe);
      refresh();
      return;
    }
    const qf = e.target.closest?.('[data-qf]');
    if (qf) {
      perbaruiBlokQuery(qf.closest('.b-query'));
    }
  });

  /* Perbaikan bug WebView/Select: event change pada <select data-qf> */
  document.addEventListener('change', e => {
    const doc = docEl();
    if (!doc) return;
    const qf = e.target.closest?.('[data-qf]');
    if (qf) perbaruiBlokQuery(qf.closest('.b-query'));
  });
}

function perbaruiBlokQuery(box) {
  if (!box) return;
  const mentah = {};
  box.querySelectorAll('[data-qf]').forEach(el => { mentah[el.getAttribute('data-qf')] = el.value; });
  const q = normalMetaQuery(mentah);
  box.setAttribute('data-qry', JSON.stringify(q));
  const lbl = box.querySelector('[data-qry-lbl]');
    if (lbl) lbl.innerHTML = `<svg class="ico-sm" aria-hidden="true"><use href="#i-bolt"/></svg> ${esc(q.judul || (q.sumber === 'tugas' ? tr('Daftar Tugas Dinamis') : tr('Daftar Catatan Dinamis')))}`;
  const pill = box.querySelector('[data-qry-pill]');
  if (pill) {
    const ringkas = [q.tag ? `#${q.tag}` : '', q.propK ? `${q.propK}${q.propV ? '=' + q.propV : ''}` : ''].filter(Boolean).join(' · ');
    pill.textContent = ringkas;
    pill.hidden = !ringkas;
  }
  const body = box.querySelector('[data-qry-body]');
  if (body) body.innerHTML = renderHasilQueryHtml(q);
  refresh();
}
