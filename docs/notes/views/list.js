/* Layar beranda + daftar catatan.

   Catatan diarsipkan TIDAK tampil di sini (ada di layar Arsip), catatan
   yang dihapus ada di Sampah. Daftar utama bisa difilter per tag lewat
   chip tag (klik tag di mana pun = buka daftar dengan filter itu),
   per ruang, per saringan, atau langsung lewat kolom pencarian cepat inline. */
import { state } from '../../core/store.js?v=20261214100405';
import { esc, tglHari } from '../../core/dom.js?v=20261214100405';
import { rowFor } from './row.js?v=20261214100405';
import { stt } from './data.js?v=20261214100405';
import { tagDariIsi, cocokTagHierarki } from '../tags.js?v=20261214100405';
import { excerptOf } from '../note-model.js?v=20261214100405';
import { urutkanCatatan, namaUrut, urutSekarang } from '../urut.js?v=20261214100405';
import { judulJurnalHari } from '../harian.js?v=20261214100405';
import { terlihat } from '../kunci.js?v=20261214100405';
import { daftarRuang, ruangAktif, turunanRuang, modeTampilDaftar } from '../ruang.js?v=20261214100405';
import { t as tr } from '../../core/i18n.js?v=20261214100405';
import { renderSaringanBarHtml, saringCatatan, saringanAktif } from '../saringan.js?v=20261214100405';
import { renderKilasBalikHtml } from '../kilas-balik.js?v=20261214100405';
import { AMBANG_VIRTUAL, renderKartuVirtualHtml, lepaskanDaftarVirtual } from '../daftar-virtual.js?v=20261214100405';

/* ── Cache ringan pembersihan HTML untuk to-do (mencegah regex ulang) ── */
const _polosCache = new Map();
const POLOS_CACHE_MAKS = 600;

function teksPolos(html) {
  const s = html || '';
  if (!s) return '';
  const ada = _polosCache.get(s);
  if (ada !== undefined) return ada;
  const hasil = s
    .replace(/<[^>]*>/g, '')
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'")
    .replace(/[\u200b\u00a0]/g, ' ').replace(/\s+/g, ' ').trim();
  if (_polosCache.size >= POLOS_CACHE_MAKS) _polosCache.clear();
  _polosCache.set(s, hasil);
  return hasil;
}

const TODO_MAKS = 150;   /* batas tampil — sisanya tetap ada di catatannya */
const KEY_TODO_BUKA = 'hara.v1.todoDaftarBuka';
let _todoBukaCache = null;

export function todoDaftarTerbuka() {
  if (_todoBukaCache !== null) return _todoBukaCache;
  try { _todoBukaCache = localStorage.getItem(KEY_TODO_BUKA) === '1'; }
  catch { _todoBukaCache = false; }
  return _todoBukaCache;
}

export function setTodoDaftarTerbuka(buka) {
  _todoBukaCache = !!buka;
  try { localStorage.setItem(KEY_TODO_BUKA, _todoBukaCache ? '1' : '0'); } catch {}
  return _todoBukaCache;
}

export function toggleTodoDaftar() {
  return setTodoDaftarTerbuka(!todoDaftarTerbuka());
}

/* ── "Belum selesai": kumpulan todo yang belum dicentang dari semua
   catatan aktif. Satu ketukan lompat ke catatan & bloknya. ── */
export const belumSelesai = daftar =>
  daftar.filter(n => terlihat(n))
  .map(n => ({
    n,
    items: (n.blocks || [])
      .filter(b => b.type === 'todo' && !(b.meta && b.meta.checked))
      .map(b => ({ bid: b.id, teks: teksPolos(b.content) }))
      .filter(x => x.teks),
  }))
  .filter(x => x.items.length)
  .sort((a, b) => b.n.updatedAt - a.n.updatedAt)
  .slice(0, 12)
  .flatMap(x => x.items.slice(0, TODO_MAKS).map(i => ({ n: x.n, ...i })));

