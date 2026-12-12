/* Sub-modul Lirik, Penanda, Segmen Loop A–B, & Tab Alat Sekunder (C13).
   Mencakup cache parseLrc (A1.3), lirik interaktif (B3), offset ±0,2s (C5),
   segmen latihan A–B (C6), tombol layar penuh (C8), & tab alat sekunder (B2). */

import { esc } from '../core/dom.js?v=20261212075124';
import { t as tr } from '../core/i18n.js?v=20261212075124';
import * as L from './logika.js?v=20261212075124';
import { ikon } from './ikon.js?v=20261212075124';
import { parseLrc, barisLirikPolos, lirikAktif } from './lirik.js?v=20261212075124';

let lrcCache = { id: '', raw: '', baris: [] };
let lirikIndeksTerakhir = -2;

/* Cache hasil parseLrc per lagu agar tick 200 ms tidak mem-parse ulang 5×/detik. */
export function ambilBarisLrc(id, raw) {
  const teks = String(raw || '');
  if (lrcCache.id === id && lrcCache.raw === teks) return lrcCache.baris;
  const baris = teks ? parseLrc(teks) : [];
  lrcCache = { id: id || '', raw: teks, baris };
  return baris;
}

export function resetSorotLirik() {
  lirikIndeksTerakhir = -2;
}

export function formatOffsetLirik(offset) {
  const n = L.klampOffsetLirik(offset);
  if (n === 0) return '0.0s';
  return `${n > 0 ? '+' : '−'}${Math.abs(n).toFixed(1)}s`;
}

export function penandaHtml(lagu) {
  const items = (Array.isArray(lagu.penandaPosisi) ? lagu.penandaPosisi : []).map((p, i) => ({ p, i })).sort((a, b) => a.p.detik - b.p.detik);
  const segmen = L.normalisasiSegmenLoop(lagu.segmenLoop, lagu.durasi);
  const segmenHtml = `<div class="mus-segmen-blok" data-mus-segmen>
    <h4 class="mus-eq-sub">${tr('Segmen latihan A–B')}</h4>
    ${segmen.length
      ? `<ul class="mus-daftar">${segmen.map(s => `<li class="mus-item"><button type="button" class="mus-item-buka" data-mus="segmen-muat" data-segmen-id="${esc(s.id)}"><span class="mus-item-teks"><span class="mus-item-judul">${esc(s.nama)}</span><span class="mus-item-sub">${L.formatWaktu(s.a)}–${L.formatWaktu(s.b)} · ${Math.round(s.tempo * 100)}%${s.pitch ? ` · ${L.labelPitch(s.pitch)}` : ''}</span></span></button><button type="button" class="mus-ikon-btn mus-ikon-kecil" data-mus="segmen-hapus" data-segmen-id="${esc(s.id)}" aria-label="${tr('Hapus segmen')} ${esc(s.nama)}">${ikon('x')}</button></li>`).join('')}</ul>`
      : `<p class="mus-kosong-kecil">${tr('Tandai A dan B di atas lalu tekan Simpan segmen untuk latihan berulang.')}</p>`}
  </div>`;
  return `<section class="mus-kartu mus-markah" aria-labelledby="mus-h-markah"><header class="mus-kartu-kepala"><div><h3 id="mus-h-markah">${tr('Penanda posisi')}</h3><p class="mus-catatan">${tr('Simpan bagian penting untuk dibuka lagi nanti.')}</p></div><div class="mus-pg-inline"><button type="button" class="mus-chip mus-chip-kecil" data-mus="catat-momen" title="${tr('Catat momen lagu ke Catatan')}">${ikon('catatan')}<span>${tr('Catat momen')}</span></button><button type="button" class="mus-ikon-btn mus-ikon-kecil" data-mus="penanda-tambah" aria-label="${tr('Tandai posisi saat ini')}" title="${tr('Tandai posisi saat ini')}">${ikon('plus')}</button></div></header>${items.length ? `<ul class="mus-daftar">${items.map(({ p, i }, urut) => `<li class="mus-item"><button type="button" class="mus-item-buka" data-mus="penanda-main" data-waktu="${Number(p.detik)}"><span class="mus-item-teks"><span class="mus-item-judul">${esc(p.nama || tr('Penanda'))}</span><span class="mus-item-sub">${L.formatWaktu(p.detik)}</span></span></button><button type="button" class="mus-ikon-btn mus-ikon-kecil" data-mus="penanda-hapus" data-indeks="${i}" aria-label="${tr('Hapus penanda')} ${urut + 1}">${ikon('x')}</button></li>`).join('')}</ul>` : `<p class="mus-kosong-kecil">${tr('Belum ada penanda posisi.')}</p>`}${segmenHtml}</section>`;
}

