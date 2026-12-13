/* Interaksi DOM live untuk Blok Kaya Catatan V3 Bagian 4 (C3.17–C3.20):
   - /habit & /progress (blok-habit-progress.js)
   - /tabs & /timeline (blok-tabs-timeline.js)
   - /card (blok-kartu-kaya.js)
   - /sandbox (blok-sandbox.js)
   Plus hook ringan Text Expander (;tgl, ;jam, ;rapat, snippet pribadi) saat mengetik. */

import { makeBlock, blockToHtml } from '../note-model.js?v=20261213121516';
import { refresh } from './cleanup.js?v=20261213121516';
import { snap } from './history.js?v=20261213121516';
import {
  HABIT_BAWAAN, normalMetaHabit, renderHtmlBlokHabit,
  PROGRESS_BAWAAN, normalMetaProgress, renderHtmlBlokProgress,
} from './blok-habit-progress.js?v=20261213121516';
import {
  TABS_BAWAAN, normalMetaTabs, renderHtmlBlokTabs,
  TIMELINE_BAWAAN, normalMetaTimeline, renderHtmlBlokTimeline,
} from './blok-tabs-timeline.js?v=20261213121516';
import {
  normalMetaKartu, renderHtmlBlokKartu, skalakanBahan, hitungPatungan,
} from './blok-kartu-kaya.js?v=20261213121516';
import {
  SANDBOX_BAWAAN, normalMetaSandbox, renderHtmlBlokSandbox, renderHasilSandbox,
} from './blok-sandbox.js?v=20261213121516';
import { cobaExpandDiEditor } from '../text-expander.js?v=20261213121516';

const peganganHtml = el => el.querySelector('.bh')?.outerHTML || '';

function sisipBlokV4(block) {
  const ed = document.getElementById('ed');
  if (!ed) return null;
  snap();
  const wrap = document.createElement('div');
  wrap.innerHTML = blockToHtml(block);
  const el = wrap.firstElementChild;
  if (!el) return null;
  const sel = window.getSelection();
  let cur = null;
  if (sel && sel.rangeCount) {
    let n = sel.anchorNode;
    if (n && n.nodeType === 3) n = n.parentElement;
    if (n) cur = n.closest('#ed > div');
  }
  if (cur && cur.parentNode === ed) cur.after(el);
  else ed.appendChild(el);
  refresh();
  return el;
}

export const insertHabitBlock = () => sisipBlokV4(makeBlock({ type: 'habit', content: '', meta: normalMetaHabit(HABIT_BAWAAN) }));
export const insertProgressBlock = () => sisipBlokV4(makeBlock({ type: 'progress', content: '', meta: normalMetaProgress(PROGRESS_BAWAAN) }));
export const insertTabsBlock = () => sisipBlokV4(makeBlock({ type: 'tabs', content: '', meta: normalMetaTabs(TABS_BAWAAN) }));
export const insertTimelineBlock = () => sisipBlokV4(makeBlock({ type: 'timeline', content: '', meta: normalMetaTimeline(TIMELINE_BAWAAN) }));
export const insertRichCardBlock = (jenis = 'resep') => sisipBlokV4(makeBlock({ type: 'richcard', content: '', meta: normalMetaKartu({ jenis }) }));
export const insertSandboxBlock = () => sisipBlokV4(makeBlock({ type: 'sandbox', content: '', meta: normalMetaSandbox(SANDBOX_BAWAAN) }));

function bacaJsonAttr(el, attr) {
  try { return JSON.parse(el.getAttribute(attr) || '{}'); } catch { return {}; }
}

function tulisDanRender(box, attr, meta, renderFn) {
  const peg = peganganHtml(box);
  box.setAttribute(attr, JSON.stringify(meta));
  box.innerHTML = renderFn(meta) + peg;
  refresh();
}

let _v4Ready = false;

