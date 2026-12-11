# Roadmap Peningkatan Fitur Catatan (Notes V2)

Dokumen ini mencatat hasil audit menyeluruh modul **Catatan** (`docs/notes/`, ~33.893 LOC) lintas 6 aspek utama beserta rencana implementasi bertahap dalam **4 Gelombang**, agar setiap peningkatan terdokumentasi rapi, terukur, dan selaras dengan `docs/ARSITEKTUR.md` serta `docs/DESIGN.md`.

---

## Ringkasan 6 Aspek Audit

1. **UX & Discoverability**
   - Menu `···` catatan (`menus/note-menu.js`) memuat 29 item datar dalam satu daftar panjang → perlu direstrukturisasi menjadi bottom sheet `.sh` dengan baris aksi cepat (Quick Actions) dan pengelompokan jelas.
   - Bagian atas editor (`views/editor.js`) dapat menumpuk hingga 5–6 bar di atas judul → perlu konsolidasi strip utilitas agar ruang tulis lega dan tenang.
   - Daftar catatan (`views/list.js`) menampilkan kartu to-do `Belum selesai` terbuka penuh yang mendorong catatan jauh ke bawah, belum ada pencarian cepat inline, dan mode Grid belum mendukung pilih-banyak (`Pilih`).
   - Masih tersisa pemanggilan dialog native `window.prompt` / `window.confirm` / `window.alert` di `pdf/penampil.js`, `pintar-aksi.js`, `sinkronisasi-ui.js`, `views/tugas.js`, dan `ekstensi-api.js` (memblokir thread & terasa kaku di Android WebView).
   - Ketidaksesuaian ikon di beberapa titik (`slash.js` Memo suara pakai `#i-bell`, `note-menu.js` TTS pakai `#i-bulb` & Templat pakai `#i-copy`, sidebar/sheet Musik pakai `#i-note`).
   - Fitur pintar lokal (`pintar-aksi.js`, dikte, aturan otomatis, dashboard) masih tersembunyi di Command Palette.

2. **Performa & Startup**
   - `kunci.js` (`punyaKunci`, `terlihat`, `terkunciAktif`, `credTerdaftar`) melakukan `JSON.parse(localStorage.getItem(...))` sinkron di setiap pengecekan per catatan (ribuan parse per render pada ratusan catatan); pola serupa ada di `lipat-bagian.js` dan `aturan.js`.
   - `views/list.js` menghitung jumlah catatan per ruang dengan kompleksitas $O(\text{ruang} \times \text{catatan})$ serta mem-parse HTML to-do berulang di setiap render.
   - `notes/index.js` mengimpor statis ~50 modul sekunder berat (`hamoji.js`, `hamoji-gambar.js`, `sketsa.js`, `pdf/penampil.js`, `data-io.js`, `belajar-materi.js`, `ujian.js`, `dashboard.js`, sinkronisasi/kolaborasi/statistik) sehingga menambah waktu boot awal di Android WebView.
   - Daftar panjang memakai load-more 40 baris, belum virtualisasi penuh untuk ribuan catatan.

3. **Keamanan & Privasi**
   - `kunci.js` saat ini baru berupa kunci antarmuka (isi tetap tersimpan polos di IndexedDB). Perlu integrasi enkripsi AES-GCM-256 (`core/kunci-data.js`), KDF PBKDF2 untuk PIN/frasa, pembatasan percobaan salah (rate limit), kunci pemulihan, dan kunci otomatis saat idle / `visibilitychange`.

4. **Mekanika Editor**
   - Tabel ramah layar sentuh (`editor/blok-modern.js`), sorotan sintaksis & tombol salin blok kode yang lebih baik, live-preview + keypad simbol rumus matematika (`editor/blok-generasi-baru.js`), transklusi blok inline `![[Judul#^id]]`, drag-and-drop sentuh dengan garis jatuh & haptik, navigasi keyboard penuh, dan pratinjau draf pemulihan crash.

5. **Media, PDF, OCR & Belajar**
   - Sketsa vektor yang bisa diedit ulang + tekanan stylus (`editor/sketsa.js`).
   - Memo suara dengan waveform, kecepatan putar, timestamp, dan catatan transkrip (`editor/perekam-suara.js`).
   - Penampil PDF dengan gulir vertikal kontinu & pinch-to-zoom (`pdf/penampil.js`).
   - Pengindeksan teks hasil OCR ke pencarian global.
   - Penjadwalan Spaced Repetition (SRS) ringan untuk flashcard & ujian (`kartu.js`, `ujian.js`).
   - Penambatan stiker Hamoji ke `data-bid` blok agar posisi stabil di berbagai lebar layar (`hamoji.js`).

