# Roadmap Studio Zine & Komik

Peta jalan pengembangan bertahap untuk **Studio Zine & Komik** (`docs/zine/`) di Hara.

## Prinsip & Standar Setiap Batch
- 100% **offline-first** (tanpa library eksternal baru / tanpa kirim data keluar).
- Migrasi skema mundur-kompatibel (`VERSI_SKEMA_ZINE`).
- Mendukung tema terang & gelap Hara (`var(--*)`), responsif mobile-first, WCAG, & `prefers-reduced-motion`.
- Terjemahan simetris `docs/core/bahasa-en.js` & `docs/core/bahasa-ja.js`.
- Teruji unit & integrasi jsdom (`tools/uji/zine.mjs`).

---

## Batch 1 — Fondasi Studio Pro & Penyimpanan Besar (SELESAI)
- [x] **#1 Penyimpanan IndexedDB + Rak Proyek Zine**: penyimpanan proyek & gambar kapasitas besar (`hara-zine-v1` + fallback `localStorage` & auto-migrasi v1), auto-kompres unggahan besar, Undo/Redo hemat RAM (interning gambar), serta **Rak/Switcher Proyek** (baru, duplikat, ganti, hapus, cari).
- [x] **#2 Kontrol Panel Lanjutan**: tukar isi antar panel (*swap*), balik horizontal/vertikal (*flip*), rotasi halus, *cover/contain*, gaya bingkai tinta (*solid*, *ganda*, *sketsa tangan*, *tanpa tepi/bleed*), plus tata letak **4-Koma Jepang**, **Splash + Inset**, dan **Panel Diagonal**.
- [x] **#3 Inspektor Balon Lengkap & Fix Font Canvas**: buka `lebar`, `warnaBg`, `warnaTeks`, preset font asli Canvas 2D (fix `var(--sans)`), bayangan, tebal garis, **Duplikat**, **Naik/Turun Lapisan**, tarik **ujung ekor balon**, dan hit-test akurat sesuai ukuran teks.
- [x] **#4 Manajemen Halaman Penuh**: urutkan ulang halaman (`←`/`→`), **nomor halaman otomatis** (lewati sampul), jenis halaman (*Sampul / Isi / Penutup*), serta desain *header* **Cover Zine** (judul, subjudul, edisi, penulis).
- [x] **#5 Mode Baca & Arah Baca (LTR / Manga RTL / Webtoon)**: pratinjau penuh tanpa chrome editor (**Geser**, **Spread 2-Halaman**, **Webtoon Scroll**), arah baca kanan-ke-kiri untuk manga, dan pintasan keyboard (`←`/`→`, `Ctrl+Z/Y`, `Delete`, panah geser balon).

## Batch 2 — Efek Komik Autentik & Alat Cetak *Real Zine* (SELESAI)
- [x] **#6 Generator *Speedlines*, *Focus Burst* & Tekstur Kertas**: garis kecepatan radial/horizontal opsional per panel, *grain* kertas koran/risograph, dan mode **Risograph Dual-Tone**.
- [x] **#7 Upgrade Filter Panel & Pratinjau Mini**: tambah **Halftone Warna (CMYK)**, **Posterize Manga**, **Duo-Tone**, slider intensitas kontras/threshold, serta pratinjau mini filter.
- [x] **#8 Stiker Vektor Komik & Lapisan Sketsa/Tinta Bebas**: paket stiker vektor (bintang burst, hati, tanda seru/tanya, garis emosi, *washi tape*) + kanvas corat-coret tipis per panel (spidol/pensil/penghapus).
- [x] **#9 Imposition Lipat *Mini-Zine 8 Halaman* (1 Lembar A4)**: susun 8 halaman otomatis ke 1 lembar A4 siap cetak, gunting tengah, dan lipat jadi buku saku, lengkap dengan garis lipat, *crop marks*, & rotasi 180°.
- [x] **#10 Template Narasi & Preset Edisi Siap Pakai**: *Daily Diary Zine*, *Trip Photo Zine*, *Komik 4-Koma*, *Review Kafe/Buku*, dan *Manifesto Mini*.

## Batch 3 — Ekosistem Hara, Asisten Storyboard & Ekspor Pro (SELESAI)
- [x] **#11 Jembatan Catatan / Ritme → Storyboard Komik**: pecah teks Catatan Hara atau refleksi Ritme Harian menjadi draf halaman + panel + balon narasi/dialog.
- [x] **#12 Asisten Hara (`zine_ringkas` & `zine_buat_skrip`)**: ringkas proyek zine aktif & rancang alur 4–8 panel / draf dialog (konfirmasi 1 ketuk & Undo).
- [x] **#13 Ekspor Pro (`.cbz`/ZIP, JSON Cadangan, Cetak PDF + *Crop Marks*)**: generator ZIP *stored* murni untuk `.cbz`, ekspor/pulihkan proyek `.json`, opsi DPI/kualitas PDF + *crop marks* & *bleed*, serta kirim sampul ke Catatan Hara.
- [x] **#14 Widget Beranda, Aksesibilitas & Audit Akhir**: pintasan **Lanjutkan Zine** di Beranda Bento, audit ikon sprite & i18n EN/JA simetris, `prefers-reduced-motion`, dan upgrade penuh `tools/uji/zine.mjs` (loader `?v=` + uji komprehensif).
