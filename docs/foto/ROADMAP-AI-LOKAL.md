# Roadmap Pusat AI Lokal On-Demand Hara

Dokumen rencana menyeluruh untuk penambahan mesin AI lokal (*on-demand*, 100% privasi di perangkat, tanpa memperbesar ukuran APK awal) di ekosistem **Hara** (PWA & Android WebView).

---

## Prinsip Arsitektur On-Demand

1. **APK & OTA Tetap Ultra-Ringan:** Tidak ada bobot model `.onnx` yang dibundel di dalam repo atau APK. Tambahan kode hanya pengelola model + UI + mesin cadangan lokal ringan.
2. **Unduh Otomatis Saat Pertama Dipakai (Tanpa Konfirmasi):** Ketika pengguna mengetuk fitur AI untuk pertama kalinya, model yang diperlukan langsung otomatis diunduh dengan indikator progres real-time — tanpa pop-up konfirmasi.
3. **Simpan Permanen di IndexedDB (`hara-ai-models`) & 100% Offline:** Terpisah dari `hara-files`, `hara-foto`, dan `hara-musik` sehingga aman dari sapuan cache dan **tetap utuh saat pembaruan OTA**. Pemakaian ke-2 dan seterusnya langsung berjalan offline di perangkat.
4. **Manajemen RAM Aman untuk Android:** Hanya 1 sesi inferensi ONNX yang aktif pada satu waktu; sesi sebelumnya otomatis dilepas (`dispose`) saat berganti model agar bebas *out-of-memory*.
5. **Mesin Instan Cadangan (0 MB):** Jika perangkat benar-benar tanpa internet saat pemakaian pertama sebelum model terunduh, setiap alat tetap menyediakan algoritma pemrosesan citra lokal cerdas agar fitur tetap dapat bekerja.
6. **Kendali Ruang Penyimpanan:** Dialog **Pusat Model AI** menampilkan ukuran tiap model tersimpan, tombol **Unduh** (pra-unduh saat Wi-Fi), **Impor `.onnx` Lokal**, serta **Hapus** per model atau bersihkan semua cache AI.

---

## Bagian A — Mesin AI Studio Foto (`docs/foto/`)

Dibagi menjadi **4 Batch** terstruktur agar setiap fitur matang, terintegrasi penuh ke pipeline non-destruktif `resep`, dan memiliki uji regresi otomatis.

### Batch 1 — Pondasi Pusat Model AI & Segmentasi Subjek (`F6.20`) *(Selesai)*
- **Pondasi (`docs/foto/ai-manajer.js`):**
  - Runtime bersama `ONNX Runtime Web` (`ort.wasm.min.mjs`) + katalog 10 mesin AI Bagian A.
  - Database IndexedDB `hara-ai-models`, unduhan streaming berprogres otomatis (tanpa konfirmasi), auto-dispose RAM, impor berkas `.onnx` lokal, & dialog **Pusat Model AI**.
- **AI-1: Segmentasi Subjek Umum (`RMBG-1.4` / `MODNet` ONNX Quantized, ~20–44 MB) (`docs/foto/ai-subjek.js`):**
  - **Hapus & Ganti Latar 1-Ketuk** (transparan PNG, warna solid/pas foto, gradien estetik, latar kustom) + *Feather* & *Perluas/Ciutkan Tepi*.
  - **Portrait Bokeh Otomatis AI** (buram latar halus mengikuti siluet subjek).
  - **Auto Subject Mask & Auto Background Mask** langsung di tab **Selektif** (termasuk 1-ketuk **Color Pop Subjek**).
  - **Teks di Belakang Subjek (*Depth Text*)** di tab **Teks** (teks muncul di belakang kepala/bahu subjek ala sampul majalah).

### Batch 2 — Potret Multi-Bagian, Wajah, & Smart Crop (`AI-2`, `AI-3`) *(Selesai)*
- **AI-2: Deteksi Wajah & Segmentasi Potret Multi-Bagian (`MediaPipe Face/Selfie`, ~4–15 MB):**
  - **Auto Sensor / Blur Wajah 1-Ketuk** (multi-wajah: Mozaik, Blur, atau Stiker/Emoji).
  - **Segmentasi Rambut, Kulit Wajah, Kulit Tubuh, & Pakaian** → **Auto Soft Skin** (hanya kulit, mata/bibir tetap tajam), **Auto Terangkan Wajah**, **Ganti Warna Rambut/Pakaian**, **Auto Red-Eye**, & **Auto Pusatkan Pas Foto**.
- **AI-3: Deteksi Objek & Smart Crop (`YOLOv8n` / `Object Detector`, ~4–7 MB):**
  - **Auto Smart Crop** ke rasio `1:1`, `4:5`, `9:16`, `16:9` tanpa memotong subjek utama.
  - **Auto Tag** proyek di Galeri Studio Foto.

