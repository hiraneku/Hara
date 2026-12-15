/* Pustaka lokal: cari, urut, filter lanjutan (C11), pilih banyak / multi-select (C11),
   tandai favorit, tinjau duplikat, sampul asli per baris, penyembunyian heading grup kosong,
   dan batching daftar besar. */
import { cur, go } from '../core/router.js?v=20261215004824';
import { esc } from '../core/dom.js?v=20261215004824';
import { t as tr } from '../core/i18n.js?v=20261215004824';
import { toast } from '../core/toast.js?v=20261215004824';
import * as S from './simpan.js?v=20261215004824';
import * as D from './daftar.js?v=20261215004824';
import * as L from './logika.js?v=20261215004824';
import * as A from './aksi.js?v=20261215004824';
import { ikon } from './ikon.js?v=20261215004824';
import { segarSampul } from './sampul-dom.js?v=20261215004824';
import { detailPustakaPerangkat } from './perangkat.js?v=20261215004824';

export const BATAS_HALAMAN_PUSTAKA = 100;

let q = '', filter = 'semua', urut = 'nama', kelompok = 'daftar', tunjukDuplikat = false;
let batasTampil = BATAS_HALAMAN_PUSTAKA;
let modePilih = false;
let terpilih = new Set();
let daftarTujuanId = '';
let konfirmasiHapusMulti = false;

