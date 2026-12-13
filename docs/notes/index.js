/* Modul Catatan — orkestrator ramping (Gelombang 2).
   Dipecah menjadi modul terfokus:
   - editor-lifecycle.js : status simpan, recovery draf, properti, wikilink, panel
   - pengaturan-ui.js    : halaman Pengaturan, bahasa/tema, data-io & sinkronisasi lazy
   - daftar-events.js    : delegasi daftar catatan, pencarian cepat, templat, kalender
   - daftar-virtual.js   : virtualisasi jendela untuk daftar catatan besar (>120 item)
   - hamoji-ringan.js    : jembatan ringan Hamoji (lazy-load hamoji.js + hamoji-gambar.js)
   - lazy-loader.js      : pemuatan on-demand semua modul sekunder berat. */

import { registerViews, onBeforeLeave, onAfterRender, cur, go } from '../core/router.js?v=20261213114639';
import { state } from '../core/store.js?v=20261213114639';
import { konfigurasi, onStatus, flush, reset as resetAutosave, STATUS, adaPerubahanTertunda } from '../core/autosave.js?v=20261213114639';
import { toast } from '../core/toast.js?v=20261213114639';
import { bebaskanUrl } from '../core/blobs.js?v=20261213114639';
import { t as tr } from '../core/i18n.js?v=20261213114639';
import { berandaView } from '../home/beranda.js?v=20261213114639';
import { notesView, pasangMuatLebih } from './views/list.js?v=20261213114639';
import { editorView } from './views/editor.js?v=20261213114639';
import { miscViews, renderHasilCari, muatMutuGambar } from './views/misc.js?v=20261213114639';
import { tugasView, reminderView } from './views/tugas.js?v=20261213114639';
import { dashboardView, bindDashboard } from './dashboard.js?v=20261213114639';
import { layarKunciView, bindKunci, punyaKunci } from './kunci.js?v=20261213114639';
import { bindEditor } from './editor/events.js?v=20261213114639';
import { renderBar } from './bar/render.js?v=20261213114639';
import { pasangPerilakuBar, kembalikanBarKeAwal } from './bar/perilaku.js?v=20261213114639';
import { bindPop, closeAll } from './menus/pop.js?v=20261213114639';
import { saveNow, updateCount, syncBtns, bacaEditor, tulisKeCatatan } from './editor/cleanup.js?v=20261213114639';
import { renumber, pastikanKolomAkhir } from './editor/blocks.js?v=20261213114639';
import { pending, sticky, mati } from './editor/marks.js?v=20261213114639';
import { docEl, caretEnd, kunciKeyboard } from './editor/caret.js?v=20261213114639';
import { resetHistory, pulihkanRiwayat } from './editor/history.js?v=20261213114639';
import { pasangGambar, bersihkanBlobYatim, pasangThumbDaftar } from './editor/image.js?v=20261213114639';
import { purgeSampahOtomatis } from './model.js?v=20261213114639';
import { sinkronModeBaca } from './mode-baca.js?v=20261213114639';
import { bindBacaPlus, terapkanUkuranLayar, tutupCari, matikanZen } from './baca-plus.js?v=20261213114639';
import { bindDaftarIsi } from './daftar-isi.js?v=20261213114639';
import { bindSaringan } from './saringan.js?v=20261213114639';
import { bindAturan } from './aturan.js?v=20261213114639';
import { bindEkstensiApi } from './ekstensi-ui.js?v=20261213114639';
import { bindKolaborasiUI } from './kolaborasi-ui.js?v=20261213114639';
import { bindKilasBalik } from './kilas-balik.js?v=20261213114639';
import { bindLipatBagian } from './lipat-bagian.js?v=20261213114639';
import { bindSwipe } from './swipe.js?v=20261213114639';
import { bindPilih } from './pilih.js?v=20261213114639';
import { bindBilahTeks } from './editor/bilah-teks.js?v=20261213114639';
import { bindVaultTools } from './vault-tools-ui.js?v=20261213114639';
import { bindTape } from './editor/tape.js?v=20261213114639';
import { bindBlokModern, pasangAudio } from './editor/blok-modern.js?v=20261213114639';
import { bindBlokGenerasiBaru } from './editor/blok-generasi-baru.js?v=20261213114639';
import {
  bindNavigasiFokus, pulihkanPosisiGulir, perbaruiGarisProgresBaca, terapkanFokusDOM, sinkronSampulDOM,
} from './navigasi-fokus.js?v=20261213114639';
import { bindHamojiRingan, selaraskanPosisiStiker } from './hamoji-ringan.js?v=20261213114639';
import { pasangBridgeAndroid } from '../core/android-bridge.js?v=20261213114639';
import { pasangPratinjauTautan } from './pratinjau-tautan.js?v=20261213114639';
import { bindTagWarna } from './tagwarna.js?v=20261213114639';
import { bindGaleri } from './galeri.js?v=20261213114639';
import { pasangSeret } from './drag.js?v=20261213114639';
import { muatPanels } from './panels.js?v=20261213114639';
import { bindTataGambar, bersihkanPilihanGambar } from './tata-gambar.js?v=20261213114639';
import { tandaiTautan } from './wikilink.js?v=20261213114639';
import { tampilkanStatus, tawarkanRecovery, bindEditorLifecycle } from './editor-lifecycle.js?v=20261213114639';
import { isiPengaturan, bindPengaturanDanData } from './pengaturan-ui.js?v=20261213114639';
import { bindDaftarDanKalender, muatLebihDaftar } from './daftar-events.js?v=20261213114639';
import { bindPintasanKeyboard } from './pintasan.js?v=20261213114639';
import { pasangDaftarVirtual, lepaskanDaftarVirtual } from './daftar-virtual.js?v=20261213114639';
import { muatUjian } from './lazy-loader.js?v=20261213114639';

