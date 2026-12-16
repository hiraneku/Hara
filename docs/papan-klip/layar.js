/* ══════════════════════════════════════════════════════════════════════════
   Papan Klip Hara — layar, dialog, dan interaksi.
   ══════════════════════════════════════════════════════════════════════════ */

import { esc, stamp } from '../core/dom.js?v=20261216024527';
import { t as tr, LOKALE } from '../core/i18n.js?v=20261216024527';
import { go } from '../core/router.js?v=20261216024527';
import { toast } from '../core/toast.js?v=20261216024527';
import { simpanBerkasPerangkat } from '../core/unduh-berkas.js?v=20261216024527';
import { bacaGulir } from '../core/scroll.js?v=20261216024527';
import {
  AKSI_TEKS,
  AKSI_MAP,
  LABEL_SENSITIF,
  LABEL_TIPE,
  TIPE_KLIP,
  cariKlip,
  deteksiTipe,
  domainDariTeks,
  ekstrakVariabelTemplat,
  gabungkanKlip,
  hitungStatistik,
  kelompokkanSerupa,
  renderTemplat,
  segmenSorotan,
  terapkanRantaiAksi,
} from './murni.js?v=20261216024527';
import {
  ambilBerikutnyaAntrean,
  ambilItemTerbuka,
  ambilStatePapan,
  aturKeanggotaanKoleksi,
  bersihkanKedaluwarsa,
  bukaKoleksi,
  bukaKoleksiBiometrik,
  catatPemakaianKlip,
  daftarItemTerbuka,
  duplikatKlip,
  gabungKlip,
  gantiFrasaLokal,
  gantiNamaKoleksi,
  geserAntrean,
  hapusAntrean,
  hapusKlip,
  hapusKoleksi,
  hapusSemuaPapan,
  kunciKoleksi,
  kunciSemuaKoleksi,
  kunciSesiPapan,
  eksporPapanKlip,
  imporPapanKlip,
  koleksiOtomatis,
  lindungiKoleksi,
  matikanEnkripsiLokal,
  muatPapanKlip,
  pasangEnkripsiLokal,
  perbaruiKlip,
  pulihkanVersiKlip,
  ringkasanPapan,
  salinKlip,
  simpanPrefPapan,
  statusKoleksi,
  statusPenyimpananPapan,
  tambahAntrean,
  tambahKlip,
  togglePinKlip,
  buatKoleksi,
  siapkanBiometrikKoleksi,
} from './penyimpanan.js?v=20261216024527';
import {
  bacaClipboardTeks,
  bagikanKlip,
  bukaSebagaiCatatan,
  dukungBacaClipboard,
  integrasikanKeCatatan,
  kirimKlipKeAsisten,
  tulisClipboardTeks,
} from './integrasi.js?v=20261216024527';

const ui = {
  siap: false,
  memuat: false,
  terkunciGlobal: false,
  galatMuat: '',
  mintaAmbil: false,
  tab: 'semua',
  kueri: '',
  tipe: 'semua',
  koleksi: 'semua',
  tanggal: 'semua',
  urut: 'terbaru',
  pintar: false,
  modePilih: false,
  pilih: new Set(),
  ungkap: new Set(),
  dialog: null,
  fokusSebelum: null,
  fokusDialog: false,
  rantai: null,
  opsiAksi: { abaikanHuruf: true, pangkas: true, simpan: 'pertama', arah: 'naik' },
  renderSeq: 0,
};

/* Share yang tiba ketika brankas global terkunci tidak boleh hilang diam-diam.
   Simpan hanya di memori; proses setelah pengguna membuka Papan Klip. */
let shareTertunda = [];

const fmtTgl = ts => {
  if (!ts) return '';
  try { return new Date(ts).toLocaleString(LOKALE(), { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }); }
  catch { return ''; }
};
const teksPendek = (s, n = 260) => {
  const x = String(s || '');
  return x.length > n ? x.slice(0, n) + '…' : x;
};
const idAman = s => String(s || '').replace(/[^a-zA-Z0-9_-]/g, '');

function tipeTampil(tipe) {
  return tr(LABEL_TIPE[tipe] || 'Teks');
}

function labelAksi(id) {
  const a = AKSI_MAP.get(id);
  return a ? tr(a.label) : id;
}

function labelSensitif(jenis) {
  return tr(LABEL_SENSITIF[jenis] || 'Konten sensitif');
}

function koleksiNama(id) {
  if (id === 'sering') return tr('Sering dipakai');
  if (id === 'sensitif') return tr('Sensitif');
  if (id.startsWith('tipe:')) return tipeTampil(id.slice(5));
  if (id.startsWith('domain:')) return id.slice(7);
  const k = ambilStatePapan().koleksi.find(x => x.id === id);
  return k ? k.nama : id;
}

/* ── Pemuatan awal ───────────────────────────────────────────────────────── */

function pastikanSiap() {
  if (ui.siap || ui.memuat || ui.galatMuat) return;
  ui.memuat = true;
  (async () => {
    const st = await statusPenyimpananPapan();
    ui.terkunciGlobal = st.terkunci;
    if (!st.terkunci) await muatPapanKlip();
    if (!st.terkunci) await bersihkanKedaluwarsa();
    ui.siap = true;
    ui.memuat = false;
    ui.galatMuat = '';
    if (document.getElementById('pk-root')) renderUlang();
    if (ui.mintaAmbil && !ui.terkunciGlobal) {
      ui.mintaAmbil = false;
      setTimeout(() => ambilDariClipboard(), 0);
    }
  })().catch(e => {
    ui.memuat = false;
    if (e && e.kode === 'PERLU_FRASE') {
      ui.terkunciGlobal = true; ui.siap = true; ui.galatMuat = '';
    } else {
      /* Jangan biarkan render mengakses cache kosong dan melempar galat baru. */
      ui.galatMuat = e?.message || String(e);
      ui.siap = false;
    }
    if (document.getElementById('pk-root')) renderUlang();
  });
}

/** Minta pengambilan clipboard setelah layar siap (dipakai tile/shortcut). */
export function mintaAmbilClipboard() {
  ui.mintaAmbil = true;
  if (ui.terkunciGlobal) return;
  if (ui.siap && !ui.memuat) {
    ui.mintaAmbil = false;
    setTimeout(() => ambilDariClipboard(), 0);
  }
}

export function renderUlang(opsi = {}) {
  if (!document.getElementById('pk-root')) return;
  /* Aksi kecil seperti salin/pin tidak boleh melempar pengguna ke atas daftar. */
  const gulir = opsi.gulir !== undefined ? opsi.gulir : bacaGulir();
  try { go('klip', { segar: true, gulir }); }
  catch { /* headless */ }
}

/* ── Filter & daftar ─────────────────────────────────────────────────────── */

function rentangTanggal() {
  const now = Date.now();
  if (ui.tanggal === 'hari') return now - 86400000;
  if (ui.tanggal === 'minggu') return now - 7 * 86400000;
  if (ui.tanggal === 'bulan') return now - 30 * 86400000;
  return 0;
}

function itemTersaring() {
  const semua = daftarItemTerbuka();
  const tipe = ui.tipe;
  let koleksi = ui.koleksi;
  let opsi = {
    kueri: ui.kueri,
    tipe: tipe.startsWith('tipe:') ? tipe.slice(5) : (tipe === 'semua' ? 'semua' : tipe),
    koleksi: 'semua',
    dari: rentangTanggal(),
    urut: ui.urut,
    pintar: ui.pintar,
  };
  if (koleksi.startsWith('tipe:') || koleksi.startsWith('domain:')) {
    if (koleksi.startsWith('tipe:')) opsi.tipe = koleksi.slice(5);
  } else if (koleksi !== 'semua') {
    opsi.koleksi = koleksi;
  }
  let hasil = cariKlip(semua, opsi);
  if (koleksi.startsWith('domain:')) {
    const d = koleksi.slice(7);
    hasil = hasil.filter(i => i.tipe === 'url' && domainDariTeks(i.konten) === d);
  }
  return hasil;
}

function teksSorot(teks, kueri) {
  return segmenSorotan(teks, kueri).map(s => s.cocok ? `<mark>${esc(s.teks)}</mark>` : esc(s.teks)).join('');
}

function itemTersensor(item) {
  if (!item || item.terkunci) return false;
  return !!(ambilStatePapan().pref.sembunyikanSensitif
    && (item.sensitif || []).length
    && !ui.ungkap.has(item.id));
}

function pratinjauItem(item) {
  if (item.terkunci) return tr('Konten terenkripsi');
  if (itemTersensor(item)) return '••••••••••••••••';
  return teksPendek(item.konten.replace(/\s+/g, ' '), 240) || tr('(tanpa isi)');
}

/* Judul dan pratinjau mengikuti status samaran. Jangan biarkan judul hasil
   deteksi (mis. kode OTP) bocor di antrean, templat, atau dialog gabung. */
function judulTampil(item) {
  if (!item) return tr('Tanpa judul');
  if (itemTersensor(item)) return tr('Konten sensitif');
  return item.judul || tr('Tanpa judul');
}

function wajibTerungkap(item) {
  if (item && itemTersensor(item)) {
    toast(tr('Tampilkan isi terlebih dahulu'));
    return true;
  }
  return false;
}

function warnaAman(teks) {
  const s = String(teks || '').trim();
  return /^#(?:[0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(s) ? s : '';
}

function kartuItem(item) {
  const dipilih = ui.pilih.has(item.id);
  const tags = [
    `<span class="pk-badge">${esc(tipeTampil(item.tipe))}</span>`,
    item.disematkan ? `<span class="pk-badge pin">${esc(tr('Disematkan'))}</span>` : '',
    item.adalahTemplat ? `<span class="pk-badge">${esc(tr('Templat'))}</span>` : '',
    (item.sensitif || []).length ? `<span class="pk-badge warn">${esc(labelSensitif(item.sensitif[0].jenis))}</span>` : '',
    item.terkunci ? `<span class="pk-badge lock">${esc(tr('Terkunci'))}</span>` : '',
  ].filter(Boolean).join('');
  const meta = item.terkunci
    ? tr('Buka koleksi untuk melihat isi')
    : `${esc(stamp(item.dibuat))}${item.jumlahSalin ? ` · ${esc(tr('{n}× disalin', { n: item.jumlahSalin }))}` : ''}`;
  return `<article class="pk-card ${dipilih ? 'dipilih' : ''} ${item.terkunci ? 'terkunci' : ''}" data-pk-item="${esc(item.id)}">
    <div class="pk-card-top">
      ${ui.modePilih ? `<button class="pk-check ${dipilih ? 'on' : ''}" data-pk="pilih-item" data-id="${esc(item.id)}" role="checkbox" aria-checked="${dipilih}" aria-label="${esc(tr('Pilih item'))}">${dipilih ? '✓' : ''}</button>` : ''}
      <div class="pk-card-main">
        <div class="pk-card-title">${itemTersensor(item)
          ? esc(tr('Konten sensitif'))
          : (ui.kueri && !item.terkunci ? teksSorot(item.judul || tr('Tanpa judul'), ui.kueri) : esc(item.judul || tr('Tanpa judul')))}</div>
        <div class="pk-badges">${tags}</div>
      </div>
      <div class="pk-card-actions">
        ${(item.sensitif || []).length ? `<button class="pk-icon-btn" data-pk="ungkap" data-id="${esc(item.id)}" aria-label="${esc(ui.ungkap.has(item.id) ? tr('Sembunyikan') : tr('Tampilkan'))}" title="${esc(ui.ungkap.has(item.id) ? tr('Sembunyikan') : tr('Tampilkan'))}">${ui.ungkap.has(item.id) ? '◉' : '◎'}</button>` : ''}
        <button class="pk-icon-btn" data-pk="pin" data-id="${esc(item.id)}" aria-label="${esc(item.disematkan ? tr('Lepas sematan') : tr('Sematkan'))}" title="${esc(item.disematkan ? tr('Lepas sematan') : tr('Sematkan'))}">${item.disematkan ? '★' : '☆'}</button>
        <button class="pk-icon-btn" data-pk="detail" data-id="${esc(item.id)}" aria-label="${esc(tr('Buka detail'))}" title="${esc(tr('Buka detail'))}">⋯</button>
      </div>
    </div>
    <div class="pk-card-body ${item.tipe === 'kode' || item.tipe === 'json' ? 'mono' : ''}">${ui.kueri && !item.terkunci ? teksSorot(pratinjauItem(item), ui.kueri) : esc(pratinjauItem(item))}</div>
    <div class="pk-card-foot">
      <span class="pk-meta">${meta}</span>
      <span class="pk-card-buttons">
        ${item.terkunci
          ? `<button class="pk-btn" data-pk="buka-koleksi-item" data-id="${esc(item.id)}">${esc(tr('Buka kunci'))}</button>`
          : `<button class="pk-btn pri" data-pk="salin" data-id="${esc(item.id)}">${esc(tr('Salin'))}</button>
             <button class="pk-btn" data-pk="aksi" data-id="${esc(item.id)}">${esc(tr('Aksi teks'))}</button>`}
      </span>
    </div>
  </article>`;
}

function renderDaftar() {
  const items = itemTersaring();
  if (!items.length) {
    return `<div class="pk-empty">
      <div class="pk-empty-icon">⧉</div>
      <strong>${esc(ui.kueri ? tr('Tidak ada klip yang cocok') : tr('Belum ada klip'))}</strong>
      <p>${esc(ui.kueri ? tr('Coba kata kunci atau filter lain.') : tr('Tekan “Ambil dari clipboard” atau tulis teks pertama Anda.'))}</p>
      ${!ui.kueri ? `<button class="pk-btn pri" data-pk="ambil">${esc(tr('Ambil dari clipboard'))}</button>` : ''}
    </div>`;
  }
  return `<div class="pk-list" id="pk-daftar">${items.map(kartuItem).join('')}</div>`;
}

