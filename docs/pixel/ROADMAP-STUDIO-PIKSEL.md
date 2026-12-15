# Roadmap Studio Piksel Hara (Fase 1 – Fase 13)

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

## Fase 3 — Alat Artistik Advanced (Level Aseprite / Pixelorama) *(Selesai)*

- [x] `P3.1` **Simetri Real-Time**: Horizontal, Vertikal, 4-Arah, Diagonal, & Radial/Mandala (3–12 segmen) dengan sumbu X/Y yang dapat digeser bebas & garis panduan live (`docs/pixel/artistik.js`, `docs/pixel/kanvas-view.js`).
- [x] `P3.2` **Dithering Brush & Gradient Dither**: Checker 2×2, Bayer 2×2 / 4×4 / 8×8, & Noise — kuas (`D`) dengan densitas 10–90% & gradien linear (`J`) 100% bebas blur.
- [x] `P3.3` **Shading Brush & Custom Stamp Brush**: Kuas Shading (`S`, Bayangan/Sorotan + Auto Hue-Shift + guard anti double-shade per goresan) & Custom Stamp Brush (`K`) dari area seleksi/kanvas dengan pratinjau hantu.
- [x] `P3.4` **Efek 1-Ketuk Pro**: Auto-Outline (4/8-arah, luar/dalam), Drop Shadow (`dx, dy`, opacity), Color Swap, Hue/Saturation/Brightness (HSB), Invert Warna, & Desaturate Rec.709 (menghormati seleksi & Undo Stack).
- [x] `P3.5` **Mode Viewport Pro & Perbaikan Mobile**: Tiled Mode 3×3 Real-Time (*seamless wrap-around*), Isometric Grid 2:1, Reference Image Overlay (offline, opacity, depan/belakang), serta perbaikan layout mobile (rail alat penuh tanpa tertindih bottom nav, mini preview bebas distorsi/putus-putus + tombol tutup, modal scrollable).

---

## Fase 4 — Timeline Animasi & Cel Matrix *(Selesai)*

- [x] `P4.1` **Timeline Frame × Layer Lengkap**: tambah, duplikat, hapus, susun ulang frame, durasi unik per frame (ms) & atur FPS massal (6–24 FPS), **Linked Cel** (tautkan/lepas cel berbagi buffer live + re-anchor aman saat hapus frame), & **Frame Tags** (`idle`, `walk`, `attack` berwarna yang otomatis menyesuaikan rentang saat tambah/hapus frame) (`docs/pixel/animasi.js`, `docs/pixel/panel-timeline.js`).
- [x] `P4.2` **Onion Skinning Berwarna**: bayangan frame sebelum (merah/magenta) & sesudah (biru/cyan), pengaturan jumlah frame (0–3), peluruhan opasitas (10–75%), posisi di bawah/di atas, loop wrap, & otomatis tersembunyi saat animasi diputar (`docs/pixel/animasi.js`, `docs/pixel/kanvas-view.js`).
- [x] `P4.3` **Pemutar Animasi Real-Time & Structural Undo**: pemutar presisi berbasis `requestAnimationFrame` delta-time mendukung **Loop**, **Ping-Pong**, **Reverse (Mundur)**, filter putar berdasarkan **Frame Tag**, persistensi IndexedDB kompatibel mundur Fase 1–3, & Undo/Redo struktural penuh (`docs/pixel/animasi.js`, `docs/pixel/layar.js`).

---

## Fase 5 — Ekspor Industri, Konversi Foto & Ekosistem Hara *(Selesai)*