const kartuTodo = daftar => {
  const buka = todoDaftarTerbuka();
  const pratinjau = daftar[0]?.teks || '';
  return `<section class="todo-card${buka ? ' open' : ''}" data-todo-kartu>
    <button type="button" class="todo-hd" data-todo-lipat aria-expanded="${buka ? 'true' : 'false'}">
      <span class="todo-hd-ico" aria-hidden="true"><svg class="ico"><use href="#i-check2"/></svg></span>
      <span class="todo-hd-main">
        <span class="todo-hd-top">
          <span class="todo-hd-t">${tr('Belum selesai')}</span>
          <span class="chip chip-a">${daftar.length}</span>
        </span>
        ${pratinjau ? `<span class="todo-prev">${esc(pratinjau)}</span>` : ''}
      </span>
      <svg class="ico todo-chev" aria-hidden="true"><use href="#i-chev"/></svg>
    </button>
    <div class="card todo-body"${buka ? '' : ' hidden'}>${daftar.map(i => `
      <div class="trowe-wrap">
        <button type="button" class="tobox-btn" data-todo-cek="${esc(i.n.id)}" data-todo-bid="${esc(i.bid)}"
          title="${tr('Tandai selesai')}" aria-label="${tr('Tandai selesai')}">
          <svg viewBox="0 0 24 24"><path d="M4 12l5 5L20 6"/></svg>
        </button>
        <button class="row trowe" data-todo-lompat="${i.n.id}" data-todo-bid="${i.bid}"
          title="${tr('Buka di catatan')} «${esc(i.n.title || tr('Tanpa judul'))}»">
          <div class="row-b">
            <div class="row-t">${esc(i.teks)}</div>
            <div class="row-s">${esc(i.n.title || tr('Tanpa judul'))}</div>
          </div>
        </button>
      </div>`).join('')}
    </div>
  </section>`;
};

/* Catatan yang muncul di daftar utama: belum diarsip & belum dihapus. */
const aktif = () => state.notes.filter(n => !n.archived && !n.deletedAt);

/* ── Pencarian cepat inline pada layar daftar catatan ── */
let kueriDaftar = '';

export const kueriDaftarSekarang = () => kueriDaftar;
export function setKueriDaftar(q) {
  kueriDaftar = String(q || '').slice(0, 120);
}

function cocokKueriDaftar(n, kata) {
  if (!kata.length) return true;
  /* Catatan terkunci tidak boleh dibocorkan lewat saringan teks cepat */
  if (!terlihat(n)) return false;
  const hay = [
    n.title || '',
    (n.tags || []).map(t => '#' + t).join(' '),
    excerptOf(n) || '',
  ].join(' ').toLowerCase();
  return kata.every(k => hay.includes(k));
}

/* cache tag + tag turunan dari isi — filter tidak pernah ketinggalan.
   Untuk catatan terkunci yang belum dibuka di sesi ini, isi tidak
   dibaca: cukup cache `tags`-nya (catatan dikunci setelah tag ditulis,
   jadi cache-nya sudah akurat; isi tetap tak tersentuh). */
function punyaTag(n, tag) {
  if ((n.tags || []).some(x => cocokTagHierarki(x, tag))) return true;
  if (!terlihat(n)) return false;
  return tagDariIsi(n).some(x => cocokTagHierarki(x, tag));
}

const overline = teks => `<div class="overline" style="margin:0 0 8px">${teks}</div>`;

/* `geser`: baris di daftar penuh (catatan / arsip) mendapat aksi sapuan
   D21; beranda & hasil cari memakai baris polos.
   Untuk daftar utama mode List yang melebihi AMBANG_VIRTUAL (120 baris),
   otomatis beralih ke windowed virtualization agar jumlah node DOM terbatas. */
const kartu = (daftar, geser, sorot, bolehVirtual = false) => {
  const isGrid = geser === 'utama' && modeTampilDaftar() === 'grid';
  const opsi = sorot && sorot.length ? { sorot } : undefined;
  if (bolehVirtual && !isGrid && geser === 'utama' && daftar.length > AMBANG_VIRTUAL) {
    return renderKartuVirtualHtml(daftar, geser, opsi);
  }
  return `<div class="card${isGrid ? ' card-grid' : ''}">${daftar.map(n => rowFor(n, isGrid ? null : geser, opsi)).join('')}</div>`;
};