function renderBarPilih() {
  if (!ui.modePilih) return '';
  const n = ui.pilih.size;
  return `<div class="pk-select-bar" role="toolbar" aria-label="${esc(tr('Aksi pilihan'))}">
    <strong>${esc(tr('{n} dipilih', { n }))}</strong>
    <span class="pk-spacer"></span>
    <button class="pk-btn" data-pk="pilih-semua">${esc(tr('Pilih semua'))}</button>
    <button class="pk-btn" data-pk="gabung-buka" ${n < 1 ? 'disabled' : ''}>${esc(tr('Gabungkan'))}</button>
    <button class="pk-btn" data-pk="antrean-tambah-pilihan" ${n < 1 ? 'disabled' : ''}>${esc(tr('Ke antrean'))}</button>
    <button class="pk-btn" data-pk="koleksi-pilih" ${n < 1 ? 'disabled' : ''}>${esc(tr('Koleksi'))}</button>
    <button class="pk-btn danger" data-pk="hapus-pilihan" ${n < 1 ? 'disabled' : ''}>${esc(tr('Hapus'))}</button>
    <button class="pk-btn" data-pk="pilih-tutup">${esc(tr('Selesai'))}</button>
  </div>`;
}

function renderKontrol() {
  const st = ambilStatePapan();
  const tipeOpsi = ['semua', ...TIPE_KLIP].map(t => `<option value="${t}" ${ui.tipe === t ? 'selected' : ''}>${esc(t === 'semua' ? tr('Semua tipe') : tipeTampil(t))}</option>`).join('');
  const kolTambahan = ui.koleksi.startsWith('tipe:')
    ? `<option value="${esc(ui.koleksi)}" selected>${esc(tr('Filter tipe'))}: ${esc(tipeTampil(ui.koleksi.slice(5)))}</option>`
    : ui.koleksi.startsWith('domain:')
      ? `<option value="${esc(ui.koleksi)}" selected>${esc(tr('Domain'))}: ${esc(ui.koleksi.slice(7))}</option>`
      : '';
  const kolOpsi = [
    `<option value="semua">${esc(tr('Semua koleksi'))}</option>`,
    `<option value="sering" ${ui.koleksi === 'sering' ? 'selected' : ''}>${esc(tr('Sering dipakai'))}</option>`,
    `<option value="sensitif" ${ui.koleksi === 'sensitif' ? 'selected' : ''}>${esc(tr('Sensitif'))}</option>`,
    kolTambahan,
    ...st.koleksi.map(k => `<option value="${esc(k.id)}" ${ui.koleksi === k.id ? 'selected' : ''}>${esc(k.nama)}${k.terkunci ? ' 🔒' : ''}</option>`),
  ].join('');
  return `<section class="pk-tools" aria-label="${esc(tr('Pencarian dan filter'))}">
    <div class="pk-search">
      <span aria-hidden="true">⌕</span>
      <input id="pk-cari" type="search" value="${esc(ui.kueri)}" placeholder="${esc(tr('Cari klip, judul, atau tag…'))}" aria-label="${esc(tr('Cari klip'))}" autocomplete="off">
      <button class="pk-chip ${ui.pintar ? 'on' : ''}" data-pk="toggle-pintar" aria-pressed="${ui.pintar}" title="${esc(tr('Pencarian kemiripan offline'))}">${esc(tr('Pintar'))}</button>
    </div>
    <div class="pk-filters">
      <select id="pk-filter-tipe" aria-label="${esc(tr('Filter tipe'))}">${tipeOpsi}</select>
      <select id="pk-filter-koleksi" aria-label="${esc(tr('Filter koleksi'))}">${kolOpsi}</select>
      <select id="pk-filter-tanggal" aria-label="${esc(tr('Filter tanggal'))}">
        <option value="semua" ${ui.tanggal === 'semua' ? 'selected' : ''}>${esc(tr('Semua waktu'))}</option>
        <option value="hari" ${ui.tanggal === 'hari' ? 'selected' : ''}>${esc(tr('24 jam'))}</option>
        <option value="minggu" ${ui.tanggal === 'minggu' ? 'selected' : ''}>${esc(tr('7 hari'))}</option>
        <option value="bulan" ${ui.tanggal === 'bulan' ? 'selected' : ''}>${esc(tr('30 hari'))}</option>
      </select>
      <select id="pk-urut" aria-label="${esc(tr('Urutkan'))}">
        <option value="terbaru" ${ui.urut === 'terbaru' ? 'selected' : ''}>${esc(tr('Terbaru'))}</option>
        <option value="terlama" ${ui.urut === 'terlama' ? 'selected' : ''}>${esc(tr('Terlama'))}</option>
        <option value="sering" ${ui.urut === 'sering' ? 'selected' : ''}>${esc(tr('Paling sering'))}</option>
        <option value="judul" ${ui.urut === 'judul' ? 'selected' : ''}>${esc(tr('Judul'))}</option>
        <option value="diperbarui" ${ui.urut === 'diperbarui' ? 'selected' : ''}>${esc(tr('Terakhir diubah'))}</option>
      </select>
    </div>
  </section>`;
}

function renderTabSemua() {
  const items = itemTersaring();
  return `${renderKontrol()}
    ${renderBarPilih()}
    <div class="pk-list-head">
      <span>${esc(tr('{n} klip', { n: items.length }))}</span>
      <span class="pk-spacer"></span>
      ${!ui.modePilih ? `<button class="pk-btn" data-pk="mode-pilih">${esc(tr('Pilih'))}</button>` : ''}
      <button class="pk-btn" data-pk="manual">${esc(tr('Tulis manual'))}</button>
    </div>
    ${renderDaftar()}`;
}

function renderTabTemplat() {
  const semua = daftarItemTerbuka();
  const templat = cariKlip(semua.filter(i => i.adalahTemplat), { kueri: ui.kueri, urut: 'terbaru' });
  return `<section class="pk-tools">
    <div class="pk-search"><span aria-hidden="true">⌕</span><input id="pk-cari" type="search" value="${esc(ui.kueri)}" placeholder="${esc(tr('Cari templat…'))}" aria-label="${esc(tr('Cari templat'))}"></div>
  </section>
  <div class="pk-list-head"><span>${esc(tr('{n} templat', { n: templat.length }))}</span><span class="pk-spacer"></span><button class="pk-btn pri" data-pk="templat-baru">${esc(tr('Templat baru'))}</button></div>
  ${templat.length ? `<div class="pk-list">${templat.map(item => `<article class="pk-card">
      <div class="pk-card-top"><div class="pk-card-main"><div class="pk-card-title">${esc(judulTampil(item))}</div><div class="pk-badges"><span class="pk-badge">${esc(tipeTampil(item.tipe))}</span>${(item.sensitif || []).length ? `<span class="pk-badge warn">${esc(labelSensitif(item.sensitif[0].jenis))}</span>` : ''}${!itemTersensor(item) ? ekstrakVariabelTemplat(item.konten).map(v => `<span class="pk-badge var">{{${esc(v)}}}</span>`).join('') : ''}</div></div>
        ${(item.sensitif || []).length ? `<button class="pk-icon-btn" data-pk="ungkap" data-id="${esc(item.id)}" aria-label="${esc(ui.ungkap.has(item.id) ? tr('Sembunyikan') : tr('Tampilkan'))}" title="${esc(ui.ungkap.has(item.id) ? tr('Sembunyikan') : tr('Tampilkan'))}">${ui.ungkap.has(item.id) ? '◉' : '◎'}</button>` : ''}</div>
      <div class="pk-card-body mono">${esc(pratinjauItem(item))}</div>
      <div class="pk-card-foot"><span class="pk-meta">${esc(tr('{n}× dipakai', { n: item.jumlahSalin }))}</span><span class="pk-card-buttons"><button class="pk-btn pri" data-pk="pakai-templat" data-id="${esc(item.id)}">${esc(tr('Pakai'))}</button><button class="pk-btn" data-pk="edit" data-id="${esc(item.id)}">${esc(tr('Ubah'))}</button><button class="pk-btn" data-pk="detail" data-id="${esc(item.id)}">${esc(tr('Detail'))}</button></span></div>
    </article>`).join('')}</div>` : `<div class="pk-empty"><strong>${esc(tr('Belum ada templat'))}</strong><p>${esc(tr('Buat templat dengan variabel seperti {{nama}}, {{tanggal}}, atau {{clipboard}}.'))}</p><button class="pk-btn pri" data-pk="templat-baru">${esc(tr('Buat templat'))}</button></div>`}`;
}

function renderTabKoleksi() {
  const st = ambilStatePapan();
  const auto = koleksiOtomatis();
  const koleksi = st.koleksi.map(k => {
    const status = statusKoleksi(k.id);
    const jumlah = st.items.filter(i => (i.koleksi || []).includes(k.id)).length;
    return `<article class="pk-collection">
      <div class="pk-collection-main">
        <div class="pk-card-title">${k.terkunci ? '🔒 ' : ''}${esc(k.nama)}</div>
        <div class="pk-meta">${esc(tr('{n} item', { n: jumlah }))}${k.terkunci ? ` · ${status.terbuka ? esc(tr('Terbuka')) : esc(tr('Terkunci'))}` : ''}${k.biometrik ? ` · ${esc(tr('Biometrik'))}` : ''}</div>
      </div>
      <div class="pk-card-buttons">
        <button class="pk-btn" data-pk="filter-koleksi" data-id="${esc(k.id)}">${esc(tr('Lihat'))}</button>
        ${k.terkunci && !status.terbuka ? `<button class="pk-btn pri" data-pk="buka-koleksi" data-id="${esc(k.id)}">${esc(tr('Buka'))}</button>` : ''}
        ${k.terkunci && status.terbuka ? `<button class="pk-btn" data-pk="kunci-koleksi" data-id="${esc(k.id)}">${esc(tr('Kunci'))}</button>` : ''}
        ${!k.terkunci ? `<button class="pk-btn" data-pk="lindungi-koleksi" data-id="${esc(k.id)}">${esc(tr('Proteksi PIN'))}</button>` : ''}
        ${k.terkunci && status.terbuka && !k.biometrik ? `<button class="pk-btn" data-pk="biometrik-koleksi" data-id="${esc(k.id)}">${esc(tr('Aktifkan biometrik'))}</button>` : ''}
        <button class="pk-btn" data-pk="ganti-nama-koleksi" data-id="${esc(k.id)}">${esc(tr('Ubah nama'))}</button>
        <button class="pk-btn danger" data-pk="hapus-koleksi" data-id="${esc(k.id)}">${esc(tr('Hapus'))}</button>
      </div>
    </article>`;
  }).join('');
  const autoChip = [
    ...auto.tipe.map(a => `<button class="pk-chip" data-pk="filter-auto" data-id="tipe:${esc(a.nama)}">${esc(tipeTampil(a.nama))} · ${a.jumlah}</button>`),
    ...auto.domain.map(a => `<button class="pk-chip" data-pk="filter-auto" data-id="domain:${esc(a.nama)}">${esc(a.nama)} · ${a.jumlah}</button>`),
  ].join('');
  const terbuka = daftarItemTerbuka().filter(i => !i.terkunci);
  const grupSerupa = kelompokkanSerupa(terbuka).slice(0, 6);
  return `<div class="pk-section-head"><h2>${esc(tr('Koleksi saya'))}</h2><button class="pk-btn pri" data-pk="koleksi-baru">${esc(tr('Koleksi baru'))}</button></div>
    ${st.koleksi.length ? `<div class="pk-collections">${koleksi}</div>` : `<div class="pk-empty small">${esc(tr('Belum ada koleksi. Kelompokkan klip lintas tipe sesuai kebutuhan Anda.'))}</div>`}
    <div class="pk-section-head"><h2>${esc(tr('Koleksi otomatis'))}</h2></div>
    <div class="pk-chips">${autoChip || `<span class="pk-meta">${esc(tr('Belum ada cukup data'))}</span>`}
      <button class="pk-chip" data-pk="filter-auto" data-id="sering">${esc(tr('Sering dipakai'))} · ${auto.sering}</button>
    </div>
    ${grupSerupa.length ? `<div class="pk-section-head"><h2>${esc(tr('Teks serupa'))}</h2><span class="pk-meta">${esc(tr('Dikelompokkan offline'))}</span></div>
      <div class="pk-similar">${grupSerupa.map((g, i) => `<details class="pk-group"><summary>${esc(tr('Grup {n}', { n: i + 1 }))} · ${g.length} ${esc(tr('klip'))}</summary><div class="pk-list">${g.map(x => kartuItem(x)).join('')}</div></details>`).join('')}</div>` : ''}`;
}

function renderTabAntrean() {
  const st = ambilStatePapan();
  const items = st.antrean.map(id => ambilItemTerbuka(id)).filter(Boolean);
  return `<div class="pk-section-head"><div><h2>${esc(tr('Antrean tempel'))}</h2><p class="pk-sub">${esc(tr('Salin berurutan tanpa kembali ke daftar. Item terkunci dilewati.'))}</p></div>
    <div class="pk-card-buttons"><button class="pk-btn pri" data-pk="antrean-berikutnya" ${items.length ? '' : 'disabled'}>${esc(tr('Tempel berikutnya'))}</button><button class="pk-btn" data-pk="antrean-kosong" ${items.length ? '' : 'disabled'}>${esc(tr('Kosongkan'))}</button></div></div>
    ${items.length ? `<ol class="pk-queue">${items.map((item, i) => `<li class="pk-queue-item">
      <span class="pk-queue-no">${i + 1}</span>
      <div class="pk-card-main"><div class="pk-card-title">${esc(judulTampil(item))}</div><div class="pk-meta">${esc(pratinjauItem(item))}</div></div>
      <div class="pk-card-buttons">
        <button class="pk-icon-btn" data-pk="antrean-naik" data-id="${esc(item.id)}" aria-label="${esc(tr('Naik'))}" ${i === 0 ? 'disabled' : ''}>↑</button>
        <button class="pk-icon-btn" data-pk="antrean-turun" data-id="${esc(item.id)}" aria-label="${esc(tr('Turun'))}" ${i === items.length - 1 ? 'disabled' : ''}>↓</button>
        <button class="pk-icon-btn" data-pk="antrean-hapus" data-id="${esc(item.id)}" aria-label="${esc(tr('Hapus dari antrean'))}">✕</button>
      </div>
    </li>`).join('')}</ol>` : `<div class="pk-empty"><strong>${esc(tr('Antrean kosong'))}</strong><p>${esc(tr('Pilih beberapa klip lalu pilih “Ke antrean”.'))}</p></div>`}`;
}

