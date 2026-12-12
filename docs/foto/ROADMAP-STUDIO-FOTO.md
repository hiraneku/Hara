# Roadmap Studio Foto Hara

Dokumen rencana pengembangan modul **Studio Foto** (`docs/foto/`) — pengedit gambar modern, non-destruktif, dan 100% offline untuk Hara (PWA & Android WebView).

---

## Prinsip Arsitektur

1. **Non-Destruktif Sepenuhnya**: Foto asli tidak pernah ditimpa selama pengeditan. Semua penyesuaian disimpan sebagai objek `resep` ringan sehingga Undo/Redo cepat, perbandingan Before/After akurat, preset dapat disalin/disimpan, dan proyek lama dapat dilanjutkan kapan saja.
2. **Dual-Resolution Rendering (WebGL + Fallback 2D)**:
   - Saat mengedit di layar, mesin merender proxy beresolusi layar (maks 1440 px) dengan fragment shader **WebGL** real-time (jatuh balik otomatis ke **Canvas 2D** jika WebGL tidak tersedia).
   - Saat ekspor/simpan, resep yang sama dirender sekali pada **resolusi asli** (atau batas sisi pilihan pengguna) ke JPEG, PNG, atau WebP.
3. **Database Proyek Terpisah**: Blob foto proyek disimpan di IndexedDB `hara-foto` (terpisah dari `hara-files` milik Catatan dan `hara-musik`) agar sapuan blob yatim Catatan tidak pernah menghapus proyek Studio Foto.
4. **Modular & Lazy-Ready**: Berdiri mandiri sebagai `fotoModule` (rute `foto`), dapat dibuka dari Beranda / menu *Lainnya* / Command Palette, serta terintegrasi dua arah dengan gambar di dalam Catatan.
5. **Mobile-First + Ramah Desktop**: Gestur sentuh alami (pinch-zoom, pan, double-tap fit, tahan layar untuk Before/After, seret pegangan crop & split compare) sekaligus mendukung pintasan keyboard & paste clipboard di desktop.

---

## Fase 1 — Fondasi & Editor Foto Inti *(Selesai)*

| Kode | Fitur | Lingkup & Kriteria Selesai |
|---|---|---|
| **F1.1** | **Mesin Non-Destruktif & Riwayat** | Model `resep` ternormalisasi, Undo/Redo hingga 60 langkah, deteksi perubahan, Reset Edit, Salin & Tempel Resep antar foto. |
| **F1.2** | **Mesin Render Dual-Res (WebGL + 2D)** | Pipeline GPU WebGL real-time untuk cahaya/warna/detail + fallback Canvas 2D identik; transformasi rotasi, balik, luruskan (auto-zoom anti sudut kosong), perspektif H/V, dan crop. |
| **F1.3** | **Kanvas Interaktif & Analisis** | Pinch-to-zoom, pan, double-tap reset/2×, tombol zoom, perbandingan **Before/After** (tahan layar & garis belah **Split Compare**), dan **Histogram RGB + Luma** real-time. |
| **F1.4** | **Transformasi & Potong (Crop)** | Overlay crop interaktif dengan grid *Rule of Thirds*, 8 pegangan + geser area, preset rasio (*Bebas, Asli, 1:1, 4:5, 3:4, 16:9, 9:16, 3:2, 2:3*), putar ±90°, balik H/V, luruskan (-45°..+45°), koreksi perspektif H/V. |
| **F1.5** | **Penyesuaian Cahaya, Warna & Detail** | **Cahaya**: Exposure, Brightness, Contrast, Highlights, Shadows, Whites, Blacks + *Auto Cahaya* berbasis histogram. **Warna**: Suhu (Temperature), Tint, Vibrance, Saturasi. **Detail**: Clarity, Tajamkan (Sharpen), Vignette, Grain, Fade. |
| **F1.6** | **18 Preset Editorial & Preset Kustom** | 18 preset terkalibrasi (Sinematik, Film, Potret, Monokrom, Estetik, Dokumen) dengan preview thumbnail nyata, slider intensitas 0–100%, serta simpan/hapus preset kustom pengguna. |
| **F1.7** | **Ekspor Resolusi Penuh, Proyek & Integrasi Catatan** | Ekspor JPEG/PNG/WebP dengan pengaturan kualitas & resolusi, simpan/muat proyek lokal (`hara-foto`), tombol **Edit** langsung dari gambar di Catatan (2-arah), i18n penuh (ID/EN/JA), dan uji regresi otomatis. |

---

## Fase 2 — Warna Pro & Alat Kreatif *(Selesai)*

