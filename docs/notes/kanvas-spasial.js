/* C3.10 · Mesin Infinite Canvas / Papan Putih Spasial (100% Offline):
   - Kanvas tak terbatas dengan pan (geser), zoom (tombol/wheel/pinch), & latar titik grid.
   - Mendukung Sticky Notes berwarna (5 warna), Kartu Catatan Hara nyata (terhubung
     langsung ke state.notes + tombol Buka), & Label Grup.
   - Panah penghubung Bézier berlabel antar kartu, banyak papan kanvas, & Ekspor SVG offline. */

import { state } from '../core/store.js?v=20261215114400';
import { flush } from '../core/autosave.js?v=20261215114400';
import { esc } from '../core/dom.js?v=20261215114400';
import { toast } from '../core/toast.js?v=20261215114400';
import { t as tr } from '../core/i18n.js?v=20261215114400';
import { simpanBerkasPerangkat } from '../core/unduh-berkas.js?v=20261215114400';
import { terlihat } from './kunci.js?v=20261215114400';
import { excerptOf } from './note-model.js?v=20261215114400';
import { openNote } from './model.js?v=20261215114400';
import { inputSheet } from './sheet.js?v=20261215114400';

const KEY_KANVAS = 'hara.v1.kanvas';

export const WARNA_STICKY = Object.freeze({
  kuning: { bg: '#FFF6B8', bd: '#E6C229', txt: '#3A2E00' },
  biru:   { bg: '#DDF0FF', bd: '#0A84FF', txt: '#072B52' },
  hijau:  { bg: '#DCFCE7', bd: '#30D158', txt: '#0B3B1E' },
  merah:  { bg: '#FFE1E8', bd: '#FF375F', txt: '#4F0B19' },
  ungu:   { bg: '#F2E5FF', bd: '#BF5AF2', txt: '#320F4D' },
});
const URUT_WARNA = Object.keys(WARNA_STICKY);