export function metadataHtml(lagu) {
  return `<section class="mus-kartu mus-metadata" aria-label="${tr('Detail lagu & sampul')}"><h3 class="mus-set-judul-bagian">${tr('Detail lagu & sampul')}</h3><div class="mus-metadata-form"><label>${tr('Judul')}<input class="mus-teks" data-mus-meta="nama" maxlength="180" value="${esc(lagu.nama || '')}"></label><label>${tr('Artis')}<input class="mus-teks" data-mus-meta="artis" maxlength="180" value="${esc(lagu.artis || '')}"></label><label>${tr('Album')}<input class="mus-teks" data-mus-meta="album" maxlength="180" value="${esc(lagu.album || '')}"></label><div class="mus-aksi-baris"><button type="button" class="mus-tombol" data-mus="metadata-simpan">${ikon('check')}<span>${tr('Simpan detail')}</span></button><button type="button" class="mus-chip" data-mus="sampul-pilih">${ikon('sampul')}<span>${tr(lagu.sampulKustom ? 'Ganti sampul pilihan' : 'Pilih sampul dari perangkat')}</span></button></div><p class="mus-catatan">${tr('Perubahan hanya berlaku di pustaka Hara; berkas audio asli tidak diubah.')}</p></div></section>`;
}

export function lirikHtml(v, editLirikAktif) {
  const raw = String(v.sel.lirikLrc || '');
  const baris = ambilBarisLrc(v.sel.id, raw);
  const offset = L.klampOffsetLirik(v.sel.lirikOffset);
  const aktif = lirikAktif(baris, v.posisi + offset);
  const indeksAktif = aktif ? aktif.indeks : -1;
  const polos = !baris.length && raw.trim() ? barisLirikPolos(raw) : [];

  let isi = '';
  if (editLirikAktif) {
    isi = `<div class="mus-lirik-editor">
      <textarea class="mus-teks mus-lirik-area" data-mus-lirik-teks rows="7" placeholder="${tr('Tempel lirik LRC ([00:12.34] Baris lirik) atau teks biasa…')}" aria-label="${tr('Editor lirik')}">${esc(raw)}</textarea>
      <div class="mus-aksi-baris">
        <button type="button" class="mus-tombol" data-mus="lirik-simpan">${ikon('check')}<span>${tr('Simpan lirik')}</span></button>
        <button type="button" class="mus-chip mus-chip-hantu" data-mus="lirik-batal">${tr('Batal')}</button>
      </div>
    </div>`;
  } else if (baris.length) {
    isi = `<p class="mus-lirik-kini" data-mus-lirik aria-live="polite">${esc(aktif?.teks || tr('Lirik akan muncul saat diputar.'))}</p>
      <ol class="mus-lirik-daftar" data-mus-lirik-daftar>${baris.map((b, i) => `<li class="mus-lirik-item"><button type="button" class="mus-lirik-baris${i === indeksAktif ? ' aktif' : ''}" data-mus="lirik-seek" data-waktu="${b.waktu}" data-lirik-i="${i}" aria-current="${i === indeksAktif ? 'true' : 'false'}"><span class="mus-lirik-cap">${L.formatWaktu(b.waktu)}</span><span class="mus-lirik-teks">${esc(b.teks)}</span></button></li>`).join('')}</ol>
      <div class="mus-lirik-offset" role="group" aria-label="${tr('Sinkronisasi waktu lirik')}">
        <span class="mus-lirik-offset-label">${tr('Sinkron LRC')}</span>
        <button type="button" class="mus-chip mus-chip-kecil" data-mus="lirik-offset" data-delta="-0.2" aria-label="${tr('Percepat lirik 0,2 detik')}">−0.2s</button>
        <button type="button" class="mus-chip mus-chip-kecil${offset !== 0 ? ' on' : ''}" data-mus="lirik-offset" data-delta="0" data-mus-out="lirikOffset" title="${tr('Reset offset lirik ke 0')}">${formatOffsetLirik(offset)}</button>
        <button type="button" class="mus-chip mus-chip-kecil" data-mus="lirik-offset" data-delta="0.2" aria-label="${tr('Perlambat lirik 0,2 detik')}">+0.2s</button>
      </div>`;
  } else if (polos.length) {
    isi = `<p class="mus-sr-only" data-mus-lirik>${esc(polos[0])}</p>
      <div class="mus-lirik-polos">${polos.map(p => `<p>${esc(p)}</p>`).join('')}</div>`;
  } else {
    isi = `<p class="mus-lirik-kosong" data-mus-lirik>${tr('Lirik lokal belum ditambahkan.')}</p>`;
  }

  return `<section class="mus-lirik" aria-label="${tr('Lirik lokal')}">
    ${isi}
    <div class="mus-lirik-aksi">
      ${raw ? `<button type="button" class="mus-chip mus-chip-hantu" data-mus="lirik-penuh">${ikon('penuh')}<span>${tr('Layar penuh')}</span></button>` : ''}
      <button type="button" class="mus-chip mus-chip-hantu" data-mus="lirik-edit">${ikon('plus')}<span>${tr(raw ? 'Edit lirik' : 'Tempel lirik')}</span></button>
      <button type="button" class="mus-chip mus-chip-hantu" data-mus="lirik-impor">${ikon('impor')}<span>${tr(raw ? 'Ganti berkas LRC' : 'Muat berkas LRC')}</span></button>
      ${raw ? `<button type="button" class="mus-chip mus-chip-hantu" data-mus="lirik-hapus">${tr('Hapus lirik')}</button>` : ''}
    </div>
  </section>`;
}

