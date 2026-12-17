/* Titik masuk Hara. Daftarkan modul di sini. */
import { load, state } from './core/store.js?v=20261216024527';
import {
  go, onAfterRender, kembali, cur, adaInduk,
  daftarkanPenanganKembali, tanganiTombolKembaliPerangkat,
} from './core/router.js?v=20261216024527';
import { toast } from './core/toast.js?v=20261216024527';
import { mulaiPengingatKalender } from './notes/kalender-pengingat.js?v=20261216024527';
import { mulaiPembaruan, tutupDialogPembaruan } from './core/pembaruan.js?v=20261216024527';
import { mulaiBeranda } from './home/beranda.js?v=20261216024527';
import { mulaiAktivitas } from './home/aktivitas.js?v=20261216024527';
import { terapkan as terapkanTema, toggle as toggleTema } from './core/theme.js?v=20261216024527';
import { initPalette, daftarkanSumber, daftarkanOmnibar, bukaPalette, tutupPalette } from './core/palette.js?v=20261216024527';
import { daftarkanKonteksLayar, ambilKonteksLayarAktif } from './core/konteks-layar.js?v=20261216024527';
import { daftarkanGrupFitur } from './core/menu-fitur.js?v=20261216024527';
import { buatRingkasan, buatTinjauan, itemPintar } from './notes/pintar-aksi.js?v=20261216024527';
import { notesModule } from './notes/index.js?v=20261216024527';
import { renamerModule, unduhLogRenamerCsv, renamerAlatCtx } from './renamer/index.js?v=20261216024527';
import { musikModule } from './musik/index.js?v=20261216024527';
import { fotoModule } from './foto/index.js?v=20261216024527';
import { tanganiKembaliStudioFoto } from './foto/layar.js?v=20261216024527';
import { pixelModule, tanganiKembaliStudioPiksel } from './pixel/index.js?v=20261216024527';
import { asistenModule, tanganiKembaliAsisten, bukaAsistenDenganCatatan } from './asisten/index.js?v=20261216024527';
import {
  initAsistenCepat, bukaAsistenCepat, tanganiKembaliAsistenCepat,
  segarkanKapsulAsisten, pasangHoldToTalkFab, deteksiPerintahOmnibar,
  ambilPrefOverlay, simpanPrefOverlay,
} from './asisten/overlay-cepat.js?v=20261216024527';
import { dompetModule, tanganiKembaliDompet } from './dompet/index.js?v=20261216024527';
import { ritmeModule, tanganiKembaliRitme } from './ritme/index.js?v=20261216024527';
import { zineModule, tanganiKembaliZine } from './zine/index.js?v=20261216024527';
import { qrModule, tanganiKembaliQr } from './qr/index.js?v=20261216024527';
import { dokumenModule, tanganiKembaliDokumen } from './dokumen/index.js?v=20261216024527';
import { kalkulatorModule, tanganiKembaliKalkulator } from './kalkulator/index.js?v=20261216024527';
import { rekamanModule, tanganiKembaliRekaman } from './rekaman/index.js?v=20261216024527';
import { audioEditorModule, tanganiKembaliAudioEditor } from './audio-editor/index.js?v=20261216024527';
import { papanKlipModule } from './papan-klip/index.js?v=20261216024527';
import { sumberTugasTerbuka } from './notes/tugas-sumber.js?v=20261216024527';
import { newNote, delNote, openNote, pinNote, arsipNote, duplikatNote }
  from './notes/model.js?v=20261216024527';
import { bukaJurnalHari } from './notes/harian.js?v=20261216024527';
import { menuCatatan } from './notes/menus/note-menu.js?v=20261216024527';
import { openPop, closeAll, penambatAdalah } from './notes/menus/pop.js?v=20261216024527';
import { toggleBelajar, jalankanBelajarPalet } from './notes/belajar-jembatan.js?v=20261216024527';
import { bukaDialogSampulCatatan, bukaGrafInteraktif } from './notes/navigasi-fokus.js?v=20261216024527';
import { panelKunciCatatan, terlihat, kunciUlangSekarang, punyaKunci } from './notes/kunci.js?v=20261216024527';
import {
  muatStatistik, muatFokus, muatAmbience, muatFiturLanjutan, muatAlatCerdas,
  muatShare, muatTemplat, muatKertas, muatCariGanti, muatInfoCatatan, muatRenamerAlat,
  muatTanyaVault, muatAsistenTulis, muatKanvasSpasial, muatMindmapOutline, muatEntitasCerdas,
  muatSplitView, muatPresentasi, muatTextExpander, muatWritingCoach, muatRiwayatDiff,
  muatTimeBlocking, muatTugasLanjutan, muatPomodoroCatatan, muatJurnalCerdas, muatBelajarCloze,
  muatPemindaiDokumen, muatAudioBab, muatEksporPro, muatImporVault, muatSoundtrackCatatan,
} from './notes/lazy-loader.js?v=20261216024527';
import { t as tr, setBahasa, bahasaSekarang, terjemahStatis } from './core/i18n.js?v=20261216024527';

const MODULES = [notesModule, renamerModule, musikModule, fotoModule, pixelModule, asistenModule, dompetModule, ritmeModule, zineModule, qrModule, dokumenModule, kalkulatorModule, rekamanModule, audioEditorModule, papanKlipModule];

/* Kamus non-bawaan dimuat sesuai bahasa tersimpan saja; lalu data dimuat
   dengan kamus siap supaya judul/UI awal tidak berkedip bahasa. */
await setBahasa(bahasaSekarang());
terjemahStatis();
/* Muat data dulu (IndexedDB, asinkron), baru pasang modul. */
await load();
/* Tahap 5: jadwalkan pengingat acara lokal setelah data kalender tersedia. */
mulaiPengingatKalender();
MODULES.forEach(m => m.init());
terapkanTema();

/* Daftarkan konteks layar 3-lapis untuk Beranda & Catatan/Editor (hormat penuh kunci catatan) */
daftarkanKonteksLayar('home', () => ({
  modul: 'home',
  namaModul: 'Beranda',
  terkunci: false,
  state: { jumlahCatatan: (state.notes || []).filter(n => n && !n.deletedAt && !n.archived).length },
  chips: [
    { id: 'hm-hari', label: 'Ringkas hari ini', prompt: 'Ringkas hari ini dan prioritas utamaku' },
    { id: 'hm-dompet', label: 'Cek Dompet', prompt: 'Berapa saldo dan safe-to-spend Dompet hari ini?' },
    { id: 'hm-ritme', label: 'Cek Ritme', prompt: 'Bagaimana ritme mood dan kebiasaanku 7 hari terakhir?' },
    { id: 'hm-catat', label: 'Catat transaksi', prompt: 'Catat ', kirimLangsung: false },
  ],
}));

