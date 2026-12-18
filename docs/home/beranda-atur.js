import { daftarkanPenanganKembali } from '../core/router.js?v=20261216024527';
import { bukaDunia } from './dunia.js?v=20261216024527';
import { katalogOpsional, sinkronOpsional } from './widget-opsional.js?v=20261216024527';
import { panelPanduan, pasangPanduan } from './panduan.js?v=20261216024527';
import { pilihanPrivat, jedaPrivat, simpanJedaPrivat, kategoriPrivat, privatWidget, aturPrivatWidget, sinkronWidgetPrivat } from './privat.js?v=20261216024527';
import { perilaku, simpanPerilaku } from './perilaku-sahabat.js?v=20261216024527';
import { panelIzinSahabat, ubahIzinSahabat } from './izin-sahabat.js?v=20261216024527';
import { bukaStudio } from './studio.js?v=20261216024527';
import { pasangPlaylist, nonaktifPlaylist } from './playlist.js?v=20261216024527';
import { pengaturanJam } from './jam-hero.js?v=20261216024527';
import { pemilihHero } from './hero-layout.js?v=20261216024527';
import { pasangPemilihMedia } from './tautan-media.js?v=20261216024527';
import { pasangPemilihCatatan } from './tautan-catatan.js?v=20261216024527';
import { DOCK_AWAL, dockValid, editorDock, tujuanDock, pengaturanDock, pilihDock } from './dock.js?v=20261216024527';
import { bukaEditorLayout } from './editor-layout.js?v=20261216024527';
/* Bottom Sheet "Atur Beranda" — kustomisasi 4 tab:
   1. Atas (Hero Gambar/GIF, tinggi, posisi, zoom, kegelapan, Mode Pixel Art)
   2. Latar (Background Dasar: Bawaan, Serasi Otomatis, Gradasi, Lanjut Atas + Blur,
      Gambar/GIF tersendiri, serta Tekstur/Pola halus)
   3. Bawah (Gambar/GIF, Kartu Estetik vs Menyatu Full-Bleed, ukuran, caption, Pixel Art)
   4. Gaya (Nama panggilan, Transparansi Kartu Kaca, & Warna Aksen Serasi) */

import { t as tr } from '../core/i18n.js?v=20261216024527';
import { esc } from '../core/dom.js?v=20261216024527';
import { toast } from '../core/toast.js?v=20261216024527';
import { simpanBerkasPerangkat } from '../core/unduh-berkas.js?v=20261216024527';
import { namaSekarang, setNama } from './nama.js?v=20261216024527';
import {
  ambilTemaBeranda, simpanTemaBeranda, paduVisual, ubahTemaBeranda, pasangMediaKeBeranda, resetSlotBeranda,
  terapkanPresetBeranda, terapkanTemaKurasi, pindahUrutanWidget,
  ambilPresetPribadi, simpanPresetPribadi, terapkanPresetPribadi, hapusPresetPribadi,
  eksporSetupTemaBeranda, imporSetupTemaBeranda, BATAS_SETUP, titikPulih, pulihkanTampilan, tampilanKlasik,
  URUTAN_WIDGET_BAWAAN, DAFTAR_WIDGET_BERANDA, PRESET_GAYA_BERANDA, TEMA_KURASI_BERANDA,
  PALET_AKSEN_BERANDA, PALET_LATAR_BERANDA, warnaAksenAktif, BATAS_UKURAN_MEDIA,
} from './beranda-tema.js?v=20261216024527';

const ICO = {
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  img: '<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="1.6"/><path d="M21 15l-4.5-4.5L9 18"/>',
  reset: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>',
  spark: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/>',
  check: '<path d="M5 13l4 4L19 7"/>',
  up: '<path d="m18 15-6-6-6 6"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  eye: '<path d="M2 12s3.8-6.5 10-6.5S22 12 22 12s-3.8 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="2.8"/>',
  grip: '<path d="M8 7h8M8 12h8M8 17h8"/>',
  save: '<path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><path d="M17 21v-8H7v8M7 3v5h8"/>',
  download: '<path d="M12 3v12m0 0-4-4m4 4 4-4"/><path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/>',
  upload: '<path d="M12 15V3m0 0-4 4m4-4 4 4"/><path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/>',
};
const svg = k => `<svg class="bh-sh-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICO[k] || ''}</svg>`;

let tabAktif = 'bawah'; // 'atas' | 'latar' | 'bawah' | 'widget' | 'aksen'
let sheetEl = null;
let onSapaanUbahCb = null;

let pemicu = null;
export function tutupAturBeranda() {
  if (sheetEl) {
    sheetEl.lepasKembali?.();
    sheetEl.lepasStudio?.();
    sheetEl.remove();
    sheetEl = null;
    if (pemicu?.isConnected) pemicu.focus?.({ preventScroll: true });
    pemicu = null;
  }
}