function uidK(prefix = 'k') {
  return `${prefix}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

export function buatPapanKanvas(nama = '') {
  return {
    id: uidK('cv'),
    nama: String(nama || '').trim() || tr('Papan Ide'),
    updatedAt: Date.now(),
    kartu: [
      {
        id: uidK('c'),
        jenis: 'sticky',
        x: 96,
        y: 96,
        w: 210,
        h: 124,
        warna: 'kuning',
        teks: tr('Selamat datang di Papan Spasial! Seret kartu, tambah catatan nyata, atau hubungkan dengan panah.'),
      },
    ],
    tepi: [],
  };
}

export function muatDaftarKanvas() {
  try {
    const raw = localStorage.getItem(KEY_KANVAS);
    const parsed = raw ? JSON.parse(raw) : null;
    if (Array.isArray(parsed) && parsed.length) return parsed;
  } catch {}
  return [buatPapanKanvas(tr('Papan Utama'))];
}

export function simpanDaftarKanvas(daftar) {
  try {
    localStorage.setItem(KEY_KANVAS, JSON.stringify(daftar));
    return true;
  } catch {
    return false;
  }
}

export function tambahKartuKanvas(papan, patch = {}) {
  const k = {
    id: patch.id || uidK('c'),
    jenis: patch.jenis || 'sticky',
    x: Math.round((patch.x ?? 120) / 16) * 16,
    y: Math.round((patch.y ?? 120) / 16) * 16,
    w: Math.max(150, Math.min(380, patch.w || (patch.jenis === 'note' ? 236 : 204))),
    h: Math.max(84, Math.min(320, patch.h || 124)),
    warna: WARNA_STICKY[patch.warna] ? patch.warna : 'kuning',
    teks: String(patch.teks || ''),
    noteId: patch.noteId || '',
  };
  papan.kartu.push(k);
  papan.updatedAt = Date.now();
  return k;
}

export function tambahTepiKanvas(papan, dari, ke, label = '') {
  if (!dari || !ke || dari === ke) return null;
  const sudah = papan.tepi.find(e => e.dari === dari && e.ke === ke);
  if (sudah) {
    if (label) sudah.label = label;
    return sudah;
  }
  const t = { id: uidK('e'), dari, ke, label: String(label || '').trim() };
  papan.tepi.push(t);
  papan.updatedAt = Date.now();
  return t;
}

export function hapusKartuKanvas(papan, kartuId) {
  papan.kartu = papan.kartu.filter(k => k.id !== kartuId);
  papan.tepi = papan.tepi.filter(e => e.dari !== kartuId && e.ke !== kartuId);
  papan.updatedAt = Date.now();
}

/** Ekspor isi papan spasial menjadi SVG mandiri 100% offline. */
export function eksporKanvasSvg(papan, notes = []) {
  const kartu = Array.isArray(papan?.kartu) ? papan.kartu : [];
  if (!kartu.length) return '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="240"></svg>';
  const pad = 48;
  const minX = Math.min(...kartu.map(k => k.x)) - pad;
  const minY = Math.min(...kartu.map(k => k.y)) - pad;
  const maxX = Math.max(...kartu.map(k => k.x + (k.w || 204))) + pad;
  const maxY = Math.max(...kartu.map(k => k.y + (k.h || 124))) + pad;
  const W = Math.max(400, maxX - minX);
  const H = Math.max(260, maxY - minY);
  const byId = new Map(kartu.map(k => [k.id, k]));
  const noteById = new Map((notes || []).map(n => [n.id, n]));

  const tepiSvg = (papan.tepi || []).map(e => {
    const a = byId.get(e.dari), b = byId.get(e.ke);
    if (!a || !b) return '';
    const x1 = a.x - minX + (a.w || 204) / 2, y1 = a.y - minY + (a.h || 124) / 2;
    const x2 = b.x - minX + (b.w || 204) / 2, y2 = b.y - minY + (b.h || 124) / 2;
    const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
    return `<path d="M ${x1} ${y1} Q ${mx} ${y1} ${x2} ${y2}" fill="none" stroke="#0A84FF" stroke-width="2" marker-end="url(#cv-arr)"/>` +
      (e.label ? `<rect x="${mx - 42}" y="${my - 11}" width="84" height="20" rx="10" fill="#fff" stroke="#d0d5dd"/>
        <text x="${mx}" y="${my + 3}" text-anchor="middle" font-size="11" font-family="sans-serif" fill="#333">${esc(e.label.slice(0, 14))}</text>` : '');
  }).join('');

  const kartuSvg = kartu.map(k => {
    const x = k.x - minX, y = k.y - minY, w = k.w || 204, h = k.h || 124;
    if (k.jenis === 'note') {
      const n = noteById.get(k.noteId);
      const jdl = (n && terlihat(n) ? n.title : k.teks) || tr('Catatan');
      return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="12" fill="#ffffff" stroke="#0A84FF" stroke-width="1.8"/>
        <text x="${x + 14}" y="${y + 28}" font-size="13" font-weight="700" font-family="sans-serif" fill="#111">${esc(String(jdl).slice(0, 26))}</text>`;
    }
    const pal = WARNA_STICKY[k.warna] || WARNA_STICKY.kuning;
    const baris = String(k.teks || '').split('\n').slice(0, 4);
    return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="12" fill="${pal.bg}" stroke="${pal.bd}" stroke-width="1.6"/>` +
      baris.map((b, i) => `<text x="${x + 12}" y="${y + 26 + i * 18}" font-size="12" font-family="sans-serif" fill="${pal.txt}">${esc(b.slice(0, 28))}</text>`).join('');
  }).join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
    <defs><marker id="cv-arr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="#0A84FF"/>
    </marker></defs>
    <rect width="100%" height="100%" fill="#f8f9fb"/>
    ${tepiSvg}${kartuSvg}
  </svg>`;
}

