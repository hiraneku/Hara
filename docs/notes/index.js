/* Modul Catatan — mendaftarkan diri ke core.
   Pola yang sama nanti dipakai tools/reminder dan tools/tasks. */
import { registerViews, onBeforeLeave, onAfterRender, cur, go } from '../core/router.js?v=20261211114152';
import { bukaJendelaLog, setLogAktif, logAktif } from './log-ketik.js?v=20261211114152';
import { notesView, pasangMuatLebih, tambahBatasDaftar,
         setKueriDaftar, renderIsiDaftarNotes, toggleTodoDaftar } from './views/list.js?v=20261211114152';
import { berandaView } from '../home/beranda.js?v=20261211114152';
import { editorView } from './views/editor.js?v=20261211114152';
import { miscViews, renderHasilCari, daftarTagHtml, setSaringTag, muatMutuGambar,
         setKueriCari } from './views/misc.js?v=20261211114152';
import { tugasView, reminderView, tundaTodo, geserKalender, unduhIcs, imporIcs, toggleTodoDariDaftar,
         ubahLapisanKalender, ubahTampilanKalender, cariKalender, pilihBulanKalender, pilihTanggalTahun,
         bukaEditAcara, hapusAcaraKalender, simpanAcaraKalender, pindahAcaraKalender, isiPratinjauAcaraCepat,
         simpanBlokJadwal, hapusBlokJadwal, kecualikanKejadianKalender, terapkanTemplatAcara } from './views/tugas.js?v=20261211114152';
import { bindEditor } from './editor/events.js?v=20261211114152';
import { aturPasangan } from './editor/pasangan.js?v=20261211114152';
import { aturModeTempel } from './editor/tempel-mode.js?v=20261211114152';
import { aturSaranTugas } from './editor/auto-tugas.js?v=20261211114152';
import { renderBar }  from './bar/render.js?v=20261211114152';
import { pasangPerilakuBar, kembalikanBarKeAwal } from './bar/perilaku.js?v=20261211114152';
import { bindPop, closeAll, openPop } from './menus/pop.js?v=20261211114152';
import { saveNow, updateCount, syncBtns, bacaEditor, tulisKeCatatan, saveSoon }
  from './editor/cleanup.js?v=20261211114152';
import { konfigurasi, onStatus, flush, reset as resetAutosave, STATUS, cobaUlang,
         adaPerubahanTertunda }
  from '../core/autosave.js?v=20261211114152';
import { bacaDraf, hapusDraf } from '../core/recovery.js?v=20261211114152';
import { toast } from '../core/toast.js?v=20261211114152';
import { togglePengingatKalender, setPengingatDariKontrol, tanganiAksiBanner } from './kalender-pengingat.js?v=20261211114152';
import { esc } from '../core/dom.js?v=20261211114152';
import { blocksToDom, domToBlocks, touch } from './note-model.js?v=20261211114152';
import { renumber, pastikanKolomAkhir } from './editor/blocks.js?v=20261211114152';
import { pending, sticky, mati } from './editor/marks.js?v=20261211114152';
import { docEl, caretEnd } from './editor/caret.js?v=20261211114152';
import { resetHistory, pulihkanRiwayat } from './editor/history.js?v=20261211114152';
import { pasangGambar, hapusGambar, bersihkanBlobYatim, pasangThumbDaftar } from './editor/image.js?v=20261211114152';
import { bebaskanUrl, pakaiRuang, ukuranTerbaca } from '../core/blobs.js?v=20261211114152';
import { BISA_SEMBUNYI, MAKS_SEMATAN, prefs, tersembunyi, tersemat, toggleTampil, toggleSematan, setGetar } from './bar/prefs.js?v=20261211114152';
import { renderBar as gambarBar } from './bar/render.js?v=20261211114152';
import { state, sinkronWelcome } from '../core/store.js?v=20261211114152';
import { labelMode, toggle as toggleTema, setAk } from '../core/theme.js?v=20261211114152';
import { purgeSampahOtomatis, pulihkanSampah, hapusPermanen, buatNoteBerjudul, openNote,
         sematDariList, hapusNoteDariList, arsipNoteId }
  from './model.js?v=20261211114152';
import { toggleModeBaca, sinkronModeBaca, modeBacaBerlaku } from './mode-baca.js?v=20261211114152';
import { bindBacaPlus, terapkanUkuranLayar, tutupCari, matikanZen }
  from './baca-plus.js?v=20261211114152';
import { bindDaftarIsi } from './daftar-isi.js?v=20261211114152';
import { bindCariGanti } from './cari-ganti.js?v=20261211114152';
import { bindSaringan } from './saringan.js?v=20261211114152';
import { bindSinkronisasi } from './sinkronisasi-ui.js?v=20261211114152';
import { bindAturan } from './aturan.js?v=20261211114152';
import { dashboardView, bindDashboard } from './dashboard.js?v=20261211114152';
import { bindEkstensiApi } from './ekstensi-ui.js?v=20261211114152';
import { bindKolaborasiUI } from './kolaborasi-ui.js?v=20261211114152';
import { bindKilasBalik } from './kilas-balik.js?v=20261211114152';
import { bindLipatBagian } from './lipat-bagian.js?v=20261211114152';
import { setUrut, menuUrut, namaUrut } from './urut.js?v=20261211114152';
import { bukaJurnalHari, bukaJurnalTanggal, navigasiJurnal } from './harian.js?v=20261211114152';
import { layarKunciView, bindKunci, punyaKunci, terlihat as catatanTerlihat } from './kunci.js?v=20261211114152';
import { bindSwipe } from './swipe.js?v=20261211114152';
import { bindPilih } from './pilih.js?v=20261211114152';
import { bindBilahTeks } from './editor/bilah-teks.js?v=20261211114152';
import { bindVaultTools, bukaPemeriksaanVault, bukaPusatLampiran } from './vault-tools-ui.js?v=20261211114152';
import { bindTape } from './editor/tape.js?v=20261211114152';
import { bindBlokModern, tampilkanPillWikilink, pasangAudio } from './editor/blok-modern.js?v=20261211114152';
import { bindBlokGenerasiBaru } from './editor/blok-generasi-baru.js?v=20261211114152';
import {
  bindNavigasiFokus, pulihkanPosisiGulir, perbaruiGarisProgresBaca, terapkanFokusDOM, sinkronSampulDOM,
} from './navigasi-fokus.js?v=20261211114152';
import { bindHamoji } from './hamoji.js?v=20261211114152';
import { pasangPratinjauTautan } from './pratinjau-tautan.js?v=20261211114152';
import { setRuangAktif, ruangAktif, tambahRuang, hapusRuang, toggleModeTampilDaftar } from './ruang.js?v=20261211114152';
import { bukaCadanganTerenkripsiDialog, pilihCadanganTerenkripsiUntukPulih, bukaTabelProperti } from './fitur-lanjutan-ui.js?v=20261211114152';
import { bukaStatistik } from './statistik-ui.js?v=20261211114152';
import { bindTagWarna } from './tagwarna.js?v=20261211114152';
import { bindGaleri } from './galeri.js?v=20261211114152';
import { menuTemplat, terapkanTemplat, hapusTemplat, formIsianTemplat } from './templat.js?v=20261211114152';
import { pasangSeret } from './drag.js?v=20261211114152';
import { muatPanels, tautkanSebutan, setLangkahGraf } from './panels.js?v=20261211114152';
import { bindTataGambar, bersihkanPilihanGambar } from './tata-gambar.js?v=20261211114152';
import { setTag, stt } from './views/data.js?v=20261211114152';
import { simpanRiwayat, hapusRiwayat } from './cari.js?v=20261211114152';
import { aturMutu, opsiMutu } from './mutu-gambar.js?v=20261211114152';
import { aturProp, hapusProp, namaProp, barisProps, KET_PROP, contohProp } from './meta-ui.js?v=20261211114152';
import { cariJudul, judulSpan, bagianSpan, tandaiTautan, sasaranPdfSpan } from './wikilink.js?v=20261211114152';
import { lompatKe, bukaSasaranTautan, bukaPdfSasaran } from './lompat-tautan.js?v=20261211114152';
import { t as tr, setBahasa, bahasaSekarang, terjemahStatis } from '../core/i18n.js?v=20261211114152';
import { ujianViews, ujianTitles, ujianInduk, pasangUjian } from './ujian.js?v=20261211114152';
import { cadanganJson, eksporVaultMarkdown, markdownDariCatatan, namaBerkasAman,
         unduh, buatZip, siapImpor, terapkanImpor }
  from './data-io.js?v=20261211114152';

