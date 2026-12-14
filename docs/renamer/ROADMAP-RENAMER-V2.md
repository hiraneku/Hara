# Roadmap Renamer V2 — Studio Pengolah Nama Hara

Dokumen induk pengembangan **Bulk File Renamer V2** di `docs/renamer/` — merombak total antarmuka agar jauh lebih intuitif, nyaman di HP maupun desktop, serta memperkaya mesin transformasi dan otomasi berkas 100% offline.

---

## Prinsip Desain & Arsitektur
- **Zero Bolak-Balik Scroll:** hasil pratinjau (*live diff*) selalu terlihat saat menyunting aturan — *Split Workspace* 2-kolom di desktop/tablet, dan *Sticky Live Sample Banner + Tab Cepat* di HP.
- **Transparan & Aman:** sorotan *character-level diff*, seleksi berkas granular, *manual override* per berkas, deteksi konflik/validasi OS ketat, dan *Undo* tanpa kehilangan data.
- **100% Offline & Ringan (60 FPS):** komputasi murni tanpa dependensi eksternal, thumbnail foto lazy-load dengan pembersihan `URL.revokeObjectURL`, serta `lazy-load` modul alat lanjutan (`alat.js`).

---

## Fase 1 — Revamp UI/UX Total, Character Diff & Kontrol Berkas Cerdas *(Selesai — `6397936c`)*
- **R1.1 Desain Ulang Workspace Modern (`view.js`, `renamer.css`):**
  - *Split Workspace* 2-kolom di desktop/tablet (`>= 900px`) & navigasi tab cepat (`Aturan` · `Pratinjau`) + **Sticky Live Sample Banner** di HP.
  - Dropzone hero elegan dengan info kemampuan (EXIF, ID3, ZIP, Flash Fill, Duplikat).
  - Floating glass action bar bawah yang ringkas & ramah safe-area Android.
- **R1.2 Mesin Character-Level Diff & Dampak Aturan (`diff-nama.js`):**
  - Diff karakter berbasis LCS: bagian dihapus (merah coret halus) & bagian baru (sorotan aksen hijau).
  - Ringkasan parameter aturan saat kartu terlipat + lencana dampak (*"mengubah N berkas"*).
- **R1.3 Kartu Berkas Modern, Thumbnail Foto & Seleksi Granular (`engine.js`, `view.js`, `index.js`):**
  - Penggantian tabel sempit dengan kartu berkas *diff* yang lega, thumbnail mini foto (lazy objectURL + revoke otomatis), lencana jenis berkas, dan chip metadata EXIF/ID3/ukuran.
  - Checkbox pilih/lewati per berkas, bar seleksi massal (*Pilih Semua*, *Hanya Berubah*, *Balik Pilihan*), filter berdasarkan **Ekstensi** dinamis, dan **Inline Manual Override** untuk mengubah 1 nama berkas khusus (+ tombol reset ke otomatis).
- **R1.4 Pipeline Builder Pro & Angkat Alat Tersembunyi:**
  - Strip **Quick Actions 1-Ketuk** (`+ Rapikan`, `+ Nomor`, `+ Ganti Teks`, `+ Huruf`, `+ Pola Token`) langsung di atas pipeline.
  - Kartu aturan *collapsible accordion*, **Drag-to-Reorder** (aturan & berkas), tombol **Duplikat Aturan**, **Hapus Semua**, serta integrasi tombol langsung ke seluruh alat lanjutan (`Flash Fill / Contoh`, `Regex Builder`, `Syarat Aturan`, `Cek Duplikat`, `Impor/Ekspor Resep`).

---