- [x] `P5.1` **Ekspor Industri 100% Offline**: **Animated GIF89a + LZW Encoder** (dukungan 255 warna, transparansi bersih, delay per frame, filter Frame Tag), **Sprite Sheet PNG + JSON Atlas** (Horizontal / Vertikal / Grid + padding; kompatibel Godot / Unity / Phaser / Aseprite), **ZIP Per-Frame** (encoder Store ZIP + CRC-32 IEEE murni), & format proyek portabel **`.harapx`** (ekspor & impor penuh) (`docs/pixel/ekspor-industri.js`).
- [x] `P5.2` **Impor & Pixelate Foto**: Box-Average downsampling (`contain`/`cover`), pra-olah Kontras & Saturasi, kuantisasi warna perseptual Redmean ke Palet Proyek / Palet Kurasi / **Palet Adaptif Median-Cut (8/16/32 warna)**, + 3 mode dithering (`Tanpa Dither`, `Bayer 4×4`, `Floyd-Steinberg`) (`docs/pixel/pixelate.js`).
- [x] `P5.3` **Integrasi Ekosistem Hara & Android Native**: pengiriman karya langsung ke **Catatan** (PNG tajam atau GIF animasi) & **Studio Foto Hara** (`bukaBlobKeStudio`), tombol **Soundtrack Musik Hara** langsung di Top Bar kanvas, serta seluruh ekspor memakai `simpanBerkasPerangkat` (Android MediaStore `Pictures/Hara` & `Download/Hara` + Web) (`docs/pixel/layar.js`).

---

## Fase 6 — Teks Piksel, Tilemap Game-Dev, Palette Remap, Tween & UX Mobile Pro *(Selesai)*

- [x] `P6.1` **Alat Teks Piksel Tajam (Bitmap Pixel Text)** (`docs/pixel/teks-piksel.js`, `docs/pixel/panel-fase6.js`): 3 font bitmap murni anti-blur (`Mini 3×5`, `Retro 5×7`, `Arcade 8×8`), teks multi-baris, skala `1×–4×`, jarak huruf & baris, perataan Kiri/Tengah/Kanan, Auto-Outline 1px & Drop Shadow 1px, pratinjau live, dan tempel langsung sebagai Floating Selection yang dapat digeser bebas sebelum dikomit (`T`).
- [x] `P6.2` **Mode Tilemap & Tileset (Game-Dev Ready)** (`docs/pixel/tilemap.js`, `docs/pixel/kanvas-view.js`): grid tile `8×8` / `16×16` / `32×32`, ekstraksi Tileset terdeduplikasi otomatis dari kanvas, stempel tile snap-to-grid (`V`) dengan Flip H/V, rotasi 90°, & mode hapus sel + Undo/Redo penuh, serta ekspor **Tileset PNG** & **Tilemap JSON standar Tiled `.tmj` (Godot / Phaser / Unity)**.
- [x] `P6.3` **Palette Remap, Indexed Color & Quantize** (`docs/pixel/palet-remap.js`): ekstraksi palet warna otomatis dari cel/layer/seluruh frame, **Indexed Color Swap** presisi, **Instant Mood & Palette Remap** (Malam Bulan, Senja Hangat, Cyber Neon, Sepia Klasik, Kristal Es, & seluruh Palet Kurasi via jarak Redmean atau Luminansi + Bayer Dither 4×4), serta **Quantize / Kurangi Warna Median-Cut** (`4–32` warna) dengan Undo/Redo struktural.
- [x] `P6.4` **Animasi Lanjutan (Tween, Motion Trail, Speed & WebM/WebP)** (`docs/pixel/animasi-lanjut.js`, `docs/pixel/animasi.js`, `docs/pixel/panel-timeline.js`): generator **Tween / In-Between** otomatis (geser X/Y, rotasi **RotSprite**, fade opacity, 5 kurva easing `Linear`, `Ease-In`, `Ease-Out`, `Ease-In-Out`, `Bounce`), **Motion Trail / Ghost Echo** (`0–4` frame + tint warna opsional), kontrol **Kecepatan Putar** (`0.25×`–`2×`), serta ekspor **Stiker WebP** & **Video WebM** 100% offline.
- [x] `P6.5` **UX & Ergonomi Mobile Pro** (`docs/pixel/kanvas-view.js`, `docs/pixel/panel-fase6.js`, `docs/styles/pixel.css`): gestur **2-Jari Tap = Undo** & **3-Jari Tap = Redo** dengan pengaman anti-bentrok pinch/pan, serta **Menu Cepat Ujung Jempol (Quick Thumb Menu)** (`Tab` / tombol mengambang) untuk akses 1-ketuk Pensil, Hapus, Pipet, Ember, Teks, Tilemap, Remap, Tukar Warna, Presisi, Pas Layar, Undo & Redo.