/* Halaman Pengaturan: daftar kontrol bar + saklar getar + ruang terpakai. */
function isiPengaturan() {
  const box = document.getElementById('bar-prefs');
  if (box) {
    box.innerHTML = BISA_SEMBUNYI.map(x => {
      const k = x.g || x.m;
      const on = !tersembunyi(k);
      const semat = tersemat(k);
      /* A9: sematan tidak bisa diberikan pada kontrol yang sedang disembunyikan,
         tetapi sematan yang sudah ada tetap bisa dilepas. */
      const lbl = tr(semat ? 'Lepas sematan' : 'Sematkan di bar');
      return `<div class="row"><div class="row-b"><div class="row-t">${tr(x.nama)}</div></div>
        <button type="button" class="pinx${semat ? ' on' : ''}" data-sematan="${k}"
          aria-pressed="${semat}" aria-label="${lbl}" title="${lbl}"${!on && !semat ? ' disabled' : ''}>
          <svg class="ico"><use href="#i-pin"/></svg></button>
        <button class="sw${on ? ' on' : ''}" data-bar="${k}" role="switch"
          aria-checked="${on}"><span></span></button></div>`;
    }).join('');
  }
  const sg = document.querySelector('[data-getar]');
  if (sg) sg.classList.toggle('on', prefs.getar);

  const temaSt = document.getElementById('tema-st');
  if (temaSt) temaSt.textContent = labelMode();

  const ruang = document.getElementById('ruang');
  if (ruang) {
    const n = state.notes.length;
    pakaiRuang().then(({ pakai }) => {
      ruang.textContent = `${tr('{n} catatan', { n })} · ${pakai ? ukuranTerbaca(pakai) + ' ' + tr('terpakai') : tr('ukuran tak diketahui')}`;
    });
  }
}

/* ════════ INDIKATOR STATUS SIMPAN ════════
   Menumpang di bar mekanik yang sudah ada — tidak membuat UI baru. */
function tampilkanStatus(s) {
  const el = document.getElementById('save-st');
  if (!el) return;
  const teks = {
    [STATUS.IDLE]:   '',
    [STATUS.DIRTY]:  tr('Belum tersimpan'),
    [STATUS.SAVING]: tr('Menyimpan…'),
    [STATUS.SAVED]:  tr('Tersimpan'),
    [STATUS.ERROR]:  tr('Gagal menyimpan') + ' <button class="st-retry" data-retry>' + tr('Coba lagi') + '</button>',
  }[s] || '';
  el.innerHTML = teks;
  el.className = 'save-st' + (s === STATUS.ERROR ? ' err' : s === STATUS.SAVED ? ' ok' : '');
  /* "Tersimpan" cukup sekilas, tidak perlu menetap */
  clearTimeout(tampilkanStatus._t);
  if (s === STATUS.SAVED)
    tampilkanStatus._t = setTimeout(() => { if (el.classList.contains('ok')) el.innerHTML = ''; }, 1800);
}

/* ════════ BILAH RECOVERY ════════ */
function tutupBilahRecovery() {
  const b = document.getElementById('rec-bar');
  if (b) b.remove();
}

/* Tawarkan pemulihan HANYA kalau draf memang milik catatan yang dibuka
   dan isinya berbeda dari yang sudah tersimpan. */
function tawarkanRecovery() {
  tutupBilahRecovery();
  if (cur !== 'editor') return;
  const n = state.notes.find(x => x.id === state.openId);
  if (!n) return;

  const draf = bacaDraf(n.id);          /* difilter per noteId */
  if (!draf) return;

  /* draf identik dengan yang tersimpan -> tidak perlu ditawarkan */
  if (JSON.stringify(draf.blocks) === JSON.stringify(n.blocks)) {
    hapusDraf();
    return;
  }

  const ed = document.querySelector('.ed');
  if (!ed) return;
  const bar = document.createElement('div');
  bar.className = 'rec-bar';
  bar.id = 'rec-bar';
  bar.innerHTML =
    `<span class="rec-t">${tr('Ada perubahan yang belum tersimpan.')}</span>
     <button class="btn btn-pri" data-rec="restore">${tr('Pulihkan')}</button>
     <button class="btn btn-sec" data-rec="discard">${tr('Buang')}</button>`;
  ed.insertBefore(bar, ed.firstChild);
}

/* Pulihkan draf KE CATATAN YANG SAMA — tidak pernah membuat catatan baru,
   dan id catatan maupun id blok tidak diubah. */
function pulihkanDraf() {
  const n = state.notes.find(x => x.id === state.openId);
  if (!n) return;
  const draf = bacaDraf(n.id);
  if (!draf) { tutupBilahRecovery(); return; }

  n.blocks = draf.blocks;               /* id blok ikut apa adanya */
  if (typeof draf.title === 'string') n.title = draf.title;

  const d = docEl();
  if (d) d.innerHTML = blocksToDom(n.blocks);
  pastikanKolomAkhir(d);
  renumber();
  const ti = document.querySelector('.ed-t');
  if (ti && typeof draf.title === 'string') ti.value = draf.title;

  hapusDraf();
  tutupBilahRecovery();
  saveNow();
  pasangGambar();
  updateCount();
  /* riwayat undo direset supaya tidak ada snapshot lama yang bisa
     memulihkan keadaan SEBELUM draf dipulihkan */
  resetHistory(n.id, !punyaKunci(n));
  pulihkanRiwayat(n.id);
  syncBtns();
  const d2 = docEl();
  if (d2 && d2.firstElementChild) caretEnd(d2.firstElementChild);
  toast(tr('Perubahan dipulihkan'));
}

/* Render ulang isi editor dari DOM saat ini — tanpa menyentuh data.
   Dipakai saat masuk mode baca: tata letak disusun ulang dari model
   yang sama persis dengan mode tulis, jadi keadaan DOM yang basi
   (kelas/atribut gambar, placeholder, dsb.) ikut dinormalkan. Posisi
   gulir dipertahankan. src gambar lama disalin ke gambar baru supaya
   tidak ada jeda "gambar kosong" (teks melebar) selama pemasangan
   ulang async. */
function segarkanIsiEditor() {
  const d = docEl();
  if (!d) return;
  const y = (window.scrollY !== undefined ? window.scrollY
    : document.documentElement.scrollTop) || 0;
  /* kumpulkan src & rasio gambar lama per blob id */
  const srcLama = {};
  const rasioLama = {};
  Array.from(d.querySelectorAll('img[data-blob]')).forEach(img => {
    const id = img.getAttribute('data-blob');
    const s = img.getAttribute('src');
    if (id && s) srcLama[id] = s;
    if (id && img.naturalWidth && img.naturalHeight)
      rasioLama[id] = img.naturalWidth + '/' + img.naturalHeight;
  });
  const bl = domToBlocks(d);
  d.innerHTML = blocksToDom(bl);
  pastikanKolomAkhir(d);
  renumber();
  tandaiTautan(d);
  updateCount();
  syncBtns();
  /* salin src & rasio lama dulu — gambar langsung punya ukuran yang
     benar, tidak ada jeda "gambar kosong" (teks melebar) */
  Array.from(d.querySelectorAll('img[data-blob]')).forEach(img => {
    const id = img.getAttribute('data-blob');
    if (!id) return;
    if (rasioLama[id] && !img.style.aspectRatio)
      img.style.aspectRatio = rasioLama[id];
    if (srcLama[id] && !img.getAttribute('src'))
      img.setAttribute('src', srcLama[id]);
  });
  pasangGambar();
  pasangAudio();
  window.scrollTo(0, y);
}

/* ════════ PROPERTI CATATAN (frontmatter yang bisa disunting) ════════ */
function catatanBuka() {
  return state.notes.find(x => x.id === state.openId);
}

/* Gambar ulang area properti di editor (setelah tambah/hapus baris). */
function renderPropsArea() {
  const box = document.getElementById('props-box');
  const n = catatanBuka();
  if (!box || !n) return;
  box.innerHTML = barisProps(n, 'pv') +
    `<button type="button" class="prop-add" data-prop-add>+ properti</button>`;
}

