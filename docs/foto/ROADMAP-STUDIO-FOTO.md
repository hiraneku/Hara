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

### Bagian 2 — Fitur Tambahan Bernilai Tinggi *(Selesai)*

| Kode | Fitur | Ringkasan |
|---|---|---|
| **F4.5** | **Efek Optik & Analog** | *Tilt-Shift / Bokeh Blur* (pita linear & fokus radial ala lensa f/1.4), *Light Leak* analog halus, dan *Film Date Stamp* (`'26 12 11`) 1-ketuk. |
| **F4.6** | **Pipet White Balance (*Eyedropper*)** | Ketuk area putih/abu-abu netral di foto dari tab *Warna* untuk mengoreksi *Suhu & Tint* otomatis. |
| **F4.7** | **Watermark Preset Sekali Simpan** | Simpan nama/logo watermark favorit (posisi pojok atau pola miring transparan) untuk tempel 1-ketuk di editor & otomatis di Batch Edit. |
| **F4.8** | **Ambil Foto dari Kamera & Info Foto / EXIF** | Tombol Kamera langsung di Beranda Studio Foto + panel Info Foto & EXIF (resolusi, rasio, kamera/ISO/tanggal JPEG) dengan konfirmasi bebas metadata GPS saat ekspor. |
| **F4.9** | **Impor / Ekspor Preset Kustom (`.json`)** | Cadangkan dan bagikan preset kustom buatan pengguna antar perangkat dalam berkas `.json`. |

---

## Fase 5 — Ekspansi Koleksi Kreatif, Efek, & Alat Pro

### Gelombang A — Filter Pro, Favorit, 3D LUT `.CUBE`, & 7 Bingkai Estetik *(Selesai)*

| Kode | Fitur | Lingkup & Kriteria Selesai |
|---|---|---|
| **F5.1** | **45+ Preset Editorial, Film, Kuliner, Jalanan, Lanskap, & Artistik** | Memperluas 18 → 45 preset terkalibrasi (Kodak Portra 400, Gold 200, Cinestill 800T, Fuji Velvia, Ilford HP5, Tri-X 400, Kuliner, Jalanan/Malam, Lanskap, Duotone, Cyanotype, & Infrared Pink berbasis *channel-mix* & *duotone* nyata). |
| **F5.2** | **Filter Favorit (Pin Bintang 1-Ketuk)** | Sematkan preset favorit dengan tombol bintang, filter grup *Favorit*, tersimpan permanen di perangkat. |
| **F5.3** | **Impor 3D LUT `.CUBE` Standar Industri (100% Offline)** | Parser `.CUBE` (Adobe/DaVinci/Lightroom) dengan interpolasi trilinear 3D cepat, penyimpanan lokal hingga 12 LUT, grup khusus *LUT*, dan slider intensitas 0–100%. |
| **F5.4** | **7 Bingkai Estetik Baru + Kustomisasi Pro** | Tambah **Kamera EXIF** (otomatis baca EXIF kamera/aperture/shutter/ISO ala Leica), **Roll Film 35mm** (sproket & nomor frame), **Instax Mini**, **Galeri Museum** (bevel ganda), **Majalah / Kartu Pos**, **Kartu Palet Warna** (ekstraksi 5 warna dominan + `#HEX` otomatis), dan **Scrapbook Washi Tape** — dilengkapi **Bayangan Jatuh**, **Garis Dalam**, dan **8 Latar Gradien Estetik**. |

### Gelombang B — Efek Visual Kreatif, Stiker Vektor, & Templat Tipografi *(Selesai)*

| Kode | Fitur | Ringkasan |
|---|---|---|
| **F5.5** | **Efek Optik & Artistik Lanjutan** | *CineBloom / Halation* (pendar cahaya lembut), *Debu & Goresan Film* prosedural, *Chromatic Aberration / RGB Split*, *Rainbow Flare* geser jari, *Color Pop* (1 warna hidup, sisanya B&W), *Mirror / Refleksi*, serta *Halftone / Pixel Art / Sketsa Pensil*. |
| **F5.6** | **Stiker Vektor SVG Offline & Integrasi Hamoji** | Paket stiker vektor tajam (cuaca, travel, kilau, panah, stempel, gelembung komik) + tempel Hamoji Hara sebagai lapisan langsung di kanvas. |
| **F5.7** | **Templat Teks 1-Ketuk, Teks Gradien, & Glassmorphism** | 10+ gaya tipografi siap pakai (Sampul Majalah, Kutipan, Tag Lokasi, Neon Glow, Teks Melengkung) serta latar kaca buram (*glass pill*). |

