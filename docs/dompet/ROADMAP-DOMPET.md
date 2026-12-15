# Roadmap Pengembangan Dompet Pribadi & Pelacak Langganan

Status dasar (MVP): **Selesai** (commit `6eb3517`) — input kilat 1 baris, OCR struk lokal, pelacak langganan + sinkron Kalender Hara, ringkasan SVG arus kas/donut, anggaran bulanan, privasi sensor nominal, multi-mata uang tampilan, ekspor/impor CSV aman, Brankas AES-GCM 256-bit, tool observasi Asisten Hara (`dompet_ringkas`), i18n EN/JA.

Prinsip pengerjaan di setiap tahap:
- 100% offline-first, lokal, dan privat (data sensitif ikut terenkripsi saat Brankas aktif).
- Migrasi skema aman ke belakang (data lama tidak pernah hilang).
- Aksesibel (label teks + status bukan warna saja), responsif mobile-first, tema terang/gelap selaras token Hara.
- Simetri i18n penuh Indonesia / Inggris / Jepang (`tools/uji/bahasa.mjs`).
- Teruji unit & integrasi jsdom (`tools/uji/dompet.mjs`).

---

## Batch 1 — Fondasi Inti Paling Terasa (SELESAI)
- [x] **#1 Multi-Kantong / Akun & Transfer Antar-Akun**: Tunai, Bank, E-Wallet, Tabungan + akun kustom (saldo riil per kantong, transfer tidak dihitung sebagai pemasukan/pengeluaran).
- [x] **#2 Siklus Gajian Kustom**: Atur tanggal awal bulan finansial (`1–28`, mis. `25 → 24`) yang otomatis menggerakkan ringkasan saldo, grafik arus kas, anggaran, dan *Safe-to-Spend*.
- [x] **#3 Chip Cepat Favorit & Auto-Saran**: Tombol 1 ketuk yang dipelajari otomatis dari transaksi yang paling sering dicatat.
- [x] **#6 Angka *Safe-to-Spend* Harian**: `(Anggaran/saldo efektif − sisa langganan belum jatuh tempo) ÷ sisa hari periode` langsung di kartu hero.
- [x] **#8 Deteksi "Bocor Halus", Anomali Kenaikan & Anti-Duplikat**: Cluster transaksi kecil, lonjakan kategori ≥25% dibanding rata-rata 3 periode lalu, serta peringatan duplikat sebelum simpan.
- [x] **#12 Peningkatan Brankas AES-256 & Data**: Cadangan JSON terenkripsi (`buatCadanganTerenkripsi`/`bukaCadanganTerenkripsi`), auto-lock saat tidak aktif (`0/5/15/30` menit), ganti frasa sandi langsung, serta Undo/Redo multi-langkah + tombol *Urungkan* di dalam toast.

## Batch 2 — Analitik Lanjut, Langganan Pro & Target (SELESAI)
- [x] **#4 Kategori Kustom & Tag Bebas (`#liburan`, `#proyek`)**: Tambah/ubah/hapus kategori kustom (nama, ikon, warna) dan filter/rekap per tag.
- [x] **#7 Kalender *No-Spend Day* & Tren 6–12 Bulan**: Mini kalender pengeluaran + rekor hari hemat + grafik tren 6–12 bulan & *Savings Rate*.
- [x] **#9 Mode Evaluasi Langganan, *Free Trial* & Riwayat Harga**: Label *Wajib/Opsional*, pengingat H-1 masa coba gratis, histori perubahan harga, dan kalkulator "kalau berhenti ini hemat berapa/bulan & tahun".
- [x] **#10 Target Tabungan (*Sinking Funds*)**: Kantong tujuan (Dana Darurat, HP, Liburan), setor 1 ketuk, progress bar, dan estimasi bulan tercapai.
- [x] **#11 Cicilan, Utang & Piutang**: Catat sisa cicilan/pinjaman, tombol bayar 1×/lunas (otomatis buat transaksi), dan opsi sinkron pengingat ke Kalender Hara.

## Batch 3 — Ekosistem Hara & Kemampuan Pro (SELESAI)
- [x] **#5 Lampiran Foto Struk**: Simpan gambar struk terkompresi di IndexedDB (`docs/dompet/struk-db.js`, ikut terenkripsi AES-GCM saat Brankas aktif) dengan pratinjau ringan & pembersihan otomatis saat transaksi dihapus.
- [x] **#13 Multi-Mata Uang per Transaksi & Wizard Impor CSV Fleksibel**: Kurs manual offline per mata uang (`kursManual`) + pemetaan kolom otomatis dari mutasi bank/e-wallet (`debet`/`kredit`/`nominal`) + pratinjau anti-duplikat.
- [x] **#14 Widget Dompet di Beranda Bento, Asisten Catat Transaksi & Salin Ringkasan**: Kartu ringkas opsional di Beranda (*Safe-to-Spend*, H-3 langganan, sensor nominal/status kunci), pencatatan transaksi lewat Asisten Hara (`dompet_catat`) dengan konfirmasi wajib & undo, salin ringkasan rapi ke papan klip/Catatan Hara, serta ekstraksi daftar item OCR struk.