---

## Fase 7 — Finishing Touches & Color Mastering *(Selesai)*

- [x] `P7.1` **Finishing Touches Khas Pixel Art** (`docs/pixel/finishing.js`, `docs/pixel/panel-fase7.js`): **Smart Auto-Anti-Aliasing (AA)**, **Sel-Out (*Selective Outlining*)** berbasis sudut cahaya & hue-shift, **Auto-Highlight / Rim Light 1px**, **Double-Outline (Stiker/UI)**, **Colored Inner-Line (Inline)**, **Bevel / Emboss 3D Retro** (timbul/cekung), serta **Inner Glow & Inner Shadow** berbasis peta jarak tepi.
- [x] `P7.2` **Color Mastering & Post-Processing Palette-Aware** (`docs/pixel/finishing.js`, `docs/pixel/panel-fase7.js`): **Levels** (Black/Gamma/White/Out per channel `RGB/R/G/B/A`) + **Histogram SVG Live**, **Curves** (spline nada + 6 preset + editor kurva live), **Color Balance** (*Shadows / Midtones / Highlights*), **Gradient Map** (6 mood ramp + Bayer 4×4 Dither), **Posterize & Threshold 1-Bit + Dither**, **Pixel Bloom / Glow**, **Chromatic Aberration (RGB Split)**, **Vignette Piksel / Dithered**, **Sharpen**, serta saklar universal **`Kunci ke Palet Proyek` (Palette-Lock)** & cakupan batch (*Cel Aktif / Semua Frame / Frame Tag*).
- [x] `P7.3` **Clean-Up Suite & Mode Inspeksi Visual Non-Destruktif** (`docs/pixel/finishing.js`, `docs/pixel/kanvas-view.js`): detektor **Jaggies**, **Doubles / L-Corner**, **Orphan / Stray Pixels**, **Banding**, & **Pillow-Shading Check** lengkap dengan **overlay sorotan berwarna live** di kanvas, perbaikan otomatis 1-ketuk (**Hapus Doubles** & **Hapus Orphan** dengan Undo penuh), serta mode pratinjau non-destruktif **Grayscale Value-Check (Rec.709)** & **Silhouette Readability Check**.

---

## Fase 8 — Game-Dev & Smart Assistive Engines *(Selesai)*