6. **Pencarian, Organisasi & Integrasi Native Android**
   - Lompat langsung & sorot blok yang cocok dari hasil pencarian; chip filter satu ketuk.
   - Ganti nama / gabung tag massal & dukungan tag bersarang (`#kerja/proyek`).
   - Pengelola pohon ruang/folder, sunting inline di Kanban & tabel properti.
   - Android `ACTION_SEND` Share Sheet, sinkronisasi WebDAV via `CapacitorHttp` di Android, ekspor PDF native, dan pemecahan berkas monolitik (`index.js`, `hamoji.js`, `sketsa.js`, `blok-*.js`).

---

## Rencana 4 Gelombang

### Gelombang 1 — Pondasi UX, Performa Cepat & Konsistensi UI *(Bagian Pertama — Selesai)*
- [x] **1.1 Cache `localStorage` hot-path**: in-memory cache bervalidasi di `docs/notes/kunci.js` (`punyaKunci`, `credTerdaftar`), `docs/notes/lipat-bagian.js`, dan `docs/notes/aturan.js` — hilangkan `JSON.parse` berulang di loop render.
- [x] **1.2 Optimasi `docs/notes/views/list.js`**: ubah hitungan jumlah catatan per ruang dari $O(R \times N)$ menjadi $O(N + R \cdot \text{depth})$, dan memoize ekstraksi teks polos `belumSelesai`.
- [x] **1.3 Restrukturisasi Menu `···` (`docs/notes/menus/note-menu.js`)**: ubah 29 item datar menjadi bottom sheet `.sh` dengan baris Aksi Cepat 4 ikon di atas, kontrol ukuran/baca kompak, dan kelompok terstruktur (Tampilan & Organisasi, Alat & Produktivitas, Ekspor & Riwayat, Arsip & Hapus).
- [x] **1.4 Merapikan Bagian Atas Editor (`docs/notes/views/editor.js`)**: konsolidasikan `.recent-bar` & `.ed-aksi` dalam satu baris strip atas yang tenang di layar lebar, rampingkan header & letakkan `.qk-strip` lebih harmonis di dekat area tulis.
- [x] **1.5 Merapikan Daftar Catatan (`docs/notes/views/list.js`, `row.js`, `index.js`)**:
  - Kartu to-do `Belum selesai` dibuat **collapsible** (ringkas default dengan lencana jumlah + pratinjau tugas pertama, status buka/tutup tersimpan).
  - Tambahkan **pencarian cepat inline** (`#notes-q`) yang memfilter daftar secara instan tanpa melompatkan kursor dan tetap menghormati catatan terkunci.
  - Aktifkan dukungan **Pilih banyak** (`Pilih`) & tata letak aksi cepat yang rapi di **Mode Grid**.
- [x] **1.6 Ganti semua `prompt` / `confirm` / `alert` native**: tambahkan helper overlay sheet `.sh` (`konfirmasiSheet`, `inputSheet`, `infoSheet`) di `docs/notes/sheet.js` (`z-index` di atas PDF viewer & popup) dan migrasikan `pdf/penampil.js`, `pintar-aksi.js`, `sinkronisasi-ui.js`, `views/tugas.js`, dan `ekstensi-api.js` (dengan fallback Node headless untuk tes unit murni).
- [x] **1.7 Perbaiki ikon tidak cocok**: `#i-mic` (Memo suara), `#i-table` (Tabel), `#i-clip` (Lampiran), `#i-volume` (TTS), `#i-tpl` (Simpan sebagai templat), `#i-history` (Riwayat versi), `#i-replace` (Cari & ganti), dan `#i-music` (Musik di sidebar & sheet).

### Gelombang 2 — Code-Splitting, Pemecahan Monolit & Startup Cepat *(Bagian Kedua — Selesai)*
- [x] **2.1 Lazy-load modul sekunder berat (Code-Splitting)**: pindahkan 22+ modul sekunder berat (`hamoji.js`, `hamoji-gambar.js`, `pdf/penampil.js` beserta sub-modul PDF, `data-io.js`, `belajar-materi.js`, `ujian.js`, `fitur-lanjutan-ui.js`, `papan.js`, `alat-cerdas.js`, `statistik-ui.js`, `sinkronisasi-ui.js`, `fokus.js`, `ambience.js`, `share.js`, `templat.js`, `kertas.js`, `cari-ganti.js`, `info-catatan.js`, `renamer/alat.js`, `core/enkripsi.js`, `core/suara.js`) keluar dari graf import statis cold start lewat `docs/notes/lazy-loader.js` dan jembatan ringan (`hamoji-ringan.js`, `belajar-jembatan.js`, `berkas-unduh.js`, `tugas-sumber.js`, `editor/hitung-inline.js`) — menunda **54 berkas (~14.960 LOC)** dari startup awal!
- [x] **2.2 Pecah modul monolitik `docs/notes/index.js` & lapisan Hamoji**:
  - `docs/notes/index.js` dirampingkan dari **1.280 LOC → ~218 LOC** dengan memecah tanggung jawab ke `editor-lifecycle.js`, `pengaturan-ui.js`, dan `daftar-events.js`.
  - Lapisan ringan Hamoji dipisahkan ke `hamoji-ringan.js` (0-cost pada catatan tanpa stiker; memuat `hamoji.js` + `hamoji-gambar.js` hanya saat `#hamoji-btn` diketuk atau catatan memiliki stiker).
  - Rute `ujian` / `ujian-ruang` / `ujian-latihan` menggunakan lazy-view proxy yang memuat `ujian.js` on-demand.
