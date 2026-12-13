# Roadmap Studio Piksel Hara (Fase 1 – Fase 5)

Studio Pixel Art offline-first bergaya modern khas Hara (*Zen Canvas First*) yang nyaman digunakan baik di layar sentuh HP (Direct Touch + *Precision Cursor / Loupe Mode*) maupun Desktop (pintasan keyboard penuh ala Aseprite).

---

## Fase 1 — Mesin Kanvas Pro, Alat Inti & Palet Cerdas *(Sedang Dikerjakan → Selesai)*

| Kode | Fitur | Ringkasan | Status |
|---|---|---|---|
| **P1.1** | **Mesin Buffer `Uint32Array` & Model Proyek Cel-Ready** (`mesin.js`) | Penyimpanan piksel 32-bit ABGR langsung siap blit ke `ImageData`, model multi-layer × multi-frame sejak awal, & Undo/Redo berbasis diff piksel (hemat RAM). | ✅ Selesai |
| **P1.2** | **Manajemen Proyek & Penyimpanan IndexedDB** (`simpan.js`) | Galeri proyek dengan pratinjau tajam, *autosave*, preset ukuran (16×16 s.d. 256×256 + kustom hingga 512×512), duplikat & hapus proyek. | ✅ Selesai |
| **P1.3** | **Viewport Pro 60 FPS + Precision Cursor HP** (`kanvas-view.js`) | Pinch-zoom/pan 2 jari, zoom scroll ke kursor, pixel grid adaptif + sub-grid 8×8, *Mini Live Preview* 1×/2×/4× mengambang, & **Mode Kursor Presisi + Loupe 5×5** untuk HP. | ✅ Selesai |
| **P1.4** | **Alat Gambar Inti Lengkap** (`mesin.js`, `kanvas-view.js`) | Pensil (**Pixel-Perfect** hapus *L-corner*), Penghapus, Garis Bresenham, Persegi, Elips, Poligon (isi/garis), Ember Cat (*Contiguous* & *Global*), Pipet Warna (`Alt`), Pengganti Warna, & Geser (`Space`). | ✅ Selesai |
| **P1.5** | **Mesin Warna & Palet Pro** (`warna.js`, `layar.js`) | Pemilih warna HSV + Alpha + HEX, Primer/Sekunder (`X`), **Auto Hue-Shift Ramp** 7 langkah, 6 palet kurasi (Endesga 32, PICO-8, Sweetie 16, GameBoy, Resurrect 64, Pastel Hara), warna kustom, & impor/ekspor `.hex`/`.gpl`. | ✅ Selesai |
| **P1.6** | **Ekspor PNG Tajam & Integrasi Hara** (`layar.js`, `index.js`) | Ekspor PNG *nearest-neighbor* skala `1×–16×` (transparan/solid), 1-ketuk simpan ke Catatan Hara, pintasan keyboard penuh, tombol Back Android, & i18n ID/EN/JA. | ✅ Selesai |

---

## Fase 2 — Multi-Layer Pro, Seleksi & Transformasi *(Selesai)*

- [x] `P2.1` **Multi-Layer Pro**: tambah, hapus, duplikat, gabung ke bawah (*merge down*), susun ulang atas-bawah, sembunyikan, kunci, **Alpha Lock**, **Clipping Mask**, **Opacity 0–100%**, **7 Blend Modes** (`Normal`, `Multiply`, `Screen`, `Overlay`, `Darken`, `Lighten`, `Add`), mini thumbnail live, & Undo/Redo struktural (`docs/pixel/mesin.js`, `docs/pixel/panel-layer.js`).
- [x] `P2.2` **Seleksi Lengkap & Floating Selection**: Kotak (`M`), Elips (`C`), Lasso bebas (`Q`), **Magic Wand** (`W`, menyambung & global + toleransi), mode Baru/+Tambah/−Kurang, Inversi, Potong/Salin/Tempel, animasi *Marching Ants*, & seret/nudge Floating Selection langsung di kanvas (`docs/pixel/seleksi-transform.js`, `docs/pixel/kanvas-view.js`).
- [x] `P2.3` **Transformasi Piksel Tajam & Ukuran Kanvas**: geser presisi 1px (*nudge*), balik H/V, putar 90° CW/CCW, **RotSprite** (Scale3x + rotasi sudut bebas `-180°..+180°` tanpa blur), skala *nearest-neighbor*, pangkas ke seleksi, ubah ukuran kanvas (9 titik jangkar `3×3` / Rescale), & **Auto-Trim** 1-ketuk (`docs/pixel/seleksi-transform.js`, `docs/pixel/layar.js`).

---

## Fase 3 — Alat Artistik Advanced (Level Aseprite / Pixelorama) *(Direncanakan)*

- **Simetri Real-Time**: Horizontal, Vertikal, 4-Arah, Diagonal, & Radial/Mandala dengan sumbu yang bisa digeser.
- **Dithering Brush & Gradient Dither**: Bayer 2×2 / 4×4 / 8×8, Checker, Ordered, & Noise.
- **Shading Brush** (Lighten/Darken dengan Hue-Shift) & **Custom Stamp Brush** dari area seleksi.
- **Efek 1-Ketuk**: Auto-Outline (4/8-arah, luar/dalam), Drop Shadow, Color Swap, Hue/Saturation/Brightness, Invert, & Desaturate.
- **Tiled Mode 3×3 Real-Time** (*seamless pattern*), **Isometric Grid**, & **Reference Image Overlay**.

---

## Fase 4 — Timeline Animasi & Cel Matrix *(Direncanakan)*

- Timeline **Frame × Layer** lengkap: tambah/duplikat/hapus frame, durasi per frame (ms), *linked cel*, & **Frame Tags** (`idle`, `walk`, `attack`).
- **Onion Skinning** berwarna (sebelum/sesudah, jumlah frame, & transparansi).
- Pemutar animasi real-time (Play/Pause, FPS, Loop / Ping-Pong / Reverse).

---

## Fase 5 — Ekspor Industri, Konversi Foto & Ekosistem Hara *(Direncanakan)*

- **GIF Animasi** (encoder LZW 100% offline), **Sprite Sheet PNG + JSON Metadata** (Godot / Unity / Phaser / Aseprite JSON), **ZIP per-frame**, & berkas proyek **`.harapx`**.
- **Impor & Pixelate Foto**: ubah gambar/foto menjadi pixel art dengan kuantisasi ke palet aktif + dithering.
- Integrasi mendalam dengan **Studio Foto**, **Catatan**, dan **Soundtrack Musik Hara**.
