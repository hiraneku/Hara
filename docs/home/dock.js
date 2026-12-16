import { daftarFitur } from '../core/menu-fitur.js?v=20261216024527';
import { esc } from '../core/dom.js?v=20261216024527';
import { t } from '../core/i18n.js?v=20261216024527';

export const DOCK_AWAL = Object.freeze(['u-notes','u-kal','u-task','u-rem']);

// Jangan bergantung pada urutan inisialisasi app saat membaca preferensi.
export function dockValid(raw, tersedia) {
  const ids = Array.isArray(raw) ? raw : [];
  const dipakai = new Set();
  const valid = id => typeof id === 'string' && /^u-[a-z0-9-]{1,48}$/.test(id)
    && !dipakai.has(id) && (!tersedia || tersedia.has(id));
  const hasil = DOCK_AWAL.map((_,i) => {
    if (!valid(ids[i])) return null;
    dipakai.add(ids[i]);
    return ids[i];
  });
  // Isi hanya lubang yang rusak; jangan geser favorit lain.
  for (let i=0; i<hasil.length; i++) {
    if (hasil[i]) continue;
    const id = [DOCK_AWAL[i], ...DOCK_AWAL, ...(tersedia?.keys() || [])].find(valid);
    if (!id) continue;
    hasil[i] = id;
    dipakai.add(id);
  }
  return hasil.filter(Boolean);
}

export function pilihDock(ids, posisi, id) {
  const baru = [...ids];
  const lama = baru.indexOf(id);
  if (lama !== -1) baru[lama] = ids[posisi];
  baru[posisi] = id;
  return baru;
}

// Hanya tujuan utama, bukan aksi yang mengubah isi catatan.
export function tujuanDock() {
  return new Map(daftarFitur().filter(x => x.utama).map(x => [x.id,x]));
}

function simbol(ikon) {
  return `<svg class="ico" aria-hidden="true"><use href="#${esc(ikon)}"/></svg>`;
}

const IKON = {
  'i-pen':'Pena', 'i-book':'Buku', 'i-bulb':'Ide', 'i-pin':'Sematkan',
  'i-music':'Musik', 'i-foto':'Foto', 'i-palette':'Palet', 'i-smile':'Senyum',
  'i-moon':'Bulan sabit', 'i-sun':'Matahari', 'i-clock':'Jam analog',
};

function namaPendek(teks) {
  return typeof teks === 'string' ? Array.from(teks.trim().replace(/\s+/g,' ')).slice(0,16).join('') : '';
}

export function anggotaFolder(id, data, fitur) {
  return [id, ...(data?.anggota || [])].filter(k => fitur.has(k));
}

export function gayaDockValid(raw) {
  const fitur = {};
  for (const [id, data] of Object.entries(raw?.fitur || {})) {
    if (!/^u-[a-z0-9-]{1,48}$/.test(id)) continue;
    const ikon = typeof data?.ikon === 'string' && Object.hasOwn(IKON, data.ikon) ? data.ikon : '';
    const nama = namaPendek(data?.nama);
    const daftar = Array.isArray(data?.anggota) ? data.anggota : [];
    const anggota = [...new Set(daftar.filter(k => typeof k === 'string' && k !== id && /^u-[a-z0-9-]{1,48}$/.test(k)))].slice(0,17);
    if (anggota.length) fitur[id] = {nama, ikon, anggota, folder:namaPendek(data.folder)};
    else if (nama || ikon) fitur[id] = {nama, ikon};
  }
  const indikator = ['titik','angka'].includes(raw?.indikator) ? raw.indikator : 'mati';
  return {label:raw?.label !== false, indikator, fitur};
}

// Profil tidak membawa izin indikator atau tautan ke konten perangkat.
export function navigasiProfil(raw) {
  if (!Array.isArray(raw?.dock)) return null;
  const {label, fitur} = gayaDockValid(raw.gayaDock);
  return {dock:dockValid(raw.dock), gayaDock:{label, fitur}};
}