- [x] **2.3 Virtualisasi jendela (Windowed Rendering) & optimasi daftar besar**:
  - Tambahkan `docs/notes/daftar-virtual.js` (aktif otomatis saat daftar mode List melampaui 120 baris — menjaga kompatibilitas penuh `P3a–P3h` 40/80/120 baris), membatasi node DOM `.srow` di kisaran ~40–60 baris bahkan pada ratusan/ribuan catatan, lengkap dengan throttle `requestAnimationFrame`, `pasangThumbDaftar` on-scroll, dan sinkronisasi Mode Pilih via event `hara:virt-render`.
  - Tambahkan CSS `content-visibility: auto; contain-intrinsic-size: auto 74px;` pada `.srow` untuk mengurangi beban layout/paint pada daftar normal maupun virtual.

### Gelombang 3 — Kedalaman Editor, Media, PDF & Belajar *(Bagian Ketiga — Selesai)*
- [x] **3.1 Sketsa vektor & sensitivitas tekanan stylus** (`docs/notes/editor/goresan.js`, `docs/notes/editor/sketsa.js`): dukungan atribut tekanan opsional `p` (`0.05..1.0`, kompatibel penuh dengan goresan lama), helper `lebarDenganTekanan()`, pembacaan `e.pressure` untuk stylus (`pointerType === 'pen'`) + toggle `#sk-tekanan`, dan render ketebalan dinamis pada kanvas serta ekspor SVG.
- [x] **3.2 Live preview & keypad simbol matematika yang lebih kaya** (`docs/notes/editor/blok-generasi-baru.js`, `docs/styles/notes.css`): 3 tab kategori keypad (`Aljabar`, `Kalkulus`, `Yunani & Matriks`), penempatan kursor otomatis ke dalam `{}` pertama saat menyisipkan templat, pintasan `Ctrl/⌘+Enter`, serta dukungan render offline untuk `\sqrt[n]{x}`, `\binom{n}{k}`, `\vec{v}`, `\overline{x}`, `\text{...}`, matriks berkurung (`pmatrix`/`bmatrix`/`vmatrix`), dan `\lim_{x \to 0}`.
- [x] **3.3 Penampil PDF gulir kontinu vertikal + pinch-to-zoom** (`docs/notes/pdf/penampil.js`, `docs/styles/notes.css`): tombol toggle `[data-pdf="kontinu"]` dengan slot halaman vertikal lazy-rendered lewat `IntersectionObserver` + sinkron nomor halaman saat digulir, serta gesture pinch-to-zoom 2 jari (`hitungSkalaPinch`, pratinjau skala halus, dan render ulang tajam saat jari dilepas).
- [x] **3.4 Indeksasi hasil OCR ke pencarian global + lompat & sorot blok cocok** (`docs/notes/ocr/ocr-indeks.js`, `docs/notes/ocr/ocr-simpan.js`, `docs/notes/cari.js`, `docs/notes/views/misc.js`, `docs/notes/views/row.js`, `docs/notes/daftar-events.js`): indeks teks OCR ringan di `localStorage` (`hara.ocr.idx.v1`), integrasi ke `entriDariCatatan()` + operator `has:ocr`, pencarian blok cocok `cariBlokCocok()` lengkap dengan badge `OCR`, dan lompat langsung + sorot `.blk-lompat` lewat `data-open-bid` → `lompatKe()`.
- [x] **3.5 Penjadwalan SRS SM-2 di Persiapan Ujian** (`docs/notes/ujian-murni.js`, `docs/notes/ujian.js`): `catatNilaiSoalSrs`, `soalJatuhTempo`, `antrianLatihanSrs`, `statistikSrsRuang`, dan `labelIntervalSrs` berbasis algoritma SM-2 (`kartu-murni.js`) dengan pelestarian penuh kontrak lama, tombol **Latih jatuh tempo (N)**, badge jatuh tempo di daftar ruang, dan 4 tombol penilaian (`Ulang`/`Sulit`/`Ingat`/`Mudah`) berpratinjau interval.
- [x] **3.6 Blok modern & penambatan stiker Hamoji ke `data-bid`** (`docs/notes/editor/blok-modern.js`, `docs/notes/note-model.js`, `docs/notes/hamoji-ringan.js`, `docs/notes/hamoji.js`, `docs/notes/index.js`, `docs/styles/notes.css`):
  - Sorotan sintaksis kode offline & aman XSS (`sorotSintaksisKode` / `terapkanSorotKodeBaca`) pada Mode Baca tanpa merusak kursor edit atau membocorkan HTML ke `domToBlocks`.
  - Waveform interaktif 24 batang (`[data-aud-wave]`) pada memo suara dengan klik-untuk-seek, progres pemutaran, serta 5 kecepatan putar (`1×`, `1.25×`, `1.5×`, `2×`, `0.75×`).
  - Target sentuh tombol tabel mobile ≥ 36px dengan bayangan gulir horizontal.
  - Penjangkaran stiker Hamoji ke blok `.ed-doc > [data-bid]` terdekat (`anchorBid`, `anchorDy`, `hitungJangkarStiker`, `hitungPosisiStikerTerjangkar`, `selaraskanPosisiStiker`) agar stiker tetap mengikuti blok saat tata letak berubah.