/* Isi popup "Tambah properti": kunci bawaan yang belum terpakai +
   kolom kunci bebas. */
function menuTambahProp() {
  const n = catatanBuka();
  if (!n) return '';
  const ada = new Set((n.props || []).map(p => p.k));
  const opsi = Object.keys(KET_PROP).filter(k => !ada.has(k));
  const rows = opsi.map(k => {
    const ket = KET_PROP[k];
    const sub = (ket.contoh || []).slice(0, 2).map(c => contohProp(c)).join(' · ');
    return `<button type="button" class="pop-i" data-prop-opt="${k}">
      <svg class="ico"><use href="#i-plus"/></svg>${tr(namaProp(k))}${sub ? `<span class="sub">${sub}</span>` : ''}</button>`;
  }).join('');
  return `<div class="pop-h">${tr('Tambah properti')}</div>
    ${rows || `<p class="prop-pop-hint">${tr('Semua properti bawaan sudah terpasang — pakai kunci lain di bawah.')}</p>`}
    <div style="display:flex;gap:6px;padding:4px 10px 10px">
      <input id="prop-baru" class="pop-in" placeholder="${tr('kunci lain… (mis. klien)')}" aria-label="${tr('Nama properti baru')}">
      <button type="button" class="btn btn-pri" data-prop-ok style="height:34px;flex:none">${tr('Tambah')}</button>
    </div>`;
}

function tambahProp(k) {
  const n = catatanBuka();
  if (!n) return;
  aturProp(n, k, '');
  touch(n);
  saveSoon();
  renderPropsArea();
  const inp = document.querySelector(`#props-box [data-prop-k="${k}"]`);
  if (inp) { inp.focus(); inp.select && inp.select(); }
}

/* ════════ PANEL BAWAH EDITOR: lompat ke catatan & blok ════════ */
/* tambatan popup templat (tombol "Dari templat…") — untuk membuka ulang
   menu setelah templat tersimpan dihapus */
let tambatTpl = null;



/* ════════ DATA MASUK-KELUAR (Pengaturan & menu ···) ════════ */
/* Ringkasan impor yang sudah dibaca, menunggu keputusan Gabung/Timpa. */
let imporTertunda = null;

function eksporMdCatatanSekarang() {
  const n = state.notes.find(x => x.id === state.openId);
  if (!n) return;
  const teks = markdownDariCatatan(n);
  unduh(`${namaBerkasAman(n.title)}.md`, teks, 'text/markdown');
  toast(`${tr('Ekspor .md')}: ${namaBerkasAman(n.title)}.md`);
}

function pilihBerkasImpor() {
  const inp = document.getElementById('impor-in');
  if (inp) inp.click();
}

async function prosesBerkasImpor(berkas) {
  const nama = berkas.name || 'berkas';
  try {
    let ringkas;
    if (/\.zip$/i.test(nama)) {
      const buf = new Uint8Array(await berkas.arrayBuffer());
      ringkas = await siapImpor(nama, '', buf);
    } else {
      const teks = await berkas.text();
      ringkas = await siapImpor(nama, teks, null);
    }
    imporTertunda = ringkas;
    const jml = ringkas.catatan.length;
    const konflikJson = ringkas.jenis === 'json' ? ringkas.catatan.filter(n => state.notes.some(x => x.id === n.id &&
      JSON.stringify({title:x.title,blocks:x.blocks,tags:x.tags,deletedAt:x.deletedAt}) !== JSON.stringify({title:n.title,blocks:n.blocks,tags:n.tags,deletedAt:n.deletedAt}))) : [];
    const baruJsonNotes = ringkas.jenis === 'json' ? ringkas.catatan.filter(n => !state.notes.some(x => x.id === n.id)) : [];
    const baruJson = baruJsonNotes.length;
    const detil = ringkas.jenis === 'json'
      ? `${tr('{n} catatan', { n: ringkas.catatan.length })} · ${tr('{n} catatan baru',{n:baruJson})} · ${tr('{n} konflik yang perlu ditinjau',{n:konflikJson.length})}` +
        (ringkas.jumlahBlob ? ` + ${ringkas.jumlahBlob} ${tr('lampiran dalam cadangan')}` : '')
      : `${tr('{n} catatan', { n: ringkas.catatan.length })}`;
    const konflikVault = ringkas.catatan.flatMap(n => {
      const local = state.notes.find(x => x.id === n.id);
      if (!local) return [];
      const beda = ringkas.jenis === 'md'
        ? markdownDariCatatan(local) !== markdownDariCatatan(n)
        : JSON.stringify({ title:local.title, blocks:local.blocks, tags:local.tags, deletedAt:local.deletedAt }) !== JSON.stringify({ title:n.title, blocks:n.blocks, tags:n.tags, deletedAt:n.deletedAt });
      return beda ? [{ n, local }] : [];
    });
    const uiBaru = baruJson ? `<div class="n9-conflicts"><b>${tr('Catatan baru yang akan ditambahkan')}</b><ul>${baruJsonNotes.slice(0,20).map(n=>`<li>${esc(n.title||tr('Tanpa judul'))}</li>`).join('')}</ul>${baruJsonNotes.length>20?`<small>${tr('dan {n} lainnya',{n:baruJsonNotes.length-20})}</small>`:''}</div>` : '';
    const tombol = ringkas.jenis === 'json'
      ? `<button class="btn btn-sec" style="flex:1" data-impor-batal>${tr('Batal')}</button>
         <button class="btn btn-sec" style="flex:1" data-impor-terapkan="gabung">${tr('Gabungkan pilihan')}</button>
         <button class="btn btn-pri" style="flex:1" data-impor-terapkan="timpa">${tr('Timpa semua')}</button>`
      : `<button class="btn btn-sec" style="flex:1" data-impor-batal>${tr('Batal')}</button>
         <button class="btn btn-pri" style="flex:1" data-impor-terapkan="gabung">Impor ${jml}</button>`;
    const uiKonflik = konflikVault.length ? `<div class="n9-conflicts"><b>${tr('Konflik Vault — pilih tindakan untuk tiap note')}</b>${konflikVault.map(({n,local})=>{
      const privat = punyaKunci(local) && !catatanTerlihat(local);
      const judulLokal = privat ? tr('Catatan terkunci') : (local.title||tr('Tanpa judul'));
      const judulBerkas = privat ? tr('Versi dalam berkas cadangan') : (n.title||tr('Tanpa judul'));
      return `<label>${esc(judulLokal)}<select aria-label="${tr('Pilihan konflik untuk')} ${esc(judulLokal)}" data-backup-resolution="${esc(n.id)}"><option value="lokal">${tr('Pertahankan versi lokal')}</option><option value="impor">${tr('Gunakan versi berkas')}</option></select><small>${tr('Berkas')}: ${esc(judulBerkas)}</small></label>`;
    }).join('')}</div>` : '';
    openPop(`<section class="rn-modal-box" role="dialog" aria-modal="true" aria-labelledby="impor-preview-title" tabindex="-1" style="max-width:600px;max-height:82vh;overflow:auto">
      <h2 class="rn-modal-title" id="impor-preview-title">${tr('Impor')}: ${esc(nama)}</h2>
      <p class="pop-note">${detil}.${ringkas.jenis === 'json' ? tr(' Gabung = sisip & perbarui; Timpa semua = kembalikan persis cadangan.') : tr(' Impor berulang dikenali lewat ID Vault. Perbedaan ditampilkan dan harus dipilih eksplisit.')}</p>
      ${uiBaru}${uiKonflik}<div style="display:flex;gap:8px;padding:2px 10px 10px">${tombol}</div></section>`);
    document.querySelector('#pop [role="dialog"]')?.focus();
  } catch (e) {
    toast(e && e.message ? e.message : tr('Impor gagal'));
  }
}