export function denganNavigasi(tema, raw) {
  const nav = navigasiProfil(raw);
  return nav ? {...tema, dock:nav.dock, gayaDock:{...nav.gayaDock, indikator:tema.gayaDock.indikator}} : tema;
}

export function isiDock(ids, gaya = gayaDockValid()) {
  const fitur = tujuanDock();
  const label = ['Catatan','Kalender','Tugas','Pengingat'];
  const ikon = ['i-note','i-cal','i-check2','i-bell'];
  const tombol = dockValid(ids, fitur.size ? fitur : null).map(id => {
    const i = DOCK_AWAL.indexOf(id);
    const x = fitur.get(id);
    if (!x && i < 0) return '';
    const asli = x?.label || t(label[i]);
    const custom = gaya.fitur[id];
    const anggota = anggotaFolder(id, custom, fitur);
    if (anggota.length > 1) {
      const judul = esc(custom.folder || asli);
      const deskripsi = `${t('Folder pintasan')}: ${judul} · ${anggota.length}`;
      return `<button type="button" class="bh-alat-item aktif" data-bh="folder" data-folder="${id}" aria-haspopup="dialog" title="${deskripsi}" aria-label="${deskripsi}">
        <span class="bh-alat-ikon bh-folder-ikon">${simbol('i-folder')}<b aria-hidden="true">${anggota.length}</b></span>${gaya.label ? `<span>${judul}</span>` : ''}</button>`;
    }
    const nama = esc(custom?.nama && custom.nama !== asli ? `${custom.nama} · ${asli}` : asli);
    return `<button type="button" class="bh-alat-item aktif" data-bh="favorit" data-favorit="${esc(id)}" title="${nama}" aria-label="${nama}">
      <span class="bh-alat-ikon">${simbol(custom?.ikon || x?.ikon || ikon[i])}</span>${gaya.label ? `<span>${esc(custom?.nama || asli)}</span>` : ''}</button>`;
  });
  tombol.push(`<button type="button" class="bh-alat-item aktif" data-bh="lainnya" aria-label="${t('Lainnya')}" title="${t('Lainnya')}"><span class="bh-alat-ikon">${simbol('i-grid-canvas')}</span>${gaya.label ? `<span>${t('Lainnya')}</span>` : ''}</button>`);
  return tombol.join('');
}

export function editorDock(x, gaya) {
  const data = gaya.fitur[x.id];
  return `<label>${t('Nama pendek')}<input class="bh-sh-in" maxlength="16" data-nama-dock value="${esc(data?.nama)}" placeholder="${esc(x.label)}"></label>
    <div class="bh-dock-ikon" role="group" aria-label="${t('Ikon')}">
      ${Object.entries({'':'Bawaan', ...IKON}).map(([id,nama]) => `<button type="button" data-ikon-dock="${id}" aria-label="${esc(t(nama))}" title="${esc(t(nama))}" aria-pressed="${id === (data?.ikon || '')}">${simbol(id || x.ikon)}</button>`).join('')}
    </div>
    <details class="bh-folder-atur" ${data?.anggota ? 'open' : ''}>
      <summary>${t('Folder pintasan')}</summary>
      <label>${t('Nama folder')}<input class="bh-sh-in" maxlength="16" data-nama-folder value="${esc(data?.folder)}" placeholder="${esc(x.label)}"></label>
      <p>${t('Pilih fitur tambahan. Kosongkan semua pilihan untuk membubarkan folder.')}</p>
      <div class="bh-folder-pilih">${[...tujuanDock().values()].filter(f => f.id !== x.id).map(f => `<label>
        <input type="checkbox" data-anggota="${esc(f.id)}" ${data?.anggota?.includes(f.id) ? 'checked' : ''}>${simbol(f.ikon)}${esc(f.label)}</label>`).join('')}</div>
      <button type="button" class="bh-sh-btn" data-kosong-folder>${t('Kosongkan pilihan')}</button>
    </details>
    <div class="bh-dock-aksi"><button type="button" class="bh-sh-btn" data-gaya-dock="awal">${t('Bawaan')}</button>
    <button type="button" class="bh-sh-btn pri" data-gaya-dock="simpan">${t('Simpan')}</button></div>`;
}

