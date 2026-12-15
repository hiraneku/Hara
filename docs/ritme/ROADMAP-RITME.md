# Roadmap Pengembangan Ritme Harian (Kebiasaan & Jurnal Mood)

Status dasar (MVP): **Selesai** (commit `6eb3517`) — check-in 5 detik (mood, energi 1–5, 8 tag aktivitas, 1 baris catatan), streak manusiawi (`1–7×/minggu`), Mode Hari Istirahat/Sakit, heatmap 26 minggu, korelasi lokal dengan sesi Fokus Beranda, ekspor CSV aman & cadangan JSON, tool observasi Asisten Hara (`ritme_ringkas`), sinkron 2 arah ke Beranda Bento, i18n EN/JA.

Prinsip pengerjaan di setiap tahap:
- 100% offline-first, lokal, privat, dan hangat (tanpa gamifikasi berisik atau rasa bersalah).
- Migrasi skema aman ke belakang (data lama & sinkron Beranda Bento tetap kompatibel).
- Aksesibel (label teks + warna, navigasi keyboard, *reduced motion*), responsif mobile-first, tema terang/gelap selaras token Hara.
- Simetri i18n penuh Indonesia / Inggris / Jepang (`tools/uji/bahasa.mjs`).
- Teruji unit & integrasi jsdom (`tools/uji/ritme.mjs`).

---

## Batch 1 — Fondasi Cerdas & Analitik Visual (SELESAI)
- [x] **#1 Rutinitas Pagi / Siang / Malam + Kebiasaan Terukur & *Avoid***: Pengelompokan waktu (`pagi/siang/malam/kapan`), tipe kebiasaan (`cek`, `ukur` dengan `+1`/`-1` & target satuan, `hindari`), jadwal hari aktif (`Sen–Min`), dan arsip non-destruktif.
- [x] **#2 Multi Check-in Pagi–Siang–Malam & *Energy Curve***: Banyak check-in dalam satu hari tanpa saling menimpa (`checkins[]`), serta grafik SVG kurva ganda Mood & Energi (`7 / 30 / 90` hari).
- [x] **#3 Tag Kustom & Korelasi Tag → Mood/Energi (*Pattern Finder*)**: Tambah/hapus tag aktivitas sendiri, serta analitik lokal otomatis pengaruh tiap tag terhadap rata-rata mood & energi.
- [x] **#4 Filter Heatmap per Kebiasaan + *Year in Pixels***: Filter heatmap (semua atau per kebiasaan, `26/52` minggu, label bulan & hari), serta matriks tahunan **Year in Pixels** (12 bulan × 31 hari).
- [x] **#5 Brankas AES-256, Pulihkan JSON & Undo**: Enkripsi PBKDF2 + AES-GCM 256-bit (auto-lock, ganti frasa sandi, cadangan JSON terenkripsi), tombol **Pulihkan JSON**, dan Undo/Redo 20 langkah + tombol *Urungkan* di toast.

## Batch 2 — Refleksi Mendalam, Perawatan Diri & Kebiasaan Adaptif (SELESAI)
- [x] **#6 Prompt Refleksi & Syukur Otomatis (*Gentle Check-in*)**: Pertanyaan mikro-jurnal kontekstual (mood/waktu), mode Jurnal Syukur 3 baris opsional, dan tombol **Lanjutkan ke Catatan Hara**.
- [x] **#7 Target Adaptif & Kuota Hari Istirahat yang Sehat**: Deteksi beruntun mood `Lelah` → tawarkan *mode lembut*, serta saran otomatis perkecil/naikkan target mingguan dari performa 3–4 minggu.
- [x] **#8 Pencarian, Filter Riwayat & *On This Day***: Cari teks refleksi, filter per mood/energi/tag, dan kartu **Di Tanggal Ini** (7/30/365 hari lalu).
- [x] **#9 Ritual Pernapasan & Pemulihan 1 Ketuk**: Panduan napas SVG lembut (*Box Breathing 4-4-4-4* / *4-7-8*) saat mood `Lelah` atau energi `≤2`, dengan pintasan Ambience Hara.
- [x] **#10 Pencapaian Lembut (*Milestones*) & *Weekly Review***: Tonggak tenang tanpa suara berisik dan ringkasan otomatis minggu ini vs minggu lalu.

## Batch 3 — Ekosistem Hara & Kecerdasan Lintas Modul (SELESAI)
- [x] **#11 Korelasi Lintas Modul Hara (100% Lokal)**: Ritme ↔ Dompet (opt-in & menghormati kunci AES-256), Ritme ↔ Kalender & Tugas (jumlah tugas selesai per level energi), Ritme ↔ Fokus & Musik.
- [x] **#12 Widget Ritme di Beranda Bento & *Quick Check-in***: Progres kebiasaan hari ini, `+1` cepat untuk kebiasaan terukur, dan badge *mode istirahat*.
- [x] **#13 Asisten Hara: Tulis Check-in (`ritme_catat`) & Refleksi Mingguan**: Tool tulis dengan konfirmasi 1 ketuk & Undo, serta tombol **Salin Ringkasan Mingguan (Markdown)** / kirim ke Catatan Hara.
- [x] **#14 Impor CSV, Aksesibilitas Keyboard & *Reduced Motion***: Impor CSV Ritme, pintasan keyboard (`1–5` pilih mood, `Alt+S` simpan), dan hormati `prefers-reduced-motion`.