function renderTabPengaturan() {
  const st = ambilStatePapan();
  const p = st.pref;
  const saklar = (k, label, deskripsi = '') => `<div class="pk-setting"><div><label>${esc(label)}</label>${deskripsi ? `<p>${esc(deskripsi)}</p>` : ''}</div><button class="pk-switch ${p[k] ? 'on' : ''}" data-pk="pref-toggle" data-kunci="${k}" role="switch" aria-checked="${!!p[k]}" aria-label="${esc(label)}"><span></span></button></div>`;
  return `<section class="pk-card">
    <h2>${esc(tr('Perekaman & privasi'))}</h2>
    ${saklar('jedaRekam', tr('Jeda perekaman'), tr('Berhenti menerima klip baru dari clipboard dan berbagi sampai diaktifkan lagi.'))}
    ${saklar('simpanShare', tr('Simpan teks yang dibagikan ke Hara'), tr('Teks dari Android Share Sheet ikut masuk Papan Klip.'))}
    ${saklar('tawarkanSaatMenyalin', tr('Tawarkan simpan saat menyalin di Hara'), tr('Munculkan tindakan simpan setelah Anda menyalin teks dari catatan atau modul Hara.'))}
    ${saklar('peringatanSensitif', tr('Deteksi konten sensitif'), tr('Tandai kemungkinan kata sandi, OTP, token, kunci privat, dan nomor kartu.'))}
    ${saklar('sembunyikanSensitif', tr('Samarkan konten sensitif'), tr('Pratinjau ditutup sampai Anda mengetuk ikon mata.'))}
    <div class="pk-setting"><div><label for="pk-maks">${esc(tr('Batas jumlah klip'))}</label></div><input class="pk-input small" id="pk-maks" type="number" min="20" max="10000" step="20" value="${p.maksItem}" data-pk-pref="maksItem"></div>
    <div class="pk-setting"><div><label for="pk-retensi">${esc(tr('Kedaluwarsa otomatis'))}</label><p>${esc(tr('Klip yang disematkan tidak dihapus otomatis.'))}</p></div><select class="pk-input" id="pk-retensi" data-pk-pref="retensiHari">
      ${[[0, tr('Tidak pernah')], [1, tr('1 hari')], [7, tr('7 hari')], [30, tr('30 hari')], [90, tr('90 hari')], [365, tr('1 tahun')]].map(([v, l]) => `<option value="${v}" ${p.retensiHari === v ? 'selected' : ''}>${esc(l)}</option>`).join('')}
    </select></div>
    <div class="pk-setting column"><div><label>${esc(tr('Kecualikan tipe'))}</label><p>${esc(tr('Tipe terpilih tidak disimpan dari clipboard atau berbagi.'))}</p></div>
      <div class="pk-checks">${TIPE_KLIP.map(t => `<label class="pk-checkline"><input type="checkbox" data-pk-ecualikan="${t}" ${p.tipeDikecualikan.includes(t) ? 'checked' : ''}> ${esc(tipeTampil(t))}</label>`).join('')}</div>
    </div>
  </section>
  <section class="pk-card">
    <h2>${esc(tr('Enkripsi & cadangan'))}</h2>
    <div class="pk-setting"><div><label>${esc(tr('Enkripsi seluruh penyimpanan'))}</label><p>${esc(tr('Meminta frasa sandi setiap kali Papan Klip dibuka. Tanpa frasa, data tidak dapat dipulihkan.'))}</p></div>
      ${p.enkripsiLokal ? `<button class="pk-btn" data-pk="kunci-sekarang">${esc(tr('Kunci sekarang'))}</button>` : `<button class="pk-btn pri" data-pk="aktifkan-enkripsi">${esc(tr('Aktifkan'))}</button>`}
    </div>
    ${p.enkripsiLokal ? `<div class="pk-setting"><div><label>${esc(tr('Frasa sandi'))}</label></div><button class="pk-btn" data-pk="ganti-frasa">${esc(tr('Ganti frasa'))}</button><button class="pk-btn danger" data-pk="matikan-enkripsi">${esc(tr('Matikan'))}</button></div>` : ''}
    <div class="pk-setting"><div><label>${esc(tr('Cadangan terenkripsi'))}</label><p>${esc(tr('Ekspor semua klip dan templat. Koleksi terproteksi harus dibuka dahulu.'))}</p></div><button class="pk-btn" data-pk="ekspor">${esc(tr('Ekspor'))}</button><button class="pk-btn" data-pk="impor">${esc(tr('Impor'))}</button></div>
  </section>
  <section class="pk-card">
    <h2>${esc(tr('Perilaku & pemeliharaan'))}</h2>
    ${saklar('judulOtomatis', tr('Judul otomatis'), tr('Buat judul ringkas dari isi klip baru.'))}
    ${saklar('ringkasanOtomatis', tr('Ringkasan otomatis'), tr('Simpan ringkasan lokal untuk pratinjau dan pencarian.'))}
    <div class="pk-setting"><div><label>${esc(tr('Kunci koleksi otomatis'))}</label></div><select class="pk-input" data-pk-pref="kunciOtomatisMenit">${[1, 5, 15, 30, 60].map(v => `<option value="${v}" ${p.kunciOtomatisMenit === v ? 'selected' : ''}>${esc(tr('{n} menit', { n: v }))}</option>`).join('')}</select></div>
    <div class="pk-setting"><div><label>${esc(tr('Hapus semua data Papan Klip'))}</label><p>${esc(tr('Tidak dapat diurungkan. Cadangkan dahulu bila perlu.'))}</p></div><button class="pk-btn danger" data-pk="hapus-semua">${esc(tr('Hapus semua'))}</button></div>
    <p class="pk-note">${esc(tr('Papan Klip tidak memantau clipboard di latar belakang. Gunakan “Ambil dari clipboard”, bagikan teks ke Hara, atau tile Papan Klip di Android.'))}</p>
  </section>`;
}

function renderIsiTab() {
  if (ui.tab === 'templat') return renderTabTemplat();
  if (ui.tab === 'koleksi') return renderTabKoleksi();
  if (ui.tab === 'antrean') return renderTabAntrean();
  if (ui.tab === 'pengaturan') return renderTabPengaturan();
  return renderTabSemua();
}

function renderTerkunciGlobal() {
  return `<div class="pk-root" id="pk-root"><div class="pk-lock">
    <div class="pk-lock-icon">🔒</div>
    <h1>${esc(tr('Papan Klip terkunci'))}</h1>
    <p>${esc(tr('Seluruh penyimpanan dienkripsi dengan frasa sandi Anda.'))}</p>
    <form data-pk-form="buka-global" class="pk-form">
      <label>${esc(tr('Frasa sandi'))}<input class="pk-input" type="password" name="frasa" autocomplete="current-password" required></label>
      ${ui.galatMuat ? `<p class="pk-error" role="alert">${esc(ui.galatMuat)}</p>` : ''}
      <button class="pk-btn pri" type="submit">${esc(tr('Buka Papan Klip'))}</button>
    </form>
  </div></div>`;
}

function renderGalatMuat() {
  return `<div class="pk-root" id="pk-root"><div class="pk-lock">
    <div class="pk-lock-icon" aria-hidden="true">⚠️</div>
    <h1>${esc(tr('Papan Klip tidak dapat dimuat'))}</h1>
    <p role="alert">${esc(ui.galatMuat)}</p>
    <button class="pk-btn pri" data-pk="muat-ulang">${esc(tr('Coba lagi'))}</button>
  </div></div>`;
}

export function renderPapanKlip() {
  pastikanSiap();
  if (ui.galatMuat && !ui.terkunciGlobal) return renderGalatMuat();
  if (ui.terkunciGlobal) return renderTerkunciGlobal();
  if (!ui.siap) {
    return `<div class="pk-root" id="pk-root"><div class="pk-loading"><div class="pk-spinner"></div><p>${esc(tr('Memuat Papan Klip…'))}</p></div></div>`;
  }
  const ringkas = ringkasanPapan();
  const p = ambilStatePapan().pref;
  const tab = (id, label, n) => `<button class="pk-tab ${ui.tab === id ? 'on' : ''}" id="pk-tab-${id}" data-pk="tab" data-tab="${id}" role="tab" aria-selected="${ui.tab === id}" aria-controls="pk-panel" tabindex="${ui.tab === id ? '0' : '-1'}">${esc(label)}${n != null ? `<span>${n}</span>` : ''}</button>`;
  return `<div class="pk-root" id="pk-root">
    <header class="pk-hero">
      <div class="pk-hero-text">
        <h1>${esc(tr('Papan Klip'))}</h1>
        <p>${esc(tr('{n} klip · {t} templat · tersimpan lokal', { n: ringkas.jumlah, t: ringkas.templat }))}</p>
      </div>
      <div class="pk-hero-actions">
        <button class="pk-btn ${p.jedaRekam ? 'warn' : ''}" data-pk="toggle-jeda" aria-pressed="${p.jedaRekam}">${p.jedaRekam ? esc(tr('Lanjutkan')) : esc(tr('Jeda'))}</button>
        <button class="pk-btn" data-pk="ambil-sunting">${esc(tr('Ambil & sunting'))}</button>
        <button class="pk-btn pri" data-pk="ambil">${esc(tr('Ambil dari clipboard'))}</button>
      </div>
    </header>
    ${p.jedaRekam ? `<div class="pk-banner" role="status">${esc(tr('Perekaman dijeda. Ambil manual tetap dapat digunakan.'))}</div>` : ''}
    ${ui.galatMuat ? `<div class="pk-banner err">${esc(ui.galatMuat)}</div>` : ''}
    <nav class="pk-tabs" role="tablist" aria-label="${esc(tr('Bagian Papan Klip'))}">
      ${tab('semua', tr('Klip'), ringkas.jumlah)}
      ${tab('templat', tr('Templat'), ringkas.templat)}
      ${tab('koleksi', tr('Koleksi'))}
      ${tab('antrean', tr('Antrean'), ambilStatePapan().antrean.length)}
      ${tab('pengaturan', tr('Setelan'))}
    </nav>
    <main class="pk-main" id="pk-panel" role="tabpanel" aria-labelledby="pk-tab-${ui.tab}">${renderIsiTab()}</main>
  </div>`;
}

/* ── Dialog ──────────────────────────────────────────────────────────────── */

function pastikanLapisanDialog() {
  let el = document.getElementById('pk-dialog-layer');
  if (!el) {
    el = document.createElement('div');
    el.id = 'pk-dialog-layer';
    document.body.appendChild(el);
  }
  return el;
}

function tutupDialog() {
  ui.dialog = null;
  const el = document.getElementById('pk-dialog-layer');
  if (el) el.innerHTML = '';
  const f = ui.fokusSebelum;
  ui.fokusSebelum = null;
  if (f && f.isConnected) { try { f.focus({ preventScroll: true }); } catch { /* abaikan */ } }
}

/** Tutup dialog Papan Klip dari pengait navigasi/tombol kembali. */
export function tutupDialogPapan() {
  if (!ui.dialog) return false;
  tutupDialog();
  return true;
}

function bukaDialog(dialog) {
  /* Aksi async (baca clipboard/share) dapat selesai setelah pengguna pindah
     layar. Jangan biarkan dialog Papan Klip muncul di atas modul lain. */
  if (typeof document !== 'undefined' && !document.getElementById('pk-root')) return;
  if (!ui.dialog) ui.fokusSebelum = document.activeElement;
  ui.dialog = dialog;
  ui.fokusDialog = true;
  gambarDialog();
}

function bingkaiDialog(judul, isi, { lebar = '', kaki = '' } = {}) {
  return `<div class="pk-modal-bg" data-pk="latar-dialog"><section class="pk-modal ${lebar}" role="dialog" aria-modal="true" aria-labelledby="pk-dialog-judul">
    <header class="pk-modal-head"><h2 id="pk-dialog-judul">${esc(judul)}</h2><button class="pk-icon-btn" data-pk="tutup-dialog" aria-label="${esc(tr('Tutup'))}">✕</button></header>
    <div class="pk-modal-body">${isi}</div>
    ${kaki ? `<footer class="pk-modal-foot">${kaki}</footer>` : ''}
  </section></div>`;
}

function gambarDialog() {
  const d = ui.dialog;
  if (!d) return;
  let html = '';
  if (d.jenis === 'editor') html = dialogEditor(d);
  else if (d.jenis === 'detail') html = dialogDetail(d);
  else if (d.jenis === 'aksi') html = dialogAksi(d);
  else if (d.jenis === 'gabung') html = dialogGabung(d);
  else if (d.jenis === 'templat') html = dialogTemplat(d);
  else if (d.jenis === 'pin') html = dialogPin(d);
  else if (d.jenis === 'nama-koleksi') html = dialogNamaKoleksi(d);
  else if (d.jenis === 'pilih-koleksi') html = dialogPilihKoleksi(d);
  else if (d.jenis === 'ekspor') html = dialogEkspor(d);
  else if (d.jenis === 'impor') html = dialogImpor(d);
  else if (d.jenis === 'frasa') html = dialogFrasa(d);
  else if (d.jenis === 'konfirmasi') html = bingkaiDialog(d.judul, `<p>${esc(d.pesan)}</p>${d.galat ? `<p class="pk-error" role="alert">${esc(d.galat)}</p>` : ''}`, { kaki: `<button class="pk-btn" data-pk="tutup-dialog">${esc(tr('Batal'))}</button><button class="pk-btn ${d.bahaya ? 'danger' : 'pri'}" data-pk="konfirmasi-ya">${esc(d.labelYa || tr('Lanjutkan'))}</button>` });
  else html = bingkaiDialog(d.judul || tr('Papan Klip'), `<p>${esc(d.pesan || '')}</p>`);
  const layer = pastikanLapisanDialog();
  layer.innerHTML = html;
  if (!ui.fokusDialog) return;
  ui.fokusDialog = false;
  const raf = typeof requestAnimationFrame === 'function' ? requestAnimationFrame : fn => setTimeout(fn, 0);
  raf(() => {
    const fokus = layer.querySelector('[autofocus], input:not([type=hidden]), textarea, button.pri');
    if (fokus) { try { fokus.focus({ preventScroll: true }); } catch { /* abaikan */ } }
  });
}