async function terapkanImporTertunda(mode, resolutions = {}) {
  const r = imporTertunda;
  imporTertunda = null;
  if (!r) return;
  try {
    const h = await terapkanImpor(r, mode, resolutions);
    if (h.conflicts?.length) { toast(tr('Pilih tindakan eksplisit untuk setiap konflik Vault.')); return; }
    toast(mode === 'timpa' && r.jenis === 'json'
      ? `${tr('Cadangan dipulihkan')}: ${tr('{n} catatan', { n: h.catatan })}, ${h.dipulihkan} ${tr('lampiran')}`
      : r.jenis === 'json'
        ? `${tr('Impor JSON selesai')}: ${tr('{n} ditambahkan',{n:h.ditambah||0})}, ${tr('{n} diperbarui',{n:h.diganti||0})}, ${tr('{n} lokal dipertahankan',{n:h.dipertahankan||0})}`
        : `${tr('Impor markdown')} ${tr('selesai')}: ${h.baru || h.catatan} ${tr('catatan')}${h.dipulihkan ? ', ' + h.dipulihkan + ' ' + tr('lampiran') : ''}`);
    go(cur || 'notes');
  } catch (e) {
    toast(tr('Impor gagal') + ': ' + (e && e.message ? e.message : e));
  }
}

/* ════════ HAPUS PERMANEN DUA KETUKAN (Sampah) ════════ */
let timerYakin = null;
function hapusDuaKetuk(b) {
  if (b.classList.contains('yakin')) { hapusPermanen(b.dataset.putus); return; }
  b.classList.add('yakin');
  b.textContent = tr('Yakin?');
  clearTimeout(timerYakin);
  timerYakin = setTimeout(() => {
    document.querySelectorAll('[data-putus].yakin').forEach(x => {
      x.classList.remove('yakin');
      x.textContent = tr('Hapus');
    });
  }, 3500);
}