export const homeView = () => {
  const daftar = aktif();
  /* yang disemat selalu menang di beranda, sisanya ikut pilihan urut */
  const urut = a => urutkanCatatan(a);
  const terbaru = [...urut(daftar.filter(n => n.pinned)),
                   ...urut(daftar.filter(n => !n.pinned))].slice(0, 4);
  return `<div class="page">
  <div class="hello"><div class="d">${tglHari()}</div>
  <div class="s">${daftar.length ? tr('{n} catatan tersimpan.', { n: daftar.length }) : tr('Belum ada apa-apa.')}</div></div>
  <button type="button" class="btn btn-sec jurnal-btn" data-jurnal-hari title="${tr('Catatan harian untuk hari ini')}">
    <svg class="ico"><use href="#i-cal"/></svg>${tr('Catatan hari ini')} · ${esc(judulJurnalHari())}</button>
  <div class="sec"><h2>${tr('Catatan')}</h2></div>
  ${daftar.length ? kartu(terbaru)
   : `<div class="empty" style="padding:40px 20px"><h3>${tr('Belum ada catatan')}</h3>
     <p>${tr('Ketuk tombol + untuk menulis yang pertama.')}</p>
     <button class="btn btn-pri" data-act2="new">${tr('Tulis catatan')}</button></div>`}
</div>`;
};

/* ── P3 · daftar bertahap (K34) ──
   Daftar utama tidak lagi merender semua baris sekaligus: hanya LANGKAH
   pertama yang masuk DOM. Baris berikutnya datang saat tombol "Muat lagi"
   ditekan, atau saat sentinel mendekati layar (pasangMuatLebih). Batas
   kembali ke LANGKAH setiap filter/urut/ruang/tampilan berubah.
   Pilih semua & hitungan memakai daftar penuh (idDaftarNotes), bukan DOM. */
export const LANGKAH_DAFTAR = 40;
let batasDaftar = LANGKAH_DAFTAR;
let kunciBatas = '';
let idDaftarPenuh = [];
let pengamatMuat = null;

/* id semua catatan di daftar utama yang sedang difilter (bukan hanya yang tampil) */
export const idDaftarNotes = () => idDaftarPenuh.slice();

/* tambah satu langkah baris — dipanggil pengamat / tombol Muat lagi */
export const tambahBatasDaftar = () => { batasDaftar += LANGKAH_DAFTAR; };

/* Pasang pengamat untuk sentinel "Muat lagi" (IntersectionObserver).
   `onMuat` menggambar ulang daftar. Tanpa IntersectionObserver (uji
   jsdom, peramban tua), tombol tetap bisa dipakai. */
export function pasangMuatLebih(onMuat) {
  if (pengamatMuat) { pengamatMuat.disconnect(); pengamatMuat = null; }
  const el = document.querySelector('[data-muat-lebih]');
  if (!el || typeof IntersectionObserver === 'undefined') return;
  pengamatMuat = new IntersectionObserver(entri => {
    if (!entri.some(x => x.isIntersecting)) return;
    if (pengamatMuat) { pengamatMuat.disconnect(); pengamatMuat = null; }
    onMuat();
  }, { root: document.getElementById('wrap'), rootMargin: '320px 0px' });
  pengamatMuat.observe(el);
}

/* Bangun bagian isi daftar di bawah ruang-bar & bar pencarian cepat.
   Dipisah agar ketikan di #notes-q hanya mengganti #notes-body tanpa
   kehilangan fokus input atau menggambar ulang pill ruang. */