function dialogEditor(d) {
  const item = d.id ? ambilItemTerbuka(d.id) : null;
  const konten = d.konten !== undefined ? d.konten : (item?.konten || '');
  const judul = d.judul !== undefined ? d.judul : (item?.judul || '');
  const tag = item?.tag?.join(', ') || '';
  const tipe = deteksiTipe(konten);
  return bingkaiDialog(d.id ? tr('Ubah klip') : (d.templat ? tr('Templat baru') : tr('Tulis klip')), `
    <form id="pk-form-editor" data-pk-form="${d.id ? 'simpan-edit' : 'simpan-baru'}" data-id="${esc(d.id || '')}" data-templat="${d.templat ? '1' : '0'}">
      <label class="pk-field"><span>${esc(tr('Judul'))}</span><input class="pk-input" name="judul" maxlength="180" value="${esc(judul)}" placeholder="${esc(tr('Judul otomatis'))}"></label>
      <div class="pk-field"><div class="pk-field-head"><label for="pk-editor-konten">${esc(tr('Isi'))}</label><button type="button" class="pk-btn" data-pk="tempel-clipboard">${esc(tr('Tempel dari clipboard'))}</button></div><textarea class="pk-textarea" id="pk-editor-konten" name="konten" rows="10" maxlength="200000" required>${esc(konten)}</textarea></div>
      <label class="pk-field"><span>${esc(tr('Tag (pisahkan dengan koma)'))}</span><input class="pk-input" name="tag" value="${esc(tag)}" placeholder="${esc(tr('mis. kerja, alamat'))}"></label>
      <div class="pk-form-meta"><span>${esc(tr('Terdeteksi: {tipe}', { tipe: tipeTampil(tipe) }))}</span><span id="pk-editor-stat">${esc(tr('{n} karakter', { n: hitungStatistik(konten).karakter }))}</span></div>
      ${d.galat ? `<p class="pk-error" role="alert">${esc(d.galat)}</p>` : ''}
    </form>`, {
    lebar: 'lebar',
    kaki: `<button class="pk-btn" data-pk="tutup-dialog">${esc(tr('Batal'))}</button>${d.id ? `<button class="pk-btn" data-pk="editor-aksi" data-id="${esc(d.id)}">${esc(tr('Aksi teks'))}</button>` : ''}<button class="pk-btn pri" type="submit" form="pk-form-editor">${esc(tr('Simpan'))}</button>`,
  });
}

function dialogDetail(d) {
  const item = ambilItemTerbuka(d.id);
  if (!item) return bingkaiDialog(tr('Detail klip'), `<p>${esc(tr('Klip tidak ditemukan.'))}</p>`);
  if (item.terkunci) {
    return bingkaiDialog(tr('Klip terproteksi'), `<p>${esc(tr('Buka koleksi terproteksi untuk melihat dan menyalin konten ini.'))}</p>`, { kaki: `<button class="pk-btn" data-pk="tutup-dialog">${esc(tr('Tutup'))}</button><button class="pk-btn pri" data-pk="buka-koleksi-item" data-id="${esc(item.id)}">${esc(tr('Buka kunci'))}</button>` });
  }
  const sensor = itemTersensor(item);
  const st = hitungStatistik(item.konten);
  const stat = [
    [tr('Karakter'), st.karakter], [tr('Tanpa spasi'), st.karakterTanpaSpasi],
    [tr('Kata'), st.kata], [tr('Baris'), st.baris], [tr('Kalimat'), st.kalimat],
    [tr('Waktu baca'), st.menitBaca ? tr('{n} mnt', { n: st.menitBaca }) : '—'],
  ].map(([k, v]) => `<div class="pk-stat"><span>${esc(k)}</span><strong>${esc(v)}</strong></div>`).join('');
  const sensitif = (item.sensitif || []).map(s => `<span class="pk-badge warn">${esc(labelSensitif(s.jenis))}</span>`).join('');
  const koleksi = (item.koleksi || []).map(id => `<span class="pk-badge">${esc(koleksiNama(id))}</span>`).join('');
  const sumber = !sensor && item.sumber?.jenis && item.sumber.jenis !== 'manual'
    ? `<p class="pk-meta">${esc(tr('Sumber'))}: ${esc([item.sumber.aplikasi, item.sumber.judul, item.sumber.url].filter(Boolean).join(' · ') || item.sumber.jenis)}</p>` : '';
  const versi = (!sensor ? (item.versi || []) : []).slice().reverse().map((v, ri) => {
    const idx = item.versi.length - 1 - ri;
    return `<li><span>${esc(fmtTgl(v.diubah))} · ${esc(teksPendek(v.konten.replace(/\s+/g, ' '), 80))}</span><button class="pk-btn" data-pk="pulihkan-versi" data-id="${esc(item.id)}" data-indeks="${idx}">${esc(tr('Pulihkan'))}</button></li>`;
  }).join('');
  const warna = !sensor && item.tipe === 'warna' ? warnaAman(item.konten) : '';
  const aksiTipe = !sensor ? [
    item.tipe === 'url' ? `<button class="pk-btn" data-pk="buka-tautan" data-id="${esc(item.id)}">${esc(tr('Buka tautan'))}</button>` : '',
    item.tipe === 'url' ? `<button class="pk-btn" data-pk="aksi-tipe" data-aksi="hapus-pelacak" data-id="${esc(item.id)}">${esc(labelAksi('hapus-pelacak'))}</button>` : '',
    item.tipe === 'json' ? `<button class="pk-btn" data-pk="aksi-tipe" data-aksi="format-json" data-id="${esc(item.id)}">${esc(labelAksi('format-json'))}</button>` : '',
    item.tipe === 'email' ? `<button class="pk-btn" data-pk="buka-email" data-id="${esc(item.id)}">${esc(tr('Tulis email'))}</button>` : '',
    item.tipe === 'telepon' ? `<button class="pk-btn" data-pk="buka-telepon" data-id="${esc(item.id)}">${esc(tr('Panggil'))}</button>` : '',
  ].filter(Boolean).join('') : '';
  const isi = sensor
    ? `<div class="pk-detail-content pk-disamarkan"><span aria-hidden="true">••••••••••••••••••••••••</span><button class="pk-btn" data-pk="ungkap-detail" data-id="${esc(item.id)}">${esc(tr('Tampilkan isi'))}</button></div>`
    : `<div class="pk-detail-content ${item.tipe === 'kode' || item.tipe === 'json' ? 'mono' : ''}">${warna ? `<span class="pk-warna-besar" style="background:${warna}" aria-hidden="true"></span>` : ''}${ui.kueri ? teksSorot(item.konten, ui.kueri) : esc(item.konten)}</div>`;
  return bingkaiDialog(sensor ? tr('Konten sensitif') : (item.judul || tr('Detail klip')), `
    <div class="pk-badges">${sensitif}${koleksi}<span class="pk-badge">${esc(tipeTampil(item.tipe))}</span></div>
    ${sumber}
    ${isi}
    ${!sensor && item.ringkasan ? `<p class="pk-sub"><strong>${esc(tr('Ringkasan'))}:</strong> ${esc(item.ringkasan)}</p>` : ''}
    ${sensor ? '' : `<div class="pk-stats">${stat}</div>`}
    <div class="pk-detail-meta">
      <span>${esc(tr('Dibuat'))}: ${esc(fmtTgl(item.dibuat))}</span>
      <span>${esc(tr('Diubah'))}: ${esc(fmtTgl(item.diubah))}</span>
      <span>${esc(tr('Disalin'))}: ${esc(tr('{n}×', { n: item.jumlahSalin }))}</span>
      ${item.terakhirDipakai ? `<span>${esc(tr('Terakhir dipakai'))}: ${esc(fmtTgl(item.terakhirDipakai))}</span>` : ''}
      ${!sensor && item.kedaluwarsa ? `<span>${esc(tr('Kedaluwarsa'))}: ${esc(fmtTgl(item.kedaluwarsa))}</span>` : ''}
    </div>
    ${versi ? `<details class="pk-versions"><summary>${esc(tr('Riwayat versi ({n})', { n: item.versi.length }))}</summary><ul>${versi}</ul></details>` : ''}
    <div class="pk-detail-actions">
      ${aksiTipe}
      <button class="pk-btn pri" data-pk="salin" data-id="${esc(item.id)}">${esc(tr('Salin'))}</button>
      <button class="pk-btn" data-pk="edit" data-id="${esc(item.id)}">${esc(tr('Ubah'))}</button>
      <button class="pk-btn" data-pk="aksi" data-id="${esc(item.id)}">${esc(tr('Aksi teks'))}</button>
      <button class="pk-btn" data-pk="duplikat" data-id="${esc(item.id)}">${esc(tr('Duplikat'))}</button>
      <button class="pk-btn" data-pk="jadikan-templat" data-id="${esc(item.id)}">${esc(item.adalahTemplat ? tr('Bukan templat') : tr('Jadikan templat'))}</button>
      <button class="pk-btn" data-pk="pilih-koleksi-item" data-id="${esc(item.id)}">${esc(tr('Koleksi'))}</button>
    </div>
    <div class="pk-detail-actions">
      <button class="pk-btn" data-pk="integrasi-catatan" data-id="${esc(item.id)}">${esc(tr('Jadi catatan'))}</button>
      <button class="pk-btn" data-pk="integrasi-tugas" data-id="${esc(item.id)}">${esc(tr('Jadi tugas'))}</button>
      <button class="pk-btn" data-pk="integrasi-bookmark" data-id="${esc(item.id)}">${esc(tr('Jadi bookmark'))}</button>
      <button class="pk-btn" data-pk="integrasi-asisten" data-id="${esc(item.id)}">${esc(tr('Kirim ke asisten'))}</button>
      <button class="pk-btn" data-pk="bagikan" data-id="${esc(item.id)}">${esc(tr('Bagikan'))}</button>
      <button class="pk-btn danger" data-pk="hapus" data-id="${esc(item.id)}">${esc(tr('Hapus'))}</button>
    </div>`, { lebar: 'lebar' });
}

function dialogAksi(d) {
  const item = ambilItemTerbuka(d.id);
  if (!item) return bingkaiDialog(tr('Aksi teks'), `<p>${esc(tr('Klip tidak ditemukan.'))}</p>`);
  const hasil = terapkanRantaiAksi(item.konten, d.langkah);
  const stA = hitungStatistik(item.konten);
  const stB = hitungStatistik(hasil.teks);
  const opsi = ui.opsiAksi;
  const grup = [...new Set(AKSI_TEKS.map(a => a.grup))];
  return bingkaiDialog(tr('Aksi teks & rantai'), `
    <p class="pk-sub">${esc(tr('Susun beberapa tindakan. Pratinjau dan statistik diperbarui sebelum Anda menyimpan.'))}</p>
    <div class="pk-chain">
      ${d.langkah.length ? d.langkah.map((l, i) => `<span class="pk-chain-step">${i + 1}. ${esc(labelAksi(l.id))}<button data-pk="aksi-hapus-langkah" data-indeks="${i}" aria-label="${esc(tr('Hapus langkah'))}">✕</button></span>`).join('') : `<span class="pk-meta">${esc(tr('Belum ada tindakan. Pilih dari daftar di bawah.'))}</span>`}
    </div>
    <div class="pk-action-options">
      <label class="pk-checkline"><input type="checkbox" data-pk-opsi="abaikanHuruf" ${opsi.abaikanHuruf ? 'checked' : ''}> ${esc(tr('Abaikan huruf besar/kecil'))}</label>
      <label class="pk-checkline"><input type="checkbox" data-pk-opsi="pangkas" ${opsi.pangkas ? 'checked' : ''}> ${esc(tr('Pangkas tepi saat dedup'))}</label>
      <label>${esc(tr('Simpan duplikat'))} <select class="pk-input inline" data-pk-opsi="simpan"><option value="pertama" ${opsi.simpan === 'pertama' ? 'selected' : ''}>${esc(tr('Pertama'))}</option><option value="terakhir" ${opsi.simpan === 'terakhir' ? 'selected' : ''}>${esc(tr('Terakhir'))}</option></select></label>
      <label>${esc(tr('Arah natural'))} <select class="pk-input inline" data-pk-opsi="arah"><option value="naik" ${opsi.arah === 'naik' ? 'selected' : ''}>A–Z</option><option value="turun" ${opsi.arah === 'turun' ? 'selected' : ''}>Z–A</option></select></label>
    </div>
    <div class="pk-action-picker">${grup.map(g => `<div class="pk-action-group"><h3>${esc(tr(g))}</h3><div class="pk-chips">${AKSI_TEKS.filter(a => a.grup === g).map(a => `<button class="pk-chip" data-pk="aksi-tambah" data-aksi="${a.id}">${esc(tr(a.label))}</button>`).join('')}</div></div>`).join('')}</div>
    ${!hasil.ok ? `<p class="pk-error" role="alert">${esc(tr('Langkah berhenti: {galat}', { galat: hasil.galat }))}</p>` : ''}
    <div class="pk-preview-grid">
      <section><h3>${esc(tr('Sebelum'))}</h3><pre class="pk-preview">${esc(teksPendek(item.konten, 20000) || '—')}</pre><p class="pk-meta">${esc(tr('{k} karakter · {w} kata · {b} baris', { k: stA.karakter, w: stA.kata, b: stA.baris }))}</p></section>
      <section><h3>${esc(tr('Sesudah'))}</h3><pre class="pk-preview">${esc(teksPendek(hasil.teks, 20000) || '—')}</pre><p class="pk-meta">${esc(tr('{k} karakter · {w} kata · {b} baris', { k: stB.karakter, w: stB.kata, b: stB.baris }))}</p></section>
    </div>`, {
    lebar: 'sangat-lebar',
    kaki: `<button class="pk-btn" data-pk="aksi-undo" ${d.langkah.length ? '' : 'disabled'}>${esc(tr('Urungkan langkah'))}</button><button class="pk-btn" data-pk="aksi-reset" ${d.langkah.length ? '' : 'disabled'}>${esc(tr('Reset'))}</button><span class="pk-spacer"></span><button class="pk-btn" data-pk="aksi-salin" ${hasil.ok ? '' : 'disabled'}>${esc(tr('Salin hasil'))}</button><button class="pk-btn pri" data-pk="aksi-simpan-baru" ${hasil.ok ? '' : 'disabled'}>${esc(tr('Simpan sebagai klip baru'))}</button><button class="pk-btn" data-pk="aksi-ganti" ${hasil.ok ? '' : 'disabled'}>${esc(tr('Ganti asli'))}</button>`,
  });
}