/* Rute lazy untuk Persiapan Ujian (ujian.js + ujian-murni.js ~550 LOC tidak
   dimuat saat startup; dimuat sekali saat pengguna pertama kali membuka Ujian). */
let _ujianMod = null;
function buatLazyUjianView(nama) {
  return () => {
    if (_ujianMod && _ujianMod.ujianViews && _ujianMod.ujianViews[nama]) {
      return _ujianMod.ujianViews[nama]();
    }
    muatUjian().then(m => {
      _ujianMod = m;
      registerViews(m.ujianViews, m.ujianTitles, m.ujianInduk);
      if (cur === nama) go(nama, { segar: true });
    });
    return `<div class="page"><div class="empty"><p>${tr('Memuat persiapan ujian…')}</p></div></div>`;
  };
}

const LAZY_UJIAN_VIEWS = {
  ujian: buatLazyUjianView('ujian'),
  'ujian-ruang': buatLazyUjianView('ujian-ruang'),
  'ujian-latihan': buatLazyUjianView('ujian-latihan'),
};
const LAZY_UJIAN_TITLES = {
  ujian: 'Persiapan ujian',
  'ujian-ruang': 'Ruang ujian',
  'ujian-latihan': 'Latihan ujian',
};
const LAZY_UJIAN_INDUK = {
  'ujian-ruang': 'ujian',
  'ujian-latihan': 'ujian-ruang',
};

