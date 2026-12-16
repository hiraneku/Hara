# Roadmap: Document Scanner (Pemindai Dokumen Offline Hara)

> **Status:** Direncanakan & dikerjakan bertahap (Fase 0 → Fase 4) · 100% offline, privat, tanpa OpenCV.js / server luar.
> **Modul:** `docs/dokumen/` · **Gaya:** `docs/styles/dokumen.css` · **Uji:** `tools/uji/dokumen.mjs`

## 1. Tujuan & Mekanisme Utama

Mengubah kamera Android dan berkas galeri menjadi pemindai dokumen digital berkualitas cetak:

1. Pengguna membuka **Document Scanner** (dari Launcher, Command Palette, Quick Settings Tile, atau App Shortcut ke-5).
2. Kamera mendeteksi 4 batas tepi dokumen secara real-time di kanvas ringan (~240–320 px), lengkap dengan indikator ketajaman/pencahayaan dan opsi **Auto-Shutter**.
3. Sistem melakukan **auto-crop** (dengan *fallback* margin cerdas jika latar terlalu ramai).
4. Pengguna dapat menggeser ulang 4 titik sudut secara presisi memakai **Loupe / Kaca Pembesar**.
5. Aplikasi menerapkan **perspective correction** (homografi DLT 8×8 + interpolasi bilinear) dan filter dokumen (*Asli*, *Magic Color*, *Hapus Bayangan*, *Grayscale*, *B&W Adaptif Bradley–Roth*).
6. Hasil multi-halaman dapat diberi **tanda tangan**, **watermark**, **redaksi/sensor area permanen**, **OCR offline** (Tesseract yang sudah terbundel di Hara), lalu disimpan sebagai **PDF**, **Searchable PDF (lapis teks tak terlihat `3 Tr`)**, **PNG**, atau **JPG** dengan manajemen nama, folder, dan target ukuran file.

## 2. Aset Hara yang Dipakai Ulang

- **OCR Offline:** `docs/vendor/tesseract/` + `docs/notes/ocr/mesin.js` (`kenali`, `kanvasOcr`, `adaSimd`) + `docs/notes/ocr/praolah-pro.js` (`deteksiKemiringanTeks`, `normalisasiDokumenPro`, `praolahKanvasOcrPro`, `rapikanHasilOcrPro`).
- **Indeks OCR & Catatan:** `docs/notes/ocr/ocr-indeks.js`, `docs/core/store.js`, `docs/notes/note-model.js`.
- **Viewer PDF:** `docs/vendor/pdfjs/` (untuk pratinjau dokumen PDF yang diekspor).
- **QR Integration:** `docs/qr/` (lazy-import `jsQR` / `BarcodeDetector` untuk deteksi QR pada dokumen yang dipindai).
- **Ekonomi / Struk:** `docs/dompet/simpan.js` (`apakahDompetTerkunci`, `tambahTransaksi`).
- **Utilitas Inti:** `docs/core/unduh-berkas.js`, `docs/core/enkripsi.js` (PBKDF2 + AES-GCM 256-bit), `docs/core/konteks-layar.js`, `docs/core/router.js` (`onBeforeLeave`), `docs/core/i18n.js`.
- **Android Native:** Izin `android.permission.CAMERA` sudah ada; slot **static shortcut ke-5 dari 5** di `shortcuts.xml` + `DokumenScanTileService.java`.

## 3. Ide Tambahan & Fitur Lanjutan yang Wajib Tercakup

- **Loupe / Kaca Pembesar Sudut** saat menggeser salah satu dari 4 sudut potong.
- **Auto-Shutter Saat Stabil** (4 sudut stabil + variansi Laplacian cukup tajam) & peringatan blur/terlalu gelap.
- **Searchable PDF** dengan lapis teks tak terlihat (`3 Tr` + posisi kata `itemDariHasil`).
- **Mode KTP / Kartu Identitas (Depan–Belakang → 1 Halaman A4)**.
- **Preset Watermark Keamanan** (mis. *"Untuk verifikasi [Tujuan] — [Tanggal]"*) diagonal transparan.
- **Redaksi / Sensor Area** permanen (*burn-in* langsung ke piksel gambar).
- **Target Kompresi Ukuran File:** `Asli`, `≤ 200 KB`, `≤ 500 KB`, `≤ 1 MB`, `≤ 2 MB`.
- **Ukuran Kertas & Tata Letak PDF:** `Asli`, `A4`, `F4` (215×330 mm), `Letter`, potret/lanskap, margin, nomor halaman, metadata.
- **Deteksi Halaman Kosong**, **Auto-Naming** dari baris judul pertama OCR + tanggal, **Urutkan / Putar / Duplikat / Gabung / Pisah** dokumen.
- **Library Tanda Tangan Terenkripsi (AES-GCM):** kanvas gambar tanda tangan + foto tanda tangan di kertas putih (hapus latar otomatis menjadi transparan).
- **Folder Sensitif Terenkripsi (AES-GCM 256-bit):** KTP, ijazah, kontrak, dll. (plaintext dihapus dari memori saat terkunci; konteks AI otomatis menyembunyikan isi saat terkunci).
- **Eksekusi Lintas Modul Hara:**
  - Kirim halaman + teks OCR rapi ke **Catatan (`Notes`)**.
  - Ekstraksi nominal/tanggal/toko struk ke draf **Dompet**.
  - Kirim teks hasil scan ke **Asisten Maou** (ringkas, kuis, rapikan typo).
  - Deteksi QR code pada gambar dokumen → pintasan **"Buka di QR Toolkit"**.
