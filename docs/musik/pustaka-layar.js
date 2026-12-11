/* Pustaka lokal: cari, urut, filter favorit, tandai favorit, tinjau duplikat,
   sampul asli per baris, penyembunyian heading grup kosong, dan batching daftar besar. */
import { cur, go } from '../core/router.js?v=20261211222522';
import { esc } from '../core/dom.js?v=20261211222522';
import { t as tr } from '../core/i18n.js?v=20261211222522';
import { toast } from '../core/toast.js?v=20261211222522';
import * as S from './simpan.js?v=20261211222522';
import * as L from './logika.js?v=20261211222522';
import * as A from './aksi.js?v=20261211222522';
import { ikon } from './ikon.js?v=20261211222522';
import { segarSampul } from './sampul-dom.js?v=20261211222522';
import { detailPustakaPerangkat } from './perangkat.js?v=20261211222522';

export const BATAS_HALAMAN_PUSTAKA = 100;

let q = '', filter = 'semua', urut = 'nama', kelompok = 'daftar', tunjukDuplikat = false;
let batasTampil = BATAS_HALAMAN_PUSTAKA;

function norm(s) {
  return String(s || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase().replace(/\.[^.]+$/, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

function kunciCariLagu(x) {
  return `${x.nama} ${x.artis || ''} ${x.album || ''} ${x.lokasi || ''}`.toLocaleLowerCase();
}

function grupDaftar(lagu) {
  if (kelompok === 'daftar') return `<ul class="mus-daftar mus-pustaka-daftar">${lagu.map(baris).join('')}</ul>`;
  const judul = {
    album: x => x.album || tr('Tanpa album'),
    artis: x => x.artis || tr('Artis tidak diketahui'),
    folder: x => (x.lokasi || '').replace(/\\/g, '/').split('/').slice(0, -1).join('/') || tr('Folder tidak diketahui'),
  }[kelompok];
  const grup = new Map();
  for (const song of lagu) {
    const key = judul(song);
    if (!grup.has(key)) grup.set(key, []);
    grup.get(key).push(song);
  }
  return [...grup].sort(([a], [b]) => a.localeCompare(b))
    .map(([name, songs]) => `<section class="mus-pustaka-grup" data-pustaka-grup><h3>${esc(name)} <span data-grup-jumlah>${songs.length}</span></h3><ul class="mus-daftar mus-pustaka-daftar">${songs.map(baris).join('')}</ul></section>`)
    .join('') || `<p class="mus-kosong-kecil">${tr('Lagu tidak ditemukan')}</p>`;
}

function duplikat(semua) {
  const map = new Map();
  for (const x of semua) {
    const key = `${norm(x.nama)}|${norm(x.artis)}`;
    if (!key.replace('|', '')) continue;
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(x);
  }
  return [...map.values()].filter(a => a.length > 1);
}

function daftarTampil() {
  const xs = S.daftarLagu().filter(x => (filter !== 'favorit' || x.favorit) && (!q || kunciCariLagu(x).includes(q)));
  const comp = {
    nama: (a, b) => a.nama.localeCompare(b.nama),
    artis: (a, b) => (a.artis || '').localeCompare(b.artis || '') || a.nama.localeCompare(b.nama),
    baru: (a, b) => b.ditambahkan - a.ditambahkan,
    sering: (a, b) => (b.terakhirMain || 0) - (a.terakhirMain || 0),
    durasi: (a, b) => b.durasi - a.durasi,
  }[urut];
  return xs.sort(comp);
}

function baris(x) {
  const sub = [x.artis, x.album].filter(Boolean).join(' · ');
  const dalamAntre = A.antreanLagu().includes(x.id);
  return `<li class="mus-item" data-pustaka-baris data-cari="${esc(kunciCariLagu(x))}"><button type="button" class="mus-item-buka" data-pustaka="pilih" data-id="${esc(x.id)}"><span class="mus-thumb-wrap"><span class="mus-thumb" data-sampul-id="${esc(x.id)}" aria-hidden="true">${ikon('nota')}</span></span><span class="mus-item-teks"><span class="mus-item-judul">${esc(x.nama)}</span><span class="mus-item-sub">${L.formatWaktu(x.durasi)}${sub ? ` · ${esc(sub)}` : ''}${x.lokasi ? ` · ${esc(x.lokasi)}` : ''}</span></span></button><button type="button" class="mus-item-antre" data-pustaka="putar-berikut" data-id="${esc(x.id)}" title="${tr('Putar berikutnya')}" aria-label="${tr('Putar berikutnya')}">${ikon('next')}</button><button type="button" class="mus-item-antre${dalamAntre ? ' on' : ''}" data-pustaka="antre" data-id="${esc(x.id)}" aria-pressed="${dalamAntre}" aria-label="${tr('Tambahkan ke antrean')}">${ikon('plus')}</button><button type="button" class="mus-item-antre${x.favorit ? ' on' : ''}" data-pustaka="favorit" data-id="${esc(x.id)}" aria-pressed="${!!x.favorit}" aria-label="${tr(x.favorit ? 'Hapus favorit' : 'Tambah favorit')}">${ikon('bintang')}</button></li>`;
}

function duplikatHtml() {
  const groups = duplikat(S.daftarLagu());
  return `<section class="mus-kartu mus-set-kartu"><h3 class="mus-set-judul-bagian">${tr('Tinjau kemungkinan duplikat')}</h3><p class="mus-catatan">${tr('Kandidat dicocokkan berdasarkan judul dan artis. Tidak ada berkas yang dihapus; periksa tiap lagu secara manual.')}</p>${groups.length ? groups.map((g, i) => `<div class="mus-duplikat"><strong>${tr('Grup')} ${i + 1}</strong><ul class="mus-daftar">${g.map(x => `<li class="mus-item"><button class="mus-item-buka" data-pustaka="pilih" data-id="${esc(x.id)}"><span class="mus-thumb-wrap"><span class="mus-thumb" data-sampul-id="${esc(x.id)}" aria-hidden="true">${ikon('nota')}</span></span><span class="mus-item-teks"><span class="mus-item-judul">${esc(x.nama)}</span><span class="mus-item-sub">${esc(x.artis || tr('Artis tidak diketahui'))} · ${L.formatWaktu(x.durasi)} · ${L.formatUkuran(x.ukuran)}</span></span></button></li>`).join('')}</ul></div>`).join('') : `<p class="mus-kosong-kecil">${tr('Tidak ditemukan kandidat duplikat.')}</p>`}</section>`;
}

function isiDaftarHtml(laguTampil) {
  const total = laguTampil.length;
  if (!total) return `<p class="mus-kosong-kecil">${tr(q ? 'Lagu tidak ditemukan' : 'Belum ada lagu')}</p>`;
  const potong = total > batasTampil ? laguTampil.slice(0, batasTampil) : laguTampil;
  const rows = grupDaftar(potong);
  const sisa = total - potong.length;
  const footer = sisa > 0
    ? `<div class="mus-batch-footer"><p class="mus-batch-info">${tr('Menampilkan')} ${potong.length} ${tr('dari')} ${total} ${tr('lagu')}</p><button type="button" class="mus-chip mus-pustaka-lebih" data-pustaka="muat-lebih">${ikon('plus')}<span>${tr('Muat lebih banyak')} (${Math.min(BATAS_HALAMAN_PUSTAKA, sisa)})</span></button></div>`
    : '';
  return rows + footer;
}

export function pustakaView() {
  const semua = S.daftarLagu(), pemindai = A.bisaPindaiPustakaPerangkat(), status = A.statusPindaiPustakaPerangkat(), scan = detailPustakaPerangkat();
  const laguTampil = daftarTampil();
  return `<section class="mus-pustaka-lengkap" data-pustaka-root><header class="mus-kartu-kepala"><div><h2 class="mus-pustaka-judul">${tr('Pustaka lagu')}</h2><p class="mus-catatan">${semua.length} ${tr('lagu')}</p></div>${pemindai ? `<button type="button" class="mus-tombol" data-pustaka="scan"${status === 'memindai' ? ' disabled' : ''}>${ikon('repeat')}<span>${tr(status === 'memindai' ? 'Memindai…' : 'Pindai ulang')}</span></button>` : ''}</header>
  <p class="mus-pindai-status" role="status" aria-live="polite">${pemindai ? tr(({ belum: 'Pustaka perangkat siap dipindai.', memindai: 'Sedang memindai pustaka perangkat…', izin: 'Izin audio diperlukan untuk membaca pustaka.', siap: `${scan.jumlah} lagu ditemukan pada pemindaian terakhir.`, gagal: scan.pesan || 'Pemindaian gagal; coba lagi.' })[status] || 'Status pemindaian tidak diketahui.') : tr('Pustaka lokal di perangkat ini.')}${scan.waktu && status !== 'memindai' ? ` <span>${tr('Terakhir dipindai')} ${new Date(scan.waktu).toLocaleString()}</span>` : ''}</p>
  <div class="mus-pustaka-alat"><label class="mus-pustaka-cari">${ikon('cari')}<input type="search" data-pustaka-cari value="${esc(q)}" placeholder="${tr('Cari lagu di pustaka')}" aria-label="${tr('Cari lagu di pustaka')}"></label><label>${tr('Tampilkan')} <select data-pustaka-filter><option value="semua"${filter === 'semua' ? ' selected' : ''}>${tr('Semua')}</option><option value="favorit"${filter === 'favorit' ? ' selected' : ''}>${tr('Favorit')}</option></select></label><label>${tr('Kelompok')} <select data-pustaka-group aria-label="${tr('Kelompokkan pustaka')}"><option value="daftar"${kelompok === 'daftar' ? ' selected' : ''}>${tr('Daftar')}</option><option value="album"${kelompok === 'album' ? ' selected' : ''}>${tr('Album')}</option><option value="artis"${kelompok === 'artis' ? ' selected' : ''}>${tr('Artis')}</option><option value="folder"${kelompok === 'folder' ? ' selected' : ''}>${tr('Folder')}</option></select></label><label>${tr('Urutkan')} <select data-pustaka-sort><option value="nama"${urut === 'nama' ? ' selected' : ''}>${tr('Nama')}</option><option value="artis"${urut === 'artis' ? ' selected' : ''}>${tr('Artis')}</option><option value="baru"${urut === 'baru' ? ' selected' : ''}>${tr('Terbaru ditambahkan')}</option><option value="sering"${urut === 'sering' ? ' selected' : ''}>${tr('Terakhir diputar')}</option><option value="durasi"${urut === 'durasi' ? ' selected' : ''}>${tr('Durasi')}</option></select></label></div>
  <button type="button" class="mus-chip mus-chip-hantu" data-pustaka="duplikat" aria-expanded="${tunjukDuplikat}">${ikon('cari')}<span>${tr(tunjukDuplikat ? 'Tutup tinjauan duplikat' : 'Tinjau kemungkinan duplikat')}</span></button>${tunjukDuplikat ? duplikatHtml() : ''}
  <div data-pustaka-isi>${isiDaftarHtml(laguTampil)}</div>
  <p class="mus-pustaka-hasil" data-pustaka-hasil${laguTampil.length || !q ? ' hidden' : ''}>${tr('Lagu tidak ditemukan')}</p></section>`;
}

function render() { go('musik-pustaka', { segar: true }); }

function onClick(e) {
  if (cur !== 'musik-pustaka') return;
  const b = e.target.closest('[data-pustaka]'); if (!b || b.disabled) return;
  if (b.dataset.pustaka === 'scan') { go('musik-pustaka', { segar: true }); A.pindaiPustakaPerangkat({ pesan: true }).then(render); return; }
  if (b.dataset.pustaka === 'duplikat') { tunjukDuplikat = !tunjukDuplikat; render(); return; }
  if (b.dataset.pustaka === 'muat-lebih') { batasTampil += BATAS_HALAMAN_PUSTAKA; render(); return; }
  if (b.dataset.pustaka === 'pilih') { A.aturAntrean(null); A.mainkanLagu(b.dataset.id).then(() => go('musik')); return; }
  if (b.dataset.pustaka === 'putar-berikut') { if (A.putarBerikutnya(b.dataset.id)) toast(tr('Akan diputar berikutnya')); render(); return; }
  if (b.dataset.pustaka === 'antre') { A.toggleAntrean(b.dataset.id); render(); return; }
  if (b.dataset.pustaka === 'favorit') { const x = S.laguById(b.dataset.id); if (x) S.perbaruiLagu(x.id, { favorit: !x.favorit }); render(); }
}

/* Filter DOM cepat + sembunyikan heading grup yang kosong (A3.4).
   Jika pustaka melampaui batas batch, perbarui wadah [data-pustaka-isi] dari seluruh daftar agar hasil di luar batch tetap ditemukan. */
export function saringDomPustaka(root = document, kueri = q) {
  const kata = String(kueri || '').trim().toLocaleLowerCase();
  let cocok = 0;
  root.querySelectorAll('[data-pustaka-baris]').forEach(row => {
    const tampil = !kata || (row.dataset.cari || '').includes(kata);
    row.hidden = !tampil;
    if (tampil) cocok++;
  });
  root.querySelectorAll('.mus-pustaka-grup').forEach(grupEl => {
    const tampak = grupEl.querySelectorAll('[data-pustaka-baris]:not([hidden])').length;
    grupEl.hidden = tampak === 0;
    const badge = grupEl.querySelector('[data-grup-jumlah]');
    if (badge) badge.textContent = String(tampak);
  });
  const hasil = root.querySelector('[data-pustaka-hasil]');
  if (hasil) hasil.hidden = cocok > 0 || !kata;
  return cocok;
}

function onInput(e) {
  if (cur !== 'musik-pustaka' || !e.target.matches('[data-pustaka-cari]')) return;
  q = e.target.value.trim().toLocaleLowerCase();
  const wadah = document.querySelector('[data-pustaka-isi]');
  if (wadah && S.daftarLagu().length > batasTampil) {
    const hasilLagu = daftarTampil();
    wadah.innerHTML = isiDaftarHtml(hasilLagu);
    segarSampul(wadah);
    const hasil = document.querySelector('[data-pustaka-hasil]');
    if (hasil) hasil.hidden = true;
    return;
  }
  saringDomPustaka(document, q);
}

function onChange(e) {
  if (cur !== 'musik-pustaka') return;
  if (e.target.matches('[data-pustaka-filter]')) filter = e.target.value;
  else if (e.target.matches('[data-pustaka-sort]')) urut = e.target.value;
  else if (e.target.matches('[data-pustaka-group]')) kelompok = e.target.value;
  else return;
  batasTampil = BATAS_HALAMAN_PUSTAKA;
  render();
}

export function pasangPustakaLagu() {
  document.addEventListener('click', onClick);
  document.addEventListener('input', onInput);
  document.addEventListener('change', onChange);
}