### Gelombang C — Alat Utilitas Cerdas & Alur Kerja Pro *(Selesai)*

| Kode | Fitur | Ringkasan |
|---|---|---|
| **F5.8** | **Perspektif Keystone & Mode Pindai Dokumen** | Koreksi perspektif 4-sudut + pindai kertas/papan tulis anti-bayangan langsung ke Catatan Hara + panduan komposisi *Golden Ratio / Fibonacci Spiral / Grid 4×4*. |
| **F5.9** | **Photobooth Strip (4-Pose) & Freestyle Scrapbook Collage** | Template *Life4Cuts / Photobooth 4-pose* vertikal lengkap warna & teks, serta mode kolase bebas. |
| **F5.10** | **Alat Cerdas Offline (Match Color, Pas Foto, Carousel, & Target KB)** | *Reinhard Color Transfer* (tiru mood warna foto referensi), *Chroma Key / Hapus Latar Seragam*, *Pembuat Pas Foto 3×4 / 4×6 + Lembar Cetak 4R*, *Carousel Splitter* 2–4 slide IG seamless, *A/B Snapshot*, dan ekspor kompresi otomatis target ukuran (KB). |

---

## Fase 6 — Kelas Studio Pro, Desain Modern, & Alur Kerja Lanjutan

### Gelombang 1 — Color Science & Darkroom Pro *(Selesai)*

| Kode | Fitur | Lingkup & Kriteria Selesai |
|---|---|---|
| **F6.1** | **Color Calibration (RGB Primaries + Shadow Tint)** | Pergeseran *Hue & Saturation* kanal primer Merah/Hijau/Biru + *Shadow Tint* (ala Lightroom Calibration) beserta preset cepat (*Teal & Orange, Moody Film, Kulit Hangat*). |
| **F6.2** | **Dehaze (Anti-Kabut Atmosfer)** | Algoritma *Dark Channel Prior* lokal (`-100..+100`) untuk menembus kabut/mendung/pantulan kaca atau menambah atmosfer sinematik secara non-destruktif. |
| **F6.3** | **B&W Channel Mixer Pro + Toning Film** | Mode Hitam-Putih dengan 8 slider luminansi warna independen + 5 preset Toning Film klasik (*Netral, Sepia, Selenium, Platinum, Split B&W*) dan slider intensitas. |
| **F6.4** | **Noise Reduction (Denoise) & Sharpen Pro** | Denoise *edge-preserving bilateral* (haluskan grain malam tanpa mengaburkan tepi) + kontrol *Radius* & *Masking/Ambang Tepi* pada Sharpen agar bebas halo. |
| **F6.5** | **Koreksi Lensa (Distorsi & Defringe)** | Koreksi distorsi *Barrel/Pincushion* (Brown-Conrady + *auto-scale* anti tepi hitam) dan peredam *chromatic aberration* / fringing ungu-hijau pada tepi kontras tinggi. |
| **F6.6** | **Analisis Pro (Zebra Clipping, RGB Parade/Waveform, & Color Inspector)** | Sorotan *Clipping Warning* (merah *overexposed* / biru *crushed black* khusus pratinjau), grafik analisis 3-mode (**Histogram / RGB Parade / Luma Waveform**), dan **Color Inspector** live (`#HEX`, `RGB`, `HSL` + salin 1-ketuk). |

### Gelombang 2 — Masking & Retouch Kelas Studio *(Selesai)*

| Kode | Fitur | Ringkasan |
|---|---|---|
| **F6.7** | **Luminance Range Mask & Color Range Mask** | Masker otomatis di tab Selektif berdasarkan rentang kecerahan (Highlights/Midtones/Shadows) atau sampling satu warna tertentu di foto. |
| **F6.8** | **Kuas Retouch Pro (Dodge/Burn, Soft Skin, Detail Brush, Red-Eye)** | Kuas Dodge & Burn pembentuk dimensi, penghalus kulit berbasis *bilateral/frequency separation*, kuas pertajam mata/detail, dan koreksi *Red-Eye* 1-ketuk. |
| **F6.9** | **Liquify / Warp Brush (Deformasi Mesh)** | Kuas Dorong (*Push*), Kembung (*Bloat*), Kecilkan (*Pinch*), dan Pulihkan (*Reconstruct*) langsung di kanvas. |

### Gelombang 3 — Komposit, Desain Grafis, & Konten Modern *(Selesai)*

