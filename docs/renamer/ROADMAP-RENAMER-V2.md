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

## Fase 2 — Mesin Transformasi & Aturan Generasi Baru *(Selesai)*
- **R2.1 Penomoran Pro:** *step/loncatan* (+2, +5, +10), huruf (`A, B, C` / `a, b, c`), angka Romawi (`I, II, III`), reset nomor per folder/ekstensi, dan token acak/hash pendek (`{rand4}`, `{hash6}`).
- **R2.2 Ekstraktor Tanggal Cerdas (*Smart Date*):** deteksi otomatis tanggal di nama berkas (`IMG_20260412_1530`, `WA-20260412`, `12-04-2026`) atau EXIF/mtime, format ulang bebas (`YYYY-MM-DD`, `DD MMM YYYY`, `YYYY/MM`), dan geser offset jam/zona waktu.
- **R2.3 Aturan Baru:**
  - **Impor Daftar Nama (*Rename from List / CSV / Paste*):** tempel daftar judul (episode, lagu, bab) untuk menamai puluhan berkas sekaligus.
  - **Potong & Susun Ulang (*Split & Reorder*):** pecah nama berdasarkan delimiter (`_`, `-`, spasi) lalu susun ulang fragmen (`{2} - {1} - {3}`).
  - **Transliterasi, Slugify Web/SEO & Peta Ganti Massal (*Lookup Table*).**
  - **Token Metadata Tambahan:** `{orient}` (*landscape/portrait/square*), `{megapixel}`, `{duration}`, `{folder1}`, `{folder2}`, `{sha6}`.

---

## Fase 3 — Mesin *Auto-Organize Folder*, Penanganan Konflik & Dry-Run Aman
- **R3.1 Organisasi ke Subfolder Otomatis:** aturan mendukung jalur folder dinamis (mis. `{year}/{month}/{camera}/{name}` atau `{artist}/{album}/{track}_{title}`) untuk ekspor ZIP / FS API, lengkap dengan **Pratinjau Pohon Folder (*Folder Tree Preview*)**.
- **R3.2 Penyelesaian Konflik & Sanitasi Pro:** pratinjau nama bentrok berdampingan, strategi tambahan (*lewati bentrok*, *suffix tanggal*, *padding*), serta pengingat batas panjang path 255 karakter.
- **R3.3 Undo Multi-Langkah & Ekspor Skrip Shell:** ekspor skrip rename siap jalan (`.bat` / `.ps1` / `.sh`) serta peta perubahan (CSV/JSON) untuk berkas lokal berukuran besar tanpa unggah/unduh.

---

## Fase 4 — Mesin Cerdas (*Smart Assist*) & Ekosistem Hara
- **R4.1 Flash Fill Inline Langsung di Daftar:** ubah 1–2 contoh nama langsung di baris pratinjau → otomatis menebak pola & menawarkan penerapan 1-ketuk ke seluruh berkas.
- **R4.2 Detektor Duplikat Visual Terintegrasi:** tandai berkas duplikat persis (SHA-256) dan foto nyaris kembar (dHash) langsung di antrean dengan aksi 1-ketuk (*Simpan Kualitas Tertinggi*, *Tandai `[DUP]`*, *Keluarkan*).
- **R4.3 Saran Resep Cerdas & Integrasi Ekosistem:** saran resep otomatis sesuai jenis berkas yang dimuat (foto kamera, MP3, manga, dokumen) dan impor langsung dari Pustaka Musik / Studio Hara.