export function pengaturanDock(ids, gaya) {
  const fitur = tujuanDock();
  if (fitur.size < 4) return '';
  const pilihan = dockValid(ids,fitur);
  return `<details class="bh-dock-atur">
    <summary>${t('Pintasan favorit')}</summary>
    <p>${t('Pilih empat fitur. Pilihan yang sama akan bertukar posisi.')}</p>
    <p>${t('Ketuk ikon untuk mengatur nama, ikon atau folder.')}</p>
    ${pilihan.map((id,i) => `<div class="bh-dock-baris"><label><span>${i+1}</span><select data-dock="${i}" aria-label="${t('Pintasan favorit')} ${i+1}">
      ${[...fitur.values()].map(x => `<option value="${esc(x.id)}" ${x.id === id ? 'selected' : ''}>${esc(x.label)}</option>`).join('')}
    </select></label><button type="button" data-edit-dock="${i}" aria-expanded="false" aria-controls="bh-gaya-${i}" aria-label="${t('Ikon, nama dan folder')}: ${esc(fitur.get(id).label)}">${simbol(gaya.fitur[id]?.ikon || fitur.get(id).ikon)}</button></div>
    <div class="bh-gaya-dock" id="bh-gaya-${i}" hidden></div>`).join('')}
    <details data-tautan-catatan>
      <summary>${t('Tujuan pintasan Catatan')}</summary>
      <p>${t('Pilih tujuan untuk Catatan di bilah dan folder. Judul tidak tampil di Beranda.')}</p>
      <div class="bh-tautan-isi"></div>
    </details>
    ${[['playlist','Tujuan pintasan Musik'],['rekaman','Tujuan pintasan Rekaman'],
      ['foto','Proyek Studio Foto'], ['pixel','Proyek Studio Piksel'], ['zine','Proyek Zine & Komik'],
      ['renamer','Preset Ganti Nama Massal'], ['ritme','Rutinitas Ritme Harian']].map(([jenis,judul]) => `<details data-tautan-media="${jenis}">
      <summary>${t(judul)}</summary>
      <p>${jenis === 'renamer' ? t('Pratinjau aturan tanpa mengganti nama berkas.')
        : jenis === 'ritme' ? t('Buka check-in hari ini tanpa mencatat otomatis.')
        : ['rekaman','playlist'].includes(jenis) ? t('Buka detail dari bilah atau folder tanpa memutar audio.') : t('Pilih tujuan untuk bilah dan folder Beranda.')}</p>
      <div class="bh-tautan-isi"></div>
    </details>`).join('')}
    <p>${t('Atur pintasan keuangan di Dompet → Transaksi → Pintasan Dompet di Beranda.')}</p>
    <p>${t('Atur pintasan obrolan lewat ikon rumah di Riwayat Obrolan Asisten.')}</p>
    <label class="bh-label-dock"><input type="checkbox" data-label-dock ${gaya.label ? 'checked' : ''}>${t('Tampilkan label')}</label>
    <fieldset class="bh-indikator-atur">
      <legend>${t('Indikator pintasan')}</legend>
      <div>${[['mati','Mati'],['titik','Titik'],['angka','Angka']].map(([id,nama]) =>
        `<button type="button" data-indikator-dock="${id}" aria-pressed="${gaya.indikator === id}">${t(nama)}</button>`).join('')}</div>
      <p>${t('Tugas: tenggat 7 hari. Pengingat: hari ini. Keduanya termasuk yang terlambat, tanpa catatan berkunci.')}</p>
    </fieldset>
    <button type="button" class="bh-sh-btn" data-bha="reset-dock">${t('Pulihkan pintasan awal')}</button>
    <small role="status"></small>
  </details>`;
}
