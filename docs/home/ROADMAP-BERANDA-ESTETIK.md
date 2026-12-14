# Roadmap Peningkatan Estetika & Performa Beranda Hara

Catatan induk untuk 4 paket peningkatan Beranda setelah rampungnya Fondasi Beranda (#1 Spotlight, #2 Grid Bento, #3 Strip Lanjutkan, #4 Jam Live & Mantra, #5 Gaya Kartu, Preset 1-Ketuk & Pengelola Widget).

---

## Paket 1 — Estetika Visual, Atmosfer Hidup & Optimasi Anti-Lag *(Selesai — `f542ee78`)*
- **Optimasi Performa & Anti-Lag (60fps mobile/Android WebView):**
  - Pengurangan pass `backdrop-filter` berlapis pada kartu & carousel horizontal (`.bh-ln-card`, `.bh-surf-bening`, `.bh-spot-bar`), penghapusan SVG `filter: drop-shadow` mahal, isolasi `contain: layout style`, dan opsi **Mode Gerak (`Halus` / `Hemat`)**.
- **4 Gaya Font Hero:** Modern Sans (`sans`), Editorial Serif (`serif`), Retro Mono (`mono`), dan Santai Jurnal (`santai`).
- **Bingkai Estetik Slot Media Bawah:** tambahan gaya **Polaroid** (bingkai foto hangat + caption jurnal) dan **Film 35mm** (perforasi sinematik + stamp frame).
- **Efek Partikel Atmosfer Super Ringan (`docs/home/beranda-atmosfer.js`):**
  - Mode `Mati` / `Otomatis (ikut cuaca & waktu)` / `Kunang-kunang` / `Hujan` / `Sakura` / `Bintang`.
  - Kanvas tunggal DPR terbatas, ~30fps, otomatis pause di latar belakang & mode hemat.
- **Nuansa Warna Adaptif Waktu:** tint lembut mengikuti fase **Pagi · Siang · Senja · Malam**.
- **Parallax Hero + Sticky Glass Mini-Bar saat Scroll:** muncul bar kaca ringkas (Jam + Spotlight + Atur) saat layar digulir.
- **Animasi Masuk Berurutan (*Staggered Entrance*):** GPU-composited (`opacity` + `translate3d`), menghormati *Reduce Motion* dan mode Hemat.

---

## Paket 2 — Kartu Musik "Living Aura" & Integrasi Ambience Pomodoro *(Selesai — `14f59749`)*
- **Adaptive Cover Glow:** pendar warna halus dari sampul lagu pada kartu Musik saat diputar.
- **Mini Visualizer 3–4 bar + Progress Bar tipis** di tepi bawah kartu Musik.
- **Tombol Prev / Next** langsung di kartu Musik Beranda.
- **Chip Suara Ambience Fokus** (*Hujan · Kafe · Api · Malam*) langsung di kartu Pomodoro Bento (memakai mesin `docs/notes/ambience.js`).

---

## Paket 3 — Mode "StandBy / Meja Kerja" & Cuaca Interaktif *(Selesai — `349fbd1e`)*
- **Mode StandBy Layar Penuh:** ketuk Jam Hero untuk masuk ke mode meja kerja estetik (Wallpaper/GIF + Jam besar + Mantra + kontrol Musik/Pomodoro ringkas).
- **Glass Weather Sheet + Ganti Kota:** detail suhu terasa, kelembapan, angin, prakiraan per jam, fase matahari/bulan, dan pilihan kota/lokasi kustom.

---

## Paket 4 — Galeri Tema Kurasi, Preset Pribadi & Widget Opsional Baru *(Selesai)*
- **Galeri Tema Kurasi:** *Warm Matcha*, *Kyoto Rain*, *Midnight Editorial*, *Sakura Glass*, *Cyber Pixel*.
- **Simpan Preset Pribadi:** simpan & terapkan ulang kombinasi pengaturan buatan pengguna.
- **Widget Opsional Baru** (bisa di-On/Off & diurutkan di tab Widget):
  - **Coretan Cepat / Mini Scratchpad** (auto-save + 1-ketuk jadi Catatan Penuh).
  - **Habit Dots / Kebiasaan Harian** (3–5 kebiasaan + *streak*).
  - **Kilas Balik Catatan** (*Memory / Rediscover*, menghormati catatan terkunci).
- **Drag-to-Reorder** langsung di tab Widget + tombol **Intip** pada bottom sheet *Atur Beranda*.

---

## Paket 5 — Beranda Hidup & Personal
- [x] **5.1 Widget "Sahabat Hara" (*Companion Card*)** (`docs/home/beranda-sahabat.js`, `docs/home/beranda-tema.js`, `docs/home/beranda.js`, `docs/asisten/layar.js`, `docs/styles/beranda.css`):
  - Kartu Editorial Glass dengan aura aksen karakter aktif, avatar + **Sprite Pack ekspresi dinamis** (6 suasana real-time), badge suasana, sapaan adaptif *Living Context* (menghormati saklar privasi), tombol **Quick Character Switcher** 1-ketuk, 3–4 chip aksi cepat kontekstual, & kotak **Tanya Kilat** yang langsung mengirim pesan ke layar Asisten Hara.
- [x] **5.2 Widget "Top 3 Fokus Hari Ini" (*Daily Focus Pin*)** (`docs/home/beranda-fokus.js`, `docs/home/beranda-tema.js`, `docs/home/beranda-atur.js`, `docs/home/beranda.js`, `docs/styles/beranda.css`):
  - Tepat 3 prioritas utama harian (`#1`, `#2`, `#3`) dengan edit inline langsung di kartu, centang 1-ketuk, progress bar halus & badge perayaan saat semua fokus tuntas.
  - **Smart *Carry-Over* lintas hari**: deteksi fokus belum tuntas dari hari sebelumnya & tombol 1-ketuk *Bawa ke Hari Ini* (atau *Abaikan*).
  - **Tarik 1-ketuk dari Tugas Catatan Hara** (menghormati catatan terkunci & sampah) dengan sinkronisasi centang **2-arah** ke blok `todo` asli + tombol sinergi ke Asisten Hara & 7 titik ritme fokus + streak.
- [x] **5.3 "Papan Kenangan" (*Photo & Pixel Pinboard*)** (`docs/home/beranda-kenangan.js`, `docs/home/beranda-tema.js`, `docs/home/beranda.js`, `docs/styles/beranda.css`):
  - Galeri **Polaroid** hangat (dengan sudut artistik halus) & **Film Strip 35mm** sinematik (perforasi + nomor frame `01A`), 1-ketuk tukar gaya.
  - Menggabungkan otomatis **Pin Foto Pribadi** (kompresi ringan + IndexedDB offline, edit caption, hapus), **Karya Studio Piksel** (*pixel-perfect* `image-rendering: pixelated`), & **Karya Studio Foto**, lengkap dengan **Mini Glass Lightbox** & tombol 1-ketuk *Buka di Studio*.
- [x] **5.4 Ringkasan Harian Adaptif (*Morning Briefing* & *Evening Wrap-Up*)** (`docs/home/beranda-ringkas.js`, `docs/home/beranda-tema.js`, `docs/home/beranda.js`, `docs/styles/beranda.css`):
  - Adaptif waktu otomatis (**Briefing Pagi** `04:00–16:59` dengan cuaca, agenda, fokus & *Intensi Pagi*; **Rekap Malam** `17:00–03:59` dengan progres Top 3 Fokus, tugas selesai, menit Pomodoro, kebiasaan, mood & *Refleksi Malam*) + saklar cepat Pagi ↔ Malam.
  - Tombol **1-ketuk Simpan ke Jurnal** (konversi Markdown → blok asli Catatan Hara bertag `#jurnal` & `#ringkasan`, anti-duplikasi dengan tombol *Buka Jurnal Hari Ini*) + sinergi 1-ketuk ke Asisten Hara, menghormati privasi penuh.
- [x] **5.5 Poles Visual & Kustomisasi Lanjut** (`docs/home/beranda-tema.js`, `docs/home/beranda.js`, `docs/home/beranda-standby.js`, `docs/home/beranda-atur.js`, `docs/styles/beranda.css`):
  - **2 Gaya Jam Hero & Mode StandBy Baru:** **Jam Analog Minimalis (`analog`)** (dial SVG kaca 12-penanda + jarum GPU-rotasi) & **Flip Clock Retro (`flip`)** (kartu split-flap dua-tone + animasi pulse ringan yang hormati `.bh-gerak-hemat` & `prefers-reduced-motion`).
  - **3 Tema Kurasi 1-Ketuk Baru:** *Nordic Frost*, *Autumn Tea*, & *Obsidian Studio* (total 8 tema kurasi lengkap).
  - **Efek "Liquid Glass Rim" (`kartu.rim` / `.bh-rim-on`):** kilau tepi kaca specular 1px pada `.bh-kartu` tanpa `backdrop-filter` tambahan (0ms lag, toggle langsung di *Atur Beranda*).
  - **Ekspor & Impor Setup Tema (`.hara-home.json`):** cadangkan & bagikan seluruh konfigurasi warna, huruf, jam, rim kaca, & susunan widget lintas perangkat dengan validasi ketat (tanpa merusak media lokal).