daftarkanKonteksLayar('notes', layar => {
  if (layar === 'editor') {
    const n = (state.notes || []).find(x => x.id === state.openId);
    if (!n) return { modul: 'notes', namaModul: 'Catatan', tab: 'editor' };
    if (punyaKunci(n) && !terlihat(n)) {
      return { modul: 'notes', namaModul: 'Catatan', terkunci: true };
    }
    let teksSeleksi = '';
    let rangeBeku = null;
    try {
      const sel = window.getSelection?.();
      const s = sel ? String(sel.toString() || '').trim() : '';
      if (s && sel.rangeCount > 0) {
        teksSeleksi = s.slice(0, 360);
        rangeBeku = sel.getRangeAt(0).cloneRange();
      }
    } catch { /* abaikan */ }
    const aktifEl = document.activeElement;
    const diEditor = Boolean(aktifEl && (aktifEl.isContentEditable || aktifEl.tagName === 'TEXTAREA'));
    const selection = teksSeleksi ? {
      jenis: 'seleksi',
      id: n.id,
      judul: n.title || 'Catatan aktif',
      teks: teksSeleksi,
      ekstra: { catatanId: n.id, modeSeleksi: true },
      terapkan(teksBaru) {
        if (!rangeBeku || !diEditor || !aktifEl.isConnected) return false;
        try {
          rangeBeku.deleteContents();
          rangeBeku.insertNode(document.createTextNode(String(teksBaru || '').trim()));
          aktifEl.dispatchEvent(new Event('input', { bubbles: true }));
          return true;
        } catch { return false; }
      },
    } : {
      jenis: 'catatan',
      id: n.id,
      judul: n.title || 'Tanpa judul',
      ekstra: { jumlahBlok: (n.blocks || []).length },
    };
    return {
      modul: 'notes',
      namaModul: 'Catatan',
      tab: 'editor',
      state: { judul: n.title || 'Tanpa judul', blok: (n.blocks || []).length },
      selection,
      chips: teksSeleksi ? [
        { id: 'nt-rapi', label: 'Rapikan kalimat', prompt: 'Rapikan kalimat yang kupilih agar lebih jelas dan alami.' },
        { id: 'nt-ringkas', label: 'Ringkas pilihan', prompt: 'Ringkas teks terpilih ini menjadi satu kalimat padat.' },
        { id: 'nt-tugas', label: 'Jadikan daftar tugas', prompt: 'Ubah teks terpilih ini menjadi daftar tugas singkat.' },
      ] : [
        { id: 'nt-sum', label: 'Ringkas catatan ini', prompt: 'Ringkas catatan yang sedang kubuka.' },
        { id: 'nt-todo', label: 'Ekstrak tugas', prompt: 'Sebutkan langkah aksi / tugas dari catatan ini.' },
      ],
    };
  }
  return {
    modul: 'notes',
    namaModul: 'Catatan',
    tab: 'daftar',
    state: { total: (state.notes || []).filter(n => n && !n.deletedAt && !n.archived).length },
    chips: [
      { id: 'nt-baru', label: 'Cari / ringkas', prompt: 'Ringkas catatan terbaruku' },
      { id: 'nt-tugas', label: 'Tugas tertunda', prompt: 'Apa tugas yang belum selesai?' },
    ],
  };
});

initAsistenCepat();

/* Helper ringkas jalankan aksi modul sekunder on-demand */
const jalankanLanjutan = (fn, ...args) => muatFiturLanjutan().then(m => m[fn](...args));
const jalankanAlatRenamer = fn => {
  go('renamer');
  muatRenamerAlat().then(m => m[fn](renamerAlatCtx()));
};

/* ── Command palette (K1): Ctrl/⌘+K ──
   Sumber perintah didaftarkan di sini, di satu tempat. Palette sendiri
   tidak tahu isi modul. Catatan dibaca dari state saat palette dibuka. */
