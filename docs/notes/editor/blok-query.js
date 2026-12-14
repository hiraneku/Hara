/* C3.15 · Mesin Query Dinamis Inline (/query — Tanpa Menulis Kode):
   Modul murni bebas siklus impor (tidak mengimpor store.js / note-model.js).
   Menampilkan daftar Catatan atau Tugas secara live di dalam catatan berdasarkan
   filter visual (sumber, #tag, ruang, properti kunci=nilai, status tugas, batas).
   Menghormati privasi catatan terkunci sepenuhnya. */

import { esc } from '../../core/dom.js?v=20261214161624';
import { t as tr } from '../../core/i18n.js?v=20261214161624';

const _ctx = {
  getState: () => null,
  terlihat: null,
  daftarRuang: () => [],
  turunanRuang: null,
};

/** Didaftarkan oleh blok-v3-interaksi.js saat editor aktif agar tidak membentuk siklus impor. */
export function daftarKonteksQuery(ctx = {}) {
  if (typeof ctx.getState === 'function') _ctx.getState = ctx.getState;
  if (typeof ctx.terlihat === 'function') _ctx.terlihat = ctx.terlihat;
  if (typeof ctx.daftarRuang === 'function') _ctx.daftarRuang = ctx.daftarRuang;
  if (typeof ctx.turunanRuang === 'function') _ctx.turunanRuang = ctx.turunanRuang;
}

function cekTerlihat(n) {
  if (!n) return false;
  if (_ctx.terlihat) return _ctx.terlihat(n);
  try {
    const raw = globalThis.localStorage?.getItem('hara.v1.kunci');
    if (raw) {
      const map = JSON.parse(raw);
      if (map && map[n.id]) return false;
    }
  } catch {}
  return true;
}