| Kode | Fitur | Ringkasan |
|---|---|---|
| **F6.10** | **Double Exposure & Layer Masking** | Masker kuas & gradien langsung pada tiap Lapisan Overlay/Stiker untuk *Double Exposure* dan penghapusan sebagian lapisan. |
| **F6.11** | **Screenshot Beautifier & Smart Mockup** | Bingkai Browser/macOS, ponsel minimalis, dan kartu perspektif 3D di atas latar *Mesh Gradient + Noise*. |
| **F6.12** | **Canvas Extend / Outpaint Fill** | Perluas kanvas ke rasio Story `9:16` / `16:9` dengan isian cermin halus, warna tepi, atau latar blur menyatu. |
| **F6.13** | **Bentuk Vektor Kustom & Generator QR Code Offline** | Bentuk vektor terukur (badge, bintang, pil, garis, panah kaligrafi) + pembuat QR Code SVG 100% offline. |
| **F6.14** | **Impor Font Lokal (`.ttf`/`.otf`/`.woff2`) & Alignment Pro** | Muat font perangkat via `FontFace` API, duplikasi layer cepat, perataan 6-arah, dan *snap guide* antar-lapisan. |

### Gelombang 4 — Anotasi, Produksi, & Alur Kerja Pro *(Selesai)*

| Kode | Fitur | Ringkasan |
|---|---|---|
| **F6.15** | **Alat Anotasi Modern (Loupe, Spotlight, & Nomor Langkah)** | Kaca pembesar 2×–4×, Spotlight gelap sekeliling, dan stempel nomor langkah otomatis (`① ② ③ …`). |
| **F6.16** | **Smart Auto-Straighten (Deteksi Horizon)** | Deteksi otomatis sudut kemiringan cakrawala/garis dominan untuk meluruskan foto 1-ketuk. |
| **F6.17** | **Ekspor Pro (`.CUBE` 3D LUT, PDF Multi-Halaman, & Before/After)** | Ekspor *color grading* ke file `.CUBE`, gabung hasil pindai ke PDF multi-halaman offline, dan ekspor gambar perbandingan Before/After siap bagikan. |
| **F6.18** | **Long Screenshot Stitcher** | Gabung 2–8 tangkapan layar secara vertikal/horizontal dengan pengatur potong tumpang-tindih (*overlap crop*). |
| **F6.19** | **History Timeline Visual & Multi-Snapshot (A / B / C / D)** | Riwayat langkah bernama yang bisa dilompati langsung + hingga 4 Snapshot bernama. |

### Modul Opsional Terpisah — AI Segmentasi Lokal *(Selesai — Lihat `docs/foto/ROADMAP-AI-LOKAL.md` untuk Batch 1–4)*

| Kode | Fitur | Ringkasan |
|---|---|---|
| **F6.20** | **Auto Remove Background Subjek Kompleks / Auto Subject Mask** | Penghapus latar otomatis berbasis model lokal ONNX on-demand (`RMBG-1.4`) + mesin cadangan instan 0 MB, lengkap dengan **Hapus/Ganti Latar**, **Portrait Bokeh AI**, **Auto Subject/Background Mask** (Selektif), **Teks di Belakang Subjek (*Depth Text*)**, & **Pusat Model AI**. |

---

## Fase 7 — Studio Foto Ultimate (Kelas Flagship Lightroom / Photoshop / Dehancer / Luminar)

Seluruh fitur Fase 7 berjalan **100% lokal di perangkat** (DSP/GPU 0 MB atau ONNX on-demand tanpa server berbayar).

### Bagian 1 — Mesin Darkroom & Film Kelas Flagship *(Selesai)*

| Kode | Fitur | Ringkasan |
|---|---|---|
| **F7.1** | **Point Color Pro (Lightroom-style)** | Pilih hingga 6 warna target bebas lewat pipet kanvas / pemilih `#HEX`, atur rentang presisi CIE Lab ($\Delta E$), lalu geser Hue, Saturasi, & Luminansi khusus warna itu tanpa menyentuh warna kulit. |
| **F7.2** | **Real Film Emulation: True Halation & Organic 3-Layer Film Grain** | Pendar optik merah-oranye nyata di sekitar sumber cahaya terang (khas *Cinestill 800T / Vision3*) + butiran film organik berbasis kepadatan tonal (multi-skala & *chromatic dye clouds*). |
| **F7.3** | **Frequency Separation Retouch (Photoshop Beauty)** | Pisahkan *Low Frequency* (warna/bayangan kulit) dan *High Frequency* (pori & detail mikro) untuk meratakan warna kulit tanpa merusak tekstur pori asli. |
| **F7.4** | **Multi-Frame Computational Photography (HDR, Focus Stack, Crowd Remover)** | Gabungkan 2–8 foto secara lokal: **HDR Exposure Fusion (Mertens)**, **Focus Stacking** makro tajam penuh, & **Crowd / Tourist Remover (Median Stack)** penghapus orang lewat otomatis. |
| **F7.5** | **Dukungan Format Kamera Pro (RAW / DNG & HEIC)** | Parser biner TIFF/DNG/RAW (ekstraksi embedded JPEG penuh & Bayer RGGB demosaicing) + dukungan baca berkas HEIC/HEIF langsung di Studio Foto. |