initPalette();
daftarkanOmnibar(kueri => {
  const ctx = ambilKonteksLayarAktif(cur);
  const det = deteksiPerintahOmnibar(kueri, ctx);
  if (!det) return [];
  return [{
    id: 'ai-omnibar',
    label: det.label,
    hint: det.hint,
    jalan: () => bukaAsistenCepat({
      promptAwal: det.prompt || kueri,
      kirimOtomatis: true,
    }),
  }];
});
daftarkanSumber(() => [
  { id: 'go-home', label: tr('Beranda'), hint: tr('Layar'), jalan: () => go('home') },
  { id: 'go-notes', label: tr('Catatan'), hint: tr('Layar'), jalan: () => go('notes') },
  { id: 'go-task', label: tr('Tugas'), hint: tr('Layar'), cari: 'to-do tenggat', jalan: () => go('task') },
  { id: 'go-rem', label: tr('Reminder'), hint: tr('Layar'), cari: 'pengingat tenggat', jalan: () => go('rem') },
  { id: 'go-search', label: tr('Cari'), hint: tr('Layar'), jalan: () => go('search') },
  { id: 'go-tags', label: tr('Tag'), hint: tr('Layar'), jalan: () => go('tags') },
  { id: 'go-arsip', label: tr('Arsip'), hint: tr('Layar'), jalan: () => go('arsip') },
  { id: 'go-trash', label: tr('Sampah'), hint: tr('Layar'), jalan: () => go('trash') },
  { id: 'go-set', label: tr('Pengaturan'), hint: tr('Layar'), cari: 'setelan opsi', jalan: () => go('set') },
  { id: 'go-renamer', label: tr('Ganti Nama Massal'), hint: tr('Alat'), cari: 'rename berkas', jalan: () => go('renamer') },
  { id: 'go-foto', label: tr('Studio Foto'), hint: tr('Alat'), cari: 'edit gambar foto filter crop warna', jalan: () => go('foto') },
  { id: 'go-pixel', label: tr('Studio Piksel'), hint: tr('Alat'), cari: 'pixel art piksel gambar sprite aseprite kanvas kuas palet', jalan: () => go('pixel') },
  { id: 'go-dompet', label: tr('Dompet'), hint: tr('Alat'), cari: 'uang keuangan pengeluaran pemasukan langganan anggaran struk budget', jalan: () => go('dompet') },
  { id: 'go-ritme', label: tr('Ritme Harian'), hint: tr('Alat'), cari: 'habit kebiasaan mood energi streak heatmap jurnal refleksi', jalan: () => go('ritme') },
  { id: 'go-zine', label: tr('Studio Zine & Komik'), hint: tr('Alat'), cari: 'komik zine panel webtoon pdf balon dialog manga', jalan: () => go('zine') },
  { id: 'go-qr', label: tr('QR & Barcode Toolkit'), hint: tr('Alat'), cari: 'qr barcode scan pindai qris wifi vcard ean code128', jalan: () => go('qr') },
  { id: 'go-dokumen', label: tr('Document Scanner'), hint: tr('Alat'), cari: 'dokumen scan pindai pdf ocr ktp tanda tangan watermark redaksi', jalan: () => go('dokumen') },
  { id: 'go-kalkulator', label: tr('Calculator Suite'), hint: tr('Alat'), cari: 'kalkulator calculator scientific ilmiah diskon tip split bill pinjaman cicilan bunga tanggal usia konverter satuan bbm bmi ipk', jalan: () => go('kalkulator') },
  { id: 'go-rekaman', label: tr('Voice Recorder'), hint: tr('Alat'), cari: 'rekam suara voice recorder audio mikrofon jeda waveform bookmark penanda trim noise', jalan: () => go('rekaman') },
  { id: 'go-audio-editor', label: tr('Audio Editor'), hint: tr('Alat'), cari: 'audio editor sunting trim gain fade normalisasi noise reduction wav', jalan: () => go('audio-editor') },
  { id: 'go-papan-klip', label: tr('Papan Klip'), hint: tr('Alat'), cari: 'clipboard papan klip copy paste tempel pin templat snippet aksi teks otp privasi', jalan: () => go('klip') },
  { id: 'new-note', label: tr('Catatan baru'), hint: tr('Aksi'), cari: 'tulis buat', jalan: () => newNote() },
  { id: 'new-jurnal', label: tr('Jurnal hari ini'), hint: tr('Aksi'), cari: 'harian diary', jalan: () => bukaJurnalHari() },
  { id: 'alat-regex', label: tr('Renamer: regex & pustaka pola'), hint: tr('Alat'), cari: 'regex pola pustaka', jalan: () => jalankanAlatRenamer('bukaRegex') },
  { id: 'alat-contoh', label: tr('Renamer: belajar dari contoh'), hint: tr('Alat'), cari: 'flash fill contoh pola', jalan: () => jalankanAlatRenamer('bukaBelajarContoh') },
  { id: 'alat-syarat', label: tr('Renamer: syarat & grup aturan'), hint: tr('Alat'), cari: 'kondisi bersyarat grup when', jalan: () => jalankanAlatRenamer('bukaSyaratAturan') },
  { id: 'alat-dup', label: tr('Renamer: cari berkas duplikat'), hint: tr('Alat'), cari: 'duplikat hash sha gambar mirip', jalan: () => jalankanAlatRenamer('bukaDuplikat') },
  { id: 'resep-ekspor', label: tr('Renamer: ekspor resep'), hint: tr('Alat'), cari: 'resep preset simpan json', jalan: () => jalankanAlatRenamer('eksporResep') },
  { id: 'resep-impor', label: tr('Renamer: impor resep'), hint: tr('Alat'), cari: 'resep preset muat json', jalan: () => jalankanAlatRenamer('pilihResepUntukImpor') },
  { id: 'belajar-materi', label: tr('Mode belajar: materi dan catatan'), hint: tr('Aksi'), cari: 'belajar materi pdf berdampingan dua panel split tab', jalan: () => jalankanBelajarPalet() },
  { id: 'asisten', label: tr('Asisten Hara'), hint: tr('Layar'), cari: 'asisten ai karakter chat tanya otak lokal offline', jalan: () => go('asisten') },
  { id: 'asisten-studio', label: tr('Character Studio Pro'), hint: tr('Layar'), cari: 'character studio pro karakter persona kepribadian slider few shot anchor json', jalan: () => go('asisten-studio') },
  { id: 'asisten-lab', label: tr('Lab Latihan & Memori'), hint: tr('Layar'), cari: 'lab latihan training lorebook memori kurikulum kuis playbook exemplar ajari', jalan: () => go('asisten-lab') },
  { id: 'asisten-mesin', label: tr('Mesin AI Offline'), hint: tr('Layar'), cari: 'mesin ai offline llm qwen gemma gguf llama ollama parameter thinking', jalan: () => go('asisten-mesin') },
  { id: 'fokus', label: tr('Timer fokus'), hint: tr('Aksi'), cari: 'pomodoro timer fokus belajar hitung mundur', jalan: () => muatFokus().then(m => m.bukaFokus()) },
  { id: 'ambience', label: tr('Suara latar'), hint: tr('Aksi'), cari: 'suara latar derau noise ambience belajar fokus', jalan: () => muatAmbience().then(m => m.bukaAmbience()) },
  { id: 'ujian', label: tr('Persiapan ujian'), hint: tr('Layar'), cari: 'ujian exam soal latihan materi ruang', jalan: () => go('ujian') },
  { id: 'baca-keras', label: tr('Baca catatan ini keras'), hint: tr('Aksi'), cari: 'baca keras suara tts dengarkan', jalan: () => jalankanLanjutan('bacaCatatanKeras') },
  { id: 'baca-stop', label: tr('Hentikan baca keras'), hint: tr('Aksi'), cari: 'hentikan diam suara', jalan: () => jalankanLanjutan('hentikanBaca') },
  { id: 'dikte', label: tr('Dikte: catatan baru'), hint: tr('Aksi'), cari: 'dikte suara stt bicara ketik', jalan: () => jalankanLanjutan('dikteCatatanBaru') },
  { id: 'cad-unduh', label: tr('Cadangan terenkripsi: unduh'), hint: tr('Aksi'), cari: 'cadangan backup sandi enkripsi frasa', jalan: () => jalankanLanjutan('bukaCadanganTerenkripsiDialog') },
  { id: 'cad-pulih', label: tr('Cadangan terenkripsi: pulihkan'), hint: tr('Aksi'), cari: 'cadangan backup pulihkan sandi frasa', jalan: () => jalankanLanjutan('pilihCadanganTerenkripsiUntukPulih') },
  { id: 'vault-terpadu', label: tr('Hara Vault Terpadu'), hint: tr('Data'), cari: 'vault backup cadangan terpadu seluruh modul aes', jalan: () => import('./core/vault-terpadu.js?v=20261216024527').then(m => m.bukaModalVaultTerpadu()) },
  { id: 'storage-health', label: tr('Kesehatan Penyimpanan'), hint: tr('Data'), cari: 'storage penyimpanan ruang cache bersih grafik', jalan: () => import('./core/vault-terpadu.js?v=20261216024527').then(m => m.bukaModalKesehatanPenyimpanan()) },
  { id: 'musik-wrapped', label: tr('Hara Wrapped Mini'), hint: tr('Musik'), cari: 'wrapped musik rekap lagu crossfade jurnal', jalan: () => import('./musik/wrapped.js?v=20261216024527').then(m => m.bukaModalWrappedMini()) },
  { id: 'suara-pintar', label: tr('Catatan Suara Pintar'), hint: tr('Catatan'), cari: 'suara voice dikte rekam catatan terstruktur tugas', jalan: () => import('./notes/suara-pintar.js?v=20261216024527').then(m => m.bukaModalCatatanSuaraPintar()) },
  { id: 'tenggat-tugas', label: tr('Ubah baris bertenggat jadi tugas'), hint: tr('Aksi'), cari: 'tenggat reminder tugas jadikan', jalan: () => jalankanLanjutan('jadikanBarisTenggatTugas') },
  { id: 'tabel-props', label: tr('Tabel properti'), hint: tr('Aksi'), cari: 'tabel properti database tabel kolom', jalan: () => jalankanLanjutan('bukaTabelProperti') },
  { id: 'graf-jaringan', label: tr('Peta jaringan catatan'), hint: tr('Alat'), cari: 'graf graph jaringan peta wikilink semantik yatim', jalan: () => bukaGrafInteraktif() },
  { id: 'kanvas-spasial', label: tr('Papan Putih Spasial'), hint: tr('Alat'), cari: 'kanvas canvas whiteboard papan spasial sticky', jalan: () => muatKanvasSpasial().then(m => m.bukaKanvasSpasial()) },
  { id: 'mindmap-catatan', label: tr('Mindmap Catatan'), hint: tr('Alat'), cari: 'mindmap peta pikiran outline cabang', jalan: () => muatMindmapOutline().then(m => m.bukaMindmapCatatan()) },
  { id: 'entitas-catatan', label: tr('Entitas Cerdas'), hint: tr('Alat'), cari: 'entitas entity tanggal uang telepon email resi', jalan: () => muatEntitasCerdas().then(m => m.bukaPanelEntitasCatatan()) },
  { id: 'split-view', label: tr('Split-View berdampingan'), hint: tr('Catatan'), cari: 'split dual pane berdampingan bandingkan dua catatan', jalan: () => muatSplitView().then(m => m.toggleSplitView()) },
  { id: 'presentasi-slide', label: tr('Presentasi slide otomatis'), hint: tr('Catatan'), cari: 'presentasi slide deck laser pointer layar penuh', jalan: () => muatPresentasi().then(m => m.bukaPresentasi()) },
  { id: 'writing-coach', label: tr('Writing Coach & Komentar'), hint: tr('Catatan'), cari: 'writing coach typewriter fokus komentar margin kata', jalan: () => muatWritingCoach().then(m => m.bukaWritingCoach()) },
  { id: 'text-expander', label: tr('Text Expander & Snippet'), hint: tr('Catatan'), cari: 'snippet expander pemicu templat cepat tgl jam rapat', jalan: () => muatTextExpander().then(m => m.bukaManajerSnippet()) },
  { id: 'time-travel-versi', label: tr('Time-Travel Riwayat Versi'), hint: tr('Catatan'), cari: 'time travel slider diff kata riwayat versi blok', jalan: () => muatRiwayatDiff().then(m => m.bukaTimeTravelVersi()) },
  { id: 'daily-planner', label: tr('Daily Planner & Time-Blocking'), hint: tr('Produktivitas'), cari: 'planner time blocking jadwal jam harian kalender', jalan: () => muatTimeBlocking().then(m => m.bukaDailyPlanner()) },
  { id: 'tugas-pro', label: tr('Tugas Pro: Prioritas, Berulang & Sub-Tugas'), hint: tr('Produktivitas'), cari: 'tugas berulang recurring prioritas p1 p2 p3 subtugas', jalan: () => muatTugasLanjutan().then(m => m.bukaManajerTugasPro(false)) },
  { id: 'pomodoro-catatan', label: tr('Pomodoro & Deep Work'), hint: tr('Produktivitas'), cari: 'pomodoro timer deep work fokus sesi jam kerja', jalan: () => muatPomodoroCatatan().then(m => m.bukaPomodoroCatatan()) },
  { id: 'jurnal-cerdas', label: tr('Jurnal Cerdas & Mood'), hint: tr('Jurnal'), cari: 'mood tracker energi refleksi prompt on this day kilas balik', jalan: () => muatJurnalCerdas().then(m => m.bukaJurnalCerdas()) },
  { id: 'cloze-cornell', label: tr('Active Recall Cloze & Cornell'), hint: tr('Belajar'), cari: 'cloze deletion hafalan srs sm2 cornell notes belajar', jalan: () => muatBelajarCloze().then(m => m.bukaLatihanCloze()) },
  { id: 'pemindai-dok', label: tr('Pemindai Dokumen & Struk'), hint: tr('Media'), cari: 'scan scanner pindai dokumen struk pdf ocr kamera', jalan: () => muatPemindaiDokumen().then(m => m.bukaPemindaiDokumen()) },
  { id: 'cari-suara', label: tr('Cari dalam Suara & Bab'), hint: tr('Media'), cari: 'audio suara bookmark bab transkrip memo rekaman', jalan: () => muatAudioBab().then(m => m.bukaPencarianSuara()) },
  { id: 'ekspor-pro', label: tr('Publikasi & Ekspor Pro (HTML/EPUB/DOCX)'), hint: tr('Ekspor'), cari: 'epub docx html blog ebook word kartu kutipan ekspor', jalan: () => muatEksporPro().then(m => m.bukaEksporPro()) },
  { id: 'impor-vault', label: tr('Impor Obsidian (.zip) & Evernote (.enex)'), hint: tr('Impor'), cari: 'impor obsidian zip evernote enex vault markdown', jalan: () => muatImporVault().then(m => m.bukaImporVault()) },
  { id: 'soundtrack', label: tr('Soundtrack Catatan (Musik Hara)'), hint: tr('Musik'), cari: 'soundtrack musik playlist lagu fokus editor', jalan: () => muatSoundtrackCatatan().then(m => m.bukaPilihSoundtrack()) },
  { id: 'log-csv', label: tr('Unduh log ganti nama (CSV)'), hint: tr('Alat'), cari: 'riwayat rename export excel', jalan: () => unduhLogRenamerCsv() },
  { id: 'stat', label: tr('Statistik & heatmap'), hint: tr('Alat'), cari: 'heatmap jurnal tugas grafik', jalan: () => muatStatistik().then(m => m.bukaStatistik()) },
  { id: 'pintasan', label: tr('Pintasan keyboard'), hint: tr('Bantuan'), cari: 'shortcut keyboard tombol hotkey panduan', jalan: () => import('./notes/pintasan.js?v=20261216024527').then(m => m.bukaPanduanPintasan()) },
  { id: 'theme', label: tr('Ganti tema terang / gelap'), hint: tr('Aksi'), cari: 'dark light mode', jalan: () => toggleTema() },
]);
daftarkanSumber(() => state.notes
  .filter(n => !n.archived && !n.deletedAt && terlihat(n))
  .map(n => ({
    id: 'note-' + n.id,
    label: n.title || tr('Tanpa judul'),
    hint: tr('Catatan'),
    cari: (n.tags || []).join(' '),
    jalan: () => openNote(n.id),
  })));