export const notesModule = {
  id: 'notes',
  name: 'Catatan',
  color: '#3F6F5B',

  init() {
    registerViews(
      { home: berandaView, notes: notesView, editor: editorView, kunci: layarKunciView,
        dashboard: dashboardView, ...miscViews, task: tugasView, rem: reminderView, ...ujianViews },   /* timpa placeholder asli */
      { home: 'Beranda', notes: 'Catatan', editor: '', kunci: 'Terkunci',
        rem: 'Reminder', task: 'Tugas', search: 'Cari', tags: 'Tag',
        arsip: 'Arsip', trash: 'Sampah', set: 'Pengaturan', dashboard: 'Dashboard note', ...ujianTitles },
      ujianInduk
    );
    pasangUjian();            /* C8: tombol layar persiapan ujian */

    /* Hubungkan editor <-> autosave manager. Editor tidak menyentuh
       storage; manager yang mengatur debounce, urutan, dan draf. */
    konfigurasi({ baca: bacaEditor, tulis: tulisKeCatatan });
    onStatus(tampilkanStatus);
    /* panel bawah editor ikut segar setiap kali simpan tuntas */
    onStatus(s => { if (s === STATUS.SAVED && cur === 'editor') muatPanels(); });

    renderBar();
    pasangPerilakuBar();      /* P1: bar format sembunyi saat keyboard tutup / menggulir ke bawah */
    bindEditor();
    bindPop();
    bindTataGambar();
    bindBacaPlus();           /* A−/A+, zen, cari-di-catatan */
    bindDaftarIsi();          /* B8: lompat ke heading + lipat bagian */
    bindCariGanti();          /* cari & ganti teks dalam catatan */
    bindSaringan();           /* koleksi pintar di layar Catatan */
    bindSinkronisasi();       /* N6: sinkronisasi E2E melalui WebDAV */
    bindAturan();             /* N7: otomasi berbasis aturan dengan pratinjau dan urungkan */
    bindDashboard();          /* N8: dashboard komponen bawaan dan filter lokal */
    bindEkstensiApi();        /* N11: izin capability dan aksi extension terkendali */
    bindKolaborasiUI();       /* N10: identitas lokal, akses dan komentar dengan atribusi */
    bindKilasBalik();         /* kilas balik: hari ini di tahun lalu */
    bindLipatBagian();        /* lipat bagian per heading (mode baca) */
    bindTagWarna();           /* B10: panel warna tag */
    bindGaleri();             /* C15: sisip ulang dari galeri */
    bindKunci();              /* D19: layar PIN & panel kunci catatan */
    bindSwipe();              /* D21: sapuan hapus/arsip pada baris daftar */
    bindPilih();              /* pilih banyak: tahan-lama di baris daftar */
    bindBilahTeks();          /* bilah format di atas teks yang disorot */
    bindVaultTools();         /* pemeriksaan vault & pusat lampiran lokal */
    bindTape();               /* C6: ketuk tape untuk menampilkan atau menyembunyikan */
    bindBlokModern();         /* blok toggle, tabel, memo suara, bilah kode & pill wikilink */
    bindHamoji();             /* Hamoji: kaomoji text & interactive stickers */
    pasangPratinjauTautan();  /* pratinjau [[tautan]]: hover (mouse) / tahan-lama (sentuh) */
    bindBlokGenerasiBaru();
    bindNavigasiFokus();

    /* sapuan sampah: catatan yang sudah >30 hari di tempat sampah
       dibuang saat aplikasi dibuka */
    purgeSampahOtomatis();

    /* simpan sebelum meninggalkan editor */
    onBeforeLeave(from => {
      /* tuntaskan perubahan tertunda SEBELUM layar berganti */
      if (from === 'editor') { flush(); resetAutosave(); }
      const mb = document.getElementById('mode');
      if (mb) mb.style.display = 'none';
      const hb = document.getElementById('hamoji-btn');
      if (hb) hb.style.display = 'none';
      matikanZen();
      tutupCari();
      bebaskanUrl();          /* objectURL lama tidak dipakai lagi */
    });

    /* kontrol halaman Pengaturan: bar mekanik, getar, tema, aksen */
    /* ── bahasa (Bahasa di Pengaturan) ──
       Dropdown pilihan bahasa: begitu diganti langsung berlaku —
       terjemahan elemen statis (nav, tombol header) diperbarui, bar
       mekanik & layar yang sedang dibuka digambar ulang. Layar yang
       dirender ulang bukan editor — mengganti bahasa hanya bisa
       dilakukan dari Pengaturan. */
    document.addEventListener('change', async e => {
      const mt = e.target.closest('[data-tempel-mode]');
      if (mt) { aturModeTempel(mt.value); return; }
      const lb = e.target.closest('[data-bahasa]');
      if (!lb) return;
      lb.disabled = true;
      let berhasil = false;
      try { berhasil = await setBahasa(lb.value); } finally { lb.disabled = false; }
      if (!berhasil) {
        lb.value = bahasaSekarang();
        return;
      }
      terjemahStatis(document);
      /* isi & judul catatan SAMBUTAN mengikuti bahasa — hanya catatan
         sambutan; catatan pengguna lain tidak pernah diterjemahkan */
      sinkronWelcome();
      gambarBar();
      if (cur !== 'editor') go(cur);
    });

    document.addEventListener('click', e => {
      const sm = e.target.closest('[data-sematan]');
      if (sm) {
        if (toggleSematan(sm.dataset.sematan) === 'penuh')
          toast(tr('Maksimal {n} alat disematkan — lepas salah satu dulu.', { n: MAKS_SEMATAN }));
        isiPengaturan();
        gambarBar();
        return;
      }
      const sb = e.target.closest('[data-bar]');
      if (sb) {
        toggleTampil(sb.dataset.bar);
        sb.classList.toggle('on');
        sb.setAttribute('aria-checked', sb.classList.contains('on'));
        gambarBar();
        return;
      }
      const sg = e.target.closest('[data-getar]');
      if (sg) {
        setGetar(!prefs.getar);
        sg.classList.toggle('on', prefs.getar);
        return;
      }
      const lk = e.target.closest('[data-log-ketik]');
      if (lk) {
        const on = !logAktif();
        setLogAktif(on);
        lk.classList.toggle('on', on);
        lk.setAttribute('aria-checked', String(on));
        return;
      }
      if (e.target.closest('[data-log-lihat]')) { bukaJendelaLog(); return; }
      const st = e.target.closest('[data-saran-tugas]');
      if (st) {
        const aktif = !st.classList.contains('on');
        aturSaranTugas(aktif);
        st.classList.toggle('on', aktif);
        st.setAttribute('aria-checked', String(aktif));
        return;
      }
      const ap = e.target.closest('[data-pasangan]');
      if (ap) {
        const aktif = !ap.classList.contains('on');
        if (aturPasangan(ap.dataset.pasangan, aktif)) {
          ap.classList.toggle('on', aktif);
          ap.setAttribute('aria-checked', String(aktif));
        }
        return;
      }
      const tt = e.target.closest('[data-toggle-tema]');
      if (tt) {
        toggleTema();
        const s = document.getElementById('tema-st');
        if (s) s.textContent = labelMode();
        return;
      }
      const mu = e.target.closest('[data-mutu]');
      if (mu) {
        aturMutu(mu.dataset.mutu);
        muatMutuGambar();
        toast(tr('Mutu gambar') + ': ' + tr(opsiMutu().nama));
        return;
      }
      const ak = e.target.closest('[data-ak]');
      if (ak) {
        setAk(ak.dataset.ak || null);
        document.querySelectorAll('[data-ak]')
          .forEach(b => b.classList.toggle('on', (b.dataset.ak || '') === (ak.dataset.ak || '')));
        return;
      }
    });

    /* ganti mode baca / tulis — tombol #mode di header editor */
    document.addEventListener('click', e => {
      const mb = e.target.closest('#mode');
      if (mb) {
        e.preventDefault(); e.stopImmediatePropagation();
        toggleModeBaca();
        tutupCari();                /* cari hanya untuk mode baca */
        bersihkanPilihanGambar();   /* bilah gambar tak boleh tampil di mode baca */
        /* tata letak mode baca harus persis sama dengan mode tulis:
           gambar di-render ulang dari model DOM yang sama */
        if (modeBacaBerlaku()) segarkanIsiEditor();
      }
    });

    /* buat catatan dari templat (lembar + baru) — diproses di modul
       Catatan, bukan app.js, supaya sheet tidak menelan aksinya */
    document.addEventListener('click', e => {
      const t = e.target.closest('[data-new="tpl"]');
      if (t) {
        e.stopImmediatePropagation();
        closeAll();
        /* anchor = FAB (sheet sudah tertutup, tombolnya tak terlihat) */
        const fab = document.getElementById('fab');
        tambatTpl = fab;
        openPop(menuTemplat(), fab || t);
      }
    });
    /* pilih templat → catatan baru; hapus templat tersimpan */
    document.addEventListener('click', e => {
      const pi = e.target.closest('[data-tpl-id]');
      if (pi) {
        /* K16: templat dengan variabel isian → tampilkan formulir dulu */
        const form = formIsianTemplat(pi.dataset.tplId);
        if (form) { openPop(form, null); return; }
        closeAll(); terapkanTemplat(pi.dataset.tplId); return;
      }
      const pb = e.target.closest('[data-tpl-buat]');
      if (pb) {
        const isian = {};
        document.querySelectorAll('[data-tpl-isi]').forEach(i => { isian[i.dataset.tplIsi] = i.value; });
        closeAll(); terapkanTemplat(pb.dataset.tplBuat, isian); return;
      }
      const pd = e.target.closest('[data-tpl-del]');
      if (pd) {
        hapusTemplat(pd.dataset.tplDel);
        if (tambatTpl && tambatTpl.isConnected) openPop(menuTemplat(), tambatTpl);
        else closeAll();
        return;
      }
    });
      /* centang langsung to-do dari daftar Catatan / Tugas / Reminder */
    document.addEventListener('click', e => {
      const tl = e.target.closest('[data-todo-lipat]');
      if (tl) {
        const buka = toggleTodoDaftar();
        const kartu = tl.closest('[data-todo-kartu]');
        const badan = kartu?.querySelector('.todo-body');
        if (kartu) kartu.classList.toggle('open', buka);
        tl.setAttribute('aria-expanded', buka ? 'true' : 'false');
        if (badan) badan.hidden = !buka;
        return;
      }
      if (e.target.closest('[data-nq-bersih]')) {
        setKueriDaftar('');
        const inp = document.getElementById('notes-q');
        if (inp) { inp.value = ''; inp.focus(); }
        const btnX = document.querySelector('.nq-bar [data-nq-bersih]');
        if (btnX) btnX.hidden = true;
        const body = document.getElementById('notes-body');
        if (body) {
          body.innerHTML = renderIsiDaftarNotes();
          pasangThumbDaftar(body);
          pasangMuatLebih(muatLebihDaftar);
        }
        return;
      }
      const ck = e.target.closest('[data-todo-cek]');
      if (ck) {
        e.preventDefault();
        e.stopImmediatePropagation();
        toggleTodoDariDaftar(ck.dataset.todoCek, ck.dataset.todoBid);
        return;
      }
      /* Ruang / folder pada daftar Catatan */
      const rp = e.target.closest('[data-ruang-pilih]');
      if (rp) {
        setRuangAktif(rp.dataset.ruangPilih || null);
        go('notes');
        return;
      }
      const rt = e.target.closest('[data-ruang-tambah]');
      if (rt) {
        const ruangInduk = ruangAktif();
        openPop(`
          <div class="pop-h">${ruangInduk ? tr('Buat sub-ruang') : tr('Buat ruang baru')}</div>
          <div style="display:flex;gap:6px;padding:6px 10px 10px">
            <input id="rg-nama-baru" class="pop-in" placeholder="${ruangInduk ? tr('Nama sub-ruang…') : tr('Mis. Kerja, Kuliah, Pribadi')}" maxlength="32">
            <button type="button" class="btn btn-pri" data-ruang-simpan style="height:34px;flex:none">${tr('Buat')}</button>
          </div>`, rt);
        const inp = document.getElementById('rg-nama-baru');
        if (inp) inp.focus();
        return;
      }
      if (e.target.closest('[data-ruang-simpan]')) {
        const inp = document.getElementById('rg-nama-baru');
        const dibuat = tambahRuang(inp ? inp.value : '', ruangAktif());
        if (!dibuat) { toast(tr('Masukkan nama ruang')); return; }
        closeAll();
        setRuangAktif(dibuat.id);
        go('notes');
        toast(`${tr('Ruang dibuat')}: ${dibuat.nama}`);
        return;
      }
      const rh = e.target.closest('[data-ruang-hapus]');
      if (rh) {
        hapusRuang(rh.dataset.ruangHapus);
        go('notes');
        toast(tr('Ruang dihapus (catatan tetap aman)'));
        return;
      }
      /* Toggle tampilan Daftar / Grid kartu */
      if (e.target.closest('[data-tampil-toggle]')) {
        toggleModeTampilDaftar();
        go('notes');
        return;
      }
      /* Pintasan Tabel Properti & Statistik langsung dari halaman Catatan */
      if (e.target.closest('[data-buka-db]')) {
        bukaTabelProperti();
        return;
      }
      if (e.target.closest('[data-buka-stat]')) {
        bukaStatistik();
        return;
      }
      /* Cadangan terenkripsi dari Pengaturan → Data */
      if (e.target.closest('[data-cad-enkrip]')) {
        bukaCadanganTerenkripsiDialog();
        return;
      }
      if (e.target.closest('[data-cad-pulih]')) {
        pilihCadanganTerenkripsiUntukPulih();
        return;
      }
      if (e.target.closest('[data-vault-health]')) { bukaPemeriksaanVault(); return; }
      if (e.target.closest('[data-attachment-center]')) { bukaPusatLampiran(); return; }
    });
    /* baris "Belum selesai" → lompat ke catatan & bloknya */
    document.addEventListener('click', e => {
      const t = e.target.closest('[data-todo-lompat]');
      if (t) lompatKe(t.dataset.todoLompat, t.dataset.todoBid || null);
    });
    /* K4·K6: tombol jadwal ulang (Hari ini / Besok / Minggu depan) di kartu Tugas */
    document.addEventListener('click', e => {
      const b = e.target.closest('[data-tunda]');
      if (b) tundaTodo(b.dataset.note, b.dataset.bid, b.dataset.tunda);
    });
    /* K9: navigasi kalender bulanan & pilih hari */
    document.addEventListener('click', e => {
      if (tanganiAksiBanner(e.target)) return;
      const aktifNotif = e.target.closest('[data-kal-notif-aktif]');
      if (aktifNotif) { togglePengingatKalender().then(() => go('task')); return; }
      /* B8: buka atau buat jurnal untuk hari yang dipilih di kalender */
      const kj = e.target.closest('[data-kal-jurnal]');
      if (kj) return bukaJurnalTanggal(new Date(Number(kj.dataset.kalJurnal)));
      /* B8 lanjutan: bilah navigasi di atas judul jurnal (prev, next, kalender) */
      const jur = e.target.closest('[data-jur]');
      if (jur) return navigasiJurnal(jur.dataset.jur);
      const mode = e.target.closest('[data-kal-mode]');
      if (mode) return ubahTampilanKalender('mode', mode.dataset.kalMode);
      const bulan = e.target.closest('[data-kal-bulan]');
      if (bulan) return pilihBulanKalender(bulan.dataset.kalBulan);
      const tanggalTahun = e.target.closest('[data-kal-tahun-tanggal]');
      if (tanggalTahun) return pilihTanggalTahun(tanggalTahun.dataset.kalTahunTanggal);
      const hari = e.target.closest('[data-kal-hari]');
      if (hari) return geserKalender('pilih', hari.dataset.kalHari);
      const nav = e.target.closest('[data-kal]');
      if (nav) return geserKalender(nav.dataset.kal);
    });
    /* Tahap 2: navigasi mode/tanggal, filter, preferensi, dan geser acara. */
    document.addEventListener('dragstart', e => {
      const kartu = e.target.closest('[data-kal-seret]');
      if (!kartu || e.target.closest('.kal-acara-aksi')) { if (kartu) e.preventDefault(); return; }
      e.dataTransfer?.setData('text/plain', kartu.dataset.kalSeret);
      if (e.dataTransfer) e.dataTransfer.effectAllowed = 'move';
    });
    document.addEventListener('dragover', e => {
      const target = e.target.closest('[data-kal-drop]');
      if (target) { e.preventDefault(); if (e.dataTransfer) e.dataTransfer.dropEffect = 'move'; target.classList.add('kal-drop-aktif'); }
    });
    document.addEventListener('dragleave', e => e.target.closest('[data-kal-drop]')?.classList.remove('kal-drop-aktif'));
    document.addEventListener('drop', e => {
      const target=e.target.closest('[data-kal-drop]'), id=e.dataTransfer?.getData('text/plain');
      if(target&&id){e.preventDefault();target.classList.remove('kal-drop-aktif');pindahAcaraKalender(id,Number(target.dataset.kalDrop));}
    });
    /* Tahap 1 Kalender: lapisan, acara mandiri, dan rentang sepanjang hari. */
    document.addEventListener('change', e => {
      if (e.target.closest('[data-kal-notif-menit],[data-kal-notif-seharian],[data-kal-notif-tenang],[data-kal-notif-mulai],[data-kal-notif-selesai],[data-kal-notif-penting]')) { setPengingatDariKontrol(e.target); return; }
      const layer = e.target.closest('[data-kal-lapisan]');
      if (layer) { ubahLapisanKalender(layer.dataset.kalLapisan, layer.checked); return; }
      if (e.target.matches('[data-kal-sepanjang]')) {
        const waktu = e.target.closest('form')?.querySelector('.kal-waktu');
        if (waktu) {
          waktu.hidden = e.target.checked;
          waktu.querySelectorAll('input').forEach(x => { x.required = !e.target.checked; });
        }
        return;
      }
      const pref = e.target.closest('[data-kal-pref]');
      if (pref) { ubahTampilanKalender(pref.dataset.kalPref, pref.type === 'checkbox' ? pref.checked : pref.value); return; }
      const filter = e.target.closest('[data-kal-filter]');
      if (filter) { ubahTampilanKalender('filter', filter.value); return; }
      const kategori = e.target.closest('[data-kal-kategori]');
      if (kategori) { ubahTampilanKalender('kategori', kategori.value); return; }
      const tanggal = e.target.closest('[data-kal-tanggal]');
      if (tanggal && tanggal.value) geserKalender('pilih', new Date(`${tanggal.value}T12:00:00`).getTime());
    });
    document.addEventListener('submit', e => {
      const form = e.target.closest('[data-kal-cari-form]');
      if (form) { e.preventDefault(); cariKalender(form.querySelector('[name="q"]')?.value || ''); }
    });
    document.addEventListener('click', e => {
      const terkait=e.target.closest('[data-kal-catatan]');
      if(terkait){openNote(terkait.dataset.kalCatatan);return;}
      const templat=e.target.closest('[data-kal-templat]');
      if(templat){
        const detail=templat.closest('.kal-form-detail');
        if(terapkanTemplatAcara(detail)) detail.querySelector('[name="judul"]')?.focus();
        return;
      }
      const cepat=e.target.closest('[data-kal-cepat-tafsir]');
      if(cepat){isiPratinjauAcaraCepat(cepat.closest('.kal-form-detail'));return;}
      const skip=e.target.closest('[data-kal-kecualikan]');
      if(skip){kecualikanKejadianKalender(skip.dataset.kalKecualikan,skip.dataset.kalKejadian);return;}
      const edit = e.target.closest('[data-kal-edit]');
      if (edit) { bukaEditAcara(edit.dataset.kalEdit); return; }
      const hapus = e.target.closest('[data-kal-hapus]');
      if (hapus) { hapusAcaraKalender(hapus.dataset.kalHapus); return; }
      const hapusBlok=e.target.closest('[data-kal-blok-hapus]');
      if(hapusBlok){hapusBlokJadwal(hapusBlok.dataset.kalBlokHapus);return;}
      if (e.target.closest('[data-kal-batal-edit]')) { bukaEditAcara(''); return; }
    });
    document.addEventListener('submit', e => {
      const form = e.target.closest('[data-kal-acara-form]');
      if (form) { e.preventDefault(); simpanAcaraKalender(form); return; }
      const blok=e.target.closest('[data-kal-blok-form]');
      if(blok){e.preventDefault();simpanBlokJadwal(blok);}
    });
    /* K8: unduh & impor kalender .ics */
    document.addEventListener('click', e => {
      if (e.target.closest('[data-ics-unduh]')) unduhIcs();
    });
    document.addEventListener('change', e => {
      const f = e.target.closest && e.target.closest('[data-ics-impor]');
      if (f) { imporIcs(f.files && f.files[0]); f.value = ''; }
    });

    /* tombol silang pada gambar */
    document.addEventListener('click', e => {
      const x = e.target.closest('[data-imgx]');
      if (x) hapusGambar(x.dataset.imgx);
    });

    /* klik: properti, tag, wikilink, panel, sampah.
       TERDAFTAR SEBELUM delegasi app.js — tag di dalam baris catatan
       (data-open) memakai stopImmediatePropagation supaya barisnya
       tidak ikut terbuka. */
    document.addEventListener('click', e => {
      /* ── properti ── */
      const pa = e.target.closest('[data-prop-add]');
      if (pa) { openPop(menuTambahProp(), pa); return; }
      const po = e.target.closest('[data-prop-opt]');
      if (po) { tambahProp(po.dataset.propOpt); closeAll(); return; }
      const pok = e.target.closest('[data-prop-ok]');
      if (pok) {
        const inp = document.getElementById('prop-baru');
        const v = (inp ? inp.value : '').trim().toLowerCase();
        if (!/^[a-z0-9][a-z0-9_-]{0,24}$/.test(v)) {
          toast(tr('Kunci properti: huruf/angka kecil tanpa spasi'));
          if (inp) inp.focus();
          return;
        }
        tambahProp(v);
        closeAll();
        return;
      }
      const pd = e.target.closest('[data-prop-del]');
      if (pd) {
        const n = catatanBuka();
        if (!n) return;
        hapusProp(n, pd.dataset.propDel);
        touch(n);
        saveSoon();
        renderPropsArea();
        return;
      }

      /* ── jurnal: tombol catatan hari ini (beranda & lembar baru) ── */
      const jh = e.target.closest('[data-jurnal-hari]');
      if (jh) { bukaJurnalHari(); return; }

      /* ── urut daftar (B7): buka menu urut; pilih opsi ── */
      const ub = e.target.closest('[data-urut-buka]');
      if (ub) {
        openPop(menuUrut(), ub);
        return;
      }
      const us = e.target.closest('[data-urut-set]');
      if (us) {
        closeAll();
        setUrut(us.dataset.urutSet);
        go(cur);              /* gambar ulang daftar dengan urutan baru */
        toast(tr('Diurutkan') + ': ' + tr(namaUrut()));
        return;
      }

      /* ── pin: tombol semat kecil di baris daftar (A4) ──
         Daftar digambar ulang TANPA melompat ke atas: di layar Cari
         cukup segarkan hasilnya, di layar lain posisi scroll dijaga. */
      const px = e.target.closest('[data-pinx]');
      if (px) {
        e.preventDefault();
        e.stopImmediatePropagation();
        sematDariList(px.dataset.pinx);
        const w = document.getElementById('wrap');
        const sblm = w ? w.scrollTop : 0;
        if (cur === 'search') {
          const ci = document.getElementById('cari-in');
          renderHasilCari(ci ? ci.value : '');
        } else {
          go(cur);
          if (w) w.scrollTop = sblm;
        }
        return;
      }

      /* ── tag: chip daftar, baris halaman tag, atau #tag di editor ──
         Klik #tag di dalam editor yang sedang bisa disunting (mode
         tulis): klik biasa = menaruh kursor/menyunting seperti teks
         biasa (sama seperti tautan [[…]]); pakai tombol pengubah
         (Ctrl/⌘/Alt) atau buka dalam mode baca untuk memfilter daftar.
         Di mode baca & di luar editor, satu ketukan langsung memfilter. */
      const tg = e.target.closest('[data-tag], .ed-doc .tg');
      if (tg) {
        const tagEditor = !!e.target.closest('.ed-doc .tg');
        const edKelas = document.querySelector('.ed');
        const modeBaca = edKelas && edKelas.classList.contains('baca');
        if (tagEditor && !modeBaca && !(e.ctrlKey || e.metaKey || e.altKey)) return;
        e.preventDefault();
        e.stopImmediatePropagation();
        let nama = tg.dataset ? tg.dataset.tag : null;
        if (!nama && tg.textContent) nama = tg.textContent.replace(/^#/, '').trim();
        if (!nama) return;
        setTag(stt.tag === nama ? null : nama);
        go('notes');
        return;
      }
      const tx = e.target.closest('[data-tag-x]');
      if (tx) { e.preventDefault(); setTag(null); go('notes'); return; }

      /* ── wikilink dalam editor ──
         Mati (belum ada catatannya): satu ketukan langsung membuatnya.
         Hidup: di Mode Baca atau Ctrl/Cmd/Alt+klik = langsung buka;
         klik/ketuk biasa di Mode Tulis = tampilkan pill sentuh "Buka «Judul» ↗"
         tanpa merusak kursor mengetik! */
      const wl = e.target.closest('.ed-doc .wl');
      if (wl) {
        /* B3b: [[Nama.pdf#hal=N]] — tautan halaman PDF tidak pernah membuat catatan. */
        const pdfSas = sasaranPdfSpan(wl);
        if (pdfSas) {
          if (modeBacaBerlaku() || e.ctrlKey || e.metaKey || e.altKey) {
            e.preventDefault();
            e.stopImmediatePropagation();
            if (pdfSas.berkas) bukaPdfSasaran(pdfSas);
            else toast(tr('Berkas PDF tidak ditemukan. Lampirkan dulu di catatan.'));
            return;
          }
          if (pdfSas.berkas) tampilkanPillWikilink(wl);
          return;
        }
        const judul = judulSpan(wl);
        if (!judul) return;
        const ada = cariJudul(judul);
        if (!ada) {
          e.preventDefault();
          e.stopImmediatePropagation();
          buatNoteBerjudul(judul);
          return;
        }
        if (modeBacaBerlaku() || e.ctrlKey || e.metaKey || e.altKey) {
          e.preventDefault();
          e.stopImmediatePropagation();
          bukaSasaranTautan(ada, bagianSpan(wl));
          return;
        }
        tampilkanPillWikilink(wl);
        return;
      }

      /* ── panel data bawah editor ── */
      const taut = e.target.closest('[data-sebut-taut]');
      if (taut) {
        const [sid, bid] = taut.dataset.sebutTaut.split(':');
        const n = catatanBuka();
        const judul = n ? String(n.title || '').trim() : '';
        if (sid && bid && judul && tautkanSebutan(sid, bid, judul)) {
          muatPanels();
          toast(tr('Mention diubah jadi tautan'));
        }
        return;
      }
      const buat = e.target.closest('[data-dm-buat]');
      if (buat) { buatNoteBerjudul(buat.dataset.dmBuat); return; }
      const gl = e.target.closest('[data-graf-langkah]');
      if (gl) { setLangkahGraf(Number(gl.dataset.grafLangkah)); muatPanels(); return; }
      const buka = e.target.closest('[data-dm-buka]');
      if (buka) { lompatKe(buka.dataset.dmBuka, buka.dataset.dmBid || null); return; }

      /* ── sampah ── */
      const ph = e.target.closest('[data-pulih]');
      if (ph) { pulihkanSampah(ph.dataset.pulih); return; }
      const pu = e.target.closest('[data-putus]');
      if (pu) { hapusDuaKetuk(pu); return; }

      /* ── aksi sapuan baris daftar (D21) ── */
      const swd = e.target.closest('[data-sw-del]');
      if (swd) {
        hapusNoteDariList(swd.dataset.swDel);   /* soft-delete + Urungkan */
        segarkanSetelahSapuan();
        return;
      }
      const swa = e.target.closest('[data-sw-ars]');
      if (swa) {
        arsipNoteId(swa.dataset.swArs);
        segarkanSetelahSapuan();
        return;
      }
    });

/* P3: tampilkan {LANGKAH} baris berikutnya. Gambar ulang tanpa
   onBeforeLeave (mode pilih tetap hidup) dan posisi gulir dijaga. */
function muatLebihDaftar() {
  if (cur !== 'notes') return;
  const w = document.getElementById('wrap');
  const y = w ? w.scrollTop : 0;
  tambahBatasDaftar();
  go('notes', { segar: true, gulir: y });
}

document.addEventListener('click', e => {
  if (e.target.closest && e.target.closest('[data-muat-tombol]')) muatLebihDaftar();
});

/* Gambar ulang daftar sesudah aksi sapuan, posisi scroll dipertahankan. */
function segarkanSetelahSapuan() {
  const w = document.getElementById('wrap');
  const sblm = w ? w.scrollTop : 0;
  go(cur === 'notes' || cur === 'arsip' ? cur : 'notes');
  if (w) w.scrollTop = sblm;
}

    /* ── data masuk-keluar: ekspor / impor / konfirmasi ── */
    document.addEventListener('click', e => {
      const dash = e.target.closest('[data-dashboard-open]');
      if (dash) { e.preventDefault(); go('dashboard'); return; }
      const nx = e.target.closest('[data-note-act="ekspor"]');
      if (nx) { closeAll(); eksporMdCatatanSekarang(); return; }

      const eks = e.target.closest('[data-ekspor]');
      if (eks) {
        if (eks.dataset.ekspor === 'json') {
          cadanganJson().then(({ nama, teks }) => {
            unduh(nama, teks, 'application/json');
            toast(`${tr('Cadangan diunduh')}: ${nama}`);
          }).catch(() => toast(tr('Ekspor JSON gagal')));
        } else {
          eksporVaultMarkdown().then(({nama,entri,catatan})=>{
            if(!catatan){toast(tr('Tidak ada catatan untuk diekspor'));return;}
            unduh(nama,buatZip(entri),'application/zip');
            toast(`${tr('{n} catatan',{n:catatan})} → ${nama}`);
          }).catch(()=>toast(tr('Ekspor Markdown gagal')));
        }
        return;
      }
      const ip = e.target.closest('[data-impor]');
      if (ip) { pilihBerkasImpor(); return; }
      const tb = e.target.closest('[data-impor-batal]');
      if (tb) { closeAll(); imporTertunda = null; return; }
      const tt = e.target.closest('[data-impor-terapkan]');
      if (tt) { const resolutions = Object.fromEntries([...document.querySelectorAll('[data-n9-resolution],[data-backup-resolution]')].map(x => [x.dataset.n9Resolution || x.dataset.backupResolution, x.value])); closeAll(); terapkanImporTertunda(tt.dataset.imporTerapkan, resolutions); return; }
    });
    document.addEventListener('change', e => {
      const inp = e.target.closest ? e.target.closest('#impor-in') : null;
      if (inp && inp.files && inp.files[0]) {
        const f = inp.files[0];
        inp.value = '';
        prosesBerkasImpor(f);
      }
    });

    /* riwayat pencarian (ronde 7): chip riwayat & tombol bersihkan */
    document.addEventListener('click', e => {
      const rx = e.target.closest('[data-cari-riwayat]');
      if (rx) {
        const ci = document.getElementById('cari-in');
        if (ci) ci.value = rx.dataset.cariRiwayat || '';
        simpanRiwayat(rx.dataset.cariRiwayat || '');
        renderHasilCari(rx.dataset.cariRiwayat || '');
        return;
      }
      if (e.target.closest('[data-riwayat-hapus]')) {
        hapusRiwayat();
        renderHasilCari('');
        return;
      }
    });

    /* ketik: properti langsung menempel ke model; cari langsung mencari */
    document.addEventListener('input', e => {
      const pi = e.target.closest ? e.target.closest('.props [data-prop-k]') : null;
      if (pi) {
        const n = catatanBuka();
        if (!n) return;
        aturProp(n, pi.dataset.propK, pi.value);
        touch(n);
        saveSoon();
        return;
      }
      if (cur === 'notes' && e.target && e.target.id === 'notes-q') {
        const val = e.target.value || '';
        setKueriDaftar(val);
        const btnX = document.querySelector('.nq-bar [data-nq-bersih]');
        if (btnX) btnX.hidden = !val;
        const body = document.getElementById('notes-body');
        if (body) {
          body.innerHTML = renderIsiDaftarNotes();
          pasangThumbDaftar(body);
          pasangMuatLebih(muatLebihDaftar);
        }
        return;
      }
      if (cur === 'search' && e.target && e.target.id === 'cari-in') {
        setKueriCari(e.target.value);
        renderHasilCari(e.target.value);
      }
      if (cur === 'tags' && e.target && e.target.id === 'cari-tag') {
        setSaringTag(e.target.value);
        const w = document.getElementById('tags-daftar');
        if (w) w.innerHTML = daftarTagHtml(e.target.value);
      }
    });

    /* simpan kueri ke riwayat saat pengguna menekan Enter atau
       meninggalkan kolom cari — bukan tiap ketikan (riwayat tidak
       dipenuhi potongan kata yang belum selesai) */
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && e.target && e.target.id === 'notes-q' && e.target.value) {
        e.preventDefault();
        e.target.value = '';
        setKueriDaftar('');
        const btnX = document.querySelector('.nq-bar [data-nq-bersih]');
        if (btnX) btnX.hidden = true;
        const body = document.getElementById('notes-body');
        if (body) {
          body.innerHTML = renderIsiDaftarNotes();
          pasangThumbDaftar(body);
          pasangMuatLebih(muatLebihDaftar);
        }
        return;
      }
      if (e.key === 'Enter' && e.target && e.target.id === 'cari-in') {
        simpanRiwayat(e.target.value);
        renderHasilCari(e.target.value);
      }
    });
    document.addEventListener('change', e => {
      if (e.target && e.target.id === 'cari-in') simpanRiwayat(e.target.value);
    });

    /* tombol: Enter kunci properti bebas + akses keyboard panel/graph */
    document.addEventListener('keydown', e => {
      const b = document.getElementById('prop-baru');
      if (b && e.target === b && e.key === 'Enter') {
        e.preventDefault();
        const ok = document.querySelector('#pop [data-prop-ok]');
        if (ok) ok.click();
        return;
      }
      const t = e.target;
      if ((e.key === 'Enter' || e.key === ' ') && t && t.matches &&
          t.matches('[data-dm-buka],[data-dm-buat],[data-pinx]')) {
        e.preventDefault();
        t.click();
      }
    });

    /* siapkan editor tiap kali layar selesai digambar */
    let idPetunjukBuka = null;   /* catatan yang sudah menerima petunjuk singkat */
    onAfterRender(() => {
      /* D19: layar kunci tidak menyentuh editor sama sekali — isi
         catatan terkunci tidak boleh dirender / diproses di belakang
         pintu PIN. */
      if (cur === 'kunci') return;
      /* petunjuk mengetik tidak menetap di bar: tampil sekali sebagai
         notif 5 detik setiap kali MASUK catatan (mode tulis) */
      if (cur === 'editor' && state.openId !== idPetunjukBuka) {
        idPetunjukBuka = state.openId;
        const mech = document.getElementById('mech');
        if (mech && mech.classList.contains('on'))
          toast(tr('Ketuk untuk mengaktifkan · ketuk catatan untuk mengetik'), null, 5000);
      } else if (cur !== 'editor') {
        idPetunjukBuka = null;
      }
      closeAll();
      bersihkanPilihanGambar();   /* seleksi gambar tak boleh menempel antar layar */
      pending.clear();
      sticky.clear();
      mati.clear();
      const d = docEl();
      if (d && d.firstElementChild) caretEnd(d.firstElementChild);
      pastikanKolomAkhir(d);   /* catatan tak boleh berakhir di gambar */
      pasangSeret(d);
      /* undo tidak boleh melintas antar catatan */
      /* K26: riwayat dipulihkan dari IDB; catatan terkunci tidak pernah ditulis ke sana */
      const nCur = state.notes.find(x => x.id === state.openId);
      if (d) {
        resetHistory(state.openId, !(nCur && punyaKunci(nCur)));
        if (nCur) pulihkanRiwayat(state.openId);
      }
      /* nomor daftar tampil sejak render pertama, bukan menunggu ketikan */
      renumber();
      updateCount();
      syncBtns();
      pasangGambar();
      pasangAudio();
      pasangThumbDaftar(document.getElementById('wrap'));   /* C16 */
      if (cur === 'notes') pasangMuatLebih(muatLebihDaftar);   /* P3: baris berikut saat sentinel terlihat */
      isiPengaturan();
      tawarkanRecovery();
      tandaiTautan(docEl());
      /* panel data (tautan/backlink/mention/graph) & hasil cari */
      muatPanels();
      muatMutuGambar();        /* C17: tanda pilihan mutu gambar */
      sinkronModeBaca();
      sinkronSampulDOM();
      terapkanFokusDOM();
      if (cur === 'editor') pulihkanPosisiGulir(state.openId);
      if (cur === 'editor') kembalikanBarKeAwal();   /* P2: Undo/Redo/`/`/B/I selalu terlihat */
      else perbaruiGarisProgresBaca();
      terapkanUkuranLayar();   /* A−/A+ tersimpan langsung berlaku */
      if (cur === 'search') {
        const ci = document.getElementById('cari-in');
        /* kueri terakhir digambar ulang — pindah layar / aksi dari hasil
           tidak menghapus pencarian yang sedang berjalan */
        if (ci && ci.value) renderHasilCari(ci.value);
        if (ci) ci.focus();
      }
    });

    /* simpan saat aplikasi ditutup / dipindah ke belakang */
    /* ── lifecycle: jangan sampai ada yang tertinggal ──
       Hanya menyimpan kalau ADA perubahan tertunda. Sebelumnya `blur`
       selalu memaksa tulis ulang penuh — untuk catatan panjang itu
       pemborosan tiap kali jendela kehilangan fokus (mis. membuka
       panel devtools atau berpindah tab). */
    const tuntaskan = () => {
      if (cur === 'editor' && adaPerubahanTertunda()) saveNow();
    };
    window.addEventListener('pagehide', tuntaskan);
    window.addEventListener('beforeunload', tuntaskan);
    window.addEventListener('blur', tuntaskan);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') tuntaskan();
    });

    /* ── sapuan blob yatim saat aplikasi dibuka ──
       Jalur yang tidak kita kendalikan langsung (undo sisip gambar,
       simpan gagal di tengah, dsb.) bisa meninggalkan berkas di
       IndexedDB yang tidak dirujuk catatan mana pun. Sapuan ringan ini
       membersihkannya sekali tiap sesi. */
    setTimeout(() => bersihkanBlobYatim(), 4000)?.unref?.();

    /* tombol "Coba lagi" pada indikator status */
    document.addEventListener('click', e => {
      if (e.target.closest('[data-retry]')) cobaUlang();
    });

    /* pilihan Pulihkan / Buang pada bilah recovery */
    document.addEventListener('click', e => {
      const r = e.target.closest('[data-rec]');
      if (!r) return;
      if (r.dataset.rec === 'restore') pulihkanDraf();
      else { hapusDraf(); tutupBilahRecovery(); toast(tr('Perubahan dibuang')); }
    });

  }
};
