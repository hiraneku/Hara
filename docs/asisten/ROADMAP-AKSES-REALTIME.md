# Roadmap Akses Asisten AI Real-Time & Sadar Konteks Layar — Hara

**Tujuan:** Mengubah Asisten Hara dari *halaman chatbot terpisah* menjadi **lapisan pendamping real-time (*ambient layer*)** yang dapat dipanggil dari layar mana pun tanpa memutus alur kerja, memahami posisi & objek aktif pengguna (*3-Layer Screen Context Provider*), dan tetap 100% *local-first*, hemat token, serta patuh pada enkripsi AES-GCM.

---

## Prinsip Inti
- **Dua Kecepatan (*Two-Speed Brain*):** perintah cepat (`kopi 25rb`, `cerah 5 olahraga`, `tambah tugas`, `ganti balon jadi teriak`, ringkasan lokal) dieksekusi < 100 ms lewat `otak-instan.js` + `tools.js`; pertanyaan terbuka/kreatif baru diteruskan ke LLM lokal/cloud.
- **Privasi & Enkripsi Ketat:** bila **Dompet**, **Ritme**, atau catatan sedang terkunci AES-GCM, konteks yang dikirim **hanya** `{ modul, terkunci: true }` — nol nominal, nol judul transaksi, nol isi catatan/refleksi.
- **Transparan (*Anti-Creepy*):** *pill* konteks tampil jelas di atas input dan bisa dilepas 1-ketuk (`[✕]`).
- **Lazy Snapshot Freeze:** konteks tidak di-*polling* di latar belakang; hanya diambil sekali saat overlay/palette dibuka dan dibekukan agar seleksi teks atau panel aktif tidak hilang saat pengguna mengetik.
- **Aman:** aksi tulis langsung mendukung konfirmasi 1-ketuk atau Undo instan; animasi berhenti otomatis di Mode Ringan / *Reduced Motion*.

---

## Batch 1 — Fondasi Konteks 3-Lapis & Akses Real-Time Universal
- [x] **#1 Registri Konteks Layar 3-Lapis (`docs/core/konteks-layar.js`)** — `daftarkanKonteksLayar`, `ambilKonteksLayarAktif`, *freeze/unfreeze snapshot*, sanitasi/pemangkasan token (maks ~150 token), format blok prompt & label *pill* ringkas.
- [x] **#2 Pengetahuan Diri & Dynamic Tool Router (`docs/asisten/peta-hara.js`, `docs/asisten/tools.js`)** — tambahkan **Dompet**, **Ritme**, **Studio Zine**, dan **Asisten Cepat** ke `PETA_FITUR_HARA`, serta perluas deteksi layar/domain tool (`dompet`, `ritme`, `zine`, `foto`, `pixel`, `musik`, `catatan`, `beranda`).
- [x] **#3 Integrasi ke Mesin Otak (`docs/asisten/konteks.js`, `docs/asisten/router-otak.js`)** — terima `screenContext`, sisipkan hemat token ke Context Budget Manager (2K/4K/8K), teruskan ke router tool dinamis & jalur cepat lokal.
- [x] **#4 Penyedia Konteks di Modul Utama** — `home`, `notes` (seleksi & blok aktif, aman kunci), `dompet` (tab/periode/mata uang, aman AES-GCM), `ritme` (tab/tanggal/slot, aman AES-GCM), `zine` (halaman/panel/balon aktif/tab), `musik` (lagu aktif & efek), `foto` (proyek & tab efek), `pixel` (proyek & ukuran/layer).
- [x] **#5 Bottom Sheet "Asisten Cepat" Kontekstual (`docs/asisten/overlay-cepat.js`, `docs/styles/asisten-overlay.css`)** — overlay tanpa pindah layar, *pill* konteks yang bisa dilepas, *quick chips* adaptif per modul/objek, input teks + suara, Undo, tombol Back/Esc, dan pemicu topbar `#asisten-cepat-btn`.
- [x] **#6 Omnibar AI di Command Palette (`docs/core/palette.js`, `docs/app.js`)** — mengenali perintah natural & pertanyaan terbuka langsung di `Ctrl/⌘+K` dengan opsi eksekusi 1-ketuk atau lanjut ke Asisten Cepat.

## Batch 2 — Interaksi Instan, Suara, Kapsul Karakter & Aksi Sebaris
- [x] **#7 Hold-to-Talk Suara pada Tombol `+` (`#fab` & `#fab-bnav`)** — ketuk biasa tetap membuka `#sheet`, tekan tahan membuka Asisten Cepat dalam mode rekam suara langsung (`suara.js`) dan otomatis memproses hasil dikte.
- [x] **#8 Kapsul Karakter Mengambang (*Edge-Docked Mini-Bubble*)** — kapsul opsional ber-ikon/karakter aktif, bisa digeser & menempel di tepi layar, simpan posisi, otomatis menyusut di kanvas lega (`zine`, `foto`, `pixel`), dan bisa dimatikan penuh.
- [x] **#9 Aksi Kontekstual Terapkan Langsung (*Inline Action Preview*)** — dari Asisten Cepat pada seleksi teks Catatan atau balon dialog Zine, tampilkan pratinjau hasil (*Terapkan / Batal* + Undo) langsung di objek aktif tanpa berpindah layar.
- [x] **#10 Sakelar Pengaturan, Mode Tenang & i18n Penuh (ID/EN/JA)** — preferensi *"Kapsul asisten mengambang"* & *"Konteks layar otomatis"* tersimpan lokal, hormati Mode Ringan / *Reduced Motion*, dan kunci EN/JA simetris 100%.

## Batch 3 — Integrasi OS Android (APK Native) & Uji Regresi End-to-End
- [x] **#11 Android Quick Settings Tile "Tanya Hara" (`AsistenTileService.java`)** — panggil overlay Asisten Cepat langsung dari panel Quick Settings Android di atas aplikasi lain.
- [x] **#12 Launcher App Shortcuts & Intent Deep-Link (`shortcuts.xml`, `AndroidManifest.xml`, `MainActivity.java`)** — pintasan tekan-tahan ikon Hara (*Tanya Hara*, *Catat Suara*, *Catat Dompet*), jembatan `MainActivity` → `window.__haraAksiCepat`, serta suite uji `tools/uji/asisten-realtime.mjs`.

---

## Status Pelaksanaan
- **Batch 1:** selesai
- **Batch 2:** selesai
- **Batch 3:** selesai