/* K30: pencarian lintas modul — tugas yang belum selesai dan berkas renamer ikut dalam palette. */
daftarkanSumber(() => sumberTugasTerbuka());
/* Fitur pintar (lokal): catatan serupa, saran tag, ringkasan, tinjauan, tangkap cepat. */
daftarkanSumber(() => itemPintar());
daftarkanSumber(() => renamerAlatCtx().state.files.map(f => ({
  id: 'rn-' + f.id,
  label: f.originalName,
  hint: tr('Renamer'),
  jalan: () => go('renamer'),
})));

/* Menu "Lainnya" di Beranda. Setiap fitur punya `utama`: true berarti tampil
   di grid layar utama; semua fitur (termasuk sub-fitur) bisa dicari dengan bar
   pencarian. `judul` grup dipakai sebagai keterangan "Di …" di hasil cari. */
daftarkanGrupFitur(() => [
  { judul: tr('Asisten'), item: [
    { id: 'u-asisten', label: tr('Asisten Hara'), hint: tr('Karakter pintar offline 0 MB'), ikon: 'i-asisten', utama: true, jalan: () => go('asisten') },
    { id: 'u-asisten-studio', label: tr('Character Studio Pro'), hint: tr('6 dimensi kepribadian, gaya bicara, & JSON'), ikon: 'i-sparkle', jalan: () => go('asisten-studio') },
  ] },
  { judul: tr('Catatan'), item: [
    { id: 'u-notes', label: tr('Catatan'), hint: tr('Tulis dan atur catatan'), ikon: 'i-note', utama: true, jalan: () => go('notes') },
    { id: 'f-baru', label: tr('Catatan baru'), hint: tr('Mulai dari halaman kosong'), ikon: 'i-plus', jalan: () => newNote() },
    { id: 'f-jurnal', label: tr('Jurnal hari ini'), hint: tr('Tulis catatan harian'), ikon: 'i-book', jalan: () => bukaJurnalHari() },
    { id: 'f-dikte', label: tr('Dikte suara'), hint: tr('Bicara, jadi catatan baru'), ikon: 'i-mic', jalan: () => jalankanLanjutan('dikteCatatanBaru') },
    { id: 'l-search', label: tr('Cari catatan'), hint: tr('Cari di semua catatan'), ikon: 'i-search', jalan: () => go('search') },
    { id: 'l-arsip', label: tr('Arsip'), hint: tr('Catatan yang disimpan'), ikon: 'i-arch', jalan: () => go('arsip') },
    { id: 'l-tags', label: tr('Tag'), hint: tr('Semua tag catatan'), ikon: 'i-tag', jalan: () => go('tags') },
    { id: 'l-trash', label: tr('Sampah'), hint: tr('Catatan yang dihapus'), ikon: 'i-trash', jalan: () => go('trash') },
    { id: 'd-stat', label: tr('Statistik & heatmap'), hint: tr('Aktivitas dan tugas'), ikon: 'i-sigma', jalan: () => muatStatistik().then(m => m.bukaStatistik()) },
    { id: 'd-graf', label: tr('Peta jaringan'), hint: tr('Hubungan antar catatan'), ikon: 'i-graph', jalan: () => bukaGrafInteraktif() },
    { id: 'd-tabel', label: tr('Tabel properti'), hint: tr('Papan Kanban & kalender'), ikon: 'i-tpl', jalan: () => jalankanLanjutan('bukaTabelProperti') },
    { id: 'd-tinjau', label: tr('Tinjauan minggu ini'), hint: tr('Ringkasan pekan ini'), ikon: 'i-history', jalan: () => buatTinjauan() },
    { id: 'd-baca', label: tr('Baca catatan ini keras'), hint: tr('Dengarkan isi catatan'), ikon: 'i-play', jalan: () => jalankanLanjutan('bacaCatatanKeras') },
    { id: 'd-baca-stop', label: tr('Hentikan baca keras'), ikon: 'i-pause', jalan: () => jalankanLanjutan('hentikanBaca') },
  ] },
  { judul: tr('Tugas & pengingat'), item: [
    { id: 'u-kal', label: tr('Kalender'), hint: tr('Jadwal bulanan dari tenggat'), ikon: 'i-cal', utama: true, jalan: () => {
      go('task');
      setTimeout(() => document.getElementById('kal-bagian')?.scrollIntoView?.({ behavior: 'smooth' }), 60);
    } },
    { id: 'u-task', label: tr('Tugas'), hint: tr('Daftar to-do dan tenggat'), ikon: 'i-check2', utama: true, jalan: () => go('task') },
    { id: 'u-rem', label: tr('Pengingat'), hint: tr('Pengingat pada waktu tertentu'), ikon: 'i-bell', utama: true, jalan: () => go('rem') },
    { id: 'f-tugas', label: tr('Tangkap cepat: tugas'), hint: tr('Tugas dengan tenggat'), ikon: 'i-check2', jalan: () => jalankanLanjutan('bukaTangkapCepat', 'task', false) },
    { id: 'f-ingat', label: tr('Tangkap cepat: pengingat'), hint: tr('Ingatkan pada waktu tertentu'), ikon: 'i-bell', jalan: () => jalankanLanjutan('bukaTangkapCepat', 'rem', true) },
    { id: 'd-tenggat', label: tr('Jadikan tugas'), hint: tr('Ubah baris bertenggat jadi tugas'), ikon: 'i-clock', jalan: () => jalankanLanjutan('jadikanBarisTenggatTugas') },
  ] },
  { judul: tr('Musik'), item: [
    { id: 'u-music', label: tr('Musik'), hint: tr('Pemutar musik lokal'), ikon: 'i-music', utama: true, jalan: () => go('musik') },
    { id: 'm-daftar', label: tr('Daftar putar'), hint: tr('Susun lagu dalam daftar'), ikon: 'i-list', jalan: () => go('musik-daftar') },
    { id: 'm-eq', label: tr('Ekualiser'), hint: tr('Atur nada rentang frekuensi'), ikon: 'i-filter', jalan: () => go('musik-eq') },
  ] },
  { judul: tr('Studio Foto'), item: [
    { id: 'u-foto', label: tr('Studio Foto'), hint: tr('Edit foto, filter, & potong presisi'), ikon: 'i-foto', utama: true, jalan: () => go('foto') },
  ] },
  { judul: tr('Studio Piksel'), item: [
    { id: 'u-pixel', label: tr('Studio Piksel'), hint: tr('Gambar pixel art & sprite pro'), ikon: 'i-pixel', utama: true, jalan: () => go('pixel') },
  ] },
  { judul: tr('Studio Zine & Komik'), item: [
    { id: 'u-zine', label: tr('Studio Zine & Komik'), hint: tr('Panel komik, balon dialog, Webtoon & PDF'), ikon: 'i-grid-canvas', utama: true, jalan: () => go('zine') },
  ] },
  { judul: tr('Keuangan & Ritme'), item: [
    { id: 'u-dompet', label: tr('Dompet'), hint: tr('Catat keuangan, langganan, anggaran & OCR struk'), ikon: 'i-coin', utama: true, jalan: () => go('dompet') },
    { id: 'u-ritme', label: tr('Ritme Harian'), hint: tr('Kebiasaan fleksibel, mood, energi & heatmap'), ikon: 'i-flame', utama: true, jalan: () => go('ritme') },
  ] },
  { judul: tr('QR & Barcode Toolkit'), item: [
    { id: 'u-qr', label: tr('QR & Barcode Toolkit'), hint: tr('Scan kamera/galeri, QR kustom, barcode 1D & riwayat'), ikon: 'i-qr', utama: true, jalan: () => go('qr') },
    { id: 'u-dokumen', label: tr('Document Scanner'), hint: tr('Scan dokumen, auto-crop, OCR offline, tanda tangan & PDF'), ikon: 'i-dokumen', utama: true, jalan: () => go('dokumen') },
    { id: 'u-kalkulator', label: tr('Calculator Suite'), hint: tr('Kalkulator dasar, ilmiah, finansial & konverter satuan live'), ikon: 'i-kalkulator', utama: true, jalan: () => go('kalkulator') },
    { id: 'u-rekaman', label: tr('Voice Recorder'), hint: tr('Rekam, beri penanda, trim, dan simpan ke catatan'), ikon: 'i-mic', utama: true, jalan: () => go('rekaman') },
    { id: 'u-audio-editor', label: tr('Audio Editor'), hint: tr('Trim, gain, fade, normalisasi & ekspor WAV'), ikon: 'i-sliders', jalan: () => go('audio-editor') },
  ] },
  { judul: tr('Papan Klip'), item: [
    { id: 'u-klip', label: tr('Papan Klip'), hint: tr('Riwayat clipboard, templat, aksi teks & antrean tempel'), ikon: 'i-copy', utama: true, jalan: () => go('klip') },
  ] },
  { judul: tr('Ganti Nama Massal'), item: [
    { id: 'u-renamer', label: tr('Ganti Nama Massal'), hint: tr('Ubah nama banyak berkas'), ikon: 'i-rename', utama: true, jalan: () => go('renamer') },
    { id: 'r-regex', label: tr('Regex & pustaka pola'), ikon: 'i-sigma', jalan: () => jalankanAlatRenamer('bukaRegex') },
    { id: 'r-contoh', label: tr('Belajar dari contoh'), ikon: 'i-sparkle', jalan: () => jalankanAlatRenamer('bukaBelajarContoh') },
    { id: 'r-syarat', label: tr('Syarat & grup aturan'), ikon: 'i-filter', jalan: () => jalankanAlatRenamer('bukaSyaratAturan') },
    { id: 'r-dup', label: tr('Cari berkas duplikat'), ikon: 'i-copy', jalan: () => jalankanAlatRenamer('bukaDuplikat') },
    { id: 'r-resep-ekspor', label: tr('Ekspor resep'), ikon: 'i-dl', jalan: () => jalankanAlatRenamer('eksporResep') },
    { id: 'r-resep-impor', label: tr('Impor resep'), ikon: 'i-up', jalan: () => jalankanAlatRenamer('pilihResepUntukImpor') },
    { id: 'r-log', label: tr('Unduh log ganti nama'), hint: tr('Berkas CSV'), ikon: 'i-dl', jalan: () => unduhLogRenamerCsv() },
  ] },
  { judul: tr('Belajar'), item: [
    { id: 'fokus', label: tr('Timer fokus'), hint: tr('Pomodoro atau hitung mundur'), ikon: 'i-clock', jalan: () => muatFokus().then(m => m.bukaFokus()) },
    { id: 'ambience', label: tr('Suara latar'), hint: tr('Derau untuk belajar'), ikon: 'i-music', jalan: () => muatAmbience().then(m => m.bukaAmbience()) },
    { id: 'ujian', label: tr('Persiapan ujian'), hint: tr('Materi, soal, dan latihan mengingat'), ikon: 'i-book', jalan: () => go('ujian') },
  ] },
  { judul: tr('Pengaturan'), item: [
    { id: 'u-set', label: tr('Pengaturan'), hint: tr('Tampilan, data, dan cadangan'), ikon: 'i-cog', utama: true, jalan: () => go('set') },
    { id: 'd-cad-unduh', label: tr('Cadangan terenkripsi: unduh'), hint: tr('Lindungi dengan frasa sandi'), ikon: 'i-lock', jalan: () => jalankanLanjutan('bukaCadanganTerenkripsiDialog') },
    { id: 'd-cad-pulih', label: tr('Cadangan terenkripsi: pulihkan'), ikon: 'i-unlock', jalan: () => jalankanLanjutan('pilihCadanganTerenkripsiUntukPulih') },
    { id: 't-tema', label: tr('Ganti tema terang / gelap'), ikon: 'i-moon', jalan: () => toggleTema() },
    { id: 'u-home', label: tr('Beranda'), ikon: 'i-home', jalan: () => go('home') },
  ] },
]);