export function renderIsiDaftarNotes(semuaAktifArg) {
  const semuaAktif = semuaAktifArg || aktif();
  let daftar = semuaAktif;
  const rg = ruangAktif();
  if (rg) { const ruangTermasuk = turunanRuang(rg); daftar = daftar.filter(n => ruangTermasuk.has(n.folderId)); }
  const tag = stt.tag;
  if (tag) daftar = daftar.filter(n => punyaTag(n, tag));
  daftar = saringCatatan(daftar);
  const sfAktif = saringanAktif();
  const qTrim = kueriDaftar.trim();
  const kataCari = qTrim ? qTrim.toLowerCase().split(/\s+/).filter(Boolean) : [];
  if (kataCari.length) daftar = daftar.filter(n => cocokKueriDaftar(n, kataCari));

  const diSampah = state.notes.filter(n => n.deletedAt).length;
  const isGrid = modeTampilDaftar() === 'grid';

  const pin = urutkanCatatan(daftar.filter(n => n.pinned));
  const lain = urutkanCatatan(daftar.filter(n => !n.pinned));

  /* batas tampil: reset bila keadaan filter/urut/ruang/tampilan/kueri berubah */
  const kunci = JSON.stringify([rg || '', tag || '', sfAktif || null, qTrim, urutSekarang(), modeTampilDaftar()]);
  if (kunci !== kunciBatas) { kunciBatas = kunci; batasDaftar = LANGKAH_DAFTAR; }
  idDaftarPenuh = [...pin, ...lain].map(n => n.id);
  const pinTampil = pin.slice(0, batasDaftar);
  const lainTampil = lain.slice(0, Math.max(0, batasDaftar - pin.length));
  const sisa = daftar.length - pinTampil.length - lainTampil.length;
  if (isGrid || lainTampil.length <= AMBANG_VIRTUAL) lepaskanDaftarVirtual();

  const todoList = qTrim ? [] : belumSelesai(daftar);

  return `
  ${!semuaAktif.length && !tag && !sfAktif && !qTrim
    ? `<div class="empty" style="padding:30px 20px"><h3>${tr('Belum ada catatan')}</h3>
        <p>${tr('Catatan yang kamu tulis akan muncul di sini. Mulai dari yang pertama.')}</p>
        <button class="btn btn-pri" data-act2="new">${tr('Tulis catatan')}</button></div>`
    : ''}
  ${semuaAktif.length > 0 && !daftar.length && rg && !tag && !sfAktif && !qTrim
    ? `<div class="empty" style="padding:26px 20px"><h3>${tr('Ruang ini masih kosong')}</h3>
        <p>${tr('Buka catatan mana pun lalu pilih menu ··· → Pindahkan ke ruang, atau tulis catatan baru di sini.')}</p>
        <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap">
          <button class="btn btn-pri" data-act2="new">${tr('Tulis catatan')}</button>
          <button class="btn btn-sec" data-ruang-hapus="${esc(rg)}">${tr('Hapus ruang')}</button>
        </div></div>`
    : ''}
  ${tag ? `<div class="tf-bar">
      <svg class="ico" style="color:var(--accent);width:15px;height:15px;flex:none"><use href="#i-tag"/></svg>
      <span class="tf-t">#${esc(tag)}</span>
      <span class="chip chip-a" style="flex:none">${daftar.length}</span>
      <button type="button" class="tf-x" data-tag-x aria-label="${tr('Hapus filter tag')}"><svg class="ico"><use href="#i-x"/></svg></button>
    </div>`
    : ''}
  ${daftar.length === 0 && qTrim
    ? `<div class="empty" style="padding:28px 20px"><h3>${tr('Tidak ada yang cocok dengan "{q}"', { q: esc(qTrim) })}</h3>
        <p>${tr('Coba kata kunci lain, atau buka pencarian penuh untuk mencari seluruh isi blok.')}</p>
        <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap">
          <button type="button" class="btn btn-sec" data-nq-bersih>${tr('Bersihkan pencarian')}</button>
          <button type="button" class="btn btn-pri" data-go="search">${tr('Pencarian penuh')}</button>
        </div></div>`
    : ''}
  ${daftar.length === 0 && sfAktif && !tag && !qTrim
    ? `<div class="empty" style="padding:30px 20px"><h3>${tr('Tidak ada catatan untuk koleksi ini')}</h3>
        <p>${tr('Coba kata kunci lain, atau hapus saringan supaya semua catatan tampil lagi.')}</p>
        <button class="btn btn-sec" data-sf-bersih>${tr('Hapus filter saringan')}</button></div>`
    : ''}
  ${daftar.length === 0 && tag && !qTrim
    ? `<div class="empty" style="padding:30px 20px"><h3>${tr('Tidak ada catatan ber-tag ini')}</h3>
        <p>${tr('Tulis #{tag} di catatan mana pun — chip tag di baris daftar menyinkronkannya otomatis.', { tag: esc(tag) })}</p>
        <button class="btn btn-sec" data-act2="new">${tr('Tulis catatan')}</button></div>`
    : ''}
  ${todoList.length ? kartuTodo(todoList) : ''}
  ${(() => {
    const jmlInbox = semuaAktif.filter(n => Array.isArray(n.tags) && n.tags.some(t => String(t).toLowerCase() === 'inbox')).length;
    return `<div class="list-bar list-bar-v3">
      <button type="button" class="urut-chip urut-chip-ai" data-buka-tanya-vault title="${tr('Tanya seluruh catatan dengan AI lokal')}">
        <svg class="ico-sm" aria-hidden="true"><use href="#i-sparkle"/></svg> ${tr('Tanya Vault')}</button>
      <button type="button" class="urut-chip" data-buka-tangkap title="${tr('Tangkap cepat ide, tugas, atau tautan ke Inbox')}">
        <svg class="ico-sm" aria-hidden="true"><use href="#i-bolt"/></svg> ${tr('Tangkap')}</button>
      <button type="button" class="urut-chip${jmlInbox ? ' on' : ''}" data-buka-inbox title="${tr('Rapikan item di Inbox Catatan')}">
        <svg class="ico-sm" aria-hidden="true"><use href="#i-inbox"/></svg> ${tr('Inbox')}${jmlInbox ? ` <b class="inbox-badge">${jmlInbox}</b>` : ''}</button>
      <button type="button" class="urut-chip" data-buka-kanvas title="${tr('Papan putih spasial tak terbatas')}">
        <svg class="ico-sm" aria-hidden="true"><use href="#i-grid-canvas"/></svg> ${tr('Kanvas')}</button>
    </div>`;
  })()}
  <div class="list-bar">
    <button type="button" class="urut-chip" data-urut-buka aria-haspopup="menu"
      title="${tr('Urutkan daftar catatan')}"><svg class="ico"><use href="#i-sort"/></svg>${tr('Urut:')}
      <b>${esc(namaUrut(urutSekarang()))}</b></button>
    <button type="button" class="urut-chip${isGrid ? ' on' : ''}" data-tampil-toggle
      title="${tr('Ganti tampilan Daftar / Kartu Grid')}">
      <svg class="ico"><use href="#i-list"/></svg>${isGrid ? tr('Grid') : tr('Daftar')}</button>
    <button type="button" class="urut-chip" data-buka-db title="${tr('Tabel properti & papan Kanban')}">
      <svg class="ico"><use href="#i-tpl"/></svg>${tr('Properti')}</button>
    <button type="button" class="urut-chip" data-buka-graf title="${tr('Peta jaringan catatan interaktif')}">
      <svg class="ico"><use href="#i-graph"/></svg>${tr('Graf')}</button>
    ${daftar.length ? `<button type="button" class="urut-chip" data-pilih-buka
      title="${tr('Pilih beberapa catatan — bisa juga dengan menahan satu baris')}">
      <svg class="ico"><use href="#i-check2"/></svg>${tr('Pilih')}</button>` : ''}
  </div>
  ${qTrim ? '' : renderKilasBalikHtml(daftar)}
  ${pinTampil.length ? overline(tr('Disematkan')) + kartu(pinTampil, 'utama', kataCari) : ''}
  ${lainTampil.length ? (pinTampil.length ? overline(tr('Lainnya')) : '') + kartu(lainTampil, 'utama', kataCari, true) : ''}
  ${sisa > 0 ? `<div class="muat-lebih" data-muat-lebih>
    <button type="button" class="btn btn-sec" data-muat-tombol>${tr('Muat {n} lagi', { n: Math.min(sisa, LANGKAH_DAFTAR) })}</button>
    <span class="muat-n">${tr('{n} dari {t} ditampilkan', { n: daftar.length - sisa, t: daftar.length })}</span>
  </div>` : ''}
  <div class="list-foot">
    <span class="chip">${tr('semua {n}', { n: daftar.length })}</span>
    <span class="sep"></span>
    <button type="button" class="ft-btn" data-buka-stat title="${tr('Statistik menulis & heatmap aktivitas')}">
      <svg class="ico"><use href="#i-graph"/></svg>${tr('Statistik')}</button>
    <span class="sep"></span>
    <button type="button" class="ft-btn" data-go="trash" title="${tr('Catatan yang dihapus — otomatis dibuang setelah 30 hari')}">
      <svg class="ico"><use href="#i-trash"/></svg>${tr('Sampah')}${diSampah ? ' ' + diSampah : ''}</button>
  </div>`;
}