### Bagian 2 — Komposit & Desain Kelas Photoshop / Canva Pro *(Selesai)*

| Kode | Fitur | Ringkasan |
|---|---|---|
| **F7.6** | **Smart Selection (Lasso Bebas, Magic Wand Lab, & Cutout ke Layer Baru)** | Seleksi area bebas atau toleransi warna Lab, atur Feather/Expand, lalu potong/salin menjadi Layer independen. |
| **F7.7** | **Layer Styles & Auto Sticker Cutout** | *Drop Shadow*, *Outline/Stroke* (garis tepi putih stiker WA/Telegram), & *Outer Glow* pada potongan Subjek AI atau layer PNG. |
| **F7.8** | **AI Realistic Contact & Cast Shadow saat Ganti Latar** | Bayangan pijakan & bayangan jatuh otomatis sesuai arah cahaya agar subjek AI menyatu nyata di latar baru. |
| **F7.9** | **Perspective 4-Sudut & Mesh Warp untuk Layer** | Tempelkan logo/foto ke bidang miring 4-sudut (reklame, layar laptop) atau permukaan melengkung dengan blending tekstur. |
| **F7.10** | **Adjustment Layers** | Lapisan penyesuaian warna/LUT/B&W independen di tumpukan layer dengan kontrol urutan & opasitas. |

### Bagian 3 — AI Lokal Generasi Berikutnya *(Selesai)*

| Kode | Fitur | Ringkasan |
|---|---|---|
| **F7.11** | **AI 3D Relight (Lampu Virtual 3D dari Depth Map)** | Turunkan *Surface Normal Map* dari Peta Depth 3D lalu geser lampu virtual (*Key/Rim/Golden Side Light*) secara interaktif. |
| **F7.12** | **AI Motion Deblur / Anti-Goyang (`NAFNet` / Wiener Deconvolution)** | Pulihkan ketajaman foto goyang tangan (*motion blur*) & sedikit meleset fokus. |
| **F7.13** | **AI Reflection & Glare Remover** | Redam pantulan kaca jendela, silau kacamata, & pola *moiré* layar. |
| **F7.14** | **AI Semantic Photo Search Galeri** | Cari proyek/foto di galeri Studio Foto memakai kalimat alami (*"pantai senja"*, *"struk belanja"*). |

### Bagian 4 — Performa & Produksi Profesional *(Selesai)*

| Kode | Fitur | Ringkasan |
|---|---|---|
| **F7.15** | **Pipeline GPU WebGL2 16-bit Float** | Jalur warna, kurva, HSL, LUT, & blur di shader GPU 16-bit float untuk pratinjau 60 FPS bebas *banding* di foto 24–50 MP. |
| **F7.16** | **Soft Proofing CMYK & Out-of-Gamut Warning** | Simulasi warna cetak CMYK dan penanda warna di luar gamut printer untuk desain cetak. |
| **F7.17** | **Selective EXIF / IPTC Privacy Editor** | Hapus GPS saja sambil mempertahankan data kamera/lensa, atau sematkan hak cipta fotografer saat ekspor. |

---

## Fase 8 — Motion & 3D Depth Lab *(Selesai)*

Menghidupkan foto diam menjadi animasi **100% offline** (tanpa server berbayar) dengan memanfaatkan Peta Depth 3D (`ai-kreatif.js`) dan Segmentasi Subjek (`ai-subjek.js`).