/* Data lama yang tidak terbaca: beri tahu, bukan sembunyikan. */
if (state.dataRusak) {
  setTimeout(() =>
    toast(tr('Data tersimpan tidak terbaca — dicadangkan, aplikasi dimulai kosong')),
    500);
}

/* Penghitung catatan di nav — diperbarui tiap layar digambar. */
function perbaruiJumlah() {
  const ct = document.querySelector('.nav-i[data-go="notes"] .ct');
  if (!ct) return;
  const n = state.notes.filter(x => !x.archived && !x.deletedAt).length;
  ct.textContent = n;
  ct.style.display = n ? '' : 'none';
}
onAfterRender(perbaruiJumlah);

/* ── navigasi global ── */
document.addEventListener('click', e => {
  const g = e.target.closest('[data-go]');
  if (g) return go(g.dataset.go);

  /* tombol "Kembali" di halaman Pengaturan — pulang ke layar asal */
  const kb = e.target.closest('[data-kembali-set]');
  if (kb) return kembali();

  const o = e.target.closest('[data-open]');
  if (o) return openNote(o.dataset.open);

  if (e.target.closest('[data-act2="new"]')) return newNote();

  /* menu "···" di header editor — ketuk lagi = tutup (toggle) */
  const dots = e.target.closest('#dots');
  if (dots) {
    if (penambatAdalah(dots)) return closeAll();
    return openPop(menuCatatan(), dots);
  }

  /* aksi menu catatan (Sematkan / Arsipkan / Duplikat / Hapus) */
  const nm = e.target.closest('[data-note-act]');
  if (nm) {
    closeAll();
    const a = nm.dataset.noteAct;
    if (a === 'pin') pinNote();
    else if (a === 'arsip') arsipNote();
    else if (a === 'duplikat') duplikatNote();
    else if (a === 'belajar') toggleBelajar();
    else if (a === 'cetak') {
      /* Gelombang 4: di Android memakai PrintManager native; di web memakai window.print bersih */
      const n = state.notes.find(x => x.id === state.openId);
      const judul = (n && n.title && String(n.title).trim()) || tr('Catatan Hara');
      setTimeout(() => {
        import('./core/android-bridge.js?v=20261216024527')
          .then(m => m.eksporPdfNative(judul))
          .catch(() => { try { window.print(); } catch {} });
      }, 60);
      return;
    }
    else if (a === 'tpl') {
      const n = state.notes.find(x => x.id === state.openId);
      muatTemplat().then(m => m.simpanTemplatNote(n));
      return;
    }
    else if (a === 'bagi') { muatShare().then(m => m.bagikanCatatan()); return; }
    else if (a === 'remind') { jalankanLanjutan('bukaTangkapCepat', 'rem', true); return; }
    else if (a === 'ruang') { jalankanLanjutan('bukaPanelRuangCatatan', document.getElementById('dots')); return; }
    else if (a === 'tanya-asisten') {
      const n = state.notes.find(x => x.id === state.openId);
      if (n && !n.trashedAt && !punyaKunci(n)) {
        bukaAsistenDenganCatatan(n);
      } else {
        toast(tr('Catatan terkunci tidak dapat dibaca oleh asisten'));
      }
      return;
    }
    else if (a === 'asisten-tulis') { muatAsistenTulis().then(m => m.bukaAsistenTulis()); return; }
    else if (a === 'tanya-vault') { muatTanyaVault().then(m => m.bukaTanyaVault()); return; }
    else if (a === 'mindmap') { muatMindmapOutline().then(m => m.bukaMindmapCatatan()); return; }
    else if (a === 'entitas') { muatEntitasCerdas().then(m => m.bukaPanelEntitasCatatan()); return; }
    else if (a === 'split-view') { muatSplitView().then(m => m.toggleSplitView()); return; }
    else if (a === 'presentasi') { muatPresentasi().then(m => m.bukaPresentasi()); return; }
    else if (a === 'writing-coach') { muatWritingCoach().then(m => m.bukaWritingCoach()); return; }
    else if (a === 'snippets') { muatTextExpander().then(m => m.bukaManajerSnippet()); return; }
    else if (a === 'time-travel') { muatRiwayatDiff().then(m => m.bukaTimeTravelVersi()); return; }
    else if (a === 'daily-planner') { muatTimeBlocking().then(m => m.bukaDailyPlanner()); return; }
    else if (a === 'tugas-pro') { muatTugasLanjutan().then(m => m.bukaManajerTugasPro(true)); return; }
    else if (a === 'pomodoro') { muatPomodoroCatatan().then(m => m.bukaPomodoroCatatan()); return; }
    else if (a === 'jurnal-cerdas') { muatJurnalCerdas().then(m => m.bukaJurnalCerdas()); return; }
    else if (a === 'cloze-cornell') { muatBelajarCloze().then(m => m.bukaLatihanCloze()); return; }
    else if (a === 'pemindai-dok') { muatPemindaiDokumen().then(m => m.bukaPemindaiDokumen()); return; }
    else if (a === 'cari-suara') { muatAudioBab().then(m => m.bukaPencarianSuara()); return; }
    else if (a === 'ekspor-pro') { muatEksporPro().then(m => m.bukaEksporPro()); return; }
    else if (a === 'impor-vault') { muatImporVault().then(m => m.bukaImporVault()); return; }
    else if (a === 'soundtrack') { muatSoundtrackCatatan().then(m => m.bukaPilihSoundtrack()); return; }
    else if (a === 'tts') { jalankanLanjutan('bacaCatatanKeras'); return; }
    else if (a === 'dikte') { jalankanLanjutan('dikteCatatanBaru'); return; }
    else if (a === 'pintar') {
      const r = buatRingkasan(state.openId);
      if (r && r.ok) toast(tr('Ringkasan ditambahkan di akhir catatan'));
      else toast(tr((r && r.alasan) || 'Tidak ada isi yang cukup untuk diringkas'));
      return;
    }
    else if (a === 'aturan') {
      import('./notes/aturan.js?v=20261216024527').then(m => m.bukaPanelAturan && m.bukaPanelAturan());
      return;
    }
    else if (a === 'tenggat-tugas') { jalankanLanjutan('jadikanBarisTenggatTugas'); return; }
    else if (a === 'versi') { jalankanLanjutan('bukaPanelVersiCatatan', document.getElementById('dots')); return; }
    else if (a === 'sampul') { bukaDialogSampulCatatan(); return; }
    else if (a === 'kertas') { muatKertas().then(m => m.bukaDialogKertasCatatan()); return; }
    else if (a === 'reset-todo') { muatAlatCerdas().then(m => m.resetSemuaCentangTodo()); return; }
    else if (a === 'kartu-gambar') { muatAlatCerdas().then(m => m.bukaDialogKartuGambar()); return; }
    else if (a === 'cari-ganti') { muatCariGanti().then(m => m.bukaCariGanti(document.getElementById('dots'))); return; }
    else if (a === 'info') { muatInfoCatatan().then(m => m.bukaInfoCatatan(document.getElementById('dots'))); return; }
    else if (a === 'kunci-ulang') { kunciUlangSekarang(); return; }
    else if (a === 'hapus') delNote();
    else if (a === 'kunci') {
      /* panel kunci: pasang PIN (catatan belum terkunci) atau kelola
         (ganti / buka kunci) — jangkar menu ··· di header */
      panelKunciCatatan(dots);
    }
    return;
  }

  if (e.target.closest('#pal-btn')) {
    return bukaPalette();
  }

  const n = e.target.closest('[data-new]');
  if (n) {
    closeAll();
    if (n.dataset.new === 'note') return newNote();
    if (n.dataset.new === 'jurnal') return bukaJurnalHari();
    if (n.dataset.new === 'task') return jalankanLanjutan('bukaTangkapCepat', 'task', false);
    if (n.dataset.new === 'rem') return jalankanLanjutan('bukaTangkapCepat', 'rem', false);
    return toast(tr('Dibuat'));
  }

  /* D3: akses cepat ke tindakan utama dari lembar tambah (tidak menggandakan A9, alat editor) */
  const qa = e.target.closest('[data-aksi-cepat]');
  if (qa) {
    closeAll();
    const k = qa.dataset.aksiCepat;
    if (k === 'fokus') return muatFokus().then(m => m.bukaFokus());
    if (k === 'suara') return muatAmbience().then(m => m.bukaAmbience());
    if (k === 'ujian') return go('ujian');
    return;
  }

  const a = e.target.closest('[data-act]');
  if (a) return toast(tr(a.dataset.act));
});