### Gelombang 4 — Keamanan Nyata, Organisasi Lanjut & Native Android *(Bagian Keempat — Selesai)*
- [x] **4.1 Keamanan nyata catatan terkunci** (`docs/core/kunci-data.js`, `docs/notes/kunci.js`, `docs/notes/views/misc.js`, `docs/notes/pengaturan-ui.js`): enkripsi brankas AES-GCM-256 dengan DEK 256-bit dibungkus ganda via PBKDF2-SHA256 (`pinWrap` & `recWrap`), Recovery Key (`HARA-XXXX-XXXX-XXXX-XXXX`), pemulihan & ganti PIN lewat Recovery Key tanpa merusak slot kunci lain, rate limit backoff eksponensial percobaan PIN salah (`hara.v1.kunci.rl`: 15d → 30d → 60d → 300d), dan Auto-Lock saat idle maupun berpindah aplikasi (`visibilitychange`) lengkap dengan kontrol di Pengaturan.
- [x] **4.2 Organisasi lanjut** (`docs/notes/tags.js`, `docs/notes/ruang.js`, `docs/notes/papan.js`, `docs/notes/fitur-lanjutan-ui.js`, `docs/notes/views/list.js`, `docs/notes/views/misc.js`, `docs/notes/daftar-events.js`):
  - Tag bersarang (`#induk/anak`) dengan filter hierarkis (`cocokTagHierarki`) & tampilan pohon tag (`pohonTag`).
  - Ganti nama, gabung, dan hapus tag massal lintas catatan terbuka (`gantiNamaTagMassal`, `gabungTagMassal`, `hapusTagMassal`) dengan tetap menjaga privasi catatan terkunci.
  - Pengelola pohon ruang (`ubahNamaRuang`, `ubahIndukRuang` anti-siklus, `pohonRuang`, dan hapus aman) via `[data-ruang-kelola]`.
  - Sunting inline langsung sel tabel properti (`ubahPropCatatanInline`, `[data-prop-inline-id]`) & tambah cepat kartu langsung di tiap kolom Kanban (`buatCatatanDiKolom`, `[data-kb-add]`).
- [x] **4.3 Integrasi Native Android & Ekspor PDF** (`android/app/src/main/AndroidManifest.xml`, `android/app/src/main/java/id/hara/app/MainActivity.java`, `docs/core/android-bridge.js`, `docs/core/sinkronisasi-webdav.js`, `docs/notes/share.js`, `docs/app.js`, `docs/notes/index.js`, `docs/styles/notes.css`):
  - Android Share Sheet (`ACTION_SEND` `text/plain`) → `MainActivity` meneruskan ke WebView (`hara:android-share` & `HaraNative.consumePendingShare()`) → `buatCatatanDariShare()` otomatis membuat catatan baru (URL berubah menjadi blok `bookmark`).
  - WebDAV otomatis memakai `CapacitorHttp` di Android (`transportWebdavAktif`) untuk melewati batas CORS WebView dengan dukungan penuh ETag `If-Match` / `If-None-Match` & deteksi konflik `412`.
  - Ekspor PDF native Android lewat `PrintManager` (`HaraNative.printNotePdf`) dengan fallback bersih `window.print()` di browser serta aturan cetak `@media print` yang menyembunyikan seluruh chrome UI.