| Kode | Fitur | Lingkup & Kriteria Selesai |
|---|---|---|
| **F8.1** | **3D Depth Parallax Photo** | Gerakan kamera virtual 3D (`Orbit`, `Ayun`, `Napas`, `Dolly Zoom`, `Focus Rack`) dengan *2-step iterative inverse depth warp*, kabut kedalaman, deteksi depth ulang AI/lokal, dan loop eksak `t = 0 === t = 1`. |
| **F8.2** | **Cinemagraph & Atmosfer Hidup** | Partikel *seeded seamless loop* (**Hujan**, **Salju**, **Kunang-Kunang**, **Bokeh Cahaya**, **Kabut & Asap**) lengkap dengan opsi **Di Belakang Subjek AI** (`aiSubjekMask`). |
| **F8.3** | **Ken Burns Slideshow & Ekspor GIF/WebM** | Gabung 2–8 foto dari proyek/perangkat dengan transisi `Crossfade`, `Geser`, `Zoom Halus` + *caption pil* opsional, lalu ekspor ke **GIF89a Foto** (*Median-Cut 256 warna + Bayer 4×4 + LZW*) atau **WebM** (`MediaRecorder` bila didukung). |

---

## Fase 9 — Optik Bioskop & Artistik *(Selesai)*

Tujuh efek visual non-destruktif 100% offline (`docs/foto/optik-bioskop.js`) yang terintegrasi penuh ke pipeline `resep.efek`, Undo/Redo, Before/After, preset, dan ekspor resolusi penuh.

| Kode | Fitur | Lingkup & Kriteria Selesai |
|---|---|---|
| **F9.1** | **Water Reflection Ripple** | Pantulan air realistis di bawah garis horizon (`25%..85%`) dengan distorsi gelombang multi-harmonik, gelap kedalaman, dan kilau riak. |
| **F9.2** | **Tiny Planet (Polar Stereografis)** | Proyeksi polar 360° dengan kontrol sudut putar (`-180°..+180°`) dan penyatuan sambungan tepi mulus. |
| **F9.3** | **VHS Camcorder & Glitch Slice** | Scanlines, chroma bleed `Y/C`, tracking jitter pita bawah, dan irisan blok horizontal RGB deterministik. |
| **F9.4** | **Manga Screentone & Speed Lines** | Pola titik Ben-Day berotasi 45° + deteksi tepi tinta sumi (`Screentone`, `Speed Lines`, `Panel Komik`). |
| **F9.5** | **Anamorphic Streak Flare** | Suar lensa horizontal bioskop otomatis dari sumber cahaya terang (`Biru Sci-Fi`, `Emas Sinema`, `Ungu Neon`, `Putih Bersih`). |
| **F9.6** | **Orton Glow** | Pendar mimpi khas lanskap/potret melalui perpaduan *lift + box blur + screen blend*. |
| **F9.7** | **Thermal FLIR & Cyan Blueprint** | Peta panas *ironbow* inframerah dan mode cetak biru arsitektur ber-grid + garis tepi putih-sian. |

---

## Fase 10 — Cinema Scopes, Automation & Print Pro *(Selesai)*

Alat analisis sinema, aksesibilitas, otomasi makro, cetak proof sheet, panorama, & asisten caption/alt-text (`docs/foto/studio-pro-f10.js` & `docs/foto/panel-pro-f10.js`).

| Kode | Fitur | Lingkup & Kriteria Selesai |
|---|---|---|
| **F10.1** | **Vectorscope (+ Skin-Tone Line) & False Color Meter** | Terintegrasi di panel grafik Studio Foto 5-mode (`Histogram / RGB Parade / Waveform / Vectorscope / False Color`) dengan garis acuan warna kulit `123°` BT.709 dan peta IRE kamera bioskop. |
| **F10.2** | **Colorblindness Preview & WCAG 2.1 Contrast Checker** | Simulasi langsung `Normal / Protanopia / Deuteranopia / Tritanopia` + kalkulator rasio kontras tipografi `AA Large / AA / AAA`. |
| **F10.3** | **Macro / Action Recorder & Replay** | Rekam rangkaian parameter edit menjadi makro permanen (`localStorage`, maks 20 makro) dan putar ulang 1-ketuk pada foto mana pun. |
| **F10.4** | **Contact Sheet / Proof Sheet Generator** | Susun banyak foto proyek/perangkat jadi lembar *proof sheet* bertema gelap/terang lengkap nomor frame (`#01`), nama berkas, & dimensi (ekspor PNG). |
| **F10.5** | **Panorama Stitcher Sederhana** | Sambung 2–5 foto berdampingan dengan penyamaan kecerahan otomatis di pita tumpang-tindih & *cosine feather seam blending*. |
| **F10.6** | **AI Caption, Alt-Text & Palet Cerita** | Ekstraksi 5 warna palet cerita + draf caption & alt-text offline (`analisisSemantikDariRgba`) + penyempurnaan opsional lewat `docs/asisten/router-otak.js`. |