/** Buka modal layar penuh Infinite Canvas / Papan Putih Spasial. */
export function bukaKanvasSpasial() {
  document.getElementById('cv-modal')?.remove();

  let daftar = muatDaftarKanvas();
  let papanId = daftar[0].id;
  const papanAktif = () => daftar.find(p => p.id === papanId) || daftar[0];
  let zoom = 1;
  let panX = 0;
  let panY = 0;
  let modeHubung = false;
  let sumberHubung = null;

  const overlay = document.createElement('div');
  overlay.id = 'cv-modal';
  overlay.className = 'sketsa-modal';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', tr('Papan Putih Spasial'));

  overlay.innerHTML = `<div class="sk-box">
    <div class="sk-top">
      <div class="sk-judul" style="display:flex;align-items:center;gap:8px;flex:1;min-width:0">
        <span><svg class="ico-sm" aria-hidden="true"><use href="#i-grid-canvas"/></svg></span>
        <select class="in" id="cv-pilih" style="max-width:190px;height:32px;padding:0 8px"></select>
        <button type="button" class="sk-tool" id="cv-papan-baru" title="${esc(tr('Buat papan baru'))}">+</button>
      </div>
      <button type="button" class="btn btn-sec" id="cv-tutup"><svg class="ico"><use href="#i-x"/></svg>${esc(tr('Tutup'))}</button>
    </div>
    <div class="gf-filter cv-toolbar">
      <button type="button" class="sk-tool" id="cv-add-sticky">+ ${esc(tr('Sticky'))}</button>
      <button type="button" class="sk-tool" id="cv-add-note">+ ${esc(tr('Kartu Catatan'))}</button>
      <button type="button" class="sk-tool" id="cv-mode-link" aria-pressed="false">↗ ${esc(tr('Hubungkan'))}</button>
      <span class="sk-spacer"></span>
      <button type="button" class="sk-tool" id="cv-svg">SVG</button>
    </div>
    <div class="gf-viewport cv-vp" id="cv-vp">
      <div class="cv-world" id="cv-world">
        <svg class="cv-edges" id="cv-edges" width="2400" height="1800" viewBox="0 0 2400 1800"></svg>
        <div class="cv-cards" id="cv-cards"></div>
      </div>
      <div class="cv-picker" id="cv-picker" hidden></div>
    </div>
    <div class="sk-bar">
      <div class="sk-row" style="gap:6px">
        <button type="button" class="sk-tool" id="cv-zout">−</button>
        <button type="button" class="sk-tool" id="cv-reset">100%</button>
        <button type="button" class="sk-tool" id="cv-zin">+</button>
        <span class="sk-spacer"></span>
        <span class="gf-info" id="cv-info"></span>
      </div>
    </div>
  </div>`;

  document.body.appendChild(overlay);
  const selPapan = overlay.querySelector('#cv-pilih');
  const vp = overlay.querySelector('#cv-vp');
  const world = overlay.querySelector('#cv-world');
  const svgEdges = overlay.querySelector('#cv-edges');
  const cardsEl = overlay.querySelector('#cv-cards');
  const infoEl = overlay.querySelector('#cv-info');
  const pickerEl = overlay.querySelector('#cv-picker');

  const simpan = () => simpanDaftarKanvas(daftar);

  const terapkanTf = () => {
    world.style.transform = `translate(${panX}px, ${panY}px) scale(${zoom})`;
  };

  const renderEdges = () => {
    const p = papanAktif();
    const byId = new Map(p.kartu.map(k => [k.id, k]));
    svgEdges.innerHTML = `<defs><marker id="cv-m-arr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--accent,#0A84FF)"/>
    </marker></defs>` + p.tepi.map(e => {
      const a = byId.get(e.dari), b = byId.get(e.ke);
      if (!a || !b) return '';
      const x1 = a.x + (a.w || 204) / 2, y1 = a.y + (a.h || 124) / 2;
      const x2 = b.x + (b.w || 204) / 2, y2 = b.y + (b.h || 124) / 2;
      const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
      return `<g data-cv-edge="${esc(e.id)}">
        <path d="M ${x1} ${y1} Q ${mx} ${y1} ${x2} ${y2}" fill="none" stroke="var(--accent,#0A84FF)" stroke-width="2.2" marker-end="url(#cv-m-arr)"/>
        ${e.label ? `<rect x="${mx - 44}" y="${my - 11}" width="88" height="20" rx="10" fill="var(--surface,#fff)" stroke="var(--border-strong)"/>
          <text x="${mx}" y="${my + 3}" text-anchor="middle" font-size="11" fill="var(--text)">${esc(e.label.slice(0, 15))}</text>` : ''}
      </g>`;
    }).join('');
  };

  const render = () => {
    const p = papanAktif();
    selPapan.innerHTML = daftar.map(x => `<option value="${esc(x.id)}"${x.id === p.id ? ' selected' : ''}>${esc(x.nama)}</option>`).join('');
    const noteMap = new Map((state.notes || []).map(n => [n.id, n]));

    cardsEl.innerHTML = p.kartu.map(k => {
      const isSrc = sumberHubung === k.id;
      if (k.jenis === 'note') {
        const n = noteMap.get(k.noteId);
        const ada = n && !n.deletedAt && terlihat(n);
        const jdl = ada ? (n.title || tr('Tanpa judul')) : (k.teks || tr('Catatan'));
        const cup = ada ? excerptOf(n, 92) : tr('Catatan tidak ditemukan / terkunci');
        return `<div class="cv-card cv-card-note${isSrc ? ' linking' : ''}" data-cv-card="${esc(k.id)}" style="left:${k.x}px;top:${k.y}px;width:${k.w}px">
          <div class="cv-card-hd" data-cv-drag="${esc(k.id)}">
            <span><svg class="ico-sm" aria-hidden="true"><use href="#i-note"/></svg> ${esc(tr('Catatan'))}</span>
            <div class="cv-card-acts">
              ${ada ? `<button type="button" class="cv-mini" data-cv-open="${esc(n.id)}">${esc(tr('Buka'))}</button>` : ''}
              <button type="button" class="cv-mini" data-cv-del="${esc(k.id)}" aria-label="${esc(tr('Hapus'))}">×</button>
            </div>
          </div>
          <div class="cv-note-t">${esc(jdl)}</div>
          <div class="cv-note-s">${esc(cup)}</div>
        </div>`;
      }
      const pal = WARNA_STICKY[k.warna] || WARNA_STICKY.kuning;
      return `<div class="cv-card cv-card-sticky${isSrc ? ' linking' : ''}" data-cv-card="${esc(k.id)}"
        style="left:${k.x}px;top:${k.y}px;width:${k.w}px;background:${pal.bg};border-color:${pal.bd};color:${pal.txt}">
        <div class="cv-card-hd" data-cv-drag="${esc(k.id)}">
          <span>⋮⋮</span>
          <div class="cv-card-acts">
            <button type="button" class="cv-mini" data-cv-col="${esc(k.id)}" title="${esc(tr('Ganti warna'))}"><svg class="ico-sm" aria-hidden="true"><use href="#i-palette"/></svg></button>
            <button type="button" class="cv-mini" data-cv-del="${esc(k.id)}" aria-label="${esc(tr('Hapus'))}">×</button>
          </div>
        </div>
        <textarea class="cv-ta" data-cv-ta="${esc(k.id)}" rows="4" style="color:${pal.txt}" placeholder="${esc(tr('Tulis ide…'))}">${esc(k.teks)}</textarea>
      </div>`;
    }).join('');

    renderEdges();
    if (infoEl) {
      infoEl.textContent = modeHubung
        ? (sumberHubung ? tr('Ketuk kartu tujuan untuk menghubungkan…') : tr('Ketuk kartu asal untuk dihubungkan…'))
        : `${p.kartu.length} ${tr('kartu')} · ${p.tepi.length} ${tr('panah')}`;
    }
    terapkanTf();
  };

  /* Drag kartu atau pan kanvas */
  let dragCard = null;
  let panDrag = null;
  vp.addEventListener('pointerdown', e => {
    if (e.target.closest('textarea,button,#cv-picker')) return;
    const h = e.target.closest('[data-cv-drag]');
    if (h && !modeHubung) {
      const id = h.dataset.cvDrag;
      const k = papanAktif().kartu.find(x => x.id === id);
      if (k) {
        dragCard = { k, x0: e.clientX, y0: e.clientY, kx: k.x, ky: k.y };
        h.setPointerCapture?.(e.pointerId);
      }
      return;
    }
    if (!e.target.closest('[data-cv-card]')) {
      panDrag = { x0: e.clientX - panX, y0: e.clientY - panY };
    }
  });
  vp.addEventListener('pointermove', e => {
    if (dragCard) {
      const dx = (e.clientX - dragCard.x0) / zoom;
      const dy = (e.clientY - dragCard.y0) / zoom;
      dragCard.k.x = Math.max(0, Math.round((dragCard.kx + dx) / 16) * 16);
      dragCard.k.y = Math.max(0, Math.round((dragCard.ky + dy) / 16) * 16);
      const el = cardsEl.querySelector(`[data-cv-card="${dragCard.k.id}"]`);
      if (el) { el.style.left = `${dragCard.k.x}px`; el.style.top = `${dragCard.k.y}px`; }
      renderEdges();
      return;
    }
    if (panDrag) {
      panX = e.clientX - panDrag.x0;
      panY = e.clientY - panDrag.y0;
      terapkanTf();
    }
  });
  const selesaiDrag = () => {
    if (dragCard) { dragCard = null; simpan(); }
    panDrag = null;
  };
  vp.addEventListener('pointerup', selesaiDrag);
  vp.addEventListener('pointercancel', selesaiDrag);
  vp.addEventListener('wheel', e => {
    if (e.target.closest('textarea,#cv-picker')) return;
    e.preventDefault();
    const faktor = e.deltaY < 0 ? 1.1 : 0.9;
    zoom = Math.max(0.4, Math.min(2.2, +(zoom * faktor).toFixed(2)));
    terapkanTf();
  }, { passive: false });

  cardsEl.addEventListener('input', e => {
    const ta = e.target.closest('[data-cv-ta]');
    if (!ta) return;
    const k = papanAktif().kartu.find(x => x.id === ta.dataset.cvTa);
    if (k) { k.teks = ta.value; simpan(); }
  });

  selPapan.addEventListener('change', () => {
    papanId = selPapan.value;
    sumberHubung = null;
    render();
  });

  const bukaPilihCatatan = () => {
    const terbuka = (state.notes || [])
      .filter(n => !n.deletedAt && terlihat(n))
      .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))
      .slice(0, 30);
    if (!terbuka.length) { toast(tr('Belum ada catatan untuk ditempel')); return; }
    pickerEl.hidden = false;
    pickerEl.innerHTML = `<div class="cv-pick-h">
      <b>${esc(tr('Tempel Catatan ke Kanvas'))}</b>
      <button type="button" class="cv-mini" id="cv-pick-x">×</button>
    </div>
    <div class="cv-pick-list">${terbuka.map(n =>
      `<button type="button" class="cv-pick-i" data-cv-pick="${esc(n.id)}">${esc(n.title || tr('Tanpa judul'))}</button>`
    ).join('')}</div>`;
  };

  overlay.addEventListener('click', async e => {
    if (e.target.closest('#cv-pick-x')) { pickerEl.hidden = true; return; }
    const pick = e.target.closest('[data-cv-pick]');
    if (pick) {
      const n = (state.notes || []).find(x => x.id === pick.dataset.cvPick);
      if (n) {
        const p = papanAktif();
        const off = (p.kartu.length % 5) * 32;
        tambahKartuKanvas(p, { jenis: 'note', noteId: n.id, teks: n.title || '', x: 112 + off, y: 96 + off });
        simpan();
        pickerEl.hidden = true;
        render();
      }
      return;
    }

    const openBtn = e.target.closest('[data-cv-open]');
    if (openBtn) {
      const id = openBtn.dataset.cvOpen;
      overlay.remove();
      await flush();
      openNote(id);
      return;
    }

    const delBtn = e.target.closest('[data-cv-del]');
    if (delBtn) {
      hapusKartuKanvas(papanAktif(), delBtn.dataset.cvDel);
      simpan();
      render();
      return;
    }

    const colBtn = e.target.closest('[data-cv-col]');
    if (colBtn) {
      const k = papanAktif().kartu.find(x => x.id === colBtn.dataset.cvCol);
      if (k) {
        const idx = URUT_WARNA.indexOf(k.warna);
        k.warna = URUT_WARNA[(idx + 1) % URUT_WARNA.length];
        simpan();
        render();
      }
      return;
    }

    if (modeHubung) {
      const card = e.target.closest('[data-cv-card]');
      if (card) {
        const cid = card.dataset.cvCard;
        if (!sumberHubung) {
          sumberHubung = cid;
          render();
        } else if (sumberHubung !== cid) {
          tambahTepiKanvas(papanAktif(), sumberHubung, cid);
          sumberHubung = null;
          simpan();
          render();
          toast(tr('Kartu dihubungkan'));
        }
        return;
      }
    }

    if (e.target.closest('#cv-add-sticky')) {
      const p = papanAktif();
      const off = (p.kartu.length % 6) * 28;
      tambahKartuKanvas(p, { jenis: 'sticky', warna: URUT_WARNA[p.kartu.length % URUT_WARNA.length], x: 96 + off, y: 96 + off });
      simpan();
      render();
    } else if (e.target.closest('#cv-add-note')) {
      bukaPilihCatatan();
    } else if (e.target.closest('#cv-mode-link')) {
      modeHubung = !modeHubung;
      sumberHubung = null;
      const b = overlay.querySelector('#cv-mode-link');
      b?.classList.toggle('on', modeHubung);
      b?.setAttribute('aria-pressed', String(modeHubung));
      render();
    } else if (e.target.closest('#cv-papan-baru')) {
      const nama = await inputSheet({ title: tr('Papan Spasial Baru'), placeholder: tr('Nama papan…'), okLabel: tr('Buat') });
      if (nama && nama.trim()) {
        const baru = buatPapanKanvas(nama.trim());
        daftar.push(baru);
        papanId = baru.id;
        simpan();
        render();
      }
    } else if (e.target.closest('#cv-svg')) {
      const p = papanAktif();
      const svg = eksporKanvasSvg(p, state.notes || []);
      const fn = (p.nama || 'kanvas').replace(/[^a-zA-Z0-9_-]+/g, '-').slice(0, 28) || 'kanvas';
      await simpanBerkasPerangkat(new Blob([svg], { type: 'image/svg+xml' }), `${fn}.svg`);
      toast(tr('Papan kanvas SVG diunduh'));
    } else if (e.target.closest('#cv-zout')) { zoom = Math.max(0.4, +(zoom - 0.2).toFixed(2)); terapkanTf(); }
    else if (e.target.closest('#cv-zin')) { zoom = Math.min(2.2, +(zoom + 0.2).toFixed(2)); terapkanTf(); }
    else if (e.target.closest('#cv-reset')) { zoom = 1; panX = 0; panY = 0; terapkanTf(); }
    else if (e.target.closest('#cv-tutup') || e.target === overlay) overlay.remove();
  });

  render();
}