- **Fallback Kamera Sistem Resolusi Penuh** (`capture="environment"`) & impor multi-foto galeri untuk teks kecil yang butuh resolusi penuh.

## 4. Rencana Bertahap

- [x] **Fase 0:** Dokumentasi roadmap lengkap di `docs/dokumen/ROADMAP-DOKUMEN-SCANNER.md`.
- [x] **Fase 1 (Core Pure-JS & Storage):**
  - `docs/dokumen/geometri.js` — deteksi tepi 4 sudut dokumen, blur/pencahayaan, pelacak stabilitas Auto-Shutter, homografi DLT 8×8, bilinear perspective warp, urutan sudut, deteksi halaman kosong.
  - `docs/dokumen/filter.js` — filter `asli`, `magic`, `cerah`, `gray`, `bw` (Bradley–Roth adaptif), hapus latar tanda tangan, *burn-in* redaksi, watermark, tanda tangan, komposisi KTP 2-in-1.
  - `docs/dokumen/pdf-dok.js` — penulis PDF 1.4 murni (A4/F4/Letter/Asli, margin, nomor halaman, metadata, KTP 2-in-1, **Searchable PDF `3 Tr`** dengan word bbox + fallback encoding aman, serta kompresi target ukuran file).
  - `docs/dokumen/simpan.js` — IndexedDB (`hara-dokumen-v1`) + manajemen folder, dokumen, halaman, reorder, gabung/pisah, auto-naming, parser struk Dompet & **Brankas AES-GCM 256-bit** (folder sensitif + library tanda tangan). *(Cadangan/impor arsip JSON bisa ditambahkan sebagai peningkatan opsional berikutnya.)*
- [x] **Fase 2 (UI Scanner, Editor Sudut, Multi-Halaman & Gaya):**
  - `docs/styles/dokumen.css` — token Hara terang/gelap, responsif mobile/desktop, `prefers-reduced-motion`, frame viewfinder, overlay 4-sudut, loupe, grid arsip, pad tanda tangan.
  - `docs/dokumen/scanner.js` — kontroler kamera (`getUserMedia` + torch + flip + `pasangVideo` anti-flicker + loop deteksi tepi 150ms + Auto-Shutter) + helper decode gambar & deteksi QR opsional.
  - `docs/dokumen/layar.js` — 4 tab (`scan`, `dokumen`, `arsip`, `ttd`), editor 4 sudut dengan Loupe, filter live preview, multi-halaman, tanda tangan, watermark, redaksi burn-in, modal ekspor PDF/PNG/JPG, integrasi Notes/Dompet/Asisten/QR, kontrak `renderDokumen()` return string HTML.
  - `docs/dokumen/index.js` — `dokumenModule`, `daftarkanKonteksLayar('dokumen', ...)`, `onBeforeLeave(hentikanKameraDokumen)`.
- [x] **Fase 3 (OCR Pro & Searchable PDF):**
  - Lazy-load `docs/notes/ocr/mesin.js` & `praolah-pro.js`, progres per halaman, editor teks OCR yang dapat disalin/diedit, penggabungan bbox ke Searchable PDF (`3 Tr`), *auto-naming*, indeks pencarian arsip.
- [x] **Fase 4 (Ekosistem Hara, Android Native, i18n, Uji & CI APK):**
  - Integrasi `docs/app.js`, `docs/index.html`, `docs/core/router.js`, `docs/asisten/{tools,otak-instan,markdown}.js`, `docs/core/{bahasa-en,bahasa-ja}.js`.
  - Android: `DokumenScanTileService.java`, `ic_tile_dokumen.xml`, slot ke-5 `shortcuts.xml`, `strings.xml`, `AndroidManifest.xml`.
  - Suite uji `tools/uji/dokumen.mjs` + regresi suite terkait + version bump + push + verifikasi CI rilis langsung `apk-arena-7430b9fe`.

## 5. Catatan Jujur & Batasan Sandbox

- Pengujian kamera fisik (`getUserMedia`, autofocus, torch, Auto-Shutter live, izin `CAMERA` runtime Android, Quick Settings Tile, App Shortcut) dan kecepatan WASM Tesseract pada ponsel nyata perlu diverifikasi di perangkat Android fisik setelah APK terpasang.
- **Searchable PDF `3 Tr`** menggunakan font standar Type1 `/Helvetica` (WinAnsi) untuk kata-kata Latin/ASCII/angka sehingga ringan dan kompatibel universal di semua pembaca PDF (karakter Unicode di luar WinAnsi disimpan rapi di metadata/Notes agar tidak merusak stream PDF).