function dialogGabung(d) {
  const items = d.ids.map(id => ambilItemTerbuka(id)).filter(Boolean);
  const p = ambilStatePapan().pref;
  const pemisah = d.pemisah !== undefined ? d.pemisah : (p.pemisahGabung === 'kustom' ? p.pemisahKustom : ({ baris: '\n', 'baris-kosong': '\n\n', koma: ', ', spasi: ' ', tab: '\t' }[p.pemisahGabung] ?? '\n'));
  const hasil = gabungkanKlip(items, pemisah);
  return bingkaiDialog(tr('Gabungkan {n} klip', { n: items.length }), `
    <p class="pk-sub">${esc(tr('Urutan mengikuti pilihan Anda. Hasil menjadi klip baru; klip asli tetap ada.'))}</p>
    <ol class="pk-merge-list">${items.map((it, i) => `<li><span>${i + 1}. ${esc(judulTampil(it))}</span><span><button class="pk-icon-btn" data-pk="gabung-geser" data-indeks="${i}" data-arah="-1" ${i === 0 ? 'disabled' : ''} aria-label="${esc(tr('Naik'))}">↑</button><button class="pk-icon-btn" data-pk="gabung-geser" data-indeks="${i}" data-arah="1" ${i === items.length - 1 ? 'disabled' : ''} aria-label="${esc(tr('Turun'))}">↓</button></span></li>`).join('')}</ol>
    <label class="pk-field"><span>${esc(tr('Pemisah'))}</span><select class="pk-input" id="pk-gabung-pemisah">
      <option value="baris" ${pemisah === '\n' ? 'selected' : ''}>${esc(tr('Baris baru'))}</option>
      <option value="baris-kosong" ${pemisah === '\n\n' ? 'selected' : ''}>${esc(tr('Baris kosong'))}</option>
      <option value="koma" ${pemisah === ', ' ? 'selected' : ''}>${esc(tr('Koma'))}</option>
      <option value="spasi" ${pemisah === ' ' ? 'selected' : ''}>${esc(tr('Spasi'))}</option>
      <option value="tab" ${pemisah === '\t' ? 'selected' : ''}>${esc(tr('Tab'))}</option>
      <option value="kustom" ${!['\n', '\n\n', ', ', ' ', '\t'].includes(pemisah) ? 'selected' : ''}>${esc(tr('Kustom'))}</option>
    </select></label>
    <label class="pk-field" id="pk-gabung-kustom-wrap" ${!['\n', '\n\n', ', ', ' ', '\t'].includes(pemisah) ? '' : 'hidden'}><span>${esc(tr('Pemisah kustom'))}</span><input class="pk-input" id="pk-gabung-kustom" value="${esc(!['\n', '\n\n', ', ', ' ', '\t'].includes(pemisah) ? pemisah : '')}" maxlength="20"></label>
    <h3>${esc(tr('Pratinjau'))}</h3><pre class="pk-preview" id="pk-gabung-preview">${esc(teksPendek(hasil, 10000) || '—')}</pre>`, { kaki: `<button class="pk-btn" data-pk="tutup-dialog">${esc(tr('Batal'))}</button><button class="pk-btn" data-pk="gabung-salin">${esc(tr('Salin hasil'))}</button><button class="pk-btn pri" data-pk="gabung-simpan">${esc(tr('Simpan sebagai klip'))}</button>` });
}

function dialogTemplat(d) {
  const item = ambilItemTerbuka(d.id);
  if (!item) return bingkaiDialog(tr('Pakai templat'), `<p>${esc(tr('Templat tidak ditemukan.'))}</p>`);
  const vars = ekstrakVariabelTemplat(item.konten);
  const nilai = d.nilai || {};
  const hasil = renderTemplat(item.konten, nilai, { clipboard: nilai.clipboard || '', locale: LOKALE() });
  return bingkaiDialog(tr('Pakai templat'), `
    <p class="pk-sub">${esc(tr('Isi variabel sebelum menyalin. {{tanggal}} dan {{waktu}} terisi otomatis.'))}</p>
    <form id="pk-form-templat" data-pk-form="pakai-templat" data-id="${esc(item.id)}">
      ${vars.length ? vars.map(v => `<label class="pk-field"><span>{{${esc(v)}}}</span><span class="pk-input-row"><input class="pk-input" name="var-${esc(v)}" value="${esc(nilai[v] || '')}" placeholder="${esc(v === 'clipboard' ? tr('Baca dari clipboard') : v === 'nama' ? tr('Nama penerima') : '')}">${v === 'clipboard' ? `<button type="button" class="pk-btn" data-pk="templat-baca-clipboard">${esc(tr('Baca'))}</button>` : ''}</span></label>`).join('') : `<p class="pk-meta">${esc(tr('Templat ini tidak memiliki variabel.'))}</p>`}
    </form>
    <h3>${esc(tr('Pratinjau'))}</h3><pre class="pk-preview" id="pk-templat-preview">${esc(teksPendek(hasil.teks, 12000) || '—')}</pre>`, { kaki: `<button class="pk-btn" data-pk="tutup-dialog">${esc(tr('Batal'))}</button><button class="pk-btn" data-pk="templat-salin" data-id="${esc(item.id)}">${esc(tr('Salin hasil'))}</button><button class="pk-btn pri" type="submit" form="pk-form-templat">${esc(tr('Simpan sebagai klip'))}</button>` });
}

function dialogPin(d) {
  const baru = d.mode === 'buat' || d.mode === 'lindungi';
  return bingkaiDialog(d.mode === 'buka' ? tr('Buka koleksi terproteksi') : tr('Proteksi koleksi dengan PIN'), `
    <form id="pk-form-pin" data-pk-form="pin" data-mode="${esc(d.mode)}" data-id="${esc(d.id || '')}">
      ${baru ? `<p class="pk-sub">${esc(tr('PIN 4–12 karakter. Isi dan judul item akan dienkripsi; lupa PIN berarti tidak dapat memulihkan isi.'))}</p>` : `<p class="pk-sub">${esc(tr('Masukkan PIN untuk membuka koleksi ini.'))}</p>`}
      <label class="pk-field"><span>PIN</span><input class="pk-input" type="password" name="pin" inputmode="text" minlength="4" maxlength="12" autocomplete="${baru ? 'new-password' : 'current-password'}" required autofocus></label>
      ${baru ? `<label class="pk-field"><span>${esc(tr('Ulangi PIN'))}</span><input class="pk-input" type="password" name="pin2" minlength="4" maxlength="12" autocomplete="new-password" required></label>` : ''}
      ${d.galat ? `<p class="pk-error" role="alert">${esc(d.galat)}</p>` : ''}
    </form>
    ${d.mode === 'buka' && d.biometrik ? `<button class="pk-btn" data-pk="buka-biometrik" data-id="${esc(d.id)}">${esc(tr('Gunakan biometrik'))}</button>` : ''}`, {
    kaki: `<button class="pk-btn" data-pk="tutup-dialog">${esc(tr('Batal'))}</button><button class="pk-btn pri" type="submit" form="pk-form-pin">${esc(baru ? tr('Proteksi') : tr('Buka'))}</button>`,
  });
}

function dialogNamaKoleksi(d) {
  const k = d.id ? ambilStatePapan().koleksi.find(x => x.id === d.id) : null;
  return bingkaiDialog(k ? tr('Ubah nama koleksi') : tr('Koleksi baru'), `
    <form id="pk-form-nama" data-pk-form="nama-koleksi" data-id="${esc(d.id || '')}">
      <label class="pk-field"><span>${esc(tr('Nama koleksi'))}</span><input class="pk-input" name="nama" maxlength="80" value="${esc(k?.nama || '')}" required autofocus placeholder="${esc(tr('mis. Alamat & tautan kerja'))}"></label>
      ${!k ? `<label class="pk-checkline"><input type="checkbox" name="proteksi"> ${esc(tr('Langsung proteksi dengan PIN'))}</label>` : ''}
      ${d.galat ? `<p class="pk-error" role="alert">${esc(d.galat)}</p>` : ''}
    </form>`, { kaki: `<button class="pk-btn" data-pk="tutup-dialog">${esc(tr('Batal'))}</button><button class="pk-btn pri" type="submit" form="pk-form-nama">${esc(tr('Simpan'))}</button>` });
}

function dialogPilihKoleksi(d) {
  const st = ambilStatePapan();
  const ids = d.ids || (d.id ? [d.id] : []);
  const multi = ids.length > 1;
  const item = ids.length === 1 ? ambilItemTerbuka(ids[0]) : null;
  return bingkaiDialog(tr('Tambah ke koleksi'), `
    <form id="pk-form-pilih-koleksi" data-pk-form="pilih-koleksi" data-ids="${esc(ids.join(','))}">
      ${multi ? `<p class="pk-sub">${esc(tr('Centang koleksi untuk menambahkan semua item terpilih.'))}</p>` : ''}
      ${st.koleksi.length ? st.koleksi.map(k => {
        const status = statusKoleksi(k.id);
        const cek = !multi && item ? (item.koleksi || []).includes(k.id) : false;
        return `<label class="pk-checkline pk-collection-check"><input type="checkbox" name="kol-${esc(k.id)}" ${cek ? 'checked' : ''} ${k.terkunci && !status.terbuka ? 'disabled' : ''}> <span>${esc(k.nama)} ${k.terkunci ? '🔒' : ''}</span><small>${esc(k.terkunci && !status.terbuka ? tr('terkunci') : '')}</small></label>`;
      }).join('') : `<p class="pk-meta">${esc(tr('Belum ada koleksi.'))}</p>`}
      <button type="button" class="pk-btn" data-pk="koleksi-baru" data-lanjut-pilih="1" data-ids="${esc(ids.join(','))}">${esc(tr('Koleksi baru'))}</button>
    </form>`, { kaki: `<button class="pk-btn" data-pk="tutup-dialog">${esc(tr('Batal'))}</button><button class="pk-btn pri" type="submit" form="pk-form-pilih-koleksi">${esc(tr('Terapkan'))}</button>` });
}

function dialogEkspor(d) {
  const wajibEnkripsi = ambilStatePapan().koleksi.some(k => k.terkunci);
  const terenkripsi = wajibEnkripsi || (d.terenkripsi !== undefined ? d.terenkripsi : true);
  return bingkaiDialog(tr('Ekspor Papan Klip'), `
    <form id="pk-form-ekspor" data-pk-form="ekspor">
      <p class="pk-sub">${esc(tr('Cadangan memuat semua klip, templat, koleksi, dan setelan. Koleksi terproteksi harus dibuka dahulu.'))}</p>
      <label class="pk-checkline"><input type="checkbox" name="terenkripsi" ${terenkripsi ? 'checked' : ''} ${wajibEnkripsi ? 'disabled' : ''}> ${esc(tr('Enkripsi dengan frasa sandi'))}</label>
      ${wajibEnkripsi ? `<p class="pk-sub" role="note">${esc(tr('Koleksi terproteksi mewajibkan cadangan terenkripsi.'))}</p>` : ''}
      <label class="pk-field"><span>${esc(tr('Frasa sandi'))}</span><input class="pk-input" type="password" name="frasa" minlength="8" autocomplete="new-password"></label>
      ${d.galat ? `<p class="pk-error" role="alert">${esc(d.galat)}</p>` : ''}
    </form>`, { kaki: `<button class="pk-btn" data-pk="tutup-dialog">${esc(tr('Batal'))}</button><button class="pk-btn pri" type="submit" form="pk-form-ekspor">${esc(tr('Unduh cadangan'))}</button>` });
}

function dialogImpor(d) {
  return bingkaiDialog(tr('Impor Papan Klip'), `
    <form id="pk-form-impor" data-pk-form="impor">
      <label class="pk-field"><span>${esc(tr('Berkas cadangan'))}</span><input class="pk-input" type="file" name="berkas" accept=".json,.hara,application/json" required></label>
      <label class="pk-field"><span>${esc(tr('Frasa sandi (jika terenkripsi)'))}</span><input class="pk-input" type="password" name="frasa" autocomplete="current-password"></label>
      <label class="pk-field"><span>${esc(tr('Mode'))}</span><select class="pk-input" name="mode"><option value="gabung">${esc(tr('Gabungkan tanpa duplikat'))}</option><option value="ganti">${esc(tr('Ganti semua data'))}</option></select></label>
      ${d.galat ? `<p class="pk-error" role="alert">${esc(d.galat)}</p>` : ''}
    </form>`, { kaki: `<button class="pk-btn" data-pk="tutup-dialog">${esc(tr('Batal'))}</button><button class="pk-btn pri" type="submit" form="pk-form-impor">${esc(tr('Impor'))}</button>` });
}