export const notesModule = {
  id: 'notes',
  name: 'Catatan',
  color: '#3F6F5B',

  init() {
    registerViews(
      {
        home: berandaView, notes: notesView, editor: editorView, kunci: layarKunciView,
        dashboard: dashboardView, ...miscViews, task: tugasView, rem: reminderView,
        ...LAZY_UJIAN_VIEWS,
      },
      {
        home: 'Beranda', notes: 'Catatan', editor: '', kunci: 'Terkunci',
        rem: 'Reminder', task: 'Tugas', search: 'Cari', tags: 'Tag',
        arsip: 'Arsip', trash: 'Sampah', set: 'Pengaturan', dashboard: 'Dashboard note',
        ...LAZY_UJIAN_TITLES,
      },
      LAZY_UJIAN_INDUK
    );

    /* Hubungkan editor <-> autosave manager */
    konfigurasi({ baca: bacaEditor, tulis: tulisKeCatatan });
    onStatus(tampilkanStatus);
    onStatus(s => { if (s === STATUS.SAVED && cur === 'editor') muatPanels(); });

    renderBar();
    pasangPerilakuBar();
    bindEditor();
    bindPop();
    bindTataGambar();
    bindBacaPlus();
    bindDaftarIsi();
    bindSaringan();
    bindAturan();
    bindDashboard();
    bindEkstensiApi();
    bindKolaborasiUI();
    bindKilasBalik();
    bindLipatBagian();
    bindTagWarna();
    bindGaleri();
    bindKunci();
    bindSwipe();
    bindPilih();
    bindBilahTeks();
    bindVaultTools();
    bindTape();
    bindBlokModern();
    bindHamojiRingan();        /* Gelombang 2: jembatan ringan 0-cost sebelum dipakai */
    pasangPratinjauTautan();
    bindBlokGenerasiBaru();
    bindNavigasiFokus();

    /* Modul delegasi yang diekstrak dari index.js */
    bindPengaturanDanData();
    bindEditorLifecycle();
    bindDaftarDanKalender();
    bindPintasanKeyboard();
    pasangBridgeAndroid();

    purgeSampahOtomatis();

    /* Selaraskan posisi stiker terjangkar saat ukuran layar berubah */
    window.addEventListener('resize', () => {
      if (cur !== 'editor') return;
      const n = state.notes.find(x => x.id === state.openId);
      if (n && Array.isArray(n.stickers) && n.stickers.length) selaraskanPosisiStiker(n.stickers);
    }, { passive: true });

    onBeforeLeave(from => {
      if (from === 'editor') { flush(); resetAutosave(); }
      if (from === 'notes') lepaskanDaftarVirtual();
      const mb = document.getElementById('mode');
      if (mb) mb.style.display = 'none';
      const hb = document.getElementById('hamoji-btn');
      if (hb) hb.style.display = 'none';
      matikanZen();
      tutupCari();
      bebaskanUrl();
    });

    let idPetunjukBuka = null;
    onAfterRender(() => {
      if (cur === 'kunci') return;
      if (cur === 'editor' && state.openId !== idPetunjukBuka) {
        idPetunjukBuka = state.openId;
        const mech = document.getElementById('mech');
        if (mech && mech.classList.contains('on'))
          toast(tr('Ketuk untuk mengaktifkan · ketuk catatan untuk mengetik'), null, 5000);
      } else if (cur !== 'editor') {
        idPetunjukBuka = null;
      }
      closeAll();
      bersihkanPilihanGambar();
      pending.clear();
      sticky.clear();
      mati.clear();
      const d = docEl();
      if (d) {
        /* Kunci papan ketik SEBELUM menyiapkan caret agar Android WebView / browser mobile
           tidak pernah memunculkan soft keyboard otomatis saat pertama kali masuk ke catatan. */
        kunciKeyboard();
        if (d.firstElementChild) caretEnd(d.firstElementChild);
        if (cur === 'editor') {
          const lepaskanFokusAwal = () => {
            try {
              const ae = document.activeElement;
              if (!ae) return;
              const edMasihKunci = d.getAttribute('inputmode') === 'none';
              if ((edMasihKunci && (ae === d || d.contains(ae))) || ae.classList?.contains('ed-t') || ae.id === 'cari-in') {
                ae.blur?.();
              }
            } catch {}
          };
          lepaskanFokusAwal();
          if (typeof requestAnimationFrame === 'function') requestAnimationFrame(lepaskanFokusAwal);
        }
      }
      pastikanKolomAkhir(d);
      pasangSeret(d);
      const nCur = state.notes.find(x => x.id === state.openId);
      if (d) {
        resetHistory(state.openId, !(nCur && punyaKunci(nCur)));
        if (nCur) pulihkanRiwayat(state.openId);
      }
      renumber();
      updateCount();
      syncBtns();
      pasangGambar();
      pasangAudio();
      if (cur === 'editor' && nCur && Array.isArray(nCur.stickers) && nCur.stickers.length) {
        selaraskanPosisiStiker(nCur.stickers);
      }
      pasangThumbDaftar(document.getElementById('wrap'));
      if (cur === 'notes') {
        pasangMuatLebih(muatLebihDaftar);
        pasangDaftarVirtual();
      } else {
        lepaskanDaftarVirtual();
      }
      isiPengaturan();
      tawarkanRecovery();
      tandaiTautan(docEl());
      muatPanels();
      muatMutuGambar();
      sinkronModeBaca();
      sinkronSampulDOM();
      terapkanFokusDOM();
      if (cur === 'editor') pulihkanPosisiGulir(state.openId);
      if (cur === 'editor') kembalikanBarKeAwal();
      else perbaruiGarisProgresBaca();
      terapkanUkuranLayar();
      if (cur === 'search') {
        const ci = document.getElementById('cari-in');
        if (ci && ci.value) renderHasilCari(ci.value);
        if (ci) ci.focus();
      }
    });

    const tuntaskan = () => {
      if (cur === 'editor' && adaPerubahanTertunda()) saveNow();
    };
    window.addEventListener('pagehide', tuntaskan);
    window.addEventListener('beforeunload', tuntaskan);
    window.addEventListener('blur', tuntaskan);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') tuntaskan();
    });

    setTimeout(() => bersihkanBlobYatim(), 4000)?.unref?.();
  },
};