document.getElementById('back').onclick = () => {
  /* editor: kembali ke daftar catatan (perilaku lama). Halaman lain yang
     memakai panah (Pengaturan, layar kunci, Musik, Asisten) pulang ke layar sebelumnya,
     dan layar anak Musik (Pengaturan, Daftar Putar, Ekualiser, Ekspor) pulang ke Musik. */
  if ((cur === 'asisten' || cur === 'asisten-studio' || cur === 'asisten-lab' || cur === 'asisten-mesin') && tanganiKembaliAsisten()) return;
  if (cur === 'set' || cur === 'kunci' || cur === 'musik' || cur === 'foto' || cur === 'pixel' || cur === 'asisten' || cur === 'asisten-studio' || cur === 'asisten-lab' || cur === 'asisten-mesin' || cur === 'klip' || adaInduk()) return kembali();
  go('notes');
};
document.getElementById('scrim').onclick = closeAll;
for (const id of ['fab', 'fab-bnav']) {
  const elFab = document.getElementById(id);
  if (!elFab) continue;
  elFab.onclick = () => {
    document.getElementById('sheet').classList.toggle('on');
    document.getElementById('scrim').classList.toggle('on');
  };
  pasangHoldToTalkFab(elFab);
}
const acTopBtn = document.getElementById('asisten-cepat-btn');
if (acTopBtn) acTopBtn.onclick = () => bukaAsistenCepat();