export function pasangInteraksiBlokV4() {
  if (_v4Ready || typeof document === 'undefined') return;
  _v4Ready = true;

  /* ── KLIK ── */
  document.addEventListener('click', e => {
    const ed = document.getElementById('ed');
    if (!ed || !ed.contains(e.target)) return;
    /* C3.17 Habit */
    const hbCek = e.target.closest?.('[data-hb-cek]');
    if (hbCek) {
      const box = hbCek.closest('.b-habit');
      if (!box) return;
      e.preventDefault();
      const [idxStr, tgl] = hbCek.dataset.hbCek.split('|');
      const m = normalMetaHabit(bacaJsonAttr(box, 'data-habit'));
      const it = m.items[Number(idxStr)];
      if (it) {
        it.cek[tgl] = !it.cek[tgl];
        if (!it.cek[tgl]) delete it.cek[tgl];
        tulisDanRender(box, 'data-habit', m, renderHtmlBlokHabit);
      }
      return;
    }
    const hbHari = e.target.closest?.('[data-hb-hari]');
    if (hbHari) {
      const box = hbHari.closest('.b-habit');
      if (!box) return;
      e.preventDefault();
      const m = normalMetaHabit({ ...bacaJsonAttr(box, 'data-habit'), hari: Number(hbHari.dataset.hbHari) });
      tulisDanRender(box, 'data-habit', m, renderHtmlBlokHabit);
      return;
    }
    if (e.target.closest?.('[data-hb-add]')) {
      const box = e.target.closest('.b-habit');
      if (!box) return;
      e.preventDefault();
      const m = normalMetaHabit(bacaJsonAttr(box, 'data-habit'));
      m.items.push({ id: 'h' + Date.now().toString(36), nama: `Kebiasaan ${m.items.length + 1}`, cek: {} });
      tulisDanRender(box, 'data-habit', m, renderHtmlBlokHabit);
      return;
    }
    const hbDel = e.target.closest?.('[data-hb-del]');
    if (hbDel) {
      const box = hbDel.closest('.b-habit');
      if (!box) return;
      e.preventDefault();
      const m = normalMetaHabit(bacaJsonAttr(box, 'data-habit'));
      if (m.items.length > 1) {
        m.items.splice(Number(hbDel.dataset.hbDel), 1);
        tulisDanRender(box, 'data-habit', m, renderHtmlBlokHabit);
      }
      return;
    }

    /* C3.17 Progress */
    const pgStep = e.target.closest?.('[data-pg-step]');
    if (pgStep) {
      const box = pgStep.closest('.b-progress');
      if (!box) return;
      e.preventDefault();
      const m = normalMetaProgress(bacaJsonAttr(box, 'data-progress'));
      m.nilai = Math.max(0, Math.min(m.target * 10, m.nilai + Number(pgStep.dataset.pgStep)));
      tulisDanRender(box, 'data-progress', m, renderHtmlBlokProgress);
      return;
    }

    /* C3.18 Tabs */
    const tbDel = e.target.closest?.('[data-tb-del]');
    if (tbDel) {
      const box = tbDel.closest('.b-tabs');
      if (!box) return;
      e.preventDefault();
      const m = bacaMetaTabsDariDom(box);
      if (m.tabs.length > 1) {
        m.tabs.splice(Number(tbDel.dataset.tbDel), 1);
        m.aktif = Math.min(m.aktif, m.tabs.length - 1);
        tulisDanRender(box, 'data-tabs', normalMetaTabs(m), renderHtmlBlokTabs);
      }
      return;
    }
    if (e.target.closest?.('[data-tb-add]')) {
      const box = e.target.closest('.b-tabs');
      if (!box) return;
      e.preventDefault();
      const m = bacaMetaTabsDariDom(box);
      m.tabs.push({ judul: `Tab ${m.tabs.length + 1}`, isi: '' });
      m.aktif = m.tabs.length - 1;
      tulisDanRender(box, 'data-tabs', normalMetaTabs(m), renderHtmlBlokTabs);
      return;
    }
    const tbSel = e.target.closest?.('[data-tb-sel]');
    if (tbSel && !e.target.closest('[data-tb-del]')) {
      const box = tbSel.closest('.b-tabs');
      if (!box) return;
      const idx = Number(tbSel.dataset.tbSel);
      const m = bacaMetaTabsDariDom(box);
      if (m.aktif !== idx) {
        m.aktif = idx;
        box.setAttribute('data-tabs', JSON.stringify(normalMetaTabs(m)));
        box.querySelectorAll('[data-tb-sel]').forEach((el, i) => el.classList.toggle('on', i === idx));
        box.querySelectorAll('[data-tb-pane]').forEach((el, i) => { el.hidden = i !== idx; });
        refresh();
      }
      return;
    }

    /* C3.18 Timeline */
    const tlSt = e.target.closest?.('[data-tl-status]');
    if (tlSt) {
      const box = tlSt.closest('.b-timeline');
      if (!box) return;
      e.preventDefault();
      const m = normalMetaTimeline(bacaJsonAttr(box, 'data-timeline'));
      const it = m.items[Number(tlSt.dataset.tlStatus)];
      if (it) {
        it.status = it.status === 'rencana' ? 'proses' : it.status === 'proses' ? 'selesai' : 'rencana';
        tulisDanRender(box, 'data-timeline', m, renderHtmlBlokTimeline);
      }
      return;
    }
    if (e.target.closest?.('[data-tl-add]')) {
      const box = e.target.closest('.b-timeline');
      if (!box) return;
      e.preventDefault();
      const m = normalMetaTimeline(bacaJsonAttr(box, 'data-timeline'));
      m.items.push({ tanggal: `Tahap ${m.items.length + 1}`, judul: '', catatan: '', status: 'rencana' });
      tulisDanRender(box, 'data-timeline', m, renderHtmlBlokTimeline);
      return;
    }
    const tlDel = e.target.closest?.('[data-tl-del]');
    if (tlDel) {
      const box = tlDel.closest('.b-timeline');
      if (!box) return;
      e.preventDefault();
      const m = normalMetaTimeline(bacaJsonAttr(box, 'data-timeline'));
      if (m.items.length > 1) {
        m.items.splice(Number(tlDel.dataset.tlDel), 1);
        tulisDanRender(box, 'data-timeline', m, renderHtmlBlokTimeline);
      }
      return;
    }

    /* C3.19 Rich Cards */
    const rcJenis = e.target.closest?.('[data-rc-jenis]');
    if (rcJenis) {
      const box = rcJenis.closest('.b-richcard');
      if (!box) return;
      e.preventDefault();
      const m = normalMetaKartu({ ...bacaJsonAttr(box, 'data-richcard'), jenis: rcJenis.dataset.rcJenis });
      tulisDanRender(box, 'data-richcard', m, renderHtmlBlokKartu);
      return;
    }
    const rcPorsi = e.target.closest?.('[data-rc-porsi]');
    if (rcPorsi) {
      const box = rcPorsi.closest('.b-richcard');
      if (!box) return;
      e.preventDefault();
      const m = normalMetaKartu(bacaJsonAttr(box, 'data-richcard'));
      m.porsi = Math.max(0.5, Math.round((m.porsi + Number(rcPorsi.dataset.rcPorsi)) * 2) / 2);
      tulisDanRender(box, 'data-richcard', m, renderHtmlBlokKartu);
      return;
    }
    const rcPorsiSet = e.target.closest?.('[data-rc-porsi-set]');
    if (rcPorsiSet) {
      const box = rcPorsiSet.closest('.b-richcard');
      if (!box) return;
      e.preventDefault();
      const m = normalMetaKartu(bacaJsonAttr(box, 'data-richcard'));
      m.porsi = Math.max(0.5, Number(rcPorsiSet.dataset.rcPorsiSet) || m.porsiDasar);
      tulisDanRender(box, 'data-richcard', m, renderHtmlBlokKartu);
      return;
    }
    const rcStar = e.target.closest?.('[data-rc-star]');
    if (rcStar) {
      const box = rcStar.closest('.b-richcard');
      if (!box) return;
      e.preventDefault();
      const m = normalMetaKartu(bacaJsonAttr(box, 'data-richcard'));
      m.rating = Number(rcStar.dataset.rcStar) || 1;
      tulisDanRender(box, 'data-richcard', m, renderHtmlBlokKartu);
      return;
    }

    /* C3.20 Sandbox */
    const sbMode = e.target.closest?.('[data-sb-mode]');
    if (sbMode) {
      const box = sbMode.closest('.b-sandbox');
      if (!box) return;
      e.preventDefault();
      const m = normalMetaSandbox({ ...bacaJsonAttr(box, 'data-sandbox'), mode: sbMode.dataset.sbMode });
      tulisDanRender(box, 'data-sandbox', m, renderHtmlBlokSandbox);
    }
  });

  /* ── INPUT & CHANGE ── */
  const onMutasi = e => {
    const ed = document.getElementById('ed');
    const t = e.target;
    if (!ed || !t || !ed.contains(t)) return;

    /* Habit title/nama */
    if (t.matches?.('[data-hb-judul], [data-hb-nama]')) {
      const box = t.closest('.b-habit');
      if (!box) return;
      const m = normalMetaHabit(bacaJsonAttr(box, 'data-habit'));
      if (t.hasAttribute('data-hb-judul')) m.judul = t.value;
      else {
        const it = m.items[Number(t.dataset.hbNama)];
        if (it) it.nama = t.value;
      }
      box.setAttribute('data-habit', JSON.stringify(m));
      refresh();
      return;
    }

    /* Progress fields & range */
    if (t.matches?.('[data-pg-range], [data-pg-f]')) {
      const box = t.closest('.b-progress');
      if (!box) return;
      const m = normalMetaProgress(bacaJsonAttr(box, 'data-progress'));
      if (t.hasAttribute('data-pg-range')) m.nilai = Number(t.value) || 0;
      else {
        const f = t.dataset.pgF;
        m[f] = f === 'target' ? Math.max(1, Number(t.value) || 100) : t.value;
      }
      const norm = normalMetaProgress(m);
      box.setAttribute('data-progress', JSON.stringify(norm));
      const pct = Math.max(0, Math.min(100, Math.round((norm.nilai / norm.target) * 100)));
      const fill = box.querySelector('[data-pg-fill]');
      if (fill) fill.style.width = `${pct}%`;
      const val = box.querySelector('[data-pg-val]');
      if (val) {
        val.textContent = norm.satuan === '%' && norm.target === 100
          ? `${norm.nilai}%`
          : `${norm.nilai} / ${norm.target}${norm.satuan ? ' ' + norm.satuan : ''} (${pct}%)`;
      }
      const rng = box.querySelector('[data-pg-range]');
      if (rng) { rng.max = String(norm.target); rng.value = String(Math.min(norm.nilai, norm.target)); }
      refresh();
      return;
    }

    /* Tabs judul & isi */
    if (t.matches?.('[data-tb-judul], [data-tb-pane]')) {
      const box = t.closest('.b-tabs');
      if (!box) return;
      box.setAttribute('data-tabs', JSON.stringify(normalMetaTabs(bacaMetaTabsDariDom(box))));
      refresh();
      return;
    }

    /* Timeline fields */
    if (t.matches?.('[data-tl-judul], [data-tl-f]')) {
      const box = t.closest('.b-timeline');
      if (!box) return;
      const m = normalMetaTimeline(bacaJsonAttr(box, 'data-timeline'));
      if (t.hasAttribute('data-tl-judul')) m.judul = t.value;
      else {
        const [iStr, key] = t.dataset.tlF.split('|');
        const it = m.items[Number(iStr)];
        if (it) it[key] = t.value;
      }
      box.setAttribute('data-timeline', JSON.stringify(m));
      refresh();
      return;
    }

    /* Rich Cards fields */
    if (t.matches?.('[data-rc-f]')) {
      const box = t.closest('.b-richcard');
      if (!box) return;
      const m = normalMetaKartu(bacaJsonAttr(box, 'data-richcard'));
      const k = t.dataset.rcF;
      m[k] = (k === 'orang' || k === 'pajak') ? Number(t.value) : t.value;
      const norm = normalMetaKartu(m);
      box.setAttribute('data-richcard', JSON.stringify(norm));
      if (norm.jenis === 'resep' && k === 'bahan') {
        const ul = box.querySelector('[data-rc-bahan-out]');
        if (ul) ul.innerHTML = skalakanBahan(norm.bahan, norm.porsiDasar, norm.porsi).map(b => `<li>${b.replace(/</g, '&lt;')}</li>`).join('');
      } else if (norm.jenis === 'patungan') {
        const sum = box.querySelector('[data-rc-bill-out]');
        if (sum) {
          const h = hitungPatungan(norm);
          const rp = v => 'Rp ' + Math.round(v).toLocaleString('id-ID');
          sum.innerHTML = `<span>Total: <b>${rp(h.total)}</b></span><span class="rc-per">(${h.orang}): <b>${rp(h.perOrang)}</b></span>`;
        }
      }
      refresh();
      return;
    }

    /* Sandbox code A / B */
    if (t.matches?.('[data-sb-a], [data-sb-b]')) {
      const box = t.closest('.b-sandbox');
      if (!box) return;
      const m = normalMetaSandbox(bacaJsonAttr(box, 'data-sandbox'));
      if (t.hasAttribute('data-sb-a')) m.kodeA = t.value;
      else m.kodeB = t.value;
      box.setAttribute('data-sandbox', JSON.stringify(m));
      const out = box.querySelector('[data-sb-out]');
      if (out) out.innerHTML = renderHasilSandbox(m);
      refresh();
      return;
    }

    /* C3.23 Text Expander (;tgl, ;jam, ;rapat, snippet pribadi) */
    if (e.type === 'input' && cobaExpandDiEditor(ed)) {
      refresh();
    }
  };

  document.addEventListener('input', onMutasi);
  document.addEventListener('change', onMutasi);
}

function bacaMetaTabsDariDom(box) {
  const base = normalMetaTabs(bacaJsonAttr(box, 'data-tabs'));
  const inputs = Array.from(box.querySelectorAll('[data-tb-judul]'));
  const panes = Array.from(box.querySelectorAll('[data-tb-pane]'));
  if (inputs.length) {
    base.tabs = inputs.map((inp, i) => ({
      judul: inp.value,
      isi: panes[i] ? panes[i].innerHTML : '',
    }));
  }
  return base;
}