- [x] `P8.1` **Auto-Shading (Directional Relighting 360°)** (`docs/pixel/gamedev.js`, `docs/pixel/panel-fase8.js`): kalkulasi bayangan & highlight otomatis berbasis *silhouette height map* dengan opsi hue-shift, dithering, & kunci palet proyek.
- [x] `P8.2` **Normal (`_n.png`), Height/Bump, Emission & Specular Map Generator** (`docs/pixel/gamedev.js`, `docs/pixel/kanvas-view.js`): plus kuas *hand-paint normal* 8-arah, layer normal siap lukis, & *Live Light Preview* interaktif di viewport.
- [x] `P8.3` **Seamless Tile Edge Blender & Offset `W/2, H/2`** (`docs/pixel/gamedev.js`, `docs/pixel/panel-fase8.js`): geser ubin setengah ukuran + pencampur tepi mulus & generator atlas PNG **Autotile / Wang Tile 16 (4×4) & 47-Blob RPG (8×6)**.
- [x] `P8.4` **Smart Bucket & Kurva Presisi** (`docs/pixel/alat-lanjut.js`, `docs/pixel/kanvas-view.js`): *Reference Layer* (lineart di atas, isi di bawah), *Gap-Closing Fill 1px*, **Kurva Bézier / Spline Pixel-Perfect**, *Fill-Behind Mode*, *Pattern Fill*, *Spray/Airbrush*, *Smudge/Dither-Mix*, *Lazy Mouse Stabilizer*, & generator bentuk isometrik/geometri (kubus, tangga, bintang, gear, kapsul).
- [x] `P8.5` **Layer Groups, Non-Destructive FX Stack & Adjustment Layers** (`docs/pixel/mesin.js`, `docs/pixel/panel-layer.js`): folder layer collapsible, Adjustment Layer (*Grayscale/Invert/Posterize/Levels/Hue*), live Outline/Shadow/Glow non-destruktif (ikut di-bake saat *Merge Down*), deep-cloned Undo/Redo snapshot, serta 17 blend mode (*Soft/Hard Light, Color Dodge/Burn, Subtract, Difference, Hue/Sat/Color/Luminosity*).
- [x] `P8.6` **Panduan Komposisi & Anatomi + Auto-Background Removal** (`docs/pixel/gamedev.js`, `docs/pixel/kanvas-view.js`): *Rule of Thirds, Golden Ratio, Perspective 1/2/3 Titik, Head-Proportion Guide, Safe Area*, serta hapus latar belakang *edge-flood + de-fringe*.

---

## Fase 9 — Pro Pipeline, Animasi Lanjutan & Ekosistem Hara *(Selesai)*

- [x] `P9.1` **Secondary Motion, Idle Bounce & Smear Frames** (`docs/pixel/pro-animasi.js`, `docs/pixel/panel-fase9.js`): ayunan rambut/jubah/ekor *phase-lag loop*, *idle breathing + kedip mata*, *squash & stretch* volume-preserving, *smear frame*, *impact flash frame*, & *camera shake preview* non-destruktif di viewport.
- [x] `P9.2` **Multi-Frame Edit, Pivot, Hitbox/Hurtbox & Audio Sync** (`docs/pixel/pro-animasi.js`, `docs/pixel/kanvas-view.js`): geser sprite lintas frame (dengan deduplikasi Linked Cels), editor titik jangkar kaki, *collision*/socket/9-slice overlay & JSON export (ikut tersimpan di IndexedDB & `.harapx`), serta sinkronisasi durasi timeline ke beat/BPM **Musik Hara**.
- [x] `P9.3` **Ekspor Industri & Shader Baked** (`docs/pixel/pro-ekspor.js`, `docs/pixel/panel-fase9.js`): encoder murni **APNG** (24-bit RGBA + alpha penuh), **Scale2x/3x, Eagle 2×, HQ2x/4x & xBR 2× Upscaler**, *baked* **CRT/Scanline/Phosphor Overlay**, **Tight Packing MaxRects-BSSF + Trim + 9-Slice**, ekspor **Tiled `.tsx`**, encoder/inspector biner **Aseprite `.ase`**, & template **Godot `.tres`/Unity `.meta`/Phaser JSON/CSS Sprite/SVG Pixel**.
- [x] `P9.4` **Colorblindness Simulator, Color Usage Audit, Macro Recorder & Snapshots** (`docs/pixel/pro-pipeline.js`, `docs/pixel/panel-fase9.js`): simulasi live *Protanopia/Deuteranopia/Tritanopia*, audit & heatmap frekuensi warna, *macro recorder/replay*, *version snapshots* deep-clone, & *Command Palette* internal (`Ctrl+K`).
- [x] `P9.5` **Integrasi 8-State Sprite Pack Asisten Hara & Pixel Font Designer** (`docs/pixel/pro-pipeline.js`, `docs/pixel/teks-piksel.js`, `docs/pixel/panel-fase9.js`): kirim frame/paket 8-state (`EMOSI_8_META` kanon) ke slot ekspresi karakter kustom **Asisten Hara** (melindungi karakter bawaan terkunci seperti Maou), serta editor font bitmap 5×7 kustom (ekspor **BMFont JSON** & dipakai langsung oleh **Alat Teks Piksel**).

---

## Fase 10 — Persistensi Pro, Impor `.ase` Penuh, Kustomisasi FX/Hitbox & Aesthetic Pro Redesign *(Selesai)*

- [x] `P10.1` **Persistensi Lintas Sesi** (`docs/pixel/pro-pipeline.js`, `docs/pixel/layar.js`): **Version Snapshots** (base64 `Uint32Array`), **Macro Recorder** (+ ekspor/impor **Macro JSON** & hapus di UI), serta **Custom Bitmap Font 5×7** otomatis tersimpan di `localStorage` sehingga tetap tersedia setelah muat ulang.
- [x] `P10.2` **Impor Penuh Aseprite `.ase` → Proyek Studio Piksel** (`docs/pixel/pro-ekspor.js`): `parseAsepritePenuh` membaca layer (`0x2004`), frame (`0xF1FA`), dan cel (`0x2005` raw RGBA & zlib compressed via pure-JS stored inflater + `DecompressionStream('deflate')`) lalu membuka hasilnya langsung sebagai proyek siap edit.
- [x] `P10.3` **Editor Hitbox/Hurtbox/Socket & Kustomisasi FX Layer Live** (`docs/pixel/panel-fase9.js`, `docs/pixel/panel-layer.js`, `docs/pixel/layar.js`): edit/hapus kotak `hitbox`/`hurtbox`/`socket` per baris (`nama`, `jenis`, `x, y, w, h`), serta kontrol warna, arah (`4×`/`8×`), offset (`dx`/`dy`), dan radius untuk live FX `outline`/`shadow`/`glow` langsung di panel layer.
- [x] `P10.4` **Aesthetic Pro Studio Redesign & Perbaikan Token CSS** (`docs/styles/pixel.css`, `docs/pixel/kanvas-view.js`, `docs/pixel/layar.js`): memperbaiki seluruh token variabel CSS Fase 8–9 (`--px-bd`, `--px-surf2`, `--px-fg`, `--px-mut`, `--px-acc`), menambahkan *frosted-glass topbar* dengan grup suite pro (`px-top-suite`), tombol CTA gradien **Ekspor**, *ambient dot-grid* & elevasi bayangan di sekeliling kanvas utama, rail alat dengan *accent glow*, dan *floating pill* HUD status bar.

---

## Fase 11 — Motion & Magic: VFX Partikel, Palette Cycling & Time-Lapse *(Selesai)*

- [x] `P11.1` **Generator VFX Partikel Prosedural** (`docs/pixel/motion-magic.js`, `docs/pixel/panel-fase11.js`): 8 preset pixel-snapped berbasis *seed* (`Api`, `Asap`, `Ledakan`, `Tebasan`, `Hujan`, `Salju`, `Petir`, `Sparkle`), *loop seamless*, opsi **Glow Piksel** & **Kunci Palet Proyek**, pratinjau animasi langsung, serta *bake* ke layer FX baru (Undo/Redo struktural penuh).
- [x] `P11.2` **Palette Cycling Animasi 16-Bit** (`docs/pixel/motion-magic.js`, `docs/pixel/kanvas-view.js`, `docs/pixel/panel-fase11.js`): 5 preset retro (`Air / Laut`, `Lava / Magma`, `Cyber Neon`, `Racun / Sihir`, `Kilau Emas`), pemetik warna kustom langsung dari kanvas, mode `Maju / Mundur / Ping-Pong`, **Pratinjau Live non-destruktif** di viewport, & **Bake ke Frame Timeline** (siap ekspor GIF/APNG/Spritesheet).
- [x] `P11.3` **Time-Lapse Speedpaint Recorder** (`docs/pixel/motion-magic.js`, `docs/pixel/panel-fase11.js`, `docs/pixel/layar.js`): perekaman otomatis *sparse pixel-diff* (hemat RAM, tahan *resize*, persistensi `localStorage`), pemutar & *scrubber* kecepatan `1×–8×`, serta ekspor **Speedpaint GIF89a** 100% offline.

