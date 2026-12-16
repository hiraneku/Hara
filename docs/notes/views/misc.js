/* Layar pendukung modul catatan: cari, tag, sampah, arsip, pengaturan.
   Reminder & Tugas masih menunggu modulnya sendiri (tools/reminder,
   tools/tasks) — tombolnya bilang jujur, tidak pura-pura bekerja. */
import { state } from '../../core/store.js?v=20261216011832';
import { logAktif } from '../log-ketik.js?v=20261216011832';
import { esc, stamp } from '../../core/dom.js?v=20261216011832';
import { rowFor } from './row.js?v=20261216011832';
import { semuaTag, tagUntukTampil, pohonTag } from '../tags.js?v=20261216011832';
import { AK, akSekarang } from '../../core/theme.js?v=20261216011832';
import { t as tr, bahasaSekarang, DAFTAR_BAHASA } from '../../core/i18n.js?v=20261216011832';
import { tandaTag, WARNA_TAG } from '../label.js?v=20261216011832';
import { terlihat, pengaturanAutoLock } from '../kunci.js?v=20261216011832';
import { pecahKueri, kataSorot, riwayatCari, cariPeringkat, labelOperator, cariBlokCocok } from '../cari.js?v=20261216011832';
import { petaNamaRuang } from '../ruang.js?v=20261216011832';
import { PILIHAN, mutuSekarang } from '../mutu-gambar.js?v=20261216011832';
import { pengaturanPasangan } from '../editor/pasangan.js?v=20261216011832';
import { modeTempel } from '../editor/tempel-mode.js?v=20261216011832';
import { saranTugasAktif } from '../editor/auto-tugas.js?v=20261216011832';
import { namaSekarang } from '../../home/nama.js?v=20261216011832';
import { renderSimpanSaringanHtml } from '../saringan.js?v=20261216011832';
import { ambilPrefOverlay } from '../../asisten/overlay-cepat.js?v=20261216011832';

/* Kueri pencarian terakhir — dibawa lintas render ulang layar, supaya
   pindah layar (atau aksi dari hasil cari) tidak menghapus ketikan. */
let kueriCari = '';
export const setKueriCari = q => { kueriCari = q || ''; };

/* ── Halaman Tag: daftar yang bisa disaring ── */

/* Saring yang sedang diketik di kolom "Cari tag…" — dipertahankan agar
   render ulang halaman tidak menghapus ketikan. */
let saringTag = '';
export const setSaringTag = q => { saringTag = q || ''; };

/* Daftar tag (sebagai baris) yang cocok dengan saringan. Dipakai render
   awal halaman dan saat pengguna mengetik di kolom cari. */
export function daftarTagHtml(q) {
  const sem = semuaTag();
  const qq = (q || '').trim().toLowerCase();
  const isi = qq ? sem.filter(t => t.nama.toLowerCase().includes(qq)) : sem;
  if (!isi.length)
    return `<p class="dm-kosong" style="padding:10px 2px">${
      qq ? tr('Tidak ada tag yang cocok dengan “{q}”.', { q: esc(q) })
         : tr('Belum ada tag')}</p>`;
  const hier = pohonTag(isi);
  const baris = hier.map(t => {
    const pemakai = state.notes
      .filter(n => !n.deletedAt && terlihat(n) && tagUntukTampil(n).includes(t.nama))
      .slice(0, 2).map(n => n.title).filter(Boolean);
    const ket = `${tr('{n} catatan', { n: t.jumlah }) }` + (pemakai.length ? ' · ' + pemakai.join(' · ') : '');
    const indent = t.kedalaman ? ` style="padding-left:${14 + t.kedalaman * 16}px"` : '';
    const prefix = t.kedalaman ? '↳ ' : '';
    return `<div class="tag-row-wrap"${indent}>
      <button class="row" data-tag="${esc(t.nama)}" style="flex:1">
        <span class="tag-dot" data-tt="${tandaTag(t.nama)}" style="--lc:${WARNA_TAG[tandaTag(t.nama)]}"></span>
        <div class="row-b"><div class="row-t">${prefix}#${esc(t.nama)}</div>
        <div class="row-s" style="white-space:normal;line-height:1.45">${esc(ket)}</div></div>
        <span class="row-m">${t.jumlah}</span></button>
      <button type="button" class="tag-mgr-btn" data-tag-kelola="${esc(t.nama)}" title="${esc(tr('Kelola tag (ganti nama / gabung / hapus)'))}" aria-label="${esc(tr('Kelola tag'))}">···</button>
    </div>`;
  }).join('');
  return `<div class="card">${baris}</div>`;
}