document.addEventListener('click', e => {
  const swKapsul = e.target?.closest?.('[data-ac-pref-kapsul]');
  if (swKapsul) {
    const baru = simpanPrefOverlay({ kapsulAktif: !ambilPrefOverlay().kapsulAktif });
    swKapsul.classList.toggle('on', baru.kapsulAktif);
    swKapsul.setAttribute('aria-checked', String(baru.kapsulAktif));
    toast(baru.kapsulAktif ? tr('Kapsul asisten ditampilkan.') : tr('Kapsul asisten disembunyikan.'));
    return;
  }
  const swCtx = e.target?.closest?.('[data-ac-pref-konteks]');
  if (swCtx) {
    const baru = simpanPrefOverlay({ konteksOtomatis: !ambilPrefOverlay().konteksOtomatis });
    swCtx.classList.toggle('on', baru.konteksOtomatis);
    swCtx.setAttribute('aria-checked', String(baru.konteksOtomatis));
    toast(baru.konteksOtomatis ? tr('Konteks layar otomatis diaktifkan.') : tr('Konteks layar otomatis dimatikan.'));
  }
});

addEventListener('keydown', e => {
  if (e.key === 'Escape') closeAll();
  if (e.altKey && !e.ctrlKey && !e.metaKey && e.key.toLowerCase() === 'a') {
    e.preventDefault();
    bukaAsistenCepat();
  }
});

/* ── tema terang / gelap — tersimpan; awal mengikuti sistem ── */
document.getElementById('theme').onclick = () => { toggleTema(); };