## Fase 2 — Mesin Transformasi & Aturan Generasi Baru *(Selesai — `46ad3c74`)*
- **R2.1 Penomoran Pro:** *step/loncatan* (+2, +5, +10), huruf (`A, B, C` / `a, b, c`), angka Romawi (`I, II, III`), reset nomor per folder/ekstensi, dan token acak/hash pendek (`{rand4}`, `{hash6}`).
- **R2.2 Ekstraktor Tanggal Cerdas (*Smart Date*):** deteksi otomatis tanggal di nama berkas (`IMG_20260412_1530`, `WA-20260412`, `12-04-2026`) atau EXIF/mtime, format ulang bebas (`YYYY-MM-DD`, `DD MMM YYYY`, `YYYY/MM`), dan geser offset jam/zona waktu.
- **R2.3 Aturan Baru:**
  - **Impor Daftar Nama (*Rename from List / CSV / Paste*):** tempel daftar judul (episode, lagu, bab) untuk menamai puluhan berkas sekaligus.
  - **Potong & Susun Ulang (*Split & Reorder*):** pecah nama berdasarkan delimiter (`_`, `-`, spasi) lalu susun ulang fragmen (`{2} - {1} - {3}`).
  - **Transliterasi, Slugify Web/SEO & Peta Ganti Massal (*Lookup Table*).**
  - **Token Metadata Tambahan:** `{orient}` (*landscape/portrait/square*), `{megapixel}`, `{duration}`, `{folder1}`, `{folder2}`, `{sha6}`.

---

## Fase 3 — Mesin *Auto-Organize Folder*, Penanganan Konflik, Ekspor Skrip & Performa *(Selesai — `e8c96abb`)*
- **R3.1 Organisasi ke Subfolder Otomatis (`organisasi.js`):** jalur folder dinamis dengan 6 preset 1-ketuk (`{year}/{month}`, `{ext_upper}`, `{year}/{camera}`, `{artist}/{album}`, `{orientation}`, Datar), sanitasi anti-traversal `..`, dukungan penulisan subfolder penuh pada ZIP & File System Access API, serta **Pratinjau Pohon Folder (*Folder Tree Preview*)** (`Daftar` ↔ `Pohon`).
- **R3.2 Penyelesaian Konflik & Sanitasi Pro:** panel inspeksi konflik berdampingan dengan perbaikan 1-ketuk, 3 strategi baru (`auto-pad-3`, `auto-date-suffix`, `skip-conflict`), validasi jalur OS (`>200` peringatan, `>255` tidak valid), serta perbaikan bug `ILLEGAL_CHARS_REGEX` `/g` `lastIndex`.
- **R3.3 Undo Multi-Langkah, Ekspor Skrip Shell & Performa Halus:** dialog riwayat sesi multi-langkah, ekspor skrip rename siap jalan (`.sh` / `.ps1` / `.bat`) & peta perubahan (`.csv` / `.json`), perbaikan style modal `.rn-modal-box`, throttle live preview 45ms (>80 berkas), & *progressive windowing* (`120` baris + Muat Lebih Banyak).

---

## Fase 4 — Mesin Cerdas (*Smart Assist*) & Ekosistem Hara *(Selesai)*
- **R4.1 Flash Fill Inline Langsung di Daftar (`asisten.js`):** ubah 1–2 contoh nama langsung di baris pratinjau → otomatis menebak pola aturan (`belajarDariContoh` + heuristik ekstensi & slugify) dan menampilkan banner **Flash Fill Terdeteksi** dengan tombol 1-ketuk **Terapkan ke Semua**.
- **R4.2 Detektor Duplikat Visual & Pembersih Antrean Terintegrasi:** deteksi instan + pemindaian mendalam SHA-256 & dHash visual langsung di antrean, menandai kualitas tertinggi (`★ G1`) vs salinan (`DUP G1`) dengan 3 aksi 1-ketuk (*Simpan Terbaik*, *Tandai `[DUP]`*, *Keluarkan*).
- **R4.3 Saran Resep Cerdas & Integrasi Ekosistem Hara:** bar **Saran Cerdas** kontekstual berdasarkan komposisi berkas yang dimuat (Audio ID3, Foto Kamera/Tanggal, Komik, Unduhan Web, Dokumen) serta dialog **Impor dari Ekosistem Hara** (Catatan, Pustaka Musik, Studio Foto, Studio Piksel) dengan dukungan ganti nama langsung di modul Hara terkait.