/* ── Cari: membaca data nyata (judul + isi + tag) ──

   Kueri dipecah di cari.js: tag:nama / judul:kata / #nama / "frasa" /
   kata biasa. Hasil disorot (kata yang cocok ditandai <mark>) dan
   operator yang aktif ditampilkan sebagai chip supaya jelas KENAPA
   sebuah catatan ikut muncul. Riwayat pencarian tampil saat kolom
   masih kosong. */
const chipOperator = k => {
  const isi = labelOperator(k);
  if (!isi.length) return '';
  return `<div class="rx-op">${isi.map(x => `<span class="chip">${esc(x)}</span>`).join('')}</div>`;
};

export function riwayatHtml() {
  const r = riwayatCari();
  if (!r.length) return '';
  return `<div class="rx-bar"><span class="rx-t">${tr('Terakhir dicari')}</span>
      <button type="button" class="rx-x" data-riwayat-hapus>${tr('Bersihkan')}</button></div>
    <div class="rx-list">${r.map(q =>
      `<button type="button" class="rx-chip" data-cari-riwayat="${esc(q)}">${esc(q)}</button>`).join('')}</div>`;
}

/* Kueri yang sedang ditunggu. Hasil kueri lama dibuang bila sudah ada
   kueri yang lebih baru (mencegah hasil lama menimpa hasil baru). */
let gilirCari = 0;

export function renderHasilCari(q) {
  const w = document.getElementById('cari-hasil');
  if (!w) return;
  const gilir = ++gilirCari;
  const mentah = (q || '').trim();
  if (!mentah) {
    w.innerHTML = riwayatHtml() +
      '<p class="dm-kosong" style="padding:6px 2px">' +
      tr('Ketik kata kunci untuk mencari di judul, isi, dan tag.') + '</p>';
    return;
  }
  const k = pecahKueri(mentah);
  /* D19: catatan terkunci yang belum dibuka tidak ikut hasil cari sama
     sekali — kalau tidak, barisnya bisa membocorkan bahwa catatan
     tertentu mengandung kata kunci itu. Hanya yang terlihat dikirim ke
     indeks/Worker. */
  const terlihatSaja = state.notes.filter(n => !n.deletedAt && terlihat(n));
  cariPeringkat(terlihatSaja, k, { namaRuang: petaNamaRuang() }).then(r => {
    if (gilir !== gilirCari) return;
    const wadah = document.getElementById('cari-hasil');
    if (wadah) tampilkanHasil(wadah, mentah, k, terlihatSaja, r);
  });
}

function tampilkanHasil(w, mentah, k, daftar, r) {
  const byId = new Map(daftar.map(n => [n.id, n]));
  const semua = r.ids.map(id => byId.get(id)).filter(Boolean);
  if (!semua.length) {
    w.innerHTML = `<p class="dm-kosong" style="padding:6px 2px">${tr('Tidak ada yang cocok dengan “{q}”.', { q: esc(mentah) })}</p>`;
    return;
  }
  const hasil = semua.slice(0, 40);
  const sorot = kataSorot(k);
  const mirip = r.mirip
    ? `<p class="dm-kosong" style="padding:6px 2px">${tr('Tidak ada yang cocok persis. Mungkin maksudnya:')}</p>`
    : '';
  w.innerHTML = `<div class="overline" style="margin:2px 2px 8px">${hasil.length === semua.length
      ? tr('{n} hasil', { n: hasil.length })
      : tr('{n} hasil dari {m}', { n: hasil.length, m: semua.length })}</div>
    ${chipOperator(k)}${mirip}
    <div class="card">${hasil.map(n => {
      const cocokBlok = sorot && sorot.length ? cariBlokCocok(n, sorot) : null;
      return rowFor(n, null, { sorot, cocokBlok });
    }).join('')}</div>`;
}