export const notesView = () => {
  const semuaAktif = aktif();
  const rg = ruangAktif();
  const ruangList = daftarRuang();

  /* Hitung jumlah catatan per ruang dalam satu lintasan O(N + R*depth) */
  const hitungPerFolder = new Map();
  for (const n of semuaAktif) {
    if (n.folderId) hitungPerFolder.set(n.folderId, (hitungPerFolder.get(n.folderId) || 0) + 1);
  }

  return `<div class="page">
  <div class="ruang-bar" role="tablist" aria-label="${tr('Ruang catatan')}">
    <button type="button" class="ruang-pill${!rg ? ' on' : ''}" data-ruang-pilih="">
      <span>${tr('Semua')}</span><span class="ruang-n">${semuaAktif.length}</span>
    </button>
    ${(() => {
      const urut = []; const lihat = new Set();
      const jalan = (induk, level) => ruangList.filter(x => (x.parentId || null) === induk).forEach(x => {
        if (lihat.has(x.id)) return; lihat.add(x.id); urut.push({ ruang: x, level }); jalan(x.id, level + 1);
      });
      jalan(null, 0); ruangList.forEach(x => { if (!lihat.has(x.id)) { urut.push({ ruang: x, level: 0 }); jalan(x.id, 1); } });
      return urut.map(({ ruang: r, level }) => {
        const termasuk = turunanRuang(r.id, ruangList);
        let jml = 0;
        for (const id of termasuk) jml += hitungPerFolder.get(id) || 0;
        return `<button type="button" class="ruang-pill${rg === r.id ? ' on' : ''}" data-ruang-pilih="${esc(r.id)}" style="--ruang-level:${level}" aria-label="${esc((level ? 'Sub-ruang: ' : '') + r.nama)}">
          <span>${level ? '↳ ' : ''}${esc(r.nama)}</span><span class="ruang-n">${jml}</span>
        </button>`;
      }).join('');
    })()}
    <button type="button" class="ruang-pill ruang-add" data-ruang-tambah title="${tr('Buat ruang / folder baru')}">+ ${tr('Ruang')}</button>
    ${ruangList.length ? `<button type="button" class="ruang-pill ruang-add" data-ruang-kelola title="${tr('Kelola pohon ruang')}">${tr('Kelola')}</button>` : ''}
  </div>
  ${semuaAktif.length ? `<div class="nq-bar" role="search">
    <svg class="ico nq-ico" aria-hidden="true"><use href="#i-search"/></svg>
    <input type="search" id="notes-q" class="nq-in" value="${esc(kueriDaftar)}"
      placeholder="${esc(tr('Saring catatan cepat…'))}" aria-label="${esc(tr('Saring catatan cepat'))}"
      autocomplete="off" spellcheck="false">
    <button type="button" class="nq-x" data-nq-bersih aria-label="${esc(tr('Bersihkan pencarian'))}"${kueriDaftar ? '' : ' hidden'}>
      <svg class="ico"><use href="#i-x"/></svg>
    </button>
    <button type="button" class="nq-adv" data-go="search" title="${esc(tr('Pencarian penuh & riwayat'))}" aria-label="${esc(tr('Pencarian penuh'))}">
      <svg class="ico"><use href="#i-filter"/></svg>
    </button>
  </div>` : ''}
  ${renderSaringanBarHtml()}
  <div id="notes-body">${renderIsiDaftarNotes(semuaAktif)}</div>
  </div>`;
};

export function segarkanDaftarNotes() {
  const body = document.getElementById('notes-body');
  if (body) body.innerHTML = renderIsiDaftarNotes();
}