function dialogFrasa(d) {
  const mode = d.mode;
  const judul = mode === 'aktifkan' ? tr('Aktifkan enkripsi lokal') : mode === 'ganti' ? tr('Ganti frasa sandi') : tr('Matikan enkripsi lokal');
  return bingkaiDialog(judul, `
    <form id="pk-form-frasa" data-pk-form="frasa" data-mode="${esc(mode)}">
      <p class="pk-sub">${esc(mode === 'aktifkan' ? tr('Frasa minimal 8 karakter. Hara tidak dapat memulihkan data jika frasa hilang.') : tr('Masukkan frasa yang berlaku untuk memverifikasi perubahan.'))}</p>
      ${mode !== 'aktifkan' ? `<label class="pk-field"><span>${esc(tr('Frasa saat ini'))}</span><input class="pk-input" type="password" name="lama" autocomplete="current-password" required></label>` : ''}
      ${mode !== 'matikan' ? `<label class="pk-field"><span>${esc(tr('Frasa baru'))}</span><input class="pk-input" type="password" name="baru" minlength="8" autocomplete="new-password" required></label><label class="pk-field"><span>${esc(tr('Ulangi frasa baru'))}</span><input class="pk-input" type="password" name="baru2" minlength="8" autocomplete="new-password" required></label>` : ''}
      ${d.galat ? `<p class="pk-error" role="alert">${esc(d.galat)}</p>` : ''}
    </form>`, { kaki: `<button class="pk-btn" data-pk="tutup-dialog">${esc(tr('Batal'))}</button><button class="pk-btn ${mode === 'matikan' ? 'danger' : 'pri'}" type="submit" form="pk-form-frasa">${esc(mode === 'matikan' ? tr('Matikan enkripsi') : tr('Simpan'))}</button>` });
}

/* ── Operasi UI ──────────────────────────────────────────────────────────── */

async function salinItem(id) {
  const item = ambilItemTerbuka(id);
  if (!item || item.terkunci) return toast(tr('Konten terkunci'));
  if (wajibTerungkap(item)) return;
  const teks = await salinKlip(id);
  if (teks === null) return toast(tr('Konten terkunci'));
  const ok = await tulisClipboardTeks(teks);
  toast(ok ? tr('Disalin ke clipboard') : tr('Gagal menyalin ke clipboard'));
}

async function ambilDariClipboard({ sunting = false } = {}) {
  if (!dukungBacaClipboard()) {
    bukaDialog({ jenis: 'editor', konten: '', galat: tr('Browser tidak dapat membaca clipboard. Tempel teks pada kolom isi.') });
    return;
  }
  try {
    const teks = await bacaClipboardTeks();
    if (!String(teks || '').trim()) {
      toast(tr('Clipboard kosong'));
      return;
    }
    if (sunting) {
      bukaEditor('', { konten: teks, judul: '' });
      return;
    }
    const r = await tambahKlip(teks, { sumber: { jenis: 'clipboard', aplikasi: 'Android/Web' }, manualClipboard: true });
    if (!r.disimpan) return toast(r.alasan === 'dikecualikan' ? tr('Tipe klip ini dikecualikan di setelan.') : tr('Perekaman sedang dijeda'));
    if ((r.sensitif || []).length) toast(tr('Klip sensitif terdeteksi — pratinjau disamarkan'));
    else toast(r.duplikat ? tr('Sudah ada — jumlah pemakaian diperbarui') : tr('Klip disimpan'));
    renderUlang();
  } catch (e) {
    bukaDialog({ jenis: 'editor', konten: '', galat: e?.message || tr('Tidak dapat membaca clipboard. Tempel teks secara manual.') });
  }
}

function bukaEditor(id = '', opsi = {}) {
  const item = id ? ambilItemTerbuka(id) : null;
  if (item && wajibTerungkap(item)) return;
  bukaDialog({ jenis: 'editor', id, templat: !!opsi.templat || !!item?.adalahTemplat, konten: opsi.konten, judul: opsi.judul });
}

function bukaAksi(id, langkahAwal = []) {
  const item = ambilItemTerbuka(id);
  if (!item || item.terkunci) return toast(tr('Buka kunci koleksi terlebih dahulu'));
  if (wajibTerungkap(item)) return;
  ui.rantai = { id, langkah: langkahAwal.map(x => ({ id: x, opsi: { ...ui.opsiAksi } })) };
  bukaDialog({ jenis: 'aksi', id, langkah: ui.rantai.langkah });
}

function dialogAksiAktif() {
  return ui.dialog && ui.dialog.jenis === 'aksi' ? ui.dialog : null;
}

function tambahLangkahAksi(aksiId) {
  const d = dialogAksiAktif();
  if (!d) return;
  const opsi = { ...ui.opsiAksi };
  d.langkah.push({ id: aksiId, opsi });
  gambarDialog();
}

async function bukaPakaiTemplat(id) {
  const item = ambilItemTerbuka(id);
  if (!item || item.terkunci) return toast(tr('Buka kunci koleksi terlebih dahulu'));
  if (wajibTerungkap(item)) return;
  const nilai = {};
  const vars = ekstrakVariabelTemplat(item.konten);
  if (vars.includes('clipboard')) {
    try { nilai.clipboard = await bacaClipboardTeks(); } catch { nilai.clipboard = ''; }
  }
  bukaDialog({ jenis: 'templat', id, nilai });
}

function tampilkanKonfirmasi(d) {
  bukaDialog({ jenis: 'konfirmasi', ...d });
}

function dataForm(form) {
  const fd = new FormData(form);
  const obj = {};
  for (const [k, v] of fd.entries()) obj[k] = v;
  return obj;
}

/* ── Penangan form ───────────────────────────────────────────────────────── */

async function tanganiForm(form) {
  const jenis = form.dataset.pkForm;
  const data = dataForm(form);
  try {
    if (jenis === 'buka-global') {
      try {
        await muatPapanKlip({ frasa: data.frasa });
        ui.terkunciGlobal = false;
        ui.galatMuat = '';
        ui.siap = true;
        renderUlang();
        prosesShareTertunda().catch(() => {});
        if (ui.mintaAmbil && !ui.terkunciGlobal) {
          ui.mintaAmbil = false;
          setTimeout(() => ambilDariClipboard(), 0);
        }
      } catch (e) {
        ui.galatMuat = e?.message || tr('Gagal membuka Papan Klip');
        renderUlang();
      }
      return;
    }
    if (jenis === 'simpan-baru' || jenis === 'simpan-edit') {
      const konten = data.konten || '';
      const tag = String(data.tag || '').split(',').map(x => x.trim()).filter(Boolean);
      if (jenis === 'simpan-baru') {
        const r = await tambahKlip(konten, { judul: data.judul || '', tag, adalahTemplat: form.dataset.templat === '1', sumber: { jenis: 'manual' }, paksa: true });
        if (!r.disimpan) throw new Error(tr('Klip tidak disimpan.'));
        if ((r.sensitif || []).length) toast(tr('Klip sensitif terdeteksi'));
        else toast(tr('Klip disimpan'));
      } else {
        await perbaruiKlip(form.dataset.id, { judul: data.judul || '', konten, tag });
        toast(tr('Klip diperbarui'));
      }
      tutupDialog();
      renderUlang();
      return;
    }
    if (jenis === 'pin') {
      const mode = form.dataset.mode;
      const id = form.dataset.id;
      const pin = data.pin || '';
      if (mode === 'buat' || mode === 'lindungi') {
        if (pin.length < 4) throw new Error(tr('PIN minimal 4 karakter.'));
        if (pin !== data.pin2) throw new Error(tr('PIN tidak sama.'));
      }
      if (mode === 'lindungi') await lindungiKoleksi(id, pin);
      else if (mode === 'buka') await bukaKoleksi(id, pin);
      else if (mode === 'buat') {
        const k = await buatKoleksi(ui.dialog?.nama || tr('Koleksi terproteksi'), { pin });
        if (ui.dialog?.lanjutPilih && ui.dialog?.itemIds) {
          for (const itemId of ui.dialog.itemIds) await aturKeanggotaanKoleksi(itemId, k.id, true);
        }
      }
      tutupDialog();
      renderUlang();
      toast(mode === 'buka' ? tr('Koleksi dibuka') : tr('Koleksi terproteksi'));
      return;
    }
    if (jenis === 'nama-koleksi') {
      const id = form.dataset.id;
      if (id) {
        await gantiNamaKoleksi(id, data.nama);
      } else if (data.proteksi) {
        ui.dialog.nama = data.nama;
        ui.dialog.jenis = 'pin';
        ui.dialog.mode = 'buat';
        ui.fokusDialog = true;
        gambarDialog();
        return;
      } else {
        const k = await buatKoleksi(data.nama);
        if (ui.dialog?.lanjutPilih && Array.isArray(ui.dialog.itemIds)) {
          for (const itemId of ui.dialog.itemIds) await aturKeanggotaanKoleksi(itemId, k.id, true);
        }
      }
      tutupDialog();
      renderUlang();
      return;
    }
    if (jenis === 'pilih-koleksi') {
      const ids = String(form.dataset.ids || '').split(',').filter(Boolean);
      const st = ambilStatePapan();
      const multi = ids.length > 1;
      for (const kid of st.koleksi) {
        const dicentang = !!data['kol-' + kid.id];
        if (multi && !dicentang) continue; /* multi-pilih hanya menambah, bukan menghapus massal */
        for (const itemId of ids) {
          const item = ambilItemTerbuka(itemId);
          if (!item) continue;
          const sudah = (item.koleksi || []).includes(kid.id);
          if (dicentang !== sudah) await aturKeanggotaanKoleksi(itemId, kid.id, dicentang);
        }
      }
      tutupDialog();
      renderUlang();
      toast(tr('Koleksi diperbarui'));
      return;
    }
    if (jenis === 'pakai-templat') {
      const id = form.dataset.id;
      const item = ambilItemTerbuka(id);
      const nilai = {};
      for (const [k, v] of Object.entries(data)) if (k.startsWith('var-')) nilai[k.slice(4)] = v;
      const hasil = renderTemplat(item.konten, nilai, { clipboard: nilai.clipboard || '', locale: LOKALE() });
      const r = await tambahKlip(hasil.teks, { judul: item.judul, sumber: { jenis: 'templat', judul: item.judul }, tanpaDedup: true, paksa: true });
      await catatPemakaianKlip(id);
      tutupDialog();
      renderUlang();
      toast(r.item ? tr('Hasil templat disimpan') : tr('Gagal menyimpan'));
      return;
    }
    if (jenis === 'ekspor') {
      const terenkripsi = !!form.elements.terenkripsi?.checked;
      if (ui.dialog) ui.dialog.terenkripsi = terenkripsi;
      const frasa = data.frasa || '';
      const isi = await eksporPapanKlip({ terenkripsi, frasa });
      const nama = `hara-papan-klip-${new Date().toISOString().slice(0, 10)}${terenkripsi ? '-terenkripsi' : ''}.json`;
      await simpanBerkasPerangkat(nama, isi, 'application/json');
      tutupDialog();
      toast(tr('Cadangan diunduh'));
      return;
    }
    if (jenis === 'impor') {
      const file = form.elements.berkas?.files?.[0];
      if (!file) throw new Error(tr('Pilih berkas cadangan.'));
      const teks = await bacaBerkasTeks(file);
      const hasil = await imporPapanKlip(teks, { frasa: data.frasa || '', mode: data.mode === 'ganti' ? 'ganti' : 'gabung' });
      tutupDialog();
      ui.pilih.clear();
      renderUlang();
      toast(tr('Impor selesai: {n} item', { n: hasil.total }));
      return;
    }
    if (jenis === 'frasa') {
      const mode = form.dataset.mode;
      if (mode === 'aktifkan') {
        if (data.baru !== data.baru2) throw new Error(tr('Frasa tidak sama.'));
        await pasangEnkripsiLokal(data.baru);
        toast(tr('Enkripsi lokal aktif'));
      } else if (mode === 'ganti') {
        if (data.baru !== data.baru2) throw new Error(tr('Frasa tidak sama.'));
        await gantiFrasaLokal(data.lama, data.baru);
        toast(tr('Frasa diganti'));
      } else {
        await matikanEnkripsiLokal(data.lama);
        toast(tr('Enkripsi lokal dimatikan'));
      }
      tutupDialog();
      renderUlang();
      return;
    }
  } catch (e) {
    if (ui.dialog && (ui.dialog.jenis === 'pin' || ui.dialog.jenis === 'frasa' || ui.dialog.jenis === 'ekspor' || ui.dialog.jenis === 'impor' || ui.dialog.jenis === 'nama-koleksi')) {
      ui.dialog.galat = e?.message || String(e);
      gambarDialog();
      return;
    }
    toast(e?.message || String(e));
  }
}

function perbaruiPratinjauGabung() {
  const d = ui.dialog;
  const prev = document.getElementById('pk-gabung-preview');
  if (!d || d.jenis !== 'gabung' || !prev) return;
  const items = d.ids.map(id => ambilItemTerbuka(id)).filter(Boolean);
  const sel = document.getElementById('pk-gabung-pemisah')?.value;
  const peta = { baris: '\n', 'baris-kosong': '\n\n', koma: ', ', spasi: ' ', tab: '\t' };
  const pemisah = sel === 'kustom' ? (document.getElementById('pk-gabung-kustom')?.value || '') : (peta[sel] ?? '\n');
  prev.textContent = teksPendek(gabungkanKlip(items, pemisah), 10000) || '—';
}

function bacaBerkasTeks(file) {
  if (file && typeof file.text === 'function') return file.text();
  return new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onload = () => resolve(String(fr.result || ''));
    fr.onerror = () => reject(fr.error || new Error('Gagal membaca berkas'));
    fr.readAsText(file);
  });
}

/* ── Delegasi klik ───────────────────────────────────────────────────────── */