/* ── Pengaturan → Gambar (C17): mutu gambar saat disisipkan ──
   Satu baris per pilihan; yang aktif ditandai. Dipanggil ulang setelah
   pilihan diganti supaya tanda centangnya ikut berpindah. */
export const barisMutuGambar = () => PILIHAN.map(o => {
  const on = mutuSekarang() === o.k;
  return `<button type="button" class="row" data-mutu="${o.k}" aria-pressed="${on}">
      <div class="row-b"><div class="row-t">${tr(o.nama)}</div>
        <div class="row-s" style="white-space:normal;line-height:1.45">${tr(o.ket)}</div></div>
      <span class="mtu-ck${on ? ' on' : ''}" aria-hidden="true">
        <svg class="ico"><use href="#i-check2"/></svg></span>
    </button>`;
}).join('');

export function muatMutuGambar() {
  const box = document.getElementById('mutu-gambar');
  if (box) box.innerHTML = barisMutuGambar();
}

export const OPERATOR_CEPAT = [
  { op: 'has:todo', label: 'To-do' },
  { op: 'has:image', label: 'Gambar' },
  { op: 'has:pdf', label: 'PDF' },
  { op: 'has:ocr', label: 'OCR' },
  { op: 'has:audio', label: 'Audio' },
  { op: 'has:link', label: 'Tautan' },
  { op: 'is:pinned', label: 'Disematkan' },
];

/** Tambah atau lepas satu operator filter pencarian secara bersih tanpa duplikat. */
export function toggleOperatorKueri(kueri, op) {
  const target = String(op || '').trim();
  if (!target) return String(kueri || '').trim();
  const low = target.toLowerCase();
  const bagian = String(kueri || '').trim().split(/\s+/).filter(Boolean);
  const ada = bagian.some(t => t.toLowerCase() === low);
  const baru = ada ? bagian.filter(t => t.toLowerCase() !== low) : [...bagian, target];
  return baru.join(' ');
}

export function chipFilterCepatHtml(q = '') {
  const token = new Set(String(q || '').trim().toLowerCase().split(/\s+/).filter(Boolean));
  return `<div class="cari-op-bar" role="group" aria-label="${esc(tr('Filter cepat pencarian'))}">` +
    OPERATOR_CEPAT.map(x => {
      const on = token.has(x.op.toLowerCase());
      return `<button type="button" class="cari-op-chip${on ? ' on' : ''}" data-cari-op="${esc(x.op)}" aria-pressed="${on}">${esc(tr(x.label))}</button>`;
    }).join('') + `</div>`;
}