export function alatSekunderHtml(v, tabAktif, editLirikAktif) {
  const jmlPenanda = Array.isArray(v.sel.penandaPosisi) ? v.sel.penandaPosisi.length : 0;
  const adaLirik = !!(v.sel.lirikLrc && v.sel.lirikLrc.trim());
  const tabs = [
    { id: 'lirik', label: tr('Lirik lokal'), badge: adaLirik ? '•' : '' },
    { id: 'penanda', label: tr('Penanda'), badge: jmlPenanda ? String(jmlPenanda) : '' },
    { id: 'detail', label: tr('Detail'), badge: '' },
  ];
  return `<div class="mus-alat-sekunder" data-mus-alat>
    <div class="mus-tab-bar" role="tablist" aria-label="${tr('Alat lagu')}">
      ${tabs.map(t => `<button type="button" class="mus-tab${tabAktif === t.id ? ' on' : ''}" role="tab" aria-selected="${tabAktif === t.id}" data-mus="tab" data-tab="${t.id}"><span>${t.label}</span>${t.badge ? `<b class="mus-tab-badge">${t.badge}</b>` : ''}</button>`).join('')}
    </div>
    <div class="mus-tab-panel" role="tabpanel" data-tab-panel="lirik"${tabAktif === 'lirik' ? '' : ' hidden'}>${lirikHtml(v, editLirikAktif)}</div>
    <div class="mus-tab-panel" role="tabpanel" data-tab-panel="penanda"${tabAktif === 'penanda' ? '' : ' hidden'}>${penandaHtml(v.sel)}</div>
    <div class="mus-tab-panel" role="tabpanel" data-tab-panel="detail"${tabAktif === 'detail' ? '' : ' hidden'}>${metadataHtml(v.sel)}</div>
  </div>`;
}

export function perbaruiSorotLirik(baris, posisiTampil, raw, setTeks) {
  const aktifLirik = lirikAktif(baris, posisiTampil);
  if (baris.length) {
    setTeks('[data-mus-lirik]', aktifLirik?.teks || tr('Lirik akan muncul saat diputar.'));
    const indeks = aktifLirik ? aktifLirik.indeks : -1;
    if (indeks !== lirikIndeksTerakhir) {
      lirikIndeksTerakhir = indeks;
      const daftarEl = document.querySelector('[data-mus-lirik-daftar]');
      if (daftarEl) {
        daftarEl.querySelectorAll('.mus-lirik-baris.aktif').forEach(el => {
          el.classList.remove('aktif');
          el.setAttribute('aria-current', 'false');
        });
        if (indeks >= 0) {
          const elAktif = daftarEl.querySelector(`[data-lirik-i="${indeks}"]`);
          if (elAktif) {
            elAktif.classList.add('aktif');
            elAktif.setAttribute('aria-current', 'true');
            const panel = daftarEl.closest('[data-tab-panel]');
            if ((!panel || !panel.hidden) && typeof elAktif.scrollIntoView === 'function') {
              try { elAktif.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } catch {}
            }
          }
        }
      }
    }
  } else if (!raw) {
    setTeks('[data-mus-lirik]', tr('Lirik lokal belum ditambahkan.'));
  }
}