export function pasangEventPapanKlip() {
  if (typeof document === 'undefined' || document.__pkEventTerpasang) return;
  document.__pkEventTerpasang = true;

  document.addEventListener('click', async e => {
    const b = e.target.closest('[data-pk]');
    if (!b) return;
    const aksi = b.dataset.pk;
    const id = b.dataset.id || '';
    const muatUlang = () => renderUlang();
    try {
      if (aksi === 'tutup-dialog') return tutupDialog();
      if (aksi === 'muat-ulang') { ui.galatMuat = ''; ui.siap = false; ui.terkunciGlobal = false; return muatUlang(); }
      if (aksi === 'latar-dialog') { if (e.target === b) tutupDialog(); return; }
      if (aksi === 'tab') { ui.tab = b.dataset.tab; ui.modePilih = false; ui.pilih.clear(); return renderUlang({ gulir: 0 }); }
      if (aksi === 'ambil') return await ambilDariClipboard();
      if (aksi === 'ambil-sunting') return await ambilDariClipboard({ sunting: true });
      if (aksi === 'tempel-clipboard') {
        try {
          const t = await bacaClipboardTeks();
          const ta = document.getElementById('pk-editor-konten');
          if (ta) { ta.value = t; ta.dispatchEvent(new Event('input', { bubbles: true })); }
        } catch (e) { toast(e?.message || tr('Gagal membaca clipboard')); }
        return;
      }
      if (aksi === 'manual') return bukaEditor();
      if (aksi === 'salin') return await salinItem(id);
      if (aksi === 'detail') return bukaDialog({ jenis: 'detail', id });
      if (aksi === 'edit') return bukaEditor(id);
      if (aksi === 'aksi') return bukaAksi(id);
      if (aksi === 'aksi-tipe') return bukaAksi(id, [b.dataset.aksi]);
      if (aksi === 'pin') { await togglePinKlip(id); return muatUlang(); }
      if (aksi === 'ungkap') {
        if (ui.ungkap.has(id)) ui.ungkap.delete(id); else ui.ungkap.add(id);
        return muatUlang();
      }
      if (aksi === 'ungkap-detail') {
        ui.ungkap.add(id);
        gambarDialog();
        return;
      }
      if (aksi === 'buka-tautan' || aksi === 'buka-email' || aksi === 'buka-telepon') {
        const item = ambilItemTerbuka(id);
        if (!item || item.terkunci || itemTersensor(item)) return toast(tr('Tampilkan isi terlebih dahulu'));
        const isi = item.konten.trim();
        let tujuan = '';
        if (aksi === 'buka-tautan') {
          try {
            const u = new URL(isi);
            if (u.protocol === 'http:' || u.protocol === 'https:') tujuan = u.href;
          } catch { /* URL tidak valid */ }
        } else if (aksi === 'buka-email' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(isi)) {
          tujuan = 'mailto:' + encodeURIComponent(isi);
        } else if (aksi === 'buka-telepon') {
          tujuan = 'tel:' + encodeURIComponent(isi);
        }
        if (!tujuan) return toast(tr('Tautan tidak valid'));
        const w = window.open(tujuan, '_blank', 'noopener,noreferrer');
        if (w) { try { w.opener = null; } catch { /* abaikan */ } }
        return;
      }
      if (aksi === 'duplikat') {
        const item = ambilItemTerbuka(id);
        if (wajibTerungkap(item)) return;
        await duplikatKlip(id); toast(tr('Klip diduplikasi')); return muatUlang();
      }
      if (aksi === 'hapus') {
        const item = ambilItemTerbuka(id);
        return tampilkanKonfirmasi({ judul: tr('Hapus klip'), pesan: tr('Hapus “{judul}”? Tindakan ini tidak dapat diurungkan.', { judul: judulTampil(item) }), labelYa: tr('Hapus'), bahaya: true, konteks: { jenis: 'hapus-item', id } });
      }
      if (aksi === 'pilih-item') {
        if (ui.pilih.has(id)) ui.pilih.delete(id); else ui.pilih.add(id);
        return muatUlang();
      }
      if (aksi === 'mode-pilih') { ui.modePilih = true; return muatUlang(); }
      if (aksi === 'pilih-tutup') { ui.modePilih = false; ui.pilih.clear(); return muatUlang(); }
      if (aksi === 'pilih-semua') {
        const items = itemTersaring();
        const semua = items.every(i => ui.pilih.has(i.id));
        items.forEach(i => semua ? ui.pilih.delete(i.id) : ui.pilih.add(i.id));
        return muatUlang();
      }
      if (aksi === 'hapus-pilihan') {
        return tampilkanKonfirmasi({ judul: tr('Hapus klip terpilih'), pesan: tr('Hapus {n} klip? Tindakan ini tidak dapat diurungkan.', { n: ui.pilih.size }), labelYa: tr('Hapus'), bahaya: true, konteks: { jenis: 'hapus-pilihan' } });
      }
      if (aksi === 'gabung-buka') {
        const ids = [...ui.pilih];
        const items = ids.map(x => ambilItemTerbuka(x)).filter(Boolean);
        if (items.some(x => x.terkunci)) return toast(tr('Buka semua item terproteksi sebelum menggabungkan.'));
        if (items.some(x => wajibTerungkap(x))) return;
        return bukaDialog({ jenis: 'gabung', ids });
      }
      if (aksi === 'antrean-tambah-pilihan') {
        await tambahAntrean([...ui.pilih]);
        ui.modePilih = false; ui.pilih.clear();
        toast(tr('Ditambahkan ke antrean'));
        return muatUlang();
      }
      if (aksi === 'koleksi-pilih') return bukaDialog({ jenis: 'pilih-koleksi', ids: [...ui.pilih] });
      if (aksi === 'pilih-koleksi-item') return bukaDialog({ jenis: 'pilih-koleksi', id, ids: [id] });
      if (aksi === 'gabung-geser') {
        const d = ui.dialog; const i = Number(b.dataset.indeks); const j = i + Number(b.dataset.arah);
        if (j >= 0 && j < d.ids.length) { const [x] = d.ids.splice(i, 1); d.ids.splice(j, 0, x); gambarDialog(); }
        return;
      }
      if (aksi === 'gabung-salin' || aksi === 'gabung-simpan') {
        const d = ui.dialog;
        const items = d.ids.map(x => ambilItemTerbuka(x)).filter(Boolean);
        const sel = document.getElementById('pk-gabung-pemisah')?.value;
        const peta = { baris: '\n', 'baris-kosong': '\n\n', koma: ', ', spasi: ' ', tab: '\t' };
        const pemisah = sel === 'kustom' ? (document.getElementById('pk-gabung-kustom')?.value || '') : (peta[sel] ?? '\n');
        if (aksi === 'gabung-salin') {
          const ok = await tulisClipboardTeks(gabungkanKlip(items, pemisah));
          toast(ok ? tr('Hasil gabungan disalin') : tr('Gagal menyalin'));
        } else {
          await gabungKlip(d.ids, { pemisah });
          tutupDialog(); ui.modePilih = false; ui.pilih.clear(); toast(tr('Gabungan disimpan')); muatUlang();
        }
        return;
      }
      if (aksi === 'toggle-pintar') { ui.pintar = !ui.pintar; return muatUlang(); }
      if (aksi === 'toggle-jeda') { await simpanPrefPapan({ jedaRekam: !ambilStatePapan().pref.jedaRekam }); return muatUlang(); }
      if (aksi === 'pref-toggle') { const k = b.dataset.kunci; await simpanPrefPapan({ [k]: !ambilStatePapan().pref[k] }); return muatUlang(); }
      if (aksi === 'templat-baru') return bukaEditor('', { templat: true });
      if (aksi === 'pakai-templat') return await bukaPakaiTemplat(id);
      if (aksi === 'jadikan-templat') {
        const item = ambilItemTerbuka(id);
        if (wajibTerungkap(item)) return;
        const menjadi = !item.adalahTemplat;
        await perbaruiKlip(id, { adalahTemplat: menjadi });
        toast(menjadi ? tr('Ditambahkan ke templat') : tr('Dihapus dari templat'));
        tutupDialog(); return muatUlang();
      }
      if (aksi === 'templat-baca-clipboard') {
        try {
          const t = await bacaClipboardTeks();
          const inp = document.querySelector('[name="var-clipboard"]');
          if (inp) { inp.value = t; inp.dispatchEvent(new Event('input', { bubbles: true })); }
        } catch (e) { toast(e.message); }
        return;
      }
      if (aksi === 'templat-salin') {
        const item = ambilItemTerbuka(id);
        const form = document.getElementById('pk-form-templat');
        const nilai = {};
        if (form) for (const [k, v] of new FormData(form).entries()) if (k.startsWith('var-')) nilai[k.slice(4)] = v;
        const hasil = renderTemplat(item.konten, nilai, { clipboard: nilai.clipboard || '', locale: LOKALE() });
        const ok = await tulisClipboardTeks(hasil.teks);
        if (ok) await catatPemakaianKlip(id);
        toast(ok ? tr('Hasil templat disalin') : tr('Gagal menyalin'));
        return;
      }
      if (aksi === 'aksi-tambah') return tambahLangkahAksi(b.dataset.aksi);
      if (aksi === 'aksi-hapus-langkah') { const d = dialogAksiAktif(); d.langkah.splice(Number(b.dataset.indeks), 1); return gambarDialog(); }
      if (aksi === 'aksi-undo') { const d = dialogAksiAktif(); d.langkah.pop(); return gambarDialog(); }
      if (aksi === 'aksi-reset') { const d = dialogAksiAktif(); d.langkah = []; return gambarDialog(); }
      if (aksi === 'aksi-salin' || aksi === 'aksi-simpan-baru' || aksi === 'aksi-ganti') {
        const d = dialogAksiAktif();
        const item = ambilItemTerbuka(d.id);
        const hasil = terapkanRantaiAksi(item.konten, d.langkah);
        if (!hasil.ok) return toast(hasil.galat);
        if (aksi === 'aksi-salin') { const ok = await tulisClipboardTeks(hasil.teks); toast(ok ? tr('Hasil disalin') : tr('Gagal menyalin')); }
        else if (aksi === 'aksi-simpan-baru') {
          await tambahKlip(hasil.teks, { judul: `${item.judul} · ${tr('hasil')}`, sumber: { jenis: 'aksi', judul: item.judul }, tanpaDedup: true, paksa: true });
          tutupDialog(); toast(tr('Hasil disimpan sebagai klip baru')); muatUlang();
        } else {
          const sebelum = { konten: item.konten, judul: item.judul, tipe: item.tipe };
          await perbaruiKlip(d.id, { konten: hasil.teks });
          tutupDialog();
          muatUlang();
          toast(tr('Klip asli diperbarui — versi lama disimpan'), {
            label: tr('Urungkan'),
            cb: () => {
              perbaruiKlip(d.id, sebelum)
                .then(() => { renderUlang(); toast(tr('Perubahan dikembalikan')); })
                .catch(e => toast(e?.message || String(e)));
            },
          }, 6000);
        }
        return;
      }
      if (aksi === 'editor-aksi') { const idEdit = b.dataset.id; tutupDialog(); return bukaAksi(idEdit); }
      if (aksi === 'buka-koleksi-item') {
        const item = ambilItemTerbuka(id);
        const kid = (item.koleksi || []).find(x => statusKoleksi(x)?.terkunci && !statusKoleksi(x)?.terbuka);
        if (!kid) return toast(tr('Koleksi sudah terbuka'));
        const k = ambilStatePapan().koleksi.find(x => x.id === kid);
        return bukaDialog({ jenis: 'pin', mode: 'buka', id: kid, biometrik: !!k?.biometrik });
      }
      if (aksi === 'buka-koleksi') {
        const k = ambilStatePapan().koleksi.find(x => x.id === id);
        return bukaDialog({ jenis: 'pin', mode: 'buka', id, biometrik: !!k?.biometrik });
      }
      if (aksi === 'buka-biometrik') {
        await bukaKoleksiBiometrik(id);
        tutupDialog(); toast(tr('Koleksi dibuka')); return muatUlang();
      }
      if (aksi === 'kunci-koleksi') { kunciKoleksi(id); samarkanSemua(); toast(tr('Koleksi dikunci')); return muatUlang(); }
      if (aksi === 'kunci-sekarang') { kunciSesiPapan(); ui.ungkap.clear(); ui.siap = false; ui.terkunciGlobal = true; return muatUlang(); }
      if (aksi === 'lindungi-koleksi') return bukaDialog({ jenis: 'pin', mode: 'lindungi', id });
      if (aksi === 'biometrik-koleksi') { await siapkanBiometrikKoleksi(id); toast(tr('Biometrik diaktifkan')); return muatUlang(); }
      if (aksi === 'koleksi-baru') return bukaDialog({ jenis: 'nama-koleksi', lanjutPilih: b.dataset.lanjutPilih === '1', itemIds: b.dataset.ids ? b.dataset.ids.split(',').filter(Boolean) : [] });
      if (aksi === 'ganti-nama-koleksi') return bukaDialog({ jenis: 'nama-koleksi', id });
      if (aksi === 'hapus-koleksi') {
        const k = ambilStatePapan().koleksi.find(x => x.id === id);
        return tampilkanKonfirmasi({ judul: tr('Hapus koleksi'), pesan: tr('Hapus koleksi “{nama}”? Klip di dalamnya tidak dihapus.', { nama: k?.nama || '' }), labelYa: tr('Hapus'), bahaya: true, konteks: { jenis: 'hapus-koleksi', id } });
      }
      if (aksi === 'filter-koleksi' || aksi === 'filter-auto') {
        ui.tab = 'semua';
        ui.koleksi = id;
        ui.tipe = 'semua';
        return muatUlang();
      }
      if (aksi === 'antrean-berikutnya') {
        const kandidat = kandidatAntreanBerikutnya();
        if (kandidat && itemTersensor(kandidat)) {
          return tampilkanKonfirmasi({
            judul: tr('Konten sensitif'),
            pesan: tr('Klip berikutnya disamarkan. Tampilkan dan salin?'),
            labelYa: tr('Tampilkan & salin'),
            konteks: { jenis: 'antrean-sensitif', id: kandidat.id },
          });
        }
        return await salinBerikutnyaAntrean();
      }
      if (aksi === 'antrean-hapus') { await hapusAntrean(id); return muatUlang(); }
      if (aksi === 'antrean-naik') { await geserAntrean(id, -1); return muatUlang(); }
      if (aksi === 'antrean-turun') { await geserAntrean(id, 1); return muatUlang(); }
      if (aksi === 'antrean-kosong') { await hapusSemuaAntreanUI(); return muatUlang(); }
      if (aksi === 'aktifkan-enkripsi') return bukaDialog({ jenis: 'frasa', mode: 'aktifkan' });
      if (aksi === 'ganti-frasa') return bukaDialog({ jenis: 'frasa', mode: 'ganti' });
      if (aksi === 'matikan-enkripsi') return bukaDialog({ jenis: 'frasa', mode: 'matikan' });
      if (aksi === 'ekspor') return bukaDialog({ jenis: 'ekspor' });
      if (aksi === 'impor') return bukaDialog({ jenis: 'impor' });
      if (aksi === 'hapus-semua') return tampilkanKonfirmasi({ judul: tr('Hapus semua data'), pesan: tr('Semua klip, templat, koleksi, dan antrean akan dihapus permanen.'), labelYa: tr('Hapus semua'), bahaya: true, konteks: { jenis: 'hapus-semua' } });
      if (aksi === 'integrasi-catatan' || aksi === 'integrasi-tugas' || aksi === 'integrasi-bookmark' || aksi === 'integrasi-asisten' || aksi === 'bagikan') {
        const item = ambilItemTerbuka(id);
        if (!item || item.terkunci) return toast(tr('Konten terkunci'));
        if (wajibTerungkap(item)) return;
        if (aksi === 'integrasi-catatan') { const n = bukaSebagaiCatatan(item); if (n) tutupDialog(); return; }
        if (aksi === 'integrasi-tugas') {
          const n = integrasikanKeCatatan(item, 'tugas');
          if (n) { tutupDialog(); try { go('editor'); } catch { /* headless */ } }
          return;
        }
        if (aksi === 'integrasi-bookmark') {
          const n = integrasikanKeCatatan(item, 'bookmark');
          if (n) { tutupDialog(); try { go('editor'); } catch { /* headless */ } }
          return;
        }
        if (aksi === 'integrasi-asisten') { tutupDialog(); await kirimKlipKeAsisten(item); return; }
        await bagikanKlip(item);
        return;
      }
      if (aksi === 'pulihkan-versi') {
        await pulihkanVersiKlip(id, Number(b.dataset.indeks));
        tutupDialog(); toast(tr('Versi dipulihkan')); return muatUlang();
      }
      if (aksi === 'konfirmasi-ya') return await jalankanKonfirmasi();
    } catch (err) {
      toast(err?.message || String(err));
    }
  });

  document.addEventListener('submit', e => {
    const form = e.target.closest('[data-pk-form]');
    if (!form) return;
    e.preventDefault();
    tanganiForm(form);
  });

  document.addEventListener('input', e => {
    if (e.target.id === 'pk-cari') {
      ui.kueri = e.target.value;
      segarkanDaftarSaja();
    }
    if (e.target.id === 'pk-editor-konten') {
      const stat = document.getElementById('pk-editor-stat');
      if (stat) stat.textContent = tr('{n} karakter', { n: hitungStatistik(e.target.value).karakter });
    }
    if (e.target.closest?.('#pk-form-templat')) {
      const form = document.getElementById('pk-form-templat');
      const item = ui.dialog?.id ? ambilItemTerbuka(ui.dialog.id) : null;
      const prev = document.getElementById('pk-templat-preview');
      if (form && item && prev) {
        const nilai = {};
        for (const [k, v] of new FormData(form).entries()) if (k.startsWith('var-')) nilai[k.slice(4)] = v;
        const hasil = renderTemplat(item.konten, nilai, { clipboard: nilai.clipboard || '', locale: LOKALE() });
        prev.textContent = teksPendek(hasil.teks, 12000) || '—';
      }
    }
    if ((e.target.id === 'pk-gabung-kustom' || e.target.id === 'pk-gabung-pemisah') && ui.dialog?.jenis === 'gabung') {
      perbaruiPratinjauGabung();
    }
  });

  document.addEventListener('change', async e => {
    const t = e.target;
    if (t.id === 'pk-filter-tipe') { ui.tipe = t.value; return segarkanDaftarSaja(); }
    if (t.id === 'pk-filter-koleksi') { ui.koleksi = t.value; return segarkanDaftarSaja(); }
    if (t.id === 'pk-filter-tanggal') { ui.tanggal = t.value; return segarkanDaftarSaja(); }
    if (t.id === 'pk-urut') { ui.urut = t.value; return segarkanDaftarSaja(); }
    if (t.dataset.pkPref) {
      const k = t.dataset.pkPref;
      const v = t.type === 'number' || t.tagName === 'SELECT' ? Number(t.value) : t.value;
      await simpanPrefPapan({ [k]: v });
      return;
    }
    if (t.dataset.pkEcualikan) {
      const tipe = t.dataset.pkEcualikan;
      const p = ambilStatePapan().pref;
      const set = new Set(p.tipeDikecualikan);
      if (t.checked) set.add(tipe); else set.delete(tipe);
      await simpanPrefPapan({ tipeDikecualikan: [...set] });
      return;
    }
    if (t.dataset.pkOpsi) {
      const k = t.dataset.pkOpsi;
      ui.opsiAksi[k] = t.type === 'checkbox' ? t.checked : t.value;
      if (ui.dialog?.jenis === 'aksi') {
        /* Opsi memengaruhi langkah yang sudah ada; terapkan ulang saat ini. */
        for (const l of ui.dialog.langkah) l.opsi = { ...ui.opsiAksi };
        gambarDialog();
      }
      return;
    }
    if (t.id === 'pk-gabung-pemisah') {
      const wrap = document.getElementById('pk-gabung-kustom-wrap');
      if (wrap) wrap.hidden = t.value !== 'kustom';
      perbaruiPratinjauGabung();
    }
  });

  document.addEventListener('keydown', e => {
    if (!ui.dialog) {
      const tab = e.target.closest?.('.pk-tab');
      if (tab && ['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) {
        const tabs = [...document.querySelectorAll('.pk-tab')];
        const i = tabs.indexOf(tab);
        if (i < 0) return;
        e.preventDefault();
        const j = e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1
          : (i + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
        const id = tabs[j]?.id;
        tabs[j]?.click();
        if (id) {
          const raf = typeof requestAnimationFrame === 'function' ? requestAnimationFrame : fn => setTimeout(fn, 0);
          raf(() => document.getElementById(id)?.focus());
        }
      }
      return;
    }
    if (e.key === 'Escape') { e.stopPropagation(); tutupDialog(); return; }
    if (e.key !== 'Tab') return;
    /* Jebakan fokus modal: Tab/Shift+Tab tidak boleh keluar ke latar. */
    const layer = document.getElementById('pk-dialog-layer');
    const modal = layer?.querySelector('.pk-modal');
    if (!modal) return;
    const kandidat = [...modal.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]):not([type=hidden]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')]
      .filter(el => el.getAttribute('aria-hidden') !== 'true' && !el.closest('[hidden]'));
    if (!kandidat.length) { e.preventDefault(); return; }
    const pertama = kandidat[0];
    const terakhir = kandidat[kandidat.length - 1];
    const aktif = document.activeElement;
    if (!modal.contains(aktif)) { e.preventDefault(); pertama.focus(); return; }
    if (e.shiftKey && aktif === pertama) { e.preventDefault(); terakhir.focus(); }
    else if (!e.shiftKey && aktif === terakhir) { e.preventDefault(); pertama.focus(); }
  });
}

function kandidatAntreanBerikutnya() {
  const st = ambilStatePapan();
  for (const id of st.antrean) {
    const item = ambilItemTerbuka(id);
    if (item && !item.terkunci) return item;
  }
  return null;
}

async function salinBerikutnyaAntrean() {
  const item = await ambilBerikutnyaAntrean();
  if (!item) { toast(tr('Antrean kosong')); return; }
  const ok = await tulisClipboardTeks(item.konten);
  toast(ok ? tr('Berikutnya: {judul}', { judul: judulTampil(item) }) : tr('Gagal menyalin'));
  renderUlang();
}

async function hapusSemuaAntreanUI() {
  const st = ambilStatePapan();
  for (const id of [...st.antrean]) await hapusAntrean(id);
}

async function jalankanKonfirmasi() {
  const d = ui.dialog;
  if (!d || d.jenis !== 'konfirmasi') return;
  const k = d.konteks || {};
  try {
    if (k.jenis === 'antrean-sensitif') {
      ui.ungkap.add(k.id);
      tutupDialog();
      await salinBerikutnyaAntrean();
      return;
    }
    if (k.jenis === 'hapus-item') await hapusKlip(k.id);
    else if (k.jenis === 'hapus-pilihan') {
      for (const id of [...ui.pilih]) await hapusKlip(id);
      ui.pilih.clear(); ui.modePilih = false;
    } else if (k.jenis === 'hapus-koleksi') await hapusKoleksi(k.id);
    else if (k.jenis === 'hapus-semua') { await hapusSemuaPapan(); ui.pilih.clear(); ui.modePilih = false; }
    tutupDialog();
    renderUlang();
    toast(tr('Dihapus'));
  } catch (e) {
    d.galat = e?.message || String(e);
    gambarDialog();
  }
}

function segarkanDaftarSaja() {
  const wrap = document.querySelector('.pk-main');
  if (!wrap || ui.tab !== 'semua') return renderUlang();
  const items = itemTersaring();
  const head = wrap.querySelector('.pk-list-head span');
  if (head) head.textContent = tr('{n} klip', { n: items.length });
  const lama = wrap.querySelector('#pk-daftar, .pk-empty');
  const baruHtml = renderDaftar();
  if (lama) {
    const tmp = document.createElement('div');
    tmp.innerHTML = baruHtml;
    lama.replaceWith(tmp.firstElementChild);
  }
}

/* ── Share ke Hara & save offer saat menyalin di dalam Hara ──────────────── */

function antreShareTertunda(detail) {
  if (!detail || typeof detail !== 'object') return;
  try {
    const sidik = JSON.stringify([detail.title || '', detail.text || detail.url || '']);
    if (shareTertunda.some(x => JSON.stringify([x.title || '', x.text || x.url || '']) === sidik)) return;
    shareTertunda.push(detail);
    if (shareTertunda.length > 30) shareTertunda.splice(0, shareTertunda.length - 30);
  } catch { /* abaikan payload tak serialisasi */ }
}

export async function tanganiShareKePapan(detail) {
  try {
    const st = await muatPapanKlip();
    if (!st.pref.simpanShare || st.pref.jedaRekam) return;
    const teks = detail?.text || detail?.url || '';
    if (!String(teks).trim()) return;
    const r = await tambahKlip(teks, {
      sumber: { jenis: 'share', aplikasi: 'Android', judul: detail?.title || '' },
      paksa: false,
    });
    if (!r.disimpan) return;
    toast(r.duplikat
      ? tr('Sudah ada — jumlah pemakaian diperbarui')
      : tr('Teks dari berbagi disimpan ke Papan Klip'));
  } catch (e) {
    if (e?.kode === 'PERLU_FRASE' || e?.kode === 'FRASE_SALAH') antreShareTertunda(detail);
    /* papan terkunci / diam */
  }
}

export async function prosesShareTertunda() {
  if (!shareTertunda.length) return 0;
  const semua = shareTertunda;
  shareTertunda = [];
  for (const d of semua) await tanganiShareKePapan(d);
  return semua.length;
}

export function samarkanSemua() {
  ui.ungkap.clear();
}

function teksDariPeristiwaSalin(e) {
  try {
    const dariData = e?.clipboardData?.getData?.('text/plain');
    if (dariData) return String(dariData);
  } catch { /* clipboardData dapat diblokir */ }
  const aktif = document.activeElement;
  if (aktif && (aktif.tagName === 'TEXTAREA' || (aktif.tagName === 'INPUT' && /^(text|search|url|email|tel)$/i.test(aktif.type)))) {
    const a = Number(aktif.selectionStart) || 0;
    const b = Number(aktif.selectionEnd) || 0;
    if (b > a) return String(aktif.value || '').slice(a, b);
  }
  try { return window.getSelection ? String(window.getSelection().toString() || '') : ''; }
  catch { return ''; }
}

export function pasangTawaranSimpanSaatSalin() {
  if (typeof document === 'undefined' || document.__pkCopyOffer) return;
  document.__pkCopyOffer = true;
  document.addEventListener('copy', e => {
    const tersalin = teksDariPeristiwaSalin(e);
    setTimeout(async () => {
      try {
        const st = await muatPapanKlip();
        if (!st.pref.tawarkanSaatMenyalin || st.pref.jedaRekam) return;
        const sel = tersalin || (window.getSelection ? String(window.getSelection().toString() || '') : '');
        if (!sel.trim() || sel.length > 200000) return;
        toast(tr('Simpan salinan ke Papan Klip?'), {
          label: tr('Simpan'),
          cb: () => { tambahKlip(sel, { sumber: { jenis: 'salin-hara', aplikasi: 'Hara' } }).catch(() => {}); },
        }, 5000);
      } catch { /* diam */ }
    }, 0);
  });
}

export function pasangPapanKlipGlobal() {
  pasangEventPapanKlip();
  pasangTawaranSimpanSaatSalin();
  if (typeof window !== 'undefined') {
    if (window.__pkGlobalTerpasang) return;
    window.__pkGlobalTerpasang = true;
    window.addEventListener('hara:clipboard-share', e => tanganiShareKePapan(e?.detail));
    const q = window.__haraClipboardShareQueue;
    if (Array.isArray(q) && q.length) {
      const semua = q.splice(0);
      semua.forEach(tanganiShareKePapan);
    }
    window.__haraClipboardShareAktif = true;
  }
}

/* Akses kecil untuk pengujian. */
export const __uiPapanKlip = ui;