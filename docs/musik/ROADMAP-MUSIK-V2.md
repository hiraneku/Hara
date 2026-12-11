# Roadmap Peningkatan & Perbaikan Fitur Musik (Musik V2)

Dokumen ini mencatat hasil audit menyeluruh modul **Musik** (`docs/musik/`, 36 berkas JS ~5.742 LOC, `docs/styles/musik.css`, integrasi native Android `MusicControlsPlugin` / `MusicPlaybackService` / `AudioLibraryPlugin`, i18n, dan 12 suite uji) serta pelacakan progres implementasi untuk setiap bagian.

---

## Bagian A — Hal-Hal yang Perlu Diperbaiki

### A1. Bug & Celah Audio / DSP, Performa Pemutar & Persistensi *(Selesai)*
- [x] **A1.1 Anti-klik / anti-"pop" pada peralihan efek DSP** (`docs/musik/efek-dsp.js`): tambahkan pemudaran cepat (*de-click ramp*, `DECLICK_DETIK = 0.015s`) pada gain keluar saat `sambungUlangHalus()` memutus dan menyambung ulang rantai efek ketika audio sedang berjalan.
- [x] **A1.2 *Equal-power crossfade* & stabilitas timer transisi / sleep fade** (`docs/musik/logika.js`, `docs/musik/mesin.js`): gunakan kurva *equal-power* (`kurvaCrossfade` `cos`/`sin`) agar tidak ada penurunan volume di tengah transisi, serta tambahkan pengawal batas waktu berbasis jam dinding (`periksaPudarSelesai()` pada tick timer & `pulihkanAudioLatar()`) agar pembersihan deck & sleep fade tetap tuntas walau `setTimeout` di-throttle OS saat layar mati.
- [x] **A1.3 Optimasi CPU & DOM pada layar pemutar** (`docs/musik/layar.js`): cache hasil `parseLrc()` per lagu (`ambilBarisLrc`), cache ukuran kanvas waveform (`ukurKanvasGel`) agar bebas *forced reflow* `getBoundingClientRect()` tiap 200 ms, lewati render ulang kanvas bila posisi piksel tak berubah, dan pisahkan fast-path tick `waktu` dari pembaruan penuh.
- [x] **A1.4 Pratinjau posisi real-time saat menyeret seek bar di lagu belum dimuat** (`docs/musik/layar.js`): `pratinjauPosisiSeek()` menggeser knob, garis kemajuan, dan tampilan waktu secara instan mengikuti jari saat menyeret seek bar meski audio belum selesai di-decode, lalu seek saat dilepas.
- [x] **A1.5 Persistensi antrean pengguna (`antreanPengguna`) ke `localStorage`** (`docs/musik/aksi.js`): simpan dan pulihkan antrean lintas sesi (`hara.v1.musik.antrean`), serta bersihkan otomatis ID lagu yang sudah dihapus.
- [x] **A1.6 Perlindungan metadata manual saat rescan MediaStore & impor sampul lebih responsif** (`docs/musik/simpan.js`, `docs/musik/layar.js`, `docs/musik/aksi.js`): tandai `metaKustom: true` saat pengguna mengedit judul/artis/album agar pemindaian ulang Android tidak menimpanya; ekstraksi sampul saat impor massal dilakukan non-blocking.
- [x] **A1.7 Ketangguhan pemuatan IR Convolution Reverb + status pemuatan/galat** (`docs/musik/efek-dsp.js`, `docs/musik/efek-layar.js`): fallback URL lokal Capacitor/Web (`fetchIrDenganFallback`), hapus cache promise gagal agar bisa dicoba ulang (*retry*), serta tampilkan status pemuatan/galat IR (`hara:musik-ir`) dan tombol **Coba muat ulang IR** di panel Convolution.

### A2. Bug & Kelemahan Native Android *(Selesai)*
- [x] **A2.1 Notifikasi MediaStyle resmi Android + tombol kontrol** (`android/app/src/main/java/id/hara/app/MusicPlaybackService.java`, `MusicControlsPlugin.java`): hubungkan `MediaSession.Token` ke `Notification.MediaStyle` dengan aksi Prev / Play-Pause / Next yang diteruskan langsung ke `MusicControlsPlugin.dispatchServiceAction(...)`.
- [x] **A2.2 Artwork / sampul pada notifikasi Android & MediaSession browser** (`docs/musik/simpan.js`, `docs/musik/kontrol-notif.js`, `docs/musik/mesin.js`, `docs/musik/index.js`, `MusicControlsPlugin.java`, `MusicPlaybackService.java`): decode bitmap artwork subsampled 512px untuk `METADATA_KEY_ALBUM_ART` & `setLargeIcon`, cache `dataUrlSampul` efisien (hanya kirim saat lagu/sampul berubah), dan sinkronkan artis/album/artwork ke `navigator.mediaSession.metadata`.
- [x] **A2.3 True Audio Ducking untuk `AUDIOFOCUS_LOSS_TRANSIENT_CAN_DUCK`** (`docs/musik/kontrol-notif.js`, `docs/musik/mesin.js`, `docs/musik/index.js`, `MusicControlsPlugin.java`): `setWillPauseWhenDucked(false)` pada Android + node `duckGain` di `mesin.js` yang meredupkan volume ke ~25% secara halus (~120 ms) lalu memulihkannya (~250 ms) saat `gain` tanpa mem-pause lagu.
- [x] **A2.4 Filter audio pendek & folder pada MediaStore Android** (`AudioLibraryPlugin.java`, `docs/musik/logika.js`, `docs/musik/simpan.js`, `docs/musik/pengaturan.js`): opsi durasi minimum (`Semua`, `≥ 10/30/60 detik`) dan filter folder (sertakan / kecualikan dengan awalan `-`) secara real-time non-destruktif terhadap daftar perangkat, plus `albumArtUri` dari MediaStore.

### A3. Bug UI, Tema Terang, Aksesibilitas & i18n *(Selesai)*
- [x] **A3.1 Perbaikan kontras Tema Terang (`docs/styles/musik.css`, `docs/musik/layar.js`)**: mengganti warna gelap/putih hardcode (`WARNA_REDUP`, `.mus-jalur`, `.mus-ikon-btn`, `.mus-peringatan`, `.mus-knob-bulat`, `.mus-saklar`, `.mk-*`) dengan token adaptif Light/Dark mode (`:root` vs `[data-theme=dark]`) dan `warnaGelombang()` dinamis di canvas.
- [x] **A3.2 Tampilkan sampul asli (`data-sampul-id`) di Pustaka Lengkap, Antrean, dan Riwayat** (`docs/musik/pustaka-layar.js`, `docs/musik/antrean-layar.js`, `docs/musik/riwayat-layar.js`, `docs/styles/musik.css`).
- [x] **A3.3 Perapian kepadatan layar Pemutar Utama di HP** (`docs/musik/layar.js`, `docs/styles/musik.css`): menggabungkan indikator teknis limiter/normalisasi menjadi 1 baris pill status audio ringkas `.mus-status-audio` serta memperlega proporsi sampul & jarak di `@media(max-width:760px)`.
- [x] **A3.4 Perbaiki pencarian di Pustaka Lengkap pada mode kelompok (`Album`/`Artis`/`Folder`)** (`docs/musik/pustaka-layar.js`): `saringDomPustaka()` menyembunyikan `.mus-pustaka-grup` yang seluruh barisnya tidak cocok dengan kueri dan memperbarui jumlah cocok per grup.
- [x] **A3.5 Kelengkapan terjemahan EN & JA untuk seluruh 276 string modul Musik** (`docs/core/bahasa-en.js`, `docs/core/bahasa-ja.js`): 0 string Musik tersisa di EN maupun JA.
- [x] **A3.6 Dukungan daftar besar (*batching*) di Pustaka Lengkap & Detail Playlist** (`docs/musik/pustaka-layar.js`, `docs/musik/daftar-layar.js`): paginasi bertahap (`BATAS_HALAMAN_PUSTAKA = 100`, `BATAS_HALAMAN_DAFTAR = 100`) dengan tombol **Muat lebih banyak**, indikator jumlah tampil, dan pencarian penuh lintas seluruh daftar.
- [x] **A3.7 Seragamkan versi worker ekspor (`docs/musik/ekspor.js`, `tools/version.mjs`)**: `tools/version.mjs` kini otomatis memperbarui cap `?v=` pada `new URL('./...js', import.meta.url)` sehingga worker ekspor selalu sinkron.

---

## Bagian B — Hal-Hal yang Bisa Diperbagus / Ditingkatkan

### Gelombang B-I — Pengalaman Pemutar Utama *(Selesai)*
- [x] **B1. Mini-Player Mengambang Global (Sticky Now-Playing Bar)** (`docs/musik/mini-player.js`, `docs/musik/index.js`, `docs/styles/musik.css`): tampil otomatis lintas layar (Catatan, Beranda, Kalender, Renamer) di atas `#bnav` dengan sampul asli, progress bar real-time, kontrol Prev / Play-Pause / Next, tombol tutup sementara, dan ketuk untuk kembali ke layar Musik.
- [x] **B2. Tata Letak Pemutar Modern & Terorganisir** (`docs/musik/layar.js`, `docs/styles/musik.css`): tab alat sekunder (`Lirik lokal`, `Penanda`, `Detail`) agar *above the fold* rapi di 1 layar HP.
- [x] **B3. Lirik LRC Multi-Baris Tersinkronisasi & Interaktif** (`docs/musik/lirik.js`, `docs/musik/layar.js`, `docs/styles/musik.css`): daftar multi-baris LRC dengan sorotan baris aktif, auto-scroll lembut, ketuk baris untuk seek langsung, dukungan lirik teks biasa, serta editor tempel/edit lirik langsung di layar.
- [x] **B4. Latar Atmosfer Dinamis (*Ambient Backdrop*)** (`docs/musik/sampul-dom.js`, `docs/musik/layar.js`, `docs/styles/musik.css`): ekstraksi rona dominan sampul (dengan cache & fallback deterministik `hueDariId`) untuk aura lembut yang aman kontras di Light & Dark mode.
- [x] **B5. Tombol Favorit 1-Ketuk Langsung di Layar Pemutar Utama** (`docs/musik/layar.js`, `docs/styles/musik.css`): tombol bintang di baris mode pemutar utama dengan toggle instan & umpan balik toast.

### Gelombang B-II — Audio, DSP & Visual *(Selesai)*
- [x] **B6. Aktifkan Fitur Visualizer** (`docs/musik/visual-layar.js`, `docs/musik/mesin.js`, `docs/musik/efek-layar.js`, `docs/musik/index.js`): mode Spektrum Bar, Osiloskop Gelombang, dan Cincin Radial dengan sensitivitas & jeda via `AnalyserNode` on-demand (0 CPU saat tidak dibuka atau tab disembunyikan).
- [x] **B7. Volume Aplikasi Independen, Stereo Balance (L/R), dan Mode Audio Mono** (`docs/musik/logika.js`, `docs/musik/mesin.js`, `docs/musik/pengaturan.js`, `docs/musik/index.js`): kontrol `volumeApp` (0–100%), `balance` (-100..+100%), dan `audioMono` pada rantai DSP dan Pengaturan Musik.
- [x] **B8. Opsi Transisi Gapless** (`docs/musik/logika.js`, `docs/musik/mesin.js`, `docs/musik/aksi.js`, `docs/musik/pengaturan.js`): pre-decode lagu berikutnya 4 detik sebelum habis dan serah-terima mulus 40 ms tanpa jeda saat crossfade mati.
- [x] **B9. Preset Efek Siap Pakai, Reset Per-Efek, dan Master Bypass (A/B Compare)** (`docs/musik/efek-data.js`, `docs/musik/efek.js`, `docs/musik/efek-dsp.js`, `docs/musik/efek-layar.js`): 5 preset siap pakai (*Mati semua*, *Aula konser*, *Studio lebar*, *Lo-Fi hangat*, *Ruang 3D*), tombol *Reset efek ini* per-efek, dan *Bandingkan A/B* bypass anti-klik.
- [x] **B10. Auto-Preamp Anti-Clipping & Bandingkan A/B** (`docs/musik/logika.js`, `docs/musik/eq-layar.js`): `hitungPreampOtomatis()` otomatis meredam preamp sebesar boost positif tertinggi + tombol *Bandingkan A/B* bypass EQ tanpa menghapus kurva.
- [x] **B11. Fine-Tuning Loop A–B (`±0,5s`) & Navigasi Penanda Posisi di Waveform** (`docs/musik/logika.js`, `docs/musik/mesin.js`, `docs/musik/layar.js`, `docs/styles/musik.css`): tombol geser halus `A −0.5s/+0.5s` & `B −0.5s/+0.5s` serta pin penanda posisi `.mus-pin-markah` yang dapat diklik langsung di atas waveform.

### Gelombang B-III — Antrean, Statistik, Performa & Integrasi *(Selesai)*
- [x] **B12. Antrean "Putar Berikutnya" (*Play Next*) & Drag-to-Reorder** (`docs/musik/aksi.js`, `docs/musik/antrean-layar.js`, `docs/musik/daftar-layar.js`, `docs/musik/pustaka-layar.js`, `docs/styles/musik.css`): `putarBerikutnya()` menyisipkan lagu di urutan paling depan antrean dengan prioritas segera, `urutkanAntrean()` + drag-and-drop baris (`draggable="true"`, `.mus-drag-handle`) di layar Antrean dan Detail Daftar Putar.
- [x] **B13. Filter Durasi Minimum & Pilihan Folder Pemindaian MediaStore Android** *(sudah tercakup pada A2.4)*.
- [x] **B14. Statistik Mendengarkan Lebih Informatif** (`docs/musik/riwayat.js`, `docs/musik/riwayat-layar.js`, `docs/musik/index.js`, `docs/styles/musik.css`): kartu ringkasan (Total Putar, Lagu Unik, Waktu Dengar `formatDurasiRingkas`), daftar *Paling sering diputar* (Top 5), dan tombol hapus 1 entri riwayat (`hapusEntriRiwayat`).
- [x] **B15. Code-Splitting / Lazy-Load Sub-Layar Sekunder Musik** (`docs/musik/index.js`, `docs/musik/pintar-layar.js`, `docs/musik/antrean-layar.js`, `docs/musik/riwayat-layar.js`): sub-layar `musik-visual`, `musik-antrean`, `musik-pintar`, dan `musik-riwayat` dimuat on-demand via dynamic `import()` + cache memori (`pramuatSubLayarMusik`, `statusSubLayarMusik`).
- [x] **B16. Integrasi Musik ↔ Catatan ("Catat Momen Ini")** (`docs/musik/logika.js`, `docs/musik/momen-catatan.js`, `docs/musik/layar.js`, `docs/musik/ikon.js`): tombol *Catat momen* di pemutar utama menyisipkan `🎵 Judul — Artis (MM:SS)` ke catatan aktif (atau membuat catatan *Momen Musik* baru), menyalin ke clipboard, dan menampilkan aksi *Buka catatan*.

---

## Bagian C — Polish HP, Practice Suite & Skala Besar

### Gelombang C-I — Pengalaman HP & Kualitas Harian *(Selesai)*
- [x] **C1. Touch Drag-to-Reorder Nyata (Pointer Events)** (`docs/musik/seret-urut.js`, `docs/musik/antrean-layar.js`, `docs/musik/daftar-layar.js`, `docs/styles/musik.css`): utilitas seret berbasis *Pointer Events* pada pegangan `⋮⋮` (`touch-action: none`) yang bekerja mulus di layar sentuh Android/iOS sekaligus desktop.
- [x] **C2. Gestur Swipe Sampul Pemutar & Mini-Player** (`docs/musik/layar.js`, `docs/musik/mini-player.js`, `docs/styles/musik.css`): swipe kiri/kanan pada sampul album dan Mini-Player untuk ganti lagu (*Next/Prev*), serta swipe ke bawah pada Mini-Player untuk menutup sementara.
- [x] **C3. Akses Cepat Sleep Timer di Pemutar Utama** (`docs/musik/tidur.js`, `docs/musik/layar.js`, `docs/musik/ikon.js`, `docs/styles/musik.css`): tombol jam dengan hitung mundur *live* (`14:32` / *Akhir lagu*) dan panel pilihan cepat (`15m`, `30m`, `45m`, `60m`, *Akhir lagu*, *Batalkan*) langsung di pemutar utama.
- [x] **C4. Cache Waveform Persisten (Instan 0 ms)** (`docs/musik/logika.js`, `docs/musik/simpan.js`, `docs/musik/layar.js`, `docs/musik/index.js`): kompresi puncak gelombang base64 (`~320 byte/lagu`, LRU maks. 150 lagu) agar waveform langsung tampil instan sebelum audio selesai di-decode.
- [x] **C5. Offset Sinkronisasi Lirik LRC (`±0,2s`) per Lagu** (`docs/musik/logika.js`, `docs/musik/layar.js`, `docs/styles/musik.css`): penyesuaian offset per lagu (`−0.2s`, reset `0.0s`, `+0.2s`, rentang `±15s`) yang otomatis diterapkan pada sorotan real-time maupun klik baris lirik.

### Gelombang C-II — Practice Suite & Integrasi 2-Arah *(Selesai)*
- [x] **C6. Simpan Banyak Segmen Loop A–B Bernama per Lagu** (`docs/musik/logika.js`, `docs/musik/mesin.js`, `docs/musik/layar.js`, `docs/styles/musik.css`): simpan hingga 20 segmen A–B lengkap dengan rentang `a–b`, `tempo`, & `pitch` per lagu, muat 1-ketuk, dan hapus segmen.
- [x] **C7. Speed Trainer Bertahap pada Loop A–B** (`docs/musik/logika.js`, `docs/musik/mesin.js`, `docs/musik/layar.js`): `langkahSpeedTrainer()` otomatis menaikkan tempo setiap `N` putaran loop hingga mencapai `target` (konfigurasi Mulai, Target, Langkah, & Interval putaran langsung di kartu Tempo).
- [x] **C8. Mode Layar Penuh Lirik / Fokus + *Screen Wake Lock*** (`docs/musik/lirik-penuh.js`, `docs/musik/layar.js`, `docs/musik/index.js`, `docs/styles/musik.css`): tampilan lirik besar imersif dengan seek baris, sinkronisasi offset `±0,2s`, kontrol pemutaran, tombol `Esc`, dan `navigator.wakeLock` otomatis.
- [x] **C9. Integrasi 2-Arah Catatan → Musik** (`docs/musik/momen-catatan.js`, `docs/musik/index.js`, `docs/styles/musik.css`): tautan momen aman (`<a href="#musik-momen" class="mus-momen-tautan" data-musik-id data-musik-detik>`) yang lolos `bersihkanHtmlBlok()` dan membuka layar Musik langsung di detik lagu terkait saat diklik.

### Gelombang C-III — Skala Besar, Keamanan Data & Arsitektur *(Selesai)*
- [x] **C10. Cadangan & Pulihkan Data Musik (Ekspor/Impor JSON)** (`docs/musik/cadangan.js`, `docs/musik/daftar.js`, `docs/musik/efek.js`, `docs/musik/riwayat.js`, `docs/musik/pengaturan.js`): ekspor/impor JSON ringan untuk metadata lagu (favorit, lirik, offset LRC, penanda, segmen loop, tempo/pitch), daftar putar, EQ & preset kustom, efek + bypass, pengaturan, & riwayat dengan mode **Gabung** / **Timpa** dan pencocokan fallback `nama+artis`.
- [x] **C11. Pilih Banyak (*Multi-Select*) & Filter Lanjutan di Pustaka Lengkap** (`docs/musik/pustaka-layar.js`, `docs/styles/musik.css`): filter *Favorit*, *Punya lirik*, *Punya penanda*, *Diedit / kustom*, plus mode pilih banyak dengan aksi massal *Putar berikutnya*, *Favorit*, *Tambah ke daftar putar*, & *Hapus* 2-ketuk.
- [x] **C12. Jalur Hemat RAM (Streaming Fallback)** (`docs/musik/logika.js`, `docs/musik/mesin.js`, `docs/musik/aksi.js`, `docs/musik/pengaturan.js`, `docs/musik/layar-kontrol.js`): deteksi otomatis audio panjang (>15 menit) / berkas besar (≥24 MB) lewat `<audio>` streaming + `MediaElementAudioSourceNode` tanpa full-decode PCM, lengkap dengan kontrol transport, tempo, Loop A–B, Speed Trainer, & pill status *Hemat RAM*.
- [x] **C13. Pemecahan `docs/musik/layar.js` menjadi sub-modul terstruktur** (`docs/musik/layar-gelombang.js`, `docs/musik/layar-lirik.js`, `docs/musik/layar-kontrol.js`, `docs/musik/layar.js`): memangkas `layar.js` dari 1.243 LOC menjadi ~460 LOC dengan pembagian tanggung jawab bersih sambil mempertahankan seluruh API publik dan 0 regresi.