export const miscViews = {

rem:()=>`<div class="page"><div class="empty"><h3>${tr('Belum ada pengingat')}</h3>
  <p>${tr('Pengingat akan jadi modul terpisah — belum dibuat di prototipe ini.')}</p>
  <button class="btn btn-pri" data-act="Modul Reminder menyusul">${tr('Buat pengingat')}</button></div></div>`,

task:()=>`<div class="page"><div class="empty"><h3>${tr('Belum ada tugas')}</h3>
  <p>${tr('Tugas akan jadi modul terpisah — belum dibuat di prototipe ini.')}</p>
  <button class="btn btn-pri" data-act="Modul Tugas menyusul">${tr('Buat tugas')}</button></div></div>`,

search:()=>`<div class="page">
  <div class="cari-kotak">
    <svg class="ico" aria-hidden="true"><use href="#i-search"/></svg>
    <input id="cari-in" placeholder="${tr('Cari di judul, isi, dan tag')}" autocomplete="off"
      aria-label="${tr('Cari catatan')}" value="${esc(kueriCari)}"></div>
  ${chipFilterCepatHtml(kueriCari)}
  ${renderSimpanSaringanHtml()}
  <div id="cari-hasil">${riwayatHtml()}<p class="dm-kosong" style="padding:6px 2px">${tr('Ketik kata kunci untuk mencari di judul, isi, dan tag.')}</p></div>
  <p class="note" style="padding:20px 2px 0">${tr('Pencarian deterministik tanpa AI: semua kata harus cocok (judul, isi, atau tag). Pakai tag:nama, judul:kata, folder:ruang, properti:kunci=nilai, sebelum:/sesudah:, has:pdf|audio|image|todo|link, dan is:pinned|archived|empty. Awali operator dengan - untuk mengecualikan; kutip frasa utuh, mis. judul:"resep kue".')}</p></div>`,

tags:()=>{
  const sem = semuaTag();
  if (!sem.length)
    return `<div class="page"><div class="empty"><h3>${tr('Belum ada tag')}</h3>
      <p>${tr('Tag adalah #kata di dalam catatan. Begitu ada, tag muncul di sini dan di chip baris daftar.')}
      </p></div></div>`;
  return `<div class="page">
    <div class="overline" style="margin:0 0 8px">${tr('Semua tag')}</div>
    <div style="display:flex;align-items:center;gap:10px;background:var(--sunken);border-radius:var(--r-md);
      padding:0 13px;height:40px;margin-bottom:12px">
      <svg class="ico" style="color:var(--faint)"><use href="#i-search"/></svg>
      <input id="cari-tag" placeholder="${tr('Cari tag…')}" autocomplete="off"
        aria-label="${tr('Cari tag')}" value="${esc(saringTag)}"
        style="flex:1;border:none;background:none;outline:none;font-size:14px"></div>
    <div id="tags-daftar">${daftarTagHtml(saringTag)}</div>
    <p class="note" style="padding:16px 2px 0">${tr('Klik tag untuk memfilter daftar catatan. Tag muncul otomatis dari #tag di isi — tidak perlu dikelola manual.')}</p></div>`;
},

arsip:()=>{
  const a = state.notes.filter(n => n.archived && !n.deletedAt);
  return `<div class="page">
    ${a.length
      ? `<div class="list-bar" style="margin:0 0 12px">
           <button type="button" class="urut-chip" data-pilih-buka
             title="${tr('Pilih beberapa catatan — bisa juga dengan menahan satu baris')}">
             <svg class="ico"><use href="#i-check2"/></svg>${tr('Pilih')}</button>
         </div>
         <div class="card">${a.map(n => rowFor(n, 'arsip')).join('')}</div>
         <p class="note">${tr('Geser baris ke kiri untuk mengembalikan atau menghapus. Buka catatan lalu pilih "Kembalikan dari arsip" (menu ···) juga bisa.')}</p>`
      : `<div class="empty"><h3>${tr('Arsip kosong')}</h3>
         <p>${tr('Catatan yang diarsipkan hilang dari daftar utama tapi tetap tersimpan di sini dan bisa dikembalikan.')}</p></div>`}
  </div>`;
},

/* Tempat sampah: soft delete 30 hari. Pulihkan kapan pun; hapus permanen
   butuh dua ketukan ("Hapus" lalu "Yakin?") dalam 3,5 detik. */
trash:()=>{
  const s = state.notes.filter(n => n.deletedAt)
    .sort((a, b) => (b.deletedAt || 0) - (a.deletedAt || 0));
  if (!s.length)
    return `<div class="page"><div class="empty"><h3>${tr('Sampah kosong')}</h3>
      <p>${tr('Catatan yang dihapus menunggu di sini selama 30 hari sebelum dibuang otomatis — siapa tahu masih dibutuhkan.')}</p></div></div>`;
  const baris = s.map(n => {
    /* D19: catatan terkunci tetap tampil buta di sampah (bisa dipulihkan
       atau dihapus) — judul aslinya tidak boleh bocor ke layar ini. */
    const boleh = terlihat(n);
    const judul = boleh ? (esc(n.title) || tr('Tanpa judul')) : tr('Catatan terkunci');
    const ringkas = boleh
      ? `${tr('Dihapus')} ${stamp(n.deletedAt)}`
      : `${tr('Terkunci PIN · dihapus')} ${stamp(n.deletedAt)}`;
    return `
    <div class="row" style="min-height:0;padding:11px 16px">
      <div class="row-b"><div class="row-t"${boleh && !n.title ? ' style="color:var(--faint)"' : ''}>${judul}</div>
        <div class="row-s">${ringkas}</div></div>
      <button type="button" class="btn btn-sec" style="height:32px;font-size:12.5px;flex:none"
        data-pulih="${n.id}">${tr('Pulihkan')}</button>
      <button type="button" class="btn btn-sec btn-danger" style="height:32px;font-size:12.5px;flex:none"
        data-putus="${n.id}" data-putus-judul="${boleh ? esc(n.title || tr('Tanpa judul')) : tr('Catatan terkunci')}">${tr('Hapus')}</button>
    </div>`;
  }).join('');
  return `<div class="page">
    <div class="overline" style="margin:0 0 8px">${tr('Tempat sampah')} · ${s.length}</div>
    <div class="card">${baris}</div>
    <p class="note" style="padding:20px 2px 0">${tr('Catatan di sini dibuang otomatis setelah 30 hari. "Hapus" butuh dua ketukan supaya tidak ada yang terhapus permanen tanpa sengaja.')}</p>
  </div>`;
},

set:()=>{ const akPilih = akSekarang() || '';
  const pasangan = pengaturanPasangan();
  const modeTempelAktif = modeTempel();
  const saranTugasOn = saranTugasAktif();
  const swAksen = AK.map(a =>
    `<button type="button" class="ak-dot${(a.k || '') === akPilih ? ' on' : ''}"
       data-ak="${a.k || ''}" aria-pressed="${(a.k || '') === akPilih}"
       title="${tr(a.nama)}" aria-label="${tr(a.nama)}" style="--w:${a.w}"></button>`).join('');
  return `<div class="page">
  <div class="card" style="margin-bottom:24px">
    <button type="button" class="row" data-kembali-set title="${tr('Ke layar sebelumnya')}">
      <svg class="ico" style="color:var(--accent);width:17px;height:17px"><use href="#i-back"/></svg>
      <div class="row-b"><div class="row-t">${tr('Kembali')}</div>
        <div class="row-s">${tr('Ke layar sebelumnya')}</div></div>
    </button>
  </div>
  <div class="sec"><h2>${tr('Beranda')}</h2></div>
  <div class="card" style="margin-bottom:24px">
    <div class="row"><div class="row-b"><div class="row-t">${tr('Nama di sapaan')}</div>
      <div class="row-s">${tr('Muncul di layar Beranda')}</div></div>
      <input type="text" data-nama maxlength="30" value="${namaSekarang().replace(/"/g, '&quot;')}" placeholder="${tr('Nama kamu')}" style="max-width:10rem;padding:8px 10px;border-radius:10px;border:1px solid var(--border);background:var(--sunken);color:var(--text);font:inherit"></div>
  </div>
  <div class="sec"><h2>${tr('Aplikasi')}</h2></div>
  <div class="card" style="margin-bottom:24px">
    <div class="row"><div class="row-b"><div class="row-t">${tr('Pembaruan aplikasi')}</div>
      <div class="row-s">${tr('Cek versi terbaru dari GitHub')} · <span id="pmb-versi-kini">…</span></div></div>
      <button type="button" class="btn btn-sec" data-cek-pembaruan>${tr('Cek sekarang')}</button></div>
    <div class="row"><div class="row-b"><div class="row-t">${tr('Log ketik (diagnosis)')}</div>
      <div class="row-s">${tr('Catat urutan tombol di editor. Hanya di perangkat ini, berisi teks yang kamu ketik.')}</div></div>
      <button class="sw${logAktif() ? ' on' : ''}" data-log-ketik role="switch" aria-checked="${logAktif()}"><span></span></button></div>
    <div class="row"><div class="row-b"><div class="row-t">${tr('Lihat log ketik')}</div>
      <div class="row-s">${tr('Buka isi log untuk disalin dan dikirim lewat chat')}</div></div>
      <button type="button" class="btn btn-sec" data-log-lihat>${tr('Lihat')}</button></div>
  </div>
  <div class="sec"><h2>${tr('Editor')}</h2></div>
  <div class="card" style="margin-bottom:24px">
    <div class="row"><div class="row-b"><div class="row-t">${tr('Pasangkan kurung otomatis')}</div>
      <div class="row-s">${tr('Lengkapi (), [], {} dan hapus pasangan kosong dengan Backspace.')}</div></div>
      <button type="button" class="sw${pasangan.kurung ? ' on' : ''}" data-pasangan="kurung" role="switch" aria-checked="${pasangan.kurung}"><span></span></button></div>
    <div class="row"><div class="row-b"><div class="row-t">${tr('Pasangkan kutip dan kode otomatis')}</div>
      <div class="row-s">${tr('Lengkapi tanda kutip dan backtick; tidak aktif di blok kode.')}</div></div>
      <button type="button" class="sw${pasangan.kutip ? ' on' : ''}" data-pasangan="kutip" role="switch" aria-checked="${pasangan.kutip}"><span></span></button></div>
    <div class="row"><div class="row-b"><div class="row-t">${tr('Saran tugas dari tanggal')}</div>
      <div class="row-s">${tr('Tawarkan konversi kalimat bertanggal di akhir paragraf; tidak mengubah tanpa persetujuan.')}</div></div>
      <button type="button" class="sw${saranTugasOn ? ' on' : ''}" data-saran-tugas role="switch" aria-checked="${saranTugasOn}"><span></span></button></div>
    <div class="row"><div class="row-b"><div class="row-t">${tr('Cara menempel default')}</div>
      <div class="row-s">${tr('Shift+Ctrl/⌘+V selalu menempel sebagai teks polos.')}</div></div>
      <div class="lang-pilih"><select data-tempel-mode aria-label="${tr('Cara menempel default')}">
        <option value="format"${modeTempelAktif === 'format' ? ' selected' : ''}>${tr('Pertahankan format')}</option>
        <option value="markdown"${modeTempelAktif === 'markdown' ? ' selected' : ''}>${tr('Tafsirkan Markdown')}</option>
        <option value="plain"${modeTempelAktif === 'plain' ? ' selected' : ''}>${tr('Teks polos')}</option>
      </select></div></div>
  </div>
  <div class="sec"><h2>${tr('Tampilan')}</h2></div>
  <div class="card" style="margin-bottom:24px">
    <div class="row"><div class="row-b"><div class="row-t">${tr('Tema')}</div><div class="row-s">${tr('Sekarang')} <span id="tema-st">…</span></div></div>
      <button type="button" class="btn btn-sec" data-toggle-tema>${tr('Ganti')}</button></div>
    <div class="row"><div class="row-b"><div class="row-t">${tr('Getar saat menekan tombol')}</div>
      <div class="row-s">${tr('Umpan balik singkat di perangkat yang mendukung')}</div></div>
      <button class="sw" data-getar role="switch"><span></span></button></div>
    <div class="row" style="flex-wrap:wrap;gap:8px 0">
      <div class="row-b"><div class="row-t">${tr('Warna aksen')}</div>
        <div class="row-s">${tr('Tombol utama, sorotan, dan tanda aktif')}</div></div>
      <div class="aksen" role="group" aria-label="${tr('Warna aksen')}">${swAksen}</div></div>
  </div>
  <div class="sec"><h2>${tr('Bahasa')}</h2></div>
  <div class="card" style="margin-bottom:24px">
    <div class="row"><div class="row-b">
        <div class="row-t">${tr('Bahasa aplikasi')}</div>
        <div class="row-s">${tr('Seluruh antarmuka ikut berganti — isi catatan tidak pernah diterjemahkan')}</div></div>
      <div class="lang-pilih"><select data-bahasa aria-label="${tr('Bahasa aplikasi')}">
          ${DAFTAR_BAHASA.map(b =>
            `<option value="${b.kode}"${bahasaSekarang() === b.kode ? ' selected' : ''}>${b.nama}</option>`).join('')}
        </select></div></div>
  </div>
  <div class="sec"><h2>${tr('Isi bar mekanik')}</h2></div>
  <div class="card" style="margin-bottom:24px" id="bar-prefs"></div>
  <p class="note">${tr('Undo dan Redo selalu tampil — tanpa keduanya kesalahan ketik tak bisa dibatalkan.')}</p>
  <div class="sec"><h2>${tr('Gambar')}</h2></div>
  <div class="card" style="margin-bottom:12px" id="mutu-gambar">${barisMutuGambar()}</div>
  <p class="note" style="padding:0 0 24px">${tr('Berlaku untuk gambar yang baru disisipkan; gambar yang sudah ada di catatan tidak diubah. GIF selalu disimpan apa adanya supaya animasinya tidak hilang.')}</p>
  <div class="sec"><h2>${tr('Keamanan')}</h2></div>
  <div class="card" style="margin-bottom:24px">
    ${(() => {
      const al = pengaturanAutoLock();
      return `<div class="row"><div class="row-b"><div class="row-t">${tr('Kunci otomatis saat idle')}</div>
        <div class="row-s">${tr('Kunci kembali catatan ber-PIN setelah tidak aktif')}</div></div>
        <div class="lang-pilih"><select data-autolock-menit aria-label="${tr('Kunci otomatis saat idle')}">
          <option value="0"${al.menit === 0 ? ' selected' : ''}>${tr('Mati')}</option>
          <option value="1"${al.menit === 1 ? ' selected' : ''}>1 ${tr('menit')}</option>
          <option value="5"${al.menit === 5 ? ' selected' : ''}>5 ${tr('menit')}</option>
          <option value="15"${al.menit === 15 ? ' selected' : ''}>15 ${tr('menit')}</option>
          <option value="30"${al.menit === 30 ? ' selected' : ''}>30 ${tr('menit')}</option>
        </select></div></div>
      <div class="row"><div class="row-b"><div class="row-t">${tr('Kunci saat pindah aplikasi')}</div>
        <div class="row-s">${tr('Kunci segera saat berpindah tab atau keluar ke latar belakang')}</div></div>
        <button type="button" class="sw${al.saatPindah ? ' on' : ''}" data-autolock-pindah role="switch" aria-checked="${al.saatPindah}"><span></span></button></div>`;
    })()}
  </div>
  <div class="sec"><h2>${tr('Asisten Cepat')}</h2></div>
  <div class="card" style="margin-bottom:24px">
    ${(() => {
      const po = ambilPrefOverlay();
      return `<div class="row"><div class="row-b"><div class="row-t">${tr('Kapsul asisten mengambang')}</div>
        <div class="row-s">${tr('Tampilkan tombol akses cepat Asisten di tepi layar (otomatis menyusut di kanvas Foto/Piksel/Zine)')}</div></div>
        <button type="button" class="sw${po.kapsulAktif ? ' on' : ''}" data-ac-pref-kapsul role="switch" aria-checked="${po.kapsulAktif}"><span></span></button></div>
      <div class="row"><div class="row-b"><div class="row-t">${tr('Konteks layar otomatis')}</div>
        <div class="row-s">${tr('Izinkan Asisten membaca posisi tab & pilihan aktif (tetap menghormati kunci AES-GCM)')}</div></div>
        <button type="button" class="sw${po.konteksOtomatis ? ' on' : ''}" data-ac-pref-konteks role="switch" aria-checked="${po.konteksOtomatis}"><span></span></button></div>`;
    })()}
  </div>
  <div class="sec"><h2>${tr('Data')}</h2></div>
  <div class="card">
    <div class="row"><div class="row-b"><div class="row-t">${tr('Hara Vault Terpadu')}</div><div class="row-s">${tr('Cadangkan & pulihkan seluruh ekosistem Hara dalam 1 berkas (.hara-vault.json), opsional AES-256.')}</div></div><button type="button" class="btn btn-pri" data-vault-terpadu>${tr('Kelola Vault')}</button></div>
    <div class="row"><div class="row-b"><div class="row-t">${tr('Kesehatan Penyimpanan')}</div><div class="row-s">${tr('Lihat grafik pemakaian ruang lokal per modul & bersihkan cache sementara secara aman.')}</div></div><button type="button" class="btn btn-sec" data-storage-health>${tr('Buka')}</button></div>
    <div class="row"><div class="row-b"><div class="row-t">${tr('Kesehatan vault')}</div><div class="row-s">${tr('Temukan judul ganda, catatan kosong, dan wikilink tanpa sasaran tanpa mengubah data.')}</div></div><button type="button" class="btn btn-sec" data-vault-health>${tr('Periksa')}</button></div>
    <div class="row"><div class="row-b"><div class="row-t">${tr('Pusat lampiran')}</div><div class="row-s">${tr('Tinjau berkas lokal, ukurannya, pemakaian, dan lampiran yang tidak dirujuk.')}</div></div><button type="button" class="btn btn-sec" data-attachment-center>${tr('Kelola')}</button></div>
    <div class="row"><div class="row-b"><div class="row-t">${tr('Impor')}</div>
      <div class="row-s">${tr('Cadangan JSON Hara (termasuk gambar) · berkas .md · .zip markdown')}</div></div>
      <button type="button" class="btn btn-sec" data-impor>${tr('Pilih berkas…')}</button></div>
    <div class="row" style="gap:10px"><div class="row-b"><div class="row-t">${tr('Unduh cadangan')}</div>
      <div class="row-s">${tr('Semua catatan (sampah & arsip ikut) + gambar, satu berkas JSON — pulihkan utuh kapan pun')}</div></div>
      <button type="button" class="btn btn-pri" data-ekspor="json"
        style="height:38px;flex:none;gap:7px;padding:0 15px">
        <svg class="ico" style="width:15px;height:15px"><use href="#i-dl"/></svg>${tr('Unduh')}</button></div>
    <div class="row"><div class="row-b"><div class="row-t">${tr('Ekspor Markdown')}</div>
      <div class="row-s">${tr('Satu berkas .md per catatan (frontmatter + wikilink utuh) dalam .zip — siap dibaca Obsidian')}</div></div>
      <button type="button" class="btn btn-sec" data-ekspor="md">${tr('Markdown')}</button></div>
    <div class="row"><div class="row-b"><div class="row-t">${tr('Cadangan terenkripsi')}</div>
      <div class="row-s">${tr('Enkripsi AES-GCM-256 dengan frasa sandi pilihanmu untuk penyimpanan awan yang aman')}</div></div>
      <div style="display:flex;gap:6px;flex:none;flex-wrap:wrap">
        <button type="button" class="btn btn-sec" data-cad-enkrip>${tr('Enkripsi')}</button>
        <button type="button" class="btn btn-sec" data-cad-pulih>${tr('Pulihkan')}</button>
      </div></div>
    <div class="row"><div class="row-b"><div class="row-t">${tr('Sinkronisasi E2E')}</div>
      <div class="row-s">${tr('Sinkronisasi lintas perangkat terenkripsi dengan WebDAV milikmu; tidak ada server Hara.')}</div></div>
      <button type="button" class="btn btn-sec" data-sinkronisasi>${tr('Atur & sinkronkan')}</button></div>
    <div class="row"><div class="row-b"><div class="row-t">${tr('Otomasi aturan')}</div>
      <div class="row-s">${tr('Jalankan aksi lokal berdasar kondisi note yang kamu tentukan.')}</div></div>
      <button type="button" class="btn btn-sec" data-aturan-buka>${tr('Kelola aturan')}</button></div>
    <div class="row"><div class="row-b"><div class="row-t">${tr('Dashboard note')}</div>
      <div class="row-s">${tr('Atur komponen bawaan, susunan, dan filter dashboard.')}</div></div>
      <button type="button" class="btn btn-sec" data-dashboard-open>${tr('Buka dashboard')}</button></div>
    <div class="row"><div class="row-b"><div class="row-t">${tr('Kolaborasi note')}</div>
      <div class="row-s">${tr('Kelola identitas lokal, akses anggota, dan komentar beratribusi. Relay belum terhubung.')}</div></div>
      <button type="button" class="btn btn-sec" data-n10-open>${tr('Ruang lokal')}</button></div>
    <div class="row"><div class="row-b"><div class="row-t">${tr('API ekstensi terkontrol')}</div>
      <div class="row-s">${tr('Tinjau kemampuan ekstensi bawaan dan atur izin note.')}</div></div>
      <button type="button" class="btn btn-sec" data-n11-open>${tr('Kelola izin')}</button></div>
    <div class="row"><div class="row-b"><div class="row-t">${tr('Penyimpanan')}</div>
      <div class="row-s" id="ruang">${tr('menghitung…')}</div></div></div>
  </div>
  <input type="file" id="impor-in" hidden
    accept=".json,.md,.markdown,.txt,.csv,.zip,application/json,text/markdown,text/csv,application/zip">
  <p class="note" style="padding:20px 0 0">${tr('Keluar-masuk kapan saja: Unduh cadangan untuk memulihkan semua persis, Markdown untuk berpindah ke aplikasi lain tanpa kehilangan isi. Gambar ikut dalam cadangan; ekspor Markdown hanya membawa teks.')} ${tr('Catatan terkunci ikut dicadangkan — PIN dan sidik jari tidak pernah meninggalkan perangkat, jadi setelah dipulihkan di perangkat lain kuncinya dipasang ulang bila perlu.')}</p></div>`}};