function norm(s) {
  return String(s || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase().replace(/\.[^.]+$/, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

function kunciCariLagu(x) {
  return `${x.nama} ${x.artis || ''} ${x.album || ''} ${x.lokasi || ''}`.toLocaleLowerCase();
}

/* C11: Filter lanjutan pustaka (murni & mudah diuji). */
export function saringLaguPustaka(daftar, opsi = {}) {
  const arr = Array.isArray(daftar) ? daftar : [];
  const f = opsi.filter || 'semua';
  const kata = String(opsi.q || '').trim().toLocaleLowerCase();
  return arr.filter(x => {
    if (!x) return false;
    if (f === 'favorit' && !x.favorit) return false;
    if (f === 'berlirik' && !(typeof (x.lirikLrc ?? x.lirik) === 'string' && String(x.lirikLrc ?? x.lirik).trim())) return false;
    if (f === 'berpenanda' && !((Array.isArray(x.penandaPosisi) && x.penandaPosisi.length > 0) || (Array.isArray(x.penanda) && x.penanda.length > 0) || (Array.isArray(x.segmenLoop) && x.segmenLoop.length > 0))) return false;
    if (f === 'diedit') {
      const tempo = x.atur?.tempo ?? x.tempo;
      const pitch = x.atur?.pitch ?? x.pitch;
      const ubahTempo = Number.isFinite(Number(tempo)) && Math.abs(Number(tempo) - 1) > 0.005;
      const ubahPitch = Number.isFinite(Number(pitch)) && Math.abs(Number(pitch) - 0) > 0.005;
      const ubahOffset = Number.isFinite(Number(x.lirikOffset)) && Math.abs(Number(x.lirikOffset)) > 0.005;
      if (!x.metaKustom && !ubahTempo && !ubahPitch && !ubahOffset) return false;
    }
    if (kata && !kunciCariLagu(x).includes(kata)) return false;
    return true;
  });
}

function bersihkanTerpilih(semua) {
  const ada = new Set(semua.map(x => x.id));
  for (const id of terpilih) if (!ada.has(id)) terpilih.delete(id);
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
  const xs = saringLaguPustaka(S.daftarLagu(), { filter, q });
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
  const dipilih = modePilih && terpilih.has(x.id);
  if (modePilih) {
    return `<li class="mus-item${dipilih ? ' mus-item-terpilih' : ''}" data-pustaka-baris data-cari="${esc(kunciCariLagu(x))}"><button type="button" class="mus-item-buka" data-pustaka="centang" data-id="${esc(x.id)}" role="checkbox" aria-checked="${dipilih}"><span class="mus-multi-cek${dipilih ? ' on' : ''}" aria-hidden="true">${dipilih ? ikon('check') : ''}</span><span class="mus-thumb-wrap"><span class="mus-thumb" data-sampul-id="${esc(x.id)}" aria-hidden="true">${ikon('nota')}</span></span><span class="mus-item-teks"><span class="mus-item-judul">${esc(x.nama)}</span><span class="mus-item-sub">${L.formatWaktu(x.durasi)}${sub ? ` · ${esc(sub)}` : ''}${x.lokasi ? ` · ${esc(x.lokasi)}` : ''}</span></span></button></li>`;
  }
  return `<li class="mus-item" data-pustaka-baris data-cari="${esc(kunciCariLagu(x))}"><button type="button" class="mus-item-buka" data-pustaka="pilih" data-id="${esc(x.id)}"><span class="mus-thumb-wrap"><span class="mus-thumb" data-sampul-id="${esc(x.id)}" aria-hidden="true">${ikon('nota')}</span></span><span class="mus-item-teks"><span class="mus-item-judul">${esc(x.nama)}</span><span class="mus-item-sub">${L.formatWaktu(x.durasi)}${sub ? ` · ${esc(sub)}` : ''}${x.lokasi ? ` · ${esc(x.lokasi)}` : ''}</span></span></button><button type="button" class="mus-item-antre" data-pustaka="putar-berikut" data-id="${esc(x.id)}" title="${tr('Putar berikutnya')}" aria-label="${tr('Putar berikutnya')}">${ikon('next')}</button><button type="button" class="mus-item-antre${dalamAntre ? ' on' : ''}" data-pustaka="antre" data-id="${esc(x.id)}" aria-pressed="${dalamAntre}" aria-label="${tr('Tambahkan ke antrean')}">${ikon('plus')}</button><button type="button" class="mus-item-antre${x.favorit ? ' on' : ''}" data-pustaka="favorit" data-id="${esc(x.id)}" aria-pressed="${!!x.favorit}" aria-label="${tr(x.favorit ? 'Hapus favorit' : 'Tambah favorit')}">${ikon('bintang')}</button></li>`;
}

function multiBarHtml() {
  if (!modePilih) return '';
  const n = terpilih.size;
  const semuaDaftar = D.semuaDaftar();
  if (semuaDaftar.length && !semuaDaftar.some(d => d.id === daftarTujuanId)) {
    daftarTujuanId = semuaDaftar[0].id;
  }
  const pilihDaftar = semuaDaftar.length
    ? `<span class="mus-multi-daftar"><select data-pustaka-multi-daftar aria-label="${tr('Daftar putar tujuan')}">${semuaDaftar.map(d => `<option value="${esc(d.id)}"${d.id === daftarTujuanId ? ' selected' : ''}>${esc(d.nama)}</option>`).join('')}</select><button type="button" class="mus-chip mus-chip-kecil" data-pustaka="multi-daftar"${n ? '' : ' disabled'}>${ikon('list')}<span>${tr('Ke daftar')}</span></button></span>`
    : '';
  return `<div class="mus-multi-bar" data-pustaka-multi-bar role="region" aria-label="${tr('Aksi banyak lagu')}">
    <div class="mus-multi-info">
      <strong>${n} ${tr('dipilih')}</strong>
      <button type="button" class="mus-chip mus-chip-hantu mus-chip-kecil" data-pustaka="pilih-semua">${tr('Pilih semua')}</button>
      <button type="button" class="mus-chip mus-chip-hantu mus-chip-kecil" data-pustaka="batal-pilih">${tr('Batal')}</button>
    </div>
    <div class="mus-multi-aksi">
      <button type="button" class="mus-chip mus-chip-kecil" data-pustaka="multi-berikut"${n ? '' : ' disabled'}>${ikon('next')}<span>${tr('Putar berikutnya')}</span></button>
      <button type="button" class="mus-chip mus-chip-kecil" data-pustaka="multi-favorit"${n ? '' : ' disabled'}>${ikon('bintang')}<span>${tr('Favorit')}</span></button>
      ${pilihDaftar}
      <button type="button" class="mus-chip mus-chip-kecil mus-bahaya${konfirmasiHapusMulti ? ' on' : ''}" data-pustaka="multi-hapus"${n ? '' : ' disabled'}>${ikon('trash')}<span>${tr(konfirmasiHapusMulti ? 'Ketuk lagi untuk hapus' : 'Hapus')}</span></button>
    </div>
  </div>`;
}

function duplikatHtml() {
  const groups = duplikat(S.daftarLagu());
  return `<section class="mus-kartu mus-set-kartu"><h3 class="mus-set-judul-bagian">${tr('Tinjau kemungkinan duplikat')}</h3><p class="mus-catatan">${tr('Kandidat dicocokkan berdasarkan judul dan artis. Tidak ada berkas yang dihapus; periksa tiap lagu secara manual.')}</p>${groups.length ? groups.map((g, i) => `<div class="mus-duplikat"><strong>${tr('Grup')} ${i + 1}</strong><ul class="mus-daftar">${g.map(x => `<li class="mus-item"><button class="mus-item-buka" data-pustaka="pilih" data-id="${esc(x.id)}"><span class="mus-thumb-wrap"><span class="mus-thumb" data-sampul-id="${esc(x.id)}" aria-hidden="true">${ikon('nota')}</span></span><span class="mus-item-teks"><span class="mus-item-judul">${esc(x.nama)}</span><span class="mus-item-sub">${esc(x.artis || tr('Artis tidak diketahui'))} · ${L.formatWaktu(x.durasi)} · ${L.formatUkuran(x.ukuran)}</span></span></button></li>`).join('')}</ul></div>`).join('') : `<p class="mus-kosong-kecil">${tr('Tidak ditemukan kandidat duplikat.')}</p>`}</section>`;
}

function isiDaftarHtml(laguTampil) {
  const total = laguTampil.length;
  if (!total) return `<p class="mus-kosong-kecil">${tr(q || filter !== 'semua' ? 'Lagu tidak ditemukan' : 'Belum ada lagu')}</p>`;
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
  bersihkanTerpilih(semua);
  const laguTampil = daftarTampil();
  return `<section class="mus-pustaka-lengkap" data-pustaka-root><header class="mus-kartu-kepala"><div><h2 class="mus-pustaka-judul">${tr('Pustaka lagu')}</h2><p class="mus-catatan">${semua.length} ${tr('lagu')}</p></div>${pemindai ? `<button type="button" class="mus-tombol" data-pustaka="scan"${status === 'memindai' ? ' disabled' : ''}>${ikon('repeat')}<span>${tr(status === 'memindai' ? 'Memindai…' : 'Pindai ulang')}</span></button>` : ''}</header>
  <p class="mus-pindai-status" role="status" aria-live="polite">${pemindai ? tr(({ belum: 'Pustaka perangkat siap dipindai.', memindai: 'Sedang memindai pustaka perangkat…', izin: 'Izin audio diperlukan untuk membaca pustaka.', siap: `${scan.jumlah} lagu ditemukan pada pemindaian terakhir.`, gagal: scan.pesan || 'Pemindaian gagal; coba lagi.' })[status] || 'Status pemindaian tidak diketahui.') : tr('Pustaka lokal di perangkat ini.')}${scan.waktu && status !== 'memindai' ? ` <span>${tr('Terakhir dipindai')} ${new Date(scan.waktu).toLocaleString()}</span>` : ''}</p>
  <div class="mus-pustaka-alat"><label class="mus-pustaka-cari">${ikon('cari')}<input type="search" data-pustaka-cari value="${esc(q)}" placeholder="${tr('Cari lagu di pustaka')}" aria-label="${tr('Cari lagu di pustaka')}"></label><label>${tr('Tampilkan')} <select data-pustaka-filter><option value="semua"${filter === 'semua' ? ' selected' : ''}>${tr('Semua')}</option><option value="favorit"${filter === 'favorit' ? ' selected' : ''}>${tr('Favorit')}</option><option value="berlirik"${filter === 'berlirik' ? ' selected' : ''}>${tr('Punya lirik')}</option><option value="berpenanda"${filter === 'berpenanda' ? ' selected' : ''}>${tr('Punya penanda')}</option><option value="diedit"${filter === 'diedit' ? ' selected' : ''}>${tr('Diedit / kustom')}</option></select></label><label>${tr('Kelompok')} <select data-pustaka-group aria-label="${tr('Kelompokkan pustaka')}"><option value="daftar"${kelompok === 'daftar' ? ' selected' : ''}>${tr('Daftar')}</option><option value="album"${kelompok === 'album' ? ' selected' : ''}>${tr('Album')}</option><option value="artis"${kelompok === 'artis' ? ' selected' : ''}>${tr('Artis')}</option><option value="folder"${kelompok === 'folder' ? ' selected' : ''}>${tr('Folder')}</option></select></label><label>${tr('Urutkan')} <select data-pustaka-sort><option value="nama"${urut === 'nama' ? ' selected' : ''}>${tr('Nama')}</option><option value="artis"${urut === 'artis' ? ' selected' : ''}>${tr('Artis')}</option><option value="baru"${urut === 'baru' ? ' selected' : ''}>${tr('Terbaru ditambahkan')}</option><option value="sering"${urut === 'sering' ? ' selected' : ''}>${tr('Terakhir diputar')}</option><option value="durasi"${urut === 'durasi' ? ' selected' : ''}>${tr('Durasi')}</option></select></label></div>
  <div class="mus-pustaka-chip-bar">
    <button type="button" class="mus-chip mus-chip-hantu${modePilih ? ' on' : ''}" data-pustaka="mode-pilih" aria-pressed="${modePilih}">${ikon('cek')}<span>${tr(modePilih ? 'Selesai memilih' : 'Pilih banyak')}</span></button>
    <button type="button" class="mus-chip mus-chip-hantu" data-pustaka="duplikat" aria-expanded="${tunjukDuplikat}">${ikon('cari')}<span>${tr(tunjukDuplikat ? 'Tutup tinjauan duplikat' : 'Tinjau kemungkinan duplikat')}</span></button>
  </div>
  ${multiBarHtml()}
  ${tunjukDuplikat ? duplikatHtml() : ''}
  <div data-pustaka-isi>${isiDaftarHtml(laguTampil)}</div>
  <p class="mus-pustaka-hasil" data-pustaka-hasil${laguTampil.length || !q ? ' hidden' : ''}>${tr('Lagu tidak ditemukan')}</p></section>`;
}

function render() { go('musik-pustaka', { segar: true }); }

function keluarModePilih() {
  modePilih = false;
  terpilih.clear();
  konfirmasiHapusMulti = false;
}

function onClick(e) {
  if (cur !== 'musik-pustaka') return;
  const b = e.target.closest('[data-pustaka]'); if (!b || b.disabled) return;
  const aksi = b.dataset.pustaka;
  if (aksi !== 'multi-hapus') konfirmasiHapusMulti = false;
  if (aksi === 'scan') { go('musik-pustaka', { segar: true }); A.pindaiPustakaPerangkat({ pesan: true, paksaMinta: true }).then(render); return; }
  if (aksi === 'duplikat') { tunjukDuplikat = !tunjukDuplikat; render(); return; }
  if (aksi === 'muat-lebih') { batasTampil += BATAS_HALAMAN_PUSTAKA; render(); return; }
  if (aksi === 'mode-pilih') {
    if (modePilih) keluarModePilih();
    else { modePilih = true; terpilih.clear(); }
    render();
    return;
  }
  if (aksi === 'batal-pilih') { keluarModePilih(); render(); return; }
  if (aksi === 'centang') {
    const id = b.dataset.id;
    if (terpilih.has(id)) terpilih.delete(id);
    else terpilih.add(id);
    render();
    return;
  }
  if (aksi === 'pilih-semua') {
    const semuaTampil = daftarTampil();
    const semuaSudah = semuaTampil.length > 0 && semuaTampil.every(x => terpilih.has(x.id));
    if (semuaSudah) terpilih.clear();
    else semuaTampil.forEach(x => terpilih.add(x.id));
    render();
    return;
  }
  if (aksi === 'multi-berikut') {
    const ids = daftarTampil().map(x => x.id).filter(id => terpilih.has(id));
    for (let i = ids.length - 1; i >= 0; i--) A.putarBerikutnya(ids[i]);
    toast(`${ids.length} ${tr('lagu ditambahkan ke antrean berikutnya')}`);
    keluarModePilih();
    render();
    return;
  }
  if (aksi === 'multi-favorit') {
    const ids = [...terpilih];
    const lagu = ids.map(id => S.laguById(id)).filter(Boolean);
    const semuaFav = lagu.length > 0 && lagu.every(x => x.favorit);
    lagu.forEach(x => S.perbaruiLagu(x.id, { favorit: !semuaFav }));
    toast(`${lagu.length} ${tr(semuaFav ? 'lagu dihapus dari favorit' : 'lagu ditandai favorit')}`);
    keluarModePilih();
    render();
    return;
  }
  if (aksi === 'multi-daftar') {
    const selEl = document.querySelector('[data-pustaka-multi-daftar]');
    const idDaftar = selEl ? selEl.value : daftarTujuanId;
    if (!idDaftar) return;
    const ids = daftarTampil().map(x => x.id).filter(id => terpilih.has(id));
    ids.forEach(id => D.tambahLagu(idDaftar, id));
    const d = D.daftarById(idDaftar);
    toast(`${ids.length} ${tr('lagu ditambahkan ke')} ${d ? d.nama : tr('Daftar putar')}`);
    keluarModePilih();
    render();
    return;
  }
  if (aksi === 'multi-hapus') {
    if (!konfirmasiHapusMulti) {
      konfirmasiHapusMulti = true;
      render();
      return;
    }
    const ids = [...terpilih];
    keluarModePilih();
    Promise.all(ids.map(id => A.hapusLagu(id))).then(() => {
      toast(`${ids.length} ${tr('lagu diproses untuk dihapus')}`);
      render();
    });
    return;
  }
  if (aksi === 'pilih') { A.aturAntrean(null); A.mainkanLagu(b.dataset.id).then(() => go('musik')); return; }
  if (aksi === 'putar-berikut') { if (A.putarBerikutnya(b.dataset.id)) toast(tr('Akan diputar berikutnya')); render(); return; }
  if (aksi === 'antre') { A.toggleAntrean(b.dataset.id); render(); return; }
  if (aksi === 'favorit') { const x = S.laguById(b.dataset.id); if (x) S.perbaruiLagu(x.id, { favorit: !x.favorit }); render(); }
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
  else if (e.target.matches('[data-pustaka-multi-daftar]')) { daftarTujuanId = e.target.value; return; }
  else return;
  batasTampil = BATAS_HALAMAN_PUSTAKA;
  render();
}

export function pasangPustakaLagu() {
  document.addEventListener('click', onClick);
  document.addEventListener('input', onInput);
  document.addEventListener('change', onChange);
}