| Kode | Fitur | Ringkasan |
|---|---|---|
| **F2.1** | **Tone Curve (RGB + R/G/B)** | Kurva nada interaktif dengan titik spline yang dapat ditambah, digeser, dan dihapus untuk kontrol tonal presisi. |
| **F2.2** | **HSL / Color Mixer (8 Saluran)** | Atur *Hue, Saturation, Luminance* secara independen untuk Merah, Oranye, Kuning, Hijau, Aqua, Biru, Ungu, dan Magenta. |
| **F2.3** | **Split Toning / Color Grading** | Pewarnaan terpisah untuk Shadows, Midtones, dan Highlights dengan slider keseimbangan (*Balance*). |
| **F2.4** | **Teks & Tipografi di Kanvas** | Multi-lapisan teks dengan pilihan font, berat, warna, latar/pill, bayangan, garis luar (*outline*), spasi huruf, perataan, dan *snap guide* tengah. |
| **F2.5** | **Coretan, Bentuk & Privasi (Blur/Mosaic)** | Kuas halus, panah, persegi, lingkaran, serta alat **Sensor Blur / Pixelate** (kuas & kotak) untuk menyamarkan data sensitif. |
| **F2.6** | **Bingkai Estetik & Kolase** | Bingkai warna/polaroid/rasio media sosial tanpa memotong gambar serta penggabungan kolase 2–6 foto. |

---

## Fase 3 — Multi-Layer, Masking & Alur Kerja Pro *(Selesai)*

| Kode | Fitur | Ringkasan |
|---|---|---|
| **F3.1** | **Sistem Multi-Layer & Blend Modes** | Susun ulang urutan layer, ubah opacity, sembunyikan/kunci, tambahkan gambar overlay/watermark PNG, dan dukung Blend Modes (*Normal, Multiply, Screen, Overlay, Soft Light, Darken, Lighten, Color*). |
| **F3.2** | **Selective Edit & Masking** | Penyesuaian lokal berbasis gradien linear, gradien radial, dan kuas masker (mis. gelapkan langit atau terangkan subjek saja). |
| **F3.3** | **Retouch Lokal (Healing / Clone Stamp)** | Perbaikan noda/objek kecil 100% offline dengan sampling area sekitar dan pencampuran tepi halus. |
| **F3.4** | **Batch Edit & Galeri Proyek Lanjutan** | Terapkan resep editan ke banyak foto sekaligus dan kelola koleksi proyek beserta duplikasi serta pencarian. |

---

## Fase 4 — Polesan Pro & Fitur Optik/Alur Kerja

### Bagian 1 — Polesan UX & Performa Pro *(Selesai)*

| Kode | Fitur | Lingkup & Kriteria Selesai |
|---|---|---|
| **F4.1** | **Performa 60 FPS *Interactive Draft Resolution*** | Render resolusi draft (~640 px) selama jari/kursor aktif menyeret slider atau kuas pada alat berat (*Selektif/Masker* & *Retouch*), lalu otomatis render ulang tajam penuh (`1440 px`) begitu jari dilepas. |
| **F4.2** | **Kontrol Langsung di Kanvas (*Selection Box* & Pratinjau Kuas)** | Bingkai seleksi interaktif pada **Teks** & **Lapisan Overlay** lengkap dengan pegangan **Putar**, **Skala/Ukuran**, & **Hapus Cepat** langsung di kanvas, serta **lingkaran pratinjau ukuran kuas** real-time untuk *Retouch*, *Kuas Masker*, & *Coret*. |
| **F4.3** | **Navigasi 13 Tab Bawah yang Lebih Jelas** | Titik indikator aktif (`.ft-tab-dot`) pada setiap tab yang memiliki perubahan, gradasi tepi gulir dinamis kiri/kanan (`.ada-kiri`/`.ada-kanan`), dan auto-center tab terpilih. |
| **F4.4** | **Reset Per Tab** | Tombol reset cepat khusus tab yang sedang aktif (mis. *Reset Cahaya*, *Reset HSL*, *Reset Selektif*) tanpa menghapus editan tab lain dan 100% mendukung Undo/Redo. |

### Bagian 2 — Fitur Tambahan Bernilai Tinggi *(Direncanakan)*

| Kode | Fitur | Ringkasan |
|---|---|---|
| **F4.5** | **Efek Optik & Analog** | *Tilt-Shift / Bokeh Blur* (pita linear & fokus radial ala lensa f/1.4), *Light Leak* analog halus, dan *Film Date Stamp* (`'26 12 11`) 1-ketuk. |
| **F4.6** | **Pipet White Balance (*Eyedropper*)** | Ketuk area putih/abu-abu netral di foto dari tab *Warna* untuk mengoreksi *Suhu & Tint* otomatis. |
| **F4.7** | **Watermark Preset Sekali Simpan** | Simpan nama/logo watermark favorit (posisi pojok atau pola miring transparan) untuk tempel 1-ketuk di editor & otomatis di Batch Edit. |
| **F4.8** | **Ambil Foto dari Kamera & Info Foto / EXIF** | Tombol Kamera langsung di Beranda Studio Foto + panel Info Foto & EXIF (resolusi, rasio, kamera/ISO/tanggal JPEG) dengan konfirmasi bebas metadata GPS saat ekspor. |
| **F4.9** | **Impor / Ekspor Preset Kustom (`.json`)** | Cadangkan dan bagikan preset kustom buatan pengguna antar perangkat dalam berkas `.json`. |