/* ── tombol Back fisik / gestur Android & PWA ──
   Menutup overlay/modal/sheet/palette/editor foto terlebih dahulu, lalu
   mundur di riwayat layar/tab sebelumnya, baru keluar pada ketukan kedua di Beranda. */
daftarkanPenanganKembali(() => {
  if (tanganiKembaliAsistenCepat()) return true;
  if (tutupDialogPembaruan()) return true;
  if (tanganiKembaliStudioFoto()) return true;
  if (tanganiKembaliStudioPiksel()) return true;
  if (tanganiKembaliDompet()) return true;
  if (tanganiKembaliRitme()) return true;
  if (tanganiKembaliZine()) return true;
  if (tanganiKembaliQr()) return true;
  if (tanganiKembaliDokumen()) return true;
  if (tanganiKembaliKalkulator()) return true;
  if (tanganiKembaliAudioEditor()) return true;
  if (tanganiKembaliRekaman()) return true;
  const pal = document.getElementById('palette') || document.getElementById('pal');
  if (pal && pal.classList.contains('on')) {
    if (typeof tutupPalette === 'function') tutupPalette();
    else pal.classList.remove('on');
    return true;
  }
  const sheet = document.getElementById('sheet');
  const scrim = document.getElementById('scrim');
  if ((sheet && sheet.classList.contains('on')) || (scrim && scrim.classList.contains('on')) || document.querySelector('.pop.on')) {
    closeAll();
    return true;
  }
  /* Lirik layar penuh / overlay musik / dialog modal umum lain */
  const lirik = document.querySelector('.lirik-penuh, .m-lirik-modal, [data-tutup-lirik]');
  if (lirik) {
    const tombol = lirik.matches('[data-tutup-lirik]') ? lirik : lirik.querySelector('[data-tutup-lirik], .tutup, button[aria-label]');
    if (tombol) { tombol.click(); return true; }
  }
  const modalUmum = document.querySelector('[role="dialog"]:not([hidden])');
  if (modalUmum) {
    const tutup = modalUmum.querySelector('[data-tutup], [data-close], [data-modal-tutup], [data-ft-modal="tutup"], .tutup, .btn-tutup');
    if (tutup) { tutup.click(); return true; }
  }
  return false;
});

window.__haraHandleHardwareBack = () => tanganiTombolKembaliPerangkat();

/* Dukungan tombol Back browser HP (PWA non-APK): jaga entri history ringan
   saat berpindah layar di luar Beranda agar Back menavigasi dalam aplikasi. */
const adalahApkAndroid = !!(typeof window !== 'undefined' && (window.HaraNative || window.Capacitor));
if (!adalahApkAndroid && typeof history !== 'undefined' && typeof history.pushState === 'function') {
  let sedangPop = false;
  onAfterRender(layar => {
    if (sedangPop) return;
    if (layar !== 'home') {
      try { history.pushState({ hara: layar }, ''); } catch {}
    }
  });
  addEventListener('popstate', () => {
    sedangPop = true;
    try {
      const hasil = tanganiTombolKembaliPerangkat();
      if (hasil && hasil.ditangani && cur !== 'home') {
        try { history.pushState({ hara: cur }, ''); } catch {}
      }
    } finally {
      sedangPop = false;
    }
  });
}

mulaiBeranda();
mulaiAktivitas();
go('home');

/* C3.35: Tampilkan bilah soundtrack mini secara lazy + sesuaikan kapsul asisten cepat */
onAfterRender(layar => {
  segarkanKapsulAsisten(layar);
  if (layar !== 'editor') return;
  const n = (state.notes || []).find(x => x.id === state.openId);
  const lama = document.getElementById('ed-soundtrack-bar');
  if (n && n.soundtrack) muatSoundtrackCatatan().then(m => m.segarkanBarSoundtrack());
  else if (lama) lama.remove();
});

/* C3.36 & Fase D: Tangani Widget & Quick-Tile Android (hara:aksi-cepat) + deep-link PWA */
function jalankanAksiCepat(aksi, teks = '') {
  if (aksi === 'tangkap') jalankanLanjutan('bukaTangkapCepat', 'note', true);
  else if (aksi === 'baru') newNote();
  else if (aksi === 'asisten') go('asisten');
  else if (aksi === 'asisten-cepat') bukaAsistenCepat({ promptAwal: teks || '', kirimOtomatis: Boolean(teks) });
  else if (aksi === 'asisten-suara') bukaAsistenCepat({ modeSuara: true });
  else if (aksi === 'dompet') go('dompet');
  else if (aksi === 'ritme') go('ritme');
  else if (aksi === 'zine') go('zine');
  else if (aksi === 'qr' || aksi === 'qr-scan') go('qr');
  else if (aksi === 'dokumen' || aksi === 'dokumen-scan') go('dokumen');
  else if (aksi === 'kalkulator' || aksi === 'konverter') go('kalkulator');
  else if (aksi === 'rekaman' || aksi === 'voice-recorder' || aksi === 'rekam-suara') go('rekaman');
  else if (aksi === 'audio-editor' || aksi === 'edit-audio') go('audio-editor');
  else if (aksi === 'klip' || aksi === 'papan-klip' || aksi === 'clipboard') go('klip');
  else if (aksi === 'klip-ambil' || aksi === 'clipboard-ambil') {
    go('klip');
    /* Tile/shortcut: tunggu modul siap lalu baca clipboard sekali secara eksplisit.
       Tidak ada polling buta atau percobaan membaca clipboard di latar belakang. */
    import('./papan-klip/layar.js?v=20261216024527')
      .then(m => m.mintaAmbilClipboard())
      .catch(() => toast(tr('Papan Klip tidak dapat dimuat')));
  }
  else if (aksi === 'kalender') go('task');
  else if (aksi === 'jurnal') bukaJurnalHari();
  else if (aksi === 'fokus') {
    go('home');
    setTimeout(() => document.getElementById('bh-fokus-card')?.scrollIntoView?.({ behavior: 'smooth', block: 'center' }), 80);
  }
}
window.__haraAksiCepat = jalankanAksiCepat;
addEventListener('hara:aksi-cepat', e => jalankanAksiCepat(e?.detail?.aksi, e?.detail?.teks));
if (typeof window !== 'undefined') {
  const pend = window.__haraPendingAksiCepat;
  const pendTeks = window.__haraPendingAksiTeks || '';
  if (pend) {
    delete window.__haraPendingAksiCepat;
    delete window.__haraPendingAksiTeks;
    setTimeout(() => jalankanAksiCepat(pend, pendTeks), 120);
  } else if (typeof location !== 'undefined' && location.search) {
    const sp = new URLSearchParams(location.search);
    if (sp.get('tangkap') === '1') setTimeout(() => jalankanAksiCepat('tangkap'), 120);
    else if (sp.get('aksi') === 'baru') setTimeout(() => jalankanAksiCepat('baru'), 120);
  }
}

/* ── pembaruan isi di dalam APK (hanya aktif di APK, dijalankan setelah layar pertama siap) ── */
const tPembaruan = setTimeout(() => { mulaiPembaruan(); }, 300);
if (typeof tPembaruan.unref === 'function') tPembaruan.unref();