---

## Fase 12 — Pro Rig & Live Engine *(Selesai)*

- [x] `P12.1` **Pixel Bone Rigging 2D (Sendi + FK Mini) & RotSprite Bake** (`docs/pixel/rig-engine.js`, `docs/pixel/panel-fase12.js`): auto-rig multi-layer maupun humanoid 1-layer (6 wilayah), solver Forward Kinematics hierarkis dengan pelindung *cycle*, pratinjau pose **RotSprite** bebas blur + overlay garis tulang, 3 preset gerak prosedural (`Idle`, `Walk`, `Attack`), slider sudut per sendi, persistensi `proyek.rig`, serta **Bake ke Timeline** pada layer baru.
- [x] `P12.2` **Live Parallax Stage & Playtest Mini (WASD / Sentuh)** (`docs/pixel/rig-engine.js`, `docs/pixel/panel-fase12.js`, `docs/pixel/layar.js`): panggung *side-scrolling* 60 FPS dengan fisika gravitasi, *coyote jump*, kamera *follow*, lapisan *parallax* langit/bukit jauh/tengah/lantai tileset, kontrol **WASD / Arrow / Space** + tombol sentuh HP, serta pengaturan skala, kecepatan & laju parallax live.
- [x] `P12.3` **True Live Indexed-Color Mode** (`docs/pixel/rig-engine.js`, `docs/pixel/panel-fase12.js`, `docs/pixel/simpan.js`): mengikat setiap piksel di seluruh layer & frame ke nomor slot palet (`celsB64`), ubah 1 swatch langsung memperbarui seluruh proyek secara *real-time* (tetap menjaga alpha asli & memisahkan slot meski berwarna sama), 5 preset varian musuh/tema (`Api`, `Es`, `Racun`, `Emas`, `Bayangan`), `Reset Asli`, & `Kunci ke RGBA`.

---

## Fase 13 — Texture & World + AI *(Selesai)*

- [x] `P13.1` **Procedural Texture Generator & Isometric 2:1 Cube Mapper** (`docs/pixel/world-ai.js`, `docs/pixel/panel-fase13.js`): 6 generator tekstur *seamless* periodik (`Batu / fBM`, `Voronoi / Retak`, `Serat Kayu`, `Riak Air`, `Awan`, `Tembok Bata`) + 6 palet biome & opsi *Bayer Dither* / *Pakai Palet Proyek*, serta pemeta **Kubus Isometrik 2:1** bershading 3 sisi langsung ke layer baru (Undo/Redo struktural penuh).
- [x] `P13.2` **Split-View 1:1 / Zoom & Floating Reference Inspector** (`docs/pixel/panel-fase13.js`, `docs/pixel/layar.js`, `docs/styles/pixel.css`): panel *frosted-glass* melayang yang dapat diseret bebas di dalam viewport (`#px-insp`), menampilkan pratinjau **1:1–4×** *real-time* sekaligus gambar referensi mandiri (zoom, grayscale, & ketuk langsung sebagai **pipet warna**).
- [x] `P13.3` **Asisten Studio Piksel Berbasis AI Hara** (`docs/pixel/world-ai.js`, `docs/pixel/panel-fase13.js`): generator **Palet Mood** 6 warna (*kurasi + hue-shift generatif*), **Prompt Latihan Harian** (16 tantangan terkurasi), **Auto-Nama Layer & Tag** berbasis analisis piksel, **Kritik Siluet & Kontras** (rasio isi, kontras Rec.709, jumlah warna, deteksi *orphan/doubles* & skor 0–100), serta integrasi *lazy-import* ke `docs/asisten/router-otak.js` dengan *fallback offline* aman.