export function bukaAturBeranda({ tab = 'bawah', onSapaanUbah = null, presetStudio = null } = {}) {
  tutupAturBeranda();
  pemicu = document.activeElement;
  tabAktif = ['atas', 'latar', 'bawah', 'widget', 'aksen'].includes(tab) ? tab : 'bawah';
  onSapaanUbahCb = onSapaanUbah;

  const bg = document.createElement('div');
  bg.id = 'bh-atur-bg';
  bg.className = 'bh-sh-bg';
  bg.setAttribute('role', 'dialog');
  bg.setAttribute('aria-modal', 'true');
  bg.setAttribute('aria-label', tr('Atur Beranda'));
  sheetEl = bg;
  pasangPemilihCatatan(bg);
  pasangPemilihMedia(bg);

  const tabTerpilih = () => bg.querySelector('[data-bha-tab][aria-selected="true"]');
  const intip = aktif => {
    bg.classList.toggle('bh-sh-intip', aktif);
    bg.querySelector('.bh-sh-panel').toggleAttribute('inert', aktif);
    bg.querySelector(aktif ? '[data-bha="intip-selesai"]' : '[data-bha="intip"]').focus();
  };
  function tutupGayaDock() {
    for (const el of bg.querySelectorAll('[data-edit-dock]')) el.setAttribute('aria-expanded','false');
    for (const panel of bg.querySelectorAll('.bh-gaya-dock')) { panel.hidden = true; panel.replaceChildren(); }
  }
  function simpanDock(ubah) {
    const hasil = ubahTemaBeranda(ubah);
    const tema = hasil || ambilTemaBeranda();
    const fitur = tujuanDock();
    const pilihan = dockValid(tema.dock, fitur);
    bg.querySelectorAll('[data-dock]').forEach(el => {
      el.value = pilihan[Number(el.dataset.dock)];
      const x = fitur.get(el.value);
      const btn = el.closest('.bh-dock-baris').querySelector('button');
      btn.setAttribute('aria-label', `${tr('Ikon, nama dan folder')}: ${x.label}`);
      btn.querySelector('use').setAttribute('href', '#' + (tema.gayaDock.fitur[x.id]?.ikon || x.ikon));
    });
    bg.querySelectorAll('[data-indikator-dock]').forEach(el => el.setAttribute('aria-pressed', String(tema.gayaDock.indikator === el.dataset.indikatorDock)));
    bg.querySelector('[data-label-dock]').checked = tema.gayaDock.label;
    bg.querySelector('.bh-dock-atur > [role=status]').textContent = tr(hasil ? 'Pintasan diperbarui' : 'Pengaturan gagal disimpan');
    return !!hasil;
  }
  function kembali() {
    if (bg.classList.contains('hs-banding')) bg.querySelector('[data-hs=kembali]').click();
    else if (bg.classList.contains('bh-sh-intip')) intip(false);
    else tutupAturBeranda();
    return true;
  }
  bg.lepasKembali = daftarkanPenanganKembali(kembali);
  bg.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      kembali();
      return;
    }
    if (e.target.matches('[data-bha-tab]')) {
      const tabs = [...bg.querySelectorAll('[data-bha-tab]')];
      const i = tabs.indexOf(e.target);
      const next = { ArrowLeft: i - 1, ArrowRight: i + 1, Home: 0, End: tabs.length - 1 }[e.key];
      if (Number.isInteger(next)) {
        e.preventDefault();
        tabs[(next + tabs.length) % tabs.length].click();
      }
    }
    if (e.key !== 'Tab') return;
    const list = [...bg.querySelectorAll('button,summary,input,select,textarea,a[href],[tabindex]')]
      .filter(x => x.tabIndex >= 0 && !x.disabled && !x.closest('[inert]') && x.getClientRects().length);
    const pertama = list[0], akhir = list.at(-1);
    if (pertama && e.target === (e.shiftKey ? pertama : akhir)) {
      e.preventDefault();
      (e.shiftKey ? akhir : pertama).focus();
    }
  });

  const render = () => {
    const fokus = document.activeElement;
    const lama = bg.querySelector('.bh-sh-body');
    const pos = lama?.scrollTop || 0;
    const atribut = bg.contains(fokus) ? Object.entries(fokus.dataset || {}) : [];
    const t = ambilTemaBeranda();
    const aksenHex = warnaAksenAktif(t);

    let isi = '';
    if (tabAktif === 'atas') {
      const a = t.atas;
      isi = `
        ${pemilihHero(t.hero.layout,tr)}
        <div class="bh-sh-grp bh-playlist"></div>
        <div class="bh-sh-row-acts">
          <button type="button" class="bh-sh-btn pri" data-bha="pilih-atas">${svg('img')}<span>${tr('Pilih Gambar / GIF')}</span></button>
          ${a.adaMedia ? `<button type="button" class="bh-sh-btn" data-bha="reset-atas">${svg('reset')}<span>${tr('Bawaan')}</span></button>` : ''}
        </div>
        <p class="bh-sh-hint">${tr('Mendukung JPG, PNG, WebP, dan GIF animasi. Disimpan offline di perangkat.')}</p>

        <div class="bh-sh-grp">
          <div class="bh-sh-lbl">${tr('Tinggi area atas')}</div>
          <div class="bh-sh-seg">
            ${[['ringkas', 'Ringkas'], ['normal', 'Normal'], ['tinggi', 'Tinggi']].map(([v, l]) =>
              `<button type="button" class="bh-sh-seg-b${a.tinggi === v ? ' on' : ''}" data-bha-set="atas.tinggi" data-val="${v}">${tr(l)}</button>`
            ).join('')}
          </div>
        </div>

        <div class="bh-sh-sliders">
          <label class="bh-sh-sl"><span>${tr('Posisi kiri–kanan')}</span><b data-bha-out="atas.posX">${a.posX}%</b>
            <input type="range" min="0" max="100" value="${a.posX}" data-bha-rng="atas.posX"></label>
          <label class="bh-sh-sl"><span>${tr('Posisi atas–bawah')}</span><b data-bha-out="atas.posY">${a.posY}%</b>
            <input type="range" min="0" max="100" value="${a.posY}" data-bha-rng="atas.posY"></label>
          <label class="bh-sh-sl"><span>${tr('Zoom gambar')}</span><b data-bha-out="atas.zoom">${a.zoom}%</b>
            <input type="range" min="100" max="180" value="${a.zoom}" data-bha-rng="atas.zoom"></label>
          <label class="bh-sh-sl"><span>${tr('Kegelapan teks')}</span><b data-bha-out="atas.gelap">${a.gelap}%</b>
            <input type="range" min="0" max="75" value="${a.gelap}" data-bha-rng="atas.gelap"></label>
        </div>

        <label class="bh-sh-tog">
          <span><b>${tr('Mode Tajam (Pixel Art)')}</b><small>${tr('Jaga piksel tetap tajam tanpa blur untuk karya piksel atau GIF retro.')}</small></span>
          <input type="checkbox" ${a.pixelArt ? 'checked' : ''} data-bha-chk="atas.pixelArt">
        </label>
      `;
    } else if (tabAktif === 'latar') {
      const l = t.latar;
      const pakaiFotoLatar = l.mode === 'lanjut' || l.mode === 'gambar';
      isi = `
        <div class="bh-sh-grp">
          <div class="bh-sh-lbl">${tr('Mode latar dasar Beranda')}</div>
          <div class="bh-sh-pills">
            ${[
              ['bawaan', 'Bawaan'],
              ['serasi', 'Serasi'],
              ['gradasi', 'Gradasi'],
              ['lanjut', 'Lanjut Atas'],
              ['gambar', 'Gambar / GIF'],
            ].map(([v, lbl]) =>
              `<button type="button" class="bh-sh-pill${l.mode === v ? ' on' : ''}" data-bha-set="latar.mode" data-val="${v}">${tr(lbl)}</button>`
            ).join('')}
          </div>
          <p class="bh-sh-hint">${l.mode === 'serasi'
            ? tr('Otomatis memadukan warna gelap dari ujung bawah gambar atas agar transisi menyatu mulus.')
            : l.mode === 'lanjut'
              ? tr('Membentangkan gambar/GIF atas ke seluruh layar dengan blur halus di belakang kartu.')
              : l.mode === 'gambar'
                ? tr('Pasang gambar atau GIF tersendiri khusus untuk latar belakang Beranda.')
                : l.mode === 'gradasi'
                  ? tr('Pilih suasana warna gradasi lembut atau racik dua warna pilihanmu sendiri.')
                  : tr('Latar gelap polos klasik bawaan aplikasi.')}</p>
        </div>

        ${l.mode === 'gradasi' ? `
          <div class="bh-sh-grp">
            <div class="bh-sh-lbl">${tr('Suasana warna')}</div>
            <div class="bh-sh-grad-grid">
              ${PALET_LATAR_BERANDA.map(p => {
                const aktif = l.preset === p.id;
                return `<button type="button" class="bh-sh-grad${aktif ? ' on' : ''}" style="background:linear-gradient(145deg,${p.c1},${p.c2})" data-bha-preset-latar="${p.id}"><span>${tr(p.nama)}</span></button>`;
              }).join('')}
              <button type="button" class="bh-sh-grad${l.preset === 'kustom' ? ' on' : ''}" style="background:linear-gradient(145deg,${esc(l.warna1)},${esc(l.warna2)})" data-bha-preset-latar="kustom"><span>${tr('Kustom')}</span></button>
            </div>
            ${l.preset === 'kustom' ? `
              <div class="bh-sh-dual-color">
                <label class="bh-sh-cbox"><input type="color" value="${esc(l.warna1)}" data-bha-latar-c="warna1"><span>${tr('Warna atas')}</span></label>
                <label class="bh-sh-cbox"><input type="color" value="${esc(l.warna2)}" data-bha-latar-c="warna2"><span>${tr('Warna bawah')}</span></label>
              </div>
            ` : ''}
          </div>
        ` : ''}

        ${l.mode === 'gambar' ? `
          <div class="bh-sh-row-acts">
            <button type="button" class="bh-sh-btn pri" data-bha="pilih-latar">${svg('img')}<span>${tr('Pilih Gambar / GIF')}</span></button>
            ${l.adaMedia ? `<button type="button" class="bh-sh-btn" data-bha="reset-latar">${svg('reset')}<span>${tr('Hapus')}</span></button>` : ''}
          </div>
        ` : ''}

        ${pakaiFotoLatar ? `
          <div class="bh-sh-sliders">
            <label class="bh-sh-sl"><span>${tr('Blur latar')}</span><b data-bha-out="latar.blur">${l.blur}px</b>
              <input type="range" min="0" max="24" value="${l.blur}" data-bha-rng="latar.blur"></label>
            <label class="bh-sh-sl"><span>${tr('Kegelapan latar')}</span><b data-bha-out="latar.gelap">${l.gelap}%</b>
              <input type="range" min="0" max="88" value="${l.gelap}" data-bha-rng="latar.gelap"></label>
            ${l.mode === 'gambar' ? `
              <label class="bh-sh-sl"><span>${tr('Posisi kiri–kanan')}</span><b data-bha-out="latar.posX">${l.posX}%</b>
                <input type="range" min="0" max="100" value="${l.posX}" data-bha-rng="latar.posX"></label>
              <label class="bh-sh-sl"><span>${tr('Posisi atas–bawah')}</span><b data-bha-out="latar.posY">${l.posY}%</b>
                <input type="range" min="0" max="100" value="${l.posY}" data-bha-rng="latar.posY"></label>
              <label class="bh-sh-sl"><span>${tr('Zoom gambar')}</span><b data-bha-out="latar.zoom">${l.zoom}%</b>
                <input type="range" min="100" max="180" value="${l.zoom}" data-bha-rng="latar.zoom"></label>
            ` : ''}
          </div>
          ${l.mode === 'gambar' ? `
            <label class="bh-sh-tog">
              <span><b>${tr('Mode Tajam (Pixel Art)')}</b><small>${tr('Cocok bila latar memakai karya piksel atau GIF retro tanpa blur.')}</small></span>
              <input type="checkbox" ${l.pixelArt ? 'checked' : ''} data-bha-chk="latar.pixelArt">
            </label>
          ` : ''}
        ` : ''}

        <div class="bh-sh-grp">
          <div class="bh-sh-lbl">${tr('Tekstur & nuansa halus')}</div>
          <div class="bh-sh-seg">
            ${[['mati', 'Polos'], ['pijar', 'Pijar'], ['titik', 'Titik'], ['grain', 'Grain']].map(([v, lbl]) =>
              `<button type="button" class="bh-sh-seg-b${l.pola === v ? ' on' : ''}" data-bha-set="latar.pola" data-val="${v}">${tr(lbl)}</button>`
            ).join('')}
          </div>
        </div>

        <label class="bh-sh-tog">
          <span><b>${tr('Nuansa adaptif waktu')}</b><small>${tr('Sentuhan warna tipis yang berubah halus saat Pagi, Siang, Senja, & Malam.')}</small></span>
          <input type="checkbox" ${l.nuansaWaktu ? 'checked' : ''} data-bha-chk="latar.nuansaWaktu">
        </label>

        <label class="bh-sh-tog">
          <span><b>${tr('Auto-Tema Beranda sesuai waktu')}</b><small>${tr('Otomatis berganti Warm Matcha (Pagi), Nordic Frost (Siang), Autumn Tea (Senja), & Obsidian (Malam).')}</small></span>
          <input type="checkbox" ${l.autoTemaWaktu ? 'checked' : ''} data-bha-chk="latar.autoTemaWaktu">
        </label>
      `;
    } else if (tabAktif === 'bawah') {
      const b = t.bawah;
      isi = `
        <label class="bh-sh-tog">
          <span><b>${tr('Tampilkan visual bawah')}</b><small>${tr('Isi ruang bawah Beranda dengan gambar atau GIF pilihanmu.')}</small></span>
          <input type="checkbox" ${b.tampil ? 'checked' : ''} data-bha-chk="bawah.tampil">
        </label>

        <div class="bh-sh-row-acts">
          <button type="button" class="bh-sh-btn pri" data-bha="pilih-bawah">${svg('img')}<span>${tr('Pilih Gambar / GIF')}</span></button>
          ${b.adaMedia ? `<button type="button" class="bh-sh-btn" data-bha="reset-bawah">${svg('reset')}<span>${tr('Hapus')}</span></button>` : ''}
        </div>

        <div class="bh-sh-grp">
          <div class="bh-sh-lbl">${tr('Gaya tampilan')}</div>
          <div class="bh-sh-seg bh-sh-seg-grid2">
            ${[
              ['kartu', 'Kartu Estetik'],
              ['menyatu', 'Menyatu (Full-Bleed)'],
              ['polaroid', 'Bingkai Polaroid'],
              ['film', 'Film 35mm'],
            ].map(([v, lbl]) =>
              `<button type="button" class="bh-sh-seg-b${b.gaya === v ? ' on' : ''}" data-bha-set="bawah.gaya" data-val="${v}">${tr(lbl)}</button>`
            ).join('')}
          </div>
        </div>

        <div class="bh-sh-grp">
          <div class="bh-sh-lbl">${tr('Ukuran tinggi')}</div>
          <div class="bh-sh-seg">
            ${[['kecil', 'Ringkas'], ['sedang', 'Sedang'], ['besar', 'Besar']].map(([v, l]) =>
              `<button type="button" class="bh-sh-seg-b${b.ukuran === v ? ' on' : ''}" data-bha-set="bawah.ukuran" data-val="${v}">${tr(l)}</button>`
            ).join('')}
          </div>
        </div>

        <div class="bh-sh-sliders">
          <label class="bh-sh-sl"><span>${tr('Posisi kiri–kanan')}</span><b data-bha-out="bawah.posX">${b.posX}%</b>
            <input type="range" min="0" max="100" value="${b.posX}" data-bha-rng="bawah.posX"></label>
          <label class="bh-sh-sl"><span>${tr('Posisi atas–bawah')}</span><b data-bha-out="bawah.posY">${b.posY}%</b>
            <input type="range" min="0" max="100" value="${b.posY}" data-bha-rng="bawah.posY"></label>
          <label class="bh-sh-sl"><span>${tr('Zoom gambar')}</span><b data-bha-out="bawah.zoom">${b.zoom}%</b>
            <input type="range" min="100" max="180" value="${b.zoom}" data-bha-rng="bawah.zoom"></label>
          <label class="bh-sh-sl"><span>${tr('Kegelapan lapisan')}</span><b data-bha-out="bawah.gelap">${b.gelap}%</b>
            <input type="range" min="0" max="65" value="${b.gelap}" data-bha-rng="bawah.gelap"></label>
        </div>

        <label class="bh-sh-tog">
          <span><b>${tr('Mode Tajam (Pixel Art)')}</b><small>${tr('Cocok untuk GIF atau sprite dari Studio Piksel.')}</small></span>
          <input type="checkbox" ${b.pixelArt ? 'checked' : ''} data-bha-chk="bawah.pixelArt">
        </label>

        <div class="bh-sh-grp">
          <label class="bh-sh-lbl" for="bha-caption">${tr('Caption singkat (opsional)')}</label>
          <input id="bha-caption" type="text" class="bh-sh-in" maxlength="48" placeholder="${tr('Kosongkan untuk tampilan polos…')}" value="${esc(b.caption)}" data-bha-caption>
        </div>
      `;
    } else if (tabAktif === 'widget') {
      const w = t.widget;
      const privat = privatWidget();
      const metaMap = Object.fromEntries(DAFTAR_WIDGET_BERANDA.map(x => [x.id, x]));
      isi = `
        <div class="bh-sh-grp">
          ${panelPanduan(tr)}
          <button type="button" class="hw-masuk" data-bha="dunia" aria-haspopup="dialog"><span><small>HARA · LIVING WORLD</small>${tr('Masuk Living World')}</span><b aria-hidden="true">↗</b></button>
          ${katalogOpsional(DAFTAR_WIDGET_BERANDA,w,tr,esc)}
          <button type="button" class="bh-susun-buka" data-bha="susun">${svg('grip')}${tr('Susun widget')}<span aria-hidden="true">↗</span></button>
          <div class="bh-privat-auto">
            <label for="bh-privat-jeda">${tr('Privasi otomatis')}</label>
            <select id="bh-privat-jeda" aria-describedby="bh-privat-ket">
              ${['mati','langsung','30','60','300'].map(k=>`<option value="${k}" ${jedaPrivat()===k?'selected':''}>${esc(tr(pilihanPrivat[k]))}</option>`).join('')}
            </select>
            <p id="bh-privat-ket" class="bh-sh-hint">${tr('Sembunyikan Beranda saat kembali dari latar belakang. Ini bukan kunci aplikasi.')}</p>
          </div>
          <details class="bh-samar-info">
            <summary>${tr('Samarkan informasi')}</summary>
            <p class="bh-sh-hint">${tr('Berlaku di Beranda. Membuka fitur aslinya dapat menampilkan detail.')}</p>
            ${Object.entries(kategoriPrivat).map(([id,nama])=>`<label><input type="checkbox" data-privat-widget="info-${id}" ${privat.has('info-'+id)?'checked':''}><span>${esc(tr(nama))}</span></label>`).join('')}
          </details>
          <details class="bh-pilih-privat">
            <summary>${tr('Privasi widget')}</summary>
            <p class="bh-sh-hint">${tr('Centang untuk menyamarkan kartu di Beranda. Informasi yang sama bisa muncul di kartu lain.')}</p>
            ${w.urutan.filter(id=>metaMap[id]).map(id=>`<label><input type="checkbox" data-privat-widget="${id}" ${privat.has(id)?'checked':''}><span>${esc(tr(metaMap[id].nama))}</span></label>`).join('')}
          </details>
          ${panelIzinSahabat(t)}
          ${pengaturanDock(t.dock, t.gayaDock)}
          <div class="bh-sh-lbl" id="bh-jarak-label">${tr('Jarak antarwidget')}</div>
          <div class="bh-jarak-pilih" role="group" aria-labelledby="bh-jarak-label">
            ${[['ringkas', tr('Ringkas')], ['nyaman', tr('Nyaman')], ['lapang', tr('Lapang')]].map(([v, label]) => `
              <button type="button" data-bha-set="widget.jarak" data-val="${v}" aria-pressed="${w.jarak === v}">
                <span aria-hidden="true"><i></i><i></i><i></i></span>${label}
              </button>`).join('')}
          </div>
        </div>
        <div class="bh-sh-grp">
          <div class="bh-sh-lbl">${tr('Preset suasana 1-ketuk')}</div>
          <div class="bh-sh-presets-3">
            ${PRESET_GAYA_BERANDA.map(p => `
              <button type="button" class="bh-sh-precard" data-bha-preset-gaya="${p.id}">
                <b>${esc(tr(p.nama))}</b>
                <small>${esc(tr(p.ket))}</small>
              </button>
            `).join('')}
          </div>
        </div>

        <div class="bh-sh-grp">
          <div class="bh-sh-lbl-row">
            <span class="bh-sh-lbl">${tr('Tampilkan & atur urutan widget')}</span>
            <button type="button" class="bh-sh-link" data-bha="reset-widget">${svg('reset')}<span>${tr('Atur ulang tata letak')}</span></button>
          </div>
          <div class="bh-sh-wlist" id="bh-sh-wlist">
            ${w.urutan.map((id, idx) => {
              const m = metaMap[id];
              if (!m) return '';
              const on = w.tampil[id] !== false;
              return `<div class="bh-sh-wrow${on ? '' : ' off'}" draggable="${!w.kunci[id]}" data-bha-wrow="${id}">
                <span class="bh-sh-wdrag" title="${esc(tr('Seret untuk ubah urutan'))}" aria-hidden="true">${w.kunci[id] ? '🔒' : svg('grip')}</span>
                <label class="bh-sh-wchk">
                  <input type="checkbox" ${on ? 'checked' : ''} data-bha-wchk="${id}">
                  <span><b>${esc(tr(m.nama))}</b><small>${esc(tr(m.ket))}</small></span>
                </label>
                <div class="bh-sh-wmv">
                  <button type="button" class="bh-sh-wbtn" data-bha-wmove="${id}:-1" ${w.kunci[id] || w.kunci[w.urutan[idx-1]] || idx === 0 ? 'disabled' : ''} title="${esc(tr('Geser naik'))}" aria-label="${esc(tr('Geser naik'))}">${svg('up')}</button>
                  <button type="button" class="bh-sh-wbtn" data-bha-wmove="${id}:1" ${w.kunci[id] || w.kunci[w.urutan[idx+1]] || idx === w.urutan.length - 1 ? 'disabled' : ''} title="${esc(tr('Geser turun'))}" aria-label="${esc(tr('Geser turun'))}">${svg('down')}</button>
                </div>
              </div>`;
            }).join('')}
          </div>
        </div>
      `;
    } else {
      const k = t.aksen;
      const op = t.kartu.opasitas;
      const h = t.hero;
      const pribadi = ambilPresetPribadi();
      isi = `
        <div class="bh-sh-grp">
          <div class="bh-sh-lbl">${tr('Galeri tema kurasi')}</div>
          <div class="bh-sh-kurasi">
            ${TEMA_KURASI_BERANDA.map(item => `
              <button type="button" class="bh-sh-kcard" data-bha-kurasi="${item.id}" style="--kc1:${item.swatch[0]};--kc2:${item.swatch[1]};--kac:${item.swatch[2]}">
                <span class="bh-sh-ksw" aria-hidden="true"><i></i></span>
                <b>${esc(item.nama)}</b>
                <small>${esc(tr(item.ket))}</small>
              </button>
            `).join('')}
          </div>
        </div>

        <div class="bh-sh-grp">
          <div class="bh-sh-lbl">${tr('Preset pribadi saya')}</div>
          <div class="bh-sh-up-row">
            <input type="text" class="bh-sh-in" id="bha-upreset-in" maxlength="28" placeholder="${esc(tr('Nama preset (mis. Malam Tenang)…'))}">
            <button type="button" class="bh-sh-btn pri" data-bha="simpan-preset">${svg('save')}<span>${tr('Simpan')}</span></button>
          </div>
          ${pribadi.length ? `
            <div class="bh-sh-up-list">
              ${pribadi.map(pr => `
                <div class="bh-sh-up-chip" style="--upw:${esc(pr.warna || '#A9CFA6')}">
                  <button type="button" class="bh-sh-up-go" data-bha-upreset="${esc(pr.id)}"><i></i><span>${esc(pr.nama)}</span></button>
                  <button type="button" class="bh-sh-up-del" data-bha-upreset-del="${esc(pr.id)}" aria-label="${esc(tr('Hapus'))}">${svg('x')}</button>
                </div>
              `).join('')}
            </div>
          ` : `<p class="bh-sh-hint">${tr('Simpan kombinasi latar, huruf, kartu, & widget favoritmu agar mudah diganti lagi.')}</p>`}
        </div>

        <div class="bh-sh-grp">
          <div class="bh-sh-lbl">${tr('Cadangkan & bagikan setup (.hara-home.json)')}</div>
          <div class="bh-sh-row-acts">
            <button type="button" class="bh-sh-btn" data-bha="ekspor-setup">${svg('download')}<span>${tr('Ekspor Tema')}</span></button>
            <button type="button" class="bh-sh-btn" data-bha="impor-setup">${svg('upload')}<span>${tr('Impor Tema')}</span></button>
          </div>
          <input type="file" accept=".json,application/json" hidden data-bha-impor-setup>
          <div class="bh-pulih">
            <strong>${tr('Pemulihan tampilan')}</strong>
            <p>${tr('Impor atau mode klasik menyimpan satu tampilan sebelumnya di perangkat ini. Media dan isi widget tidak disalin.')}</p>
            <button type="button" class="bh-sh-btn" data-bha="klasik">${tr('Tata letak klasik')}</button>
            <button type="button" class="bh-sh-btn" data-bha="pulihkan" ${titikPulih()?'':'disabled'}>${tr('Pulihkan tampilan sebelumnya')}</button>
          </div>
          <p class="bh-sh-hint">${tr('Ekspor seluruh warna, huruf, jam, rim kaca, & susunan widget ke satu berkas ringan.')}</p>
        </div>

        <div class="bh-sh-grp">
          <label class="bh-sh-lbl" for="bha-nama">${tr('Nama panggilan di sapaan')}</label>
          <input id="bha-nama" type="text" class="bh-sh-in" maxlength="30" placeholder="${tr('Contoh: Hara')}" value="${esc(namaSekarang())}" data-bha-nama>
        </div>

        <div class="bh-sh-grp">
          <div class="bh-sh-lbl">${tr('Gaya huruf Hero')}</div>
          <div class="bh-sh-seg bh-sh-seg-grid2">
            ${[
              ['sans', 'Modern Sans'],
              ['serif', 'Editorial Serif'],
              ['mono', 'Retro Mono'],
              ['santai', 'Santai Jurnal'],
            ].map(([v, l]) =>
              `<button type="button" class="bh-sh-seg-b bh-sh-f-${v}${h.font === v ? ' on' : ''}" data-bha-set="hero.font" data-val="${v}">${tr(l)}</button>`
            ).join('')}
          </div>
        </div>

        <div class="bh-sh-grp">
          <div class="bh-sh-lbl">${tr('Jam live minimalis di Hero')}</div>
          <div class="bh-sh-seg bh-sh-seg-grid3">
            ${[
              ['mati', 'Mati'],
              ['tipis', 'Tipis Modern'],
              ['mono', 'Mono Retro'],
              ['analog', 'Analog'],
              ['flip', 'Flip Clock'],
              ['digital', 'Digital'],
            ].map(([v, l]) =>
              `<button type="button" class="bh-sh-seg-b${h.jam === v ? ' on' : ''}" aria-pressed="${h.jam === v}" data-bha-set="hero.jam" data-val="${v}">${tr(l)}</button>`
            ).join('')}
          </div>
        </div>

        ${pengaturanJam(h,tr)}
        <div class="bh-sh-grp">
          <label class="bh-sh-lbl" for="bha-quote">${tr('Quote / mantra pribadi (opsional)')}</label>
          <input id="bha-quote" type="text" class="bh-sh-in" maxlength="120" placeholder="${tr('Kosongkan untuk quote acak bawaan…')}" value="${esc(h.quoteKustom)}" data-bha-quote>
        </div>

        <div class="bh-sh-grp">
          <div class="bh-sh-lbl">${tr('Atmosfer partikel Hero')}</div>
          <div class="bh-sh-seg bh-sh-seg-grid3">
            ${[
              ['mati', 'Mati'],
              ['auto', 'Otomatis'],
              ['kunang', 'Kunang'],
              ['hujan', 'Hujan'],
              ['sakura', 'Sakura'],
              ['bintang', 'Bintang'],
            ].map(([v, l]) =>
              `<button type="button" class="bh-sh-seg-b${h.partikel === v ? ' on' : ''}" data-bha-set="hero.partikel" data-val="${v}">${tr(l)}</button>`
            ).join('')}
          </div>
          <p class="bh-sh-hint">${tr('Mode Otomatis mengikuti cuaca (gerimis saat hujan, bintang di malam hari).')}</p>
        </div>

        <div class="bh-sh-grp">
          <div class="bh-sh-lbl">${tr('Animasi & performa')}</div>
          <div class="bh-sh-seg bh-sh-seg-grid2">
            ${[['auto', 'Otomatis'], ['hemat', 'Mode Ringan'], ['halus', 'Seimbang'], ['maksimal', 'Maksimal']].map(([v, l]) =>
              `<button type="button" class="bh-sh-seg-b${h.gerak === v ? ' on' : ''}" aria-pressed="${h.gerak === v}" data-bha-set="hero.gerak" data-val="${v}">${tr(l)}</button>`
            ).join('')}
          </div>
          <p class="bh-sh-hint">${tr('Otomatis menyesuaikan perangkat. Ringan mengurangi efek. Seimbang membatasi partikel ke 30 fps, Maksimal hingga 60 fps.')}</p>
        </div>

        <div class="bh-sh-grp">
          <div class="bh-sh-lbl">${tr('Gaya permukaan kartu')}</div>
          <div class="bh-sh-seg">
            ${[['kaca', 'Kaca Lembut'], ['bening', 'Ultra-Glass'], ['garis', 'Garis Halus']].map(([v, l]) =>
              `<button type="button" class="bh-sh-seg-b${t.kartu.gaya === v ? ' on' : ''}" data-bha-set="kartu.gaya" data-val="${v}">${tr(l)}</button>`
            ).join('')}
          </div>
        </div>

        <label class="bh-sh-tog">
          <span><b>${tr('Kilau Tepi Kaca (Liquid Glass Rim)')}</b><small>${tr('Garis pantulan cahaya halus 1px di tepi atas kartu, ringan tanpa lag.')}</small></span>
          <input type="checkbox" ${t.kartu.rim !== false ? 'checked' : ''} data-bha-chk="kartu.rim">
        </label>

        <label class="bh-sh-tog">
          <span><b>${tr('Mode Light Frost Glass')}</b><small>${tr('Kaca buram terang bertekstur es halus saat aplikasi memakai tema Terang.')}</small></span>
          <input type="checkbox" ${t.kartu.frostTerang !== false ? 'checked' : ''} data-bha-chk="kartu.frostTerang">
        </label>

        <div class="bh-sh-grp">
          <label class="bh-sh-sl"><span>${tr('Kepekatan kartu kaca')}</span><b data-bha-out="kartu.opasitas">${op}%</b>
            <input type="range" min="18" max="82" value="${op}" data-bha-rng="kartu.opasitas"></label>
          <p class="bh-sh-hint">${tr('Turunkan agar latar belakang Beranda lebih terlihat mengintip di balik kartu.')}</p>
        </div>

        <div class="bh-sh-grp">
          <div class="bh-sh-lbl">${tr('Warna aksen Beranda')}</div>
          <div class="bh-sh-seg">
            <button type="button" class="bh-sh-seg-b${k.mode === 'bawaan' ? ' on' : ''}" data-bha-set="aksen.mode" data-val="bawaan">${tr('Bawaan')}</button>
            <button type="button" class="bh-sh-seg-b${k.mode === 'auto' ? ' on' : ''}" data-bha-set="aksen.mode" data-val="auto">${tr('Otomatis')}</button>
            <button type="button" class="bh-sh-seg-b${k.mode === 'kustom' ? ' on' : ''}" data-bha-set="aksen.mode" data-val="kustom">${tr('Pilihan')}</button>
          </div>
          <p class="bh-sh-hint">${k.mode === 'auto'
            ? tr('Otomatis mengambil warna serasi dari gambar/GIF bagian atas.')
            : tr('Menyelaraskan ikon alat, agenda, dan sorotan di Beranda.')}</p>
        </div>

        <div class="bh-sh-swatches">
          ${PALET_AKSEN_BERANDA.map(p => {
            const aktif = k.mode === 'kustom' && k.warna.toUpperCase() === p.hex.toUpperCase();
            return `<button type="button" class="bh-sh-sw${aktif ? ' on' : ''}" style="--sw:${p.hex}" data-bha-warna="${p.hex}" title="${tr(p.nama)}" aria-label="${tr(p.nama)}">${aktif ? svg('check') : ''}</button>`;
          }).join('')}
          <label class="bh-sh-sw-pick" title="${tr('Warna kustom')}">
            <input type="color" value="${esc(aksenHex)}" data-bha-color>
            <span style="background:${esc(aksenHex)}"></span>
          </label>
        </div>
      `;
    }

    bg.innerHTML = `<div class="bh-sh-panel" style="--bh-aksen:${esc(aksenHex)}">
      <div class="bh-sh-grab" aria-hidden="true"></div>
      <header class="bh-sh-head">
        <h3>${svg('spark')}<span>${tr('Atur Beranda')}</span></h3>
        <div class="bh-sh-hacts">
          <button type="button" class="bh-sh-intip-btn" data-bha="intip" title="${esc(tr('Intip tampilan Beranda'))}" aria-label="${esc(tr('Intip tampilan Beranda'))}">${svg('eye')}<span>${tr('Intip')}</span></button>
          <button type="button" class="bh-sh-x" data-bha="tutup" data-tutup aria-label="${tr('Tutup')}">${svg('x')}</button>
        </div>
      </header>
      <button type="button" class="hs-masuk" data-bha="studio">${svg('spark')} Home Studio <span>${tr('Edit tanpa menyimpan langsung')} ›</span></button>
      <nav class="bh-sh-tabs bh-sh-tabs-5" role="tablist">
        <button type="button" role="tab" aria-selected="${tabAktif === 'atas'}" class="bh-sh-tab${tabAktif === 'atas' ? ' on' : ''}" data-bha-tab="atas">${tr('Atas')}</button>
        <button type="button" role="tab" aria-selected="${tabAktif === 'latar'}" class="bh-sh-tab${tabAktif === 'latar' ? ' on' : ''}" data-bha-tab="latar">${tr('Latar')}</button>
        <button type="button" role="tab" aria-selected="${tabAktif === 'bawah'}" class="bh-sh-tab${tabAktif === 'bawah' ? ' on' : ''}" data-bha-tab="bawah">${tr('Bawah')}</button>
        <button type="button" role="tab" aria-selected="${tabAktif === 'widget'}" class="bh-sh-tab${tabAktif === 'widget' ? ' on' : ''}" data-bha-tab="widget">${tr('Widget')}</button>
        <button type="button" role="tab" aria-selected="${tabAktif === 'aksen'}" class="bh-sh-tab${tabAktif === 'aksen' ? ' on' : ''}" data-bha-tab="aksen">${tr('Gaya')}</button>
      </nav>
      <div class="bh-sh-body" role="tabpanel" id="bh-panel-atur">${isi}</div>
      <input type="file" accept="image/*,.gif,.webp,.png,.jpg,.jpeg" hidden data-bha-file="atas">
      <input type="file" accept="image/*,.gif,.webp,.png,.jpg,.jpeg" hidden data-bha-file="latar">
      <input type="file" accept="image/*,.gif,.webp,.png,.jpg,.jpeg" hidden data-bha-file="bawah">
    </div>
    <button type="button" class="bh-sh-intip-pill" data-bha="intip-selesai">${svg('eye')}<span>${tr('Kembali ke Atur Beranda')}</span></button>`;
    pasangPlaylist(bg.querySelector('.bh-playlist'));
    for (const btn of bg.querySelectorAll('[data-bha-tab]')) {
      btn.id = `bh-tab-${btn.dataset.bhaTab}`;
      btn.tabIndex = btn === tabTerpilih() ? 0 : -1;
      btn.setAttribute('aria-controls', 'bh-panel-atur');
    }
    pasangPanduan(bg,{ambil:ambilTemaBeranda,simpan:simpanTemaBeranda,paduVisual,perilaku,simpanPerilaku,selesai:tutupAturBeranda,daftar:DAFTAR_WIDGET_BERANDA,tr});
    const panel = bg.querySelector('.bh-sh-body');
    panel.setAttribute('aria-labelledby', tabTerpilih().id);
    if (lama?.getAttribute('aria-labelledby') === tabTerpilih().id) panel.scrollTop = pos;
    if (bg.isConnected && atribut.length) {
      const baru = [...bg.querySelectorAll('button,input,select,textarea')].find(x =>
        atribut.every(([k,v]) => x.dataset[k] === v));
      (baru || tabTerpilih()).focus({ preventScroll: true });
    }
  };

  const terapkanPath = (path, val) => {
    const [sec, key] = path.split('.');
    ubahTemaBeranda(t => {
      if (t[sec]) t[sec][key] = val;
      return t;
    });
  };

  bg.addEventListener('click', async e => {
    if (bg.classList.contains('hs-aktif')) return;
    if (e.target.closest('[data-bha=studio]')) { bukaStudio(bg,tutupAturBeranda); return; }
    const pilihan = e.target.closest('[data-mode-sahabat],[data-sisi-sahabat]');
    if (pilihan) {
      const mode = pilihan.dataset.modeSahabat;
      const lama = ambilTemaBeranda();
      if (mode==='mati' && lama.widget.tampil.sahabat && Object.values(lama.widget.tampil).filter(Boolean).length<=1) {
        toast(tr('Sisakan minimal satu widget'));
        return;
      }
      const hasil = ubahTemaBeranda(t=>{
        if (!mode) t.sahabat.kiri = !t.sahabat.kiri;
        else {
          t.widget.tampil.sahabat = mode!=='mati';
          if (mode!=='mati') t.sahabat.mode = mode;
        }
      });
      if (!hasil) return toast(tr('Pengaturan gagal disimpan'));
      bg.querySelector('.bh-izin-sahabat').outerHTML = panelIzinSahabat(ambilTemaBeranda());
      const cek = bg.querySelector('[data-bha-wchk="sahabat"]');
      if (cek) {
        cek.checked = mode!=='mati';
        cek.closest('.bh-sh-wrow')?.classList.toggle('off',!cek.checked);
      }
      bg.querySelector(mode ? `[data-mode-sahabat="${mode}"]` : '[data-sisi-sahabat]')?.focus({preventScroll:true});
      return;
    }
    const indikator = e.target.closest('[data-indikator-dock]');
    if (indikator) {
      simpanDock(t => { t.gayaDock.indikator = indikator.dataset.indikatorDock; });
      return;
    }
    const edit = e.target.closest('[data-edit-dock]');
    if (edit) {
      const buka = edit.getAttribute('aria-expanded') !== 'true';
      tutupGayaDock();
      if (buka) {
        const id = edit.closest('.bh-dock-baris').querySelector('select').value;
        const panel = bg.querySelector('#' + edit.getAttribute('aria-controls'));
        panel.innerHTML = editorDock(tujuanDock().get(id), ambilTemaBeranda().gayaDock);
        panel.hidden = false;
        edit.setAttribute('aria-expanded','true');
        panel.scrollIntoView?.({block:'nearest'});
      }
      return;
    }
    const ikon = e.target.closest('[data-ikon-dock]');
    if (ikon) {
      bg.querySelectorAll('[data-ikon-dock]').forEach(b => b.setAttribute('aria-pressed', String(b === ikon)));
      return;
    }
    if (e.target.closest('[data-kosong-folder]')) {
      bg.querySelectorAll('[data-anggota]').forEach(el => { el.checked = false; });
      return;
    }
    const gaya = e.target.closest('[data-gaya-dock]');
    if (gaya) {
      const panel = gaya.closest('.bh-gaya-dock');
      const id = panel.previousElementSibling.querySelector('select').value;
      const nama = panel.querySelector('[data-nama-dock]').value;
      const folder = panel.querySelector('[data-nama-folder]').value;
      const anggota = [...panel.querySelectorAll('[data-anggota]:checked')].map(el => el.dataset.anggota);
      const pilihan = panel.querySelector('[aria-pressed=true]').dataset.ikonDock;
      if (simpanDock(t => {
        if (gaya.dataset.gayaDock === 'awal') {
          const lama = t.gayaDock.fitur[id];
          t.gayaDock.fitur[id] = {folder:lama?.folder, anggota:lama?.anggota};
        } else t.gayaDock.fitur[id] = {nama, ikon:pilihan, folder, anggota};
      })) {
        tutupGayaDock();
        panel.previousElementSibling.querySelector('button').focus();
      }
      return;
    }
    if (e.target === bg) {
      if (bg.classList.contains('bh-sh-intip')) { intip(false); return; }
      tutupAturBeranda();
      return;
    }
    const bTab = e.target.closest('[data-bha-tab]');
    if (bTab) { tabAktif = bTab.dataset.bhaTab; render(); tabTerpilih().focus(); return; }

    const bKurasi = e.target.closest('[data-bha-kurasi]');
    if (bKurasi) {
      const id = bKurasi.dataset.bhaKurasi;
      if (!terapkanTemaKurasi(id)) { toast(tr('Pengaturan gagal disimpan')); return; }
      const item = TEMA_KURASI_BERANDA.find(x => x.id === id);
      toast(`${tr('Tema diterapkan')}: ${item?.nama || id}`);
      render();
      return;
    }

    const bUpGo = e.target.closest('[data-bha-upreset]');
    if (bUpGo) {
      const id = bUpGo.dataset.bhaUpreset;
      const item = ambilPresetPribadi().find(x => x.id === id);
      if (terapkanPresetPribadi(id)) {
        toast(`${tr('Preset diterapkan')}: ${item?.nama || ''}`);
        render();
      } else toast(tr('Pengaturan gagal disimpan'));
      return;
    }

    const bUpDel = e.target.closest('[data-bha-upreset-del]');
    if (bUpDel) {
      if (hapusPresetPribadi(bUpDel.dataset.bhaUpresetDel)) {
        toast(tr('Preset pribadi dihapus'));
        render();
      }
      return;
    }

    const bSet = e.target.closest('[data-bha-set]');
    if (bSet) {
      if (bSet.dataset.bhaSet === 'widget.jarak') {
        terapkanPath('widget.jarak', bSet.dataset.val);
        for (const btn of bg.querySelectorAll('[data-bha-set="widget.jarak"]')) {
          btn.setAttribute('aria-pressed', String(btn === bSet));
        }
        return;
      }
      terapkanPath(bSet.dataset.bhaSet, bSet.dataset.val);
      render();
      return;
    }

    const bPreLatar = e.target.closest('[data-bha-preset-latar]');
    if (bPreLatar) {
      ubahTemaBeranda(t => {
        t.latar.mode = 'gradasi';
        t.latar.preset = bPreLatar.dataset.bhaPresetLatar;
        return t;
      });
      render();
      return;
    }

    const bWarna = e.target.closest('[data-bha-warna]');
    if (bWarna) {
      ubahTemaBeranda(t => {
        t.aksen.mode = 'kustom';
        t.aksen.warna = bWarna.dataset.bhaWarna;
        return t;
      });
      render();
      return;
    }

    const bPreGaya = e.target.closest('[data-bha-preset-gaya]');
    if (bPreGaya) {
      const id = bPreGaya.dataset.bhaPresetGaya;
      if (!terapkanPresetBeranda(id)) { toast(tr('Pengaturan gagal disimpan')); return; }
      const p = PRESET_GAYA_BERANDA.find(x => x.id === id);
      toast(`${tr('Preset diterapkan')}: ${tr(p?.nama || id)}`);
      render();
      return;
    }

    const bMove = e.target.closest('[data-bha-wmove]');
    if (bMove) {
      const [wid, dStr] = bMove.dataset.bhaWmove.split(':');
      const delta = Number(dStr) || 0;
      const ids = ambilTemaBeranda().widget.urutan;
      pindahUrutanWidget(wid, ids[ids.indexOf(wid) + delta]);
      render();
      return;
    }

    const bAksi = e.target.closest('[data-bha]');
    if (!bAksi) return;
    const aksi = bAksi.dataset.bha;
    if (aksi === 'reset-dock') { if (simpanDock(t => { t.dock = [...DOCK_AWAL]; })) tutupGayaDock(); return; }
    if (aksi === 'dunia') { tutupAturBeranda(); bukaDunia(); return; }
    if (aksi === 'susun') { tutupAturBeranda(); bukaEditorLayout(); return; }
    if (aksi === 'tutup') { tutupAturBeranda(); return; }
    if (aksi === 'intip') { intip(true); return; }
    if (aksi === 'intip-selesai') { intip(false); return; }
    if (aksi === 'simpan-preset') {
      const inp = bg.querySelector('#bha-upreset-in');
      const nama = String(inp?.value || '').trim();
      if (!nama) { toast(tr('Isi nama preset terlebih dahulu')); inp?.focus?.(); return; }
      const item = simpanPresetPribadi(nama);
      if (item) {
        toast(`${tr('Preset disimpan')}: ${item.nama}`);
        render();
      } else toast(tr('Gagal menyimpan. Periksa ruang penyimpanan dan batas 8 preset.'));
      return;
    }
    if (aksi === 'ekspor-setup') {
      if (!window.confirm(tr('Berkas dapat memuat teks pribadi, pintasan dan preset. Lanjutkan ekspor?'))) return;
      const payload = eksporSetupTemaBeranda();
      const json = JSON.stringify(payload, null, 2);
      const tgl = new Date().toISOString().slice(0, 10);
      await simpanBerkasPerangkat(`hara-beranda-${tgl}.hara-home.json`, json, 'application/json');
      toast(tr('Setup tema diekspor (.hara-home.json)'));
      return;
    }
    if (aksi==='klasik' || aksi==='pulihkan') {
      if (!window.confirm(tr('Ganti tampilan? Tampilan saat ini akan menjadi titik pemulihan.'))) return;
      const hasil = aksi==='klasik'?tampilanKlasik():pulihkanTampilan();
      if (!hasil) return toast(tr('Pengaturan gagal disimpan'));
      render();
      bg.querySelector('[data-bha=pulihkan]')?.focus({preventScroll:true});
      return;
    }
    if (aksi === 'impor-setup') {
      const fi = bg.querySelector('[data-bha-impor-setup]');
      if (fi) { fi.value = ''; fi.click(); }
      return;
    }
    if (aksi === 'reset-widget') {
      const hasil = ubahTemaBeranda(t => {
        Object.assign(t.widget, { kunci:{}, lebar:{}, sambung:{}, cerdas:{} });
        t.widget.urutan = [...URUTAN_WIDGET_BAWAAN];
        t.widget.tampil = Object.fromEntries(DAFTAR_WIDGET_BERANDA.map(w => [w.id, !!w.bawaan]));
        t.kartu.spotlight = true; t.kartu.bento = true; t.kartu.lanjut = true;
        return t;
      });
      toast(tr(hasil ? 'Urutan widget dikembalikan ke awal' : 'Pengaturan gagal disimpan'));
      render();
      return;
    }
    if (aksi === 'pilih-atas') { bg.querySelector('[data-bha-file="atas"]')?.click(); return; }
    if (aksi === 'pilih-latar') { bg.querySelector('[data-bha-file="latar"]')?.click(); return; }
    if (aksi === 'pilih-bawah') { bg.querySelector('[data-bha-file="bawah"]')?.click(); return; }
    if (aksi === 'reset-atas') {
      await nonaktifPlaylist();
      await resetSlotBeranda('atas');
      toast(tr('Gambar atas dikembalikan ke bawaan'));
      render();
      return;
    }
    if (aksi === 'reset-latar') {
      await resetSlotBeranda('latar');
      toast(tr('Latar Beranda dikembalikan ke bawaan'));
      render();
      return;
    }
    if (aksi === 'reset-bawah') {
      await resetSlotBeranda('bawah');
      toast(tr('Gambar bawah dihapus'));
      render();
      return;
    }
  });

  bg.addEventListener('input', e => {
    const rng = e.target.closest('[data-bha-rng]');
    if (rng) {
      const path = rng.dataset.bhaRng;
      const val = Number(rng.value);
      const out = bg.querySelector(`[data-bha-out="${path}"]`);
      if (out) out.textContent = path === 'latar.blur' ? `${val}px` : `${val}%`;
      terapkanPath(path, val);
      return;
    }
    if (e.target.matches('[data-bha-caption]')) {
      terapkanPath('bawah.caption', e.target.value);
      return;
    }
    if (e.target.matches('[data-bha-quote]')) {
      terapkanPath('hero.quoteKustom', e.target.value);
      return;
    }
    if (e.target.matches('[data-bha-nama]')) {
      setNama(e.target.value);
      onSapaanUbahCb?.();
      return;
    }
    if (e.target.matches('[data-bha-latar-c]')) {
      const k = e.target.dataset.bhaLatarC;
      ubahTemaBeranda(t => {
        t.latar.mode = 'gradasi';
        t.latar.preset = 'kustom';
        t.latar[k] = e.target.value;
        return t;
      });
      return;
    }
    if (e.target.matches('[data-bha-color]')) {
      ubahTemaBeranda(t => {
        t.aksen.mode = 'kustom';
        t.aksen.warna = e.target.value;
        return t;
      });
      const sw = e.target.parentElement?.querySelector('span');
      if (sw) sw.style.background = e.target.value;
    }
  });

  bg.addEventListener('change', async e => {
    const pref = e.target.dataset.btPref;
    if (pref) {
      const x = e.target;
      const prop = x.type==='checkbox'?'checked':'value';
      if (!simpanPerilaku(pref,x[prop])) {
        x[prop] = perilaku()[pref];
        toast(tr('Pengaturan gagal disimpan'));
        return;
      }
      if (pref==='tenang') x.closest('details').querySelector('div').hidden = !x.checked;
      document.dispatchEvent(new window.Event('bh-izin-sahabat'));
      return;
    }
    const k = e.target.dataset.izinSahabat;
    if (k) {
      if (ubahIzinSahabat(k,e.target.checked)) document.dispatchEvent(new window.Event('bh-izin-sahabat'));
      else {
        e.target.checked = !e.target.checked;
        toast(tr('Pengaturan gagal disimpan'));
      }
      return;
    }
    if (e.target.matches('[data-jam-pilih]')) {
      terapkanPath('hero.' + e.target.dataset.jamPilih,e.target.value);
      return;
    }
    if (e.target.matches('[data-label-dock]')) {
      simpanDock(t => { t.gayaDock.label = e.target.checked; });
      return;
    }
    if (e.target.matches('[data-dock]')) {
      if (simpanDock(t => {
        t.dock = pilihDock(dockValid(t.dock, tujuanDock()), Number(e.target.dataset.dock), e.target.value);
      })) tutupGayaDock();
      return;
    }
    if (e.target.id==='bh-privat-jeda') {
      if (!simpanJedaPrivat(e.target.value)) toast(tr('Preferensi hanya berlaku untuk sesi ini'));
      return;
    }
    if (e.target.matches('[data-privat-widget]')) {
      if (!aturPrivatWidget(e.target.dataset.privatWidget,e.target.checked)) toast(tr('Preferensi hanya berlaku untuk sesi ini'));
      sinkronWidgetPrivat(document);
      return;
    }
    const wchk = e.target.closest('[data-bha-wchk]');
    if (wchk) {
      const id = wchk.dataset.bhaWchk;
      const on = !!wchk.checked;
      if (!on && Object.values(ambilTemaBeranda().widget.tampil).filter(Boolean).length <= 1) {
        wchk.checked = true;
        toast(tr('Sisakan minimal satu widget'));
        return;
      }
      const hasil = ubahTemaBeranda(t => {
        t.widget.tampil[id] = on;
        if (id === 'spotlight' || id === 'bento' || id === 'lanjut') t.kartu[id] = on;
        return t;
      });
      if (!hasil) { wchk.checked = !on; toast(tr('Pengaturan gagal disimpan')); return; }
      if (id==='sahabat') bg.querySelector('.bh-izin-sahabat').outerHTML = panelIzinSahabat(ambilTemaBeranda());
      sinkronOpsional(bg,id,on);
      return;
    }
    const chk = e.target.closest('[data-bha-chk]');
    if (chk) {
      terapkanPath(chk.dataset.bhaChk, !!chk.checked);
      if (chk.dataset.bhaChk === 'latar.autoTemaWaktu' && chk.checked) {
        import('./beranda-tema.js?v=20261216024527').then(m => {
          m.terapkanAutoTemaWaktu();
          render();
        });
      }
      return;
    }
    const fiSetup = e.target.closest('[data-bha-impor-setup]');
    if (fiSetup) {
      const file = fiSetup.files?.[0];
      fiSetup.value = '';
      if (!file) return;
      try {
        if (file.size>BATAS_SETUP) return toast(tr('Setup tidak didukung atau terlalu besar.'));
        const teks = await file.text();
        if (sheetEl!==bg || !window.confirm(tr('Ganti tampilan? Tampilan saat ini akan menjadi titik pemulihan.'))) return;
        const res = imporSetupTemaBeranda(teks);
        if (res.ok) {
          toast(`${tr('Setup tema diterapkan')}: ${res.nama}`);
          render();
        } else {
          toast(tr(res.galat || 'Gagal mengimpor setup tema'));
        }
      } catch {
        toast(tr('Gagal membaca berkas setup tema'));
      }
      return;
    }
    const fi = e.target.closest('[data-bha-file]');
    if (fi) {
      const slot = fi.dataset.bhaFile;
      const file = fi.files?.[0];
      fi.value = '';
      if (!file) return;
      if (file.size > BATAS_UKURAN_MEDIA) {
        toast(tr('Ukuran gambar/GIF terlalu besar (maks 25 MB)'));
        return;
      }
      try {
        await pasangMediaKeBeranda(slot, file);
        if (slot === 'atas') await nonaktifPlaylist();
        const msg = slot === 'atas'
          ? tr('Gambar atas Beranda diperbarui')
          : slot === 'latar'
            ? tr('Latar Beranda diperbarui')
            : tr('Gambar bawah Beranda diperbarui');
        toast(msg);
        render();
      } catch {
        toast(tr('Gagal memuat gambar'));
      }
    }
  });

  /* Drag-to-Reorder di tab Widget (HTML5 Drag & Drop + sentuhan pointer pada gagang seret) */
  let seretId = null;
  bg.addEventListener('dragstart', e => {
    const row = e.target.closest?.('[data-bha-wrow]');
    if (!row) return;
    seretId = row.dataset.bhaWrow;
    row.classList.add('seret');
    try { e.dataTransfer?.setData('text/plain', seretId); } catch {}
  });
  bg.addEventListener('dragover', e => {
    const row = e.target.closest?.('[data-bha-wrow]');
    if (!row || !seretId || row.dataset.bhaWrow === seretId) return;
    e.preventDefault();
    for (const r of bg.querySelectorAll('.bh-sh-wrow.over')) r.classList.remove('over');
    row.classList.add('over');
  });
  bg.addEventListener('drop', e => {
    const row = e.target.closest?.('[data-bha-wrow]');
    if (!row || !seretId) return;
    e.preventDefault();
    const targetId = row.dataset.bhaWrow;
    const asal = seretId;
    seretId = null;
    if (asal && targetId && asal !== targetId) {
      pindahUrutanWidget(asal, targetId);
      render();
    }
  });
  bg.addEventListener('dragend', () => {
    seretId = null;
    for (const r of bg.querySelectorAll('.bh-sh-wrow.seret, .bh-sh-wrow.over')) {
      r.classList.remove('seret', 'over');
    }
  });

  render();
  document.body.appendChild(bg);
  if (presetStudio) return bukaStudio(bg,tutupAturBeranda,presetStudio);
  tabTerpilih().focus({ preventScroll: true });
}