### Batch 3 — Penghapus Objek, Malam Gelap, Upscaler, & Restorasi Wajah (`AI-4`–`AI-7`) *(Selesai)*
- **AI-4: Magic Eraser / Hapus Objek (`LaMa Inpainting` ONNX, ~25–50 MB):**
  - Coret objek besar (orang lewat, tiang, kabel, sampah, watermark) → AI mengisi ulang tekstur latar belakang secara alami.
- **AI-5: AI Low-Light / Night Enhancer (`Zero-DCE` ONNX, ~1–5 MB):**
  - Menerangkan foto malam super gelap secara cerdas tanpa noise pecah atau warna pucat.
- **AI-6: AI Super-Resolution / Upscaler 2×–4× (`Real-ESRGAN` mini ONNX, ~5–18 MB):**
  - Memperbesar & menajamkan foto buram, foto lawas, gambar kecil, atau screenshot pecah.
- **AI-7: AI Restorasi Wajah (`GFPGAN` / `CodeFormer` mini, ~30–45 MB):**
  - Memulihkan ketajaman mata, kulit, dan detail wajah pada foto buram/jadul/grup.

### Batch 4 — Kedalaman 3D, Langit, Pewarnaan B&W, & Gaya Ilustrasi (`AI-8`–`AI-11`) *(Selesai)*
- **AI-8: Peta Kedalaman 3D (`Depth Anything V2 Small` ONNX + fallback perspektif/kontras — `docs/foto/ai-kreatif.js`):**
  - **Lens Blur 3D Realistis** dengan slider **Titik Fokus** (`aiDepthFokus`) & **Atmosfer Kabut 3D** (`aiDepthKabut`).
- **AI-9: Select Sky & Sky Replacement (`Sky Segmentation` ONNX + fallback Top-Flood Edge Barrier — `docs/foto/ai-kreatif.js`):**
  - **Auto Sky Mask (`+ Langit AI`)** 1-ketuk di tab *Selektif* + **Ganti Langit** (`Biru Cerah`, `Senja Emas`, `Awan Dramatis`, `Bintang Malam`) + harmonisasi warna daratan.
- **AI-10: AI Pewarna Foto Hitam-Putih (`DDColor` ONNX + Semantic Zone Colorization — `docs/foto/ai-kreatif.js`):**
  - Slider **Warnai Foto B&W AI** non-destruktif di `Efek → Artistik` untuk menghidupkan warna foto lama 1-ketuk.
- **AI-11: AI Gaya Artistik Nyata (`AnimeGANv2` ONNX + Cel-Shading / Pastel Ghibli / Color-Dodge Sketsa / Kuwahara Minyak — `docs/foto/ai-kreatif.js`):**
  - Mengubah foto menjadi ilustrasi **Anime**, **Ghibli**, **Sketsa Tinta**, & **Cat Minyak** secara nyata di `Efek → Artistik`.

---

## Bagian B — Mesin AI Lintas Modul Hara *(Selesai)*

### Catatan (`docs/notes/`)
- **B1 — Transkripsi Suara ke Teks Offline (`Whisper Tiny` ONNX + Dikte Langsung + VAD RMS/ZCR — `docs/notes/ai-suara.js`, `docs/notes/editor/blok-modern.js`):**
  - Transkripsi rekaman memo suara di Catatan (ID/EN/JA) menjadi segmen teks bertanda waktu 100% offline (`Transkrip AI` + opsi dikte otomatis saat merekam).
- **B2 — Pencarian Makna / Semantic Search (`MiniLM` Multibahasa ONNX + Mesin Konsep & Vektor Semantik ID/EN/JA — `docs/notes/ai-semantik.js`, `docs/notes/cari-inti.js`, `docs/notes/panels.js`):**
  - Pencarian catatan tahap 3 berdasarkan makna kalimat & panel **Catatan Terkait (AI)** otomatis dengan menghormati privasi catatan terkunci (D19).
- **B3 — Upgrade OCR Dokumen Pro (`TrOCR / PP-OCR` ONNX + Auto-Deskew + Anti-Bayangan Integral Image — `docs/notes/ocr/praolah-pro.js`, `docs/notes/ocr/mesin.js`, `docs/notes/ocr/gambar.js`):**
  - Meluruskan foto dokumen/struk miring otomatis (`deteksiKemiringanTeks`), menghilangkan bayangan pencahayaan tidak merata, & merapikan pasca-OCR untuk teks campuran ID/EN/JA.

### Musik (`docs/musik/`)
- **B4 — Deteksi BPM & Nada Dasar + Pemisah Vokal/Instrumen (`Demucs Mini` ONNX + Band-Selective Mid-Side DSP — `docs/musik/ai-musik.js`, `docs/musik/ai-layar.js`):**
  - Layar **AI Studio Musik** (`Efek & Visual → AI Studio Musik`): deteksi **BPM** (Onset Flux + Autokorelasi), **Nada Dasar & Kode Camelot** (4-Oktaf Goertzel Chromagram + Krumhansl-Schmuckler), serta **Pemisah Vokal / Karaoke** dengan pratinjau langsung & ekspor WAV 16-bit.