function cocokTagHierarkiLokal(tag, filter) {
  const a = String(tag || '').replace(/^#/, '').trim().toLowerCase();
  const b = String(filter || '').replace(/^#/, '').trim().toLowerCase();
  if (!b) return true;
  return a === b || a.startsWith(b + '/');
}

function turunanRuangLokal(id, ruangList = []) {
  if (_ctx.turunanRuang) return _ctx.turunanRuang(id, ruangList);
  const out = new Set([id]);
  let berubah = true;
  while (berubah) {
    berubah = false;
    for (const r of ruangList) {
      if (r && r.parentId && out.has(r.parentId) && !out.has(r.id)) {
        out.add(r.id);
        berubah = true;
      }
    }
  }
  return [...out];
}

const stripHtml = s => String(s || '')
  .replace(/<br\s*\/?>/gi, ' ')
  .replace(/<[^>]*>/g, '')
  .replace(/&nbsp;/gi, ' ')
  .replace(/&amp;/gi, '&')
  .replace(/\s+/g, ' ')
  .trim();

export const QUERY_BAWAAN = Object.freeze({
  judul: '',
  sumber: 'catatan',     /* 'catatan' | 'tugas' */
  tag: '',
  ruang: '',
  propK: '',
  propV: '',
  statusTugas: 'belum',  /* 'belum' | 'selesai' | 'semua' */
  urut: 'terbaru',       /* 'terbaru' | 'judul' */
  batas: 10,
});

export function normalMetaQuery(m = {}) {
  return {
    judul: String(m.judul || '').trim(),
    sumber: m.sumber === 'tugas' ? 'tugas' : 'catatan',
    tag: String(m.tag || '').replace(/^#/, '').trim(),
    ruang: String(m.ruang || '').trim(),
    propK: String(m.propK || '').trim(),
    propV: String(m.propV || '').trim(),
    statusTugas: ['belum', 'selesai', 'semua'].includes(m.statusTugas) ? m.statusTugas : 'belum',
    urut: m.urut === 'judul' ? 'judul' : 'terbaru',
    batas: Math.max(1, Math.min(50, Number(m.batas) || 10)),
  };
}

/**
 * Evaluasi Query Dinamis secara murni terhadap daftar catatan.
 * Mengembalikan { items, totalCocok }.
 */
export function evaluasiQuery(metaMentah, notes = null, opsi = {}) {
  const q = normalMetaQuery(metaMentah);
  const st = _ctx.getState();
  const daftarNotes = Array.isArray(notes) ? notes : (Array.isArray(st?.notes) ? st.notes : []);
  const ruangList = Array.isArray(opsi.ruangList) ? opsi.ruangList : (_ctx.daftarRuang() || []);
  const ruangSet = q.ruang ? new Set(turunanRuangLokal(q.ruang, ruangList)) : null;
  const excludeId = opsi.kecualikanNoteId !== undefined ? opsi.kecualikanNoteId : (st?.openId ?? null);

  const cocokCatatan = daftarNotes.filter(n => {
    if (!n || n.deletedAt || n.archived || !cekTerlihat(n)) return false;
    if (q.sumber === 'catatan' && excludeId && n.id === excludeId) return false;
    if (ruangSet && !ruangSet.has(n.folderId)) return false;
    if (q.tag) {
      const tags = Array.isArray(n.tags) ? n.tags : [];
      if (!tags.some(t => cocokTagHierarkiLokal(t, q.tag))) return false;
    }
    if (q.propK) {
      const kLow = q.propK.toLowerCase();
      const vLow = q.propV.toLowerCase();
      const props = Array.isArray(n.props) ? n.props : [];
      const ketemu = props.find(p => String(p?.k || '').trim().toLowerCase() === kLow);
      if (!ketemu) return false;
      if (vLow && !String(ketemu.v || '').toLowerCase().includes(vLow)) return false;
    }
    return true;
  });

  if (q.sumber === 'tugas') {
    const tugas = [];
    for (const n of cocokCatatan) {
      for (const b of (n.blocks || [])) {
        if (!b || b.type !== 'todo') continue;
        const done = !!b.meta?.checked;
        if (q.statusTugas === 'belum' && done) continue;
        if (q.statusTugas === 'selesai' && !done) continue;
        const teks = stripHtml(b.content);
        if (!teks) continue;
        tugas.push({
          jenis: 'tugas',
          noteId: n.id,
          bid: b.id || '',
          judul: teks,
          sub: n.title || tr('Tanpa judul'),
          checked: done,
          updatedAt: n.updatedAt || n.createdAt || 0,
        });
      }
    }
    if (q.urut === 'judul') tugas.sort((a, b) => a.judul.localeCompare(b.judul, 'id'));
    else tugas.sort((a, b) => b.updatedAt - a.updatedAt);
    return { items: tugas.slice(0, q.batas), totalCocok: tugas.length };
  }

  if (q.urut === 'judul') {
    cocokCatatan.sort((a, b) => String(a.title || '').localeCompare(String(b.title || ''), 'id'));
  } else {
    cocokCatatan.sort((a, b) => (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0));
  }
  const items = cocokCatatan.slice(0, q.batas).map(n => ({
    jenis: 'catatan',
    noteId: n.id,
    bid: '',
    judul: String(n.title || '').trim() || tr('Tanpa judul'),
    sub: (Array.isArray(n.tags) && n.tags.length ? n.tags.slice(0, 3).map(t => `#${t}`).join(' ') : '') ||
      (n.updatedAt ? new Date(n.updatedAt).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' }) : ''),
    updatedAt: n.updatedAt || n.createdAt || 0,
  }));
  return { items, totalCocok: cocokCatatan.length };
}

export function renderHasilQueryHtml(metaMentah, notes = null) {
  const q = normalMetaQuery(metaMentah);
  const { items, totalCocok } = evaluasiQuery(q, notes);
  if (!items.length) {
    return `<div class="qry-empty">${esc(tr('Tidak ada hasil yang cocok dengan kriteria query ini.'))}</div>`;
  }
  const baris = items.map(it => `<button type="button" class="qry-item" data-qry-go="${esc(it.noteId)}" data-qry-bid="${esc(it.bid)}">
    <span class="qry-ico"><svg class="ico-sm" aria-hidden="true"><use href="#${it.jenis === 'tugas' ? (it.checked ? 'i-check-box' : 'i-check-box-empty') : 'i-note'}"/></svg></span>
    <span class="qry-main">
      <span class="qry-t">${esc(it.judul)}</span>
      ${it.sub ? `<span class="qry-s">${esc(it.sub)}</span>` : ''}
    </span>
  </button>`).join('');
  const lebih = totalCocok > items.length
    ? `<div class="qry-more">${esc(tr('Menampilkan {n} dari {t} hasil', { n: items.length, t: totalCocok }))}</div>`
    : '';
  return `<div class="qry-list">${baris}</div>${lebih}`;
}

export function renderHtmlBlokQuery(metaMentah = {}, notes = null) {
  const q = normalMetaQuery(metaMentah);
  const ruangList = _ctx.daftarRuang() || [];
  const labelDefault = q.sumber === 'tugas' ? tr('Daftar Tugas Dinamis') : tr('Daftar Catatan Dinamis');
  const ringkasFilter = [
    q.tag ? `#${q.tag}` : '',
    q.propK ? `${q.propK}${q.propV ? '=' + q.propV : ''}` : '',
    q.sumber === 'tugas' ? tr(q.statusTugas === 'belum' ? 'Belum selesai' : q.statusTugas === 'selesai' ? 'Selesai' : 'Semua') : '',
  ].filter(Boolean).join(' · ');

  return `<div class="qry-hd" contenteditable="false">
      <span class="qry-lbl" data-qry-lbl><svg class="ico-sm" aria-hidden="true"><use href="#i-bolt"/></svg> ${esc(q.judul || labelDefault)}</span>
      ${ringkasFilter ? `<span class="qry-pill" data-qry-pill>${esc(ringkasFilter)}</span>` : `<span class="qry-pill" data-qry-pill hidden></span>`}
      <div class="qry-acts">
        <button type="button" class="chart-tab" data-qry-refresh>${esc(tr('Segarkan'))}</button>
        <button type="button" class="chart-tab" data-qry-edit>${esc(tr('Filter'))}</button>
      </div>
    </div>
    <div class="qry-body" data-qry-body contenteditable="false">${renderHasilQueryHtml(q, notes)}</div>
    <div class="qry-ed" data-qry-ed hidden contenteditable="false">
      <div class="qry-grid">
        <input type="text" class="in" data-qf="judul" value="${esc(q.judul)}" placeholder="${esc(tr('Judul blok query (opsional)'))}">
        <select class="in" data-qf="sumber" aria-label="${esc(tr('Sumber data'))}">
          <option value="catatan"${q.sumber === 'catatan' ? ' selected' : ''}>${esc(tr('Catatan'))}</option>
          <option value="tugas"${q.sumber === 'tugas' ? ' selected' : ''}>${esc(tr('Tugas'))}</option>
        </select>
        <input type="text" class="in" data-qf="tag" value="${esc(q.tag)}" placeholder="${esc(tr('Filter tag (mis. proyek)'))}">
        <select class="in" data-qf="ruang" aria-label="${esc(tr('Ruang'))}">
          <option value="">${esc(tr('Semua ruang'))}</option>
          ${ruangList.map(r => `<option value="${esc(r.id)}"${q.ruang === r.id ? ' selected' : ''}>${esc(r.nama)}</option>`).join('')}
        </select>
        <input type="text" class="in" data-qf="propK" value="${esc(q.propK)}" placeholder="${esc(tr('Properti (mis. status)'))}">
        <input type="text" class="in" data-qf="propV" value="${esc(q.propV)}" placeholder="${esc(tr('Nilai properti (mis. Selesai)'))}">
        <select class="in" data-qf="statusTugas" aria-label="${esc(tr('Status tugas'))}">
          <option value="belum"${q.statusTugas === 'belum' ? ' selected' : ''}>${esc(tr('Belum selesai'))}</option>
          <option value="selesai"${q.statusTugas === 'selesai' ? ' selected' : ''}>${esc(tr('Selesai'))}</option>
          <option value="semua"${q.statusTugas === 'semua' ? ' selected' : ''}>${esc(tr('Semua tugas'))}</option>
        </select>
        <input type="number" class="in" data-qf="batas" min="1" max="50" value="${q.batas}" aria-label="${esc(tr('Maksimal hasil'))}">
      </div>
    </div>`;
}
