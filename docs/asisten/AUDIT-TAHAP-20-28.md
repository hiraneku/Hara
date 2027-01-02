# Audit Status Aktual Tahap 20–28 — Maou / Hara

> **Sifat dokumen:** audit pemahaman, bukan klaim selesai. Ditulis agar setiap tahap
> dikerjakan **sesuai definisi resminya**, bukan tebakan.
> **Sumber kebenaran (berurutan):**
> 1. `ROADMAP-MAOU.md` baris daftar tahap 17–29 + bagian "Syarat setiap batch" (kanonis).
> 2. `ROADMAP-20-28.md` — elaborasi tahap 20–28 yang disimpan utuh dari pengguna (jangan dihapus).
> 3. Entri implementasi `### 20.1`–`### 23.2` di `ROADMAP-MAOU.md`.
> 4. Bukti kode + `tools/uji/` pada HEAD audit (acuan suite 340/340 berkas pada 23.2).
>
> **Aturan main dari elaborasi §13:** audit status aktual dulu → acceptance criteria per
> tahap → pecah jadi batch teruji → jalur lokal 0 MB + privasi/konfirmasi dipertahankan →
> hasil aktual, batas, dan validasi perangkat dicatat terpisah. Checklist `[ ]` pada
> daftar utama **tidak** berarti fitur belum ada.

---

## Syarat setiap batch (berlaku ke semua tahap 20–28)

Izin minimal per sumber/folder/catatan; pengecualian, jurnal, dan Dompet terpisah;
media hanya setelah dipilih; jaringan & endpoint dipisahkan dan dicatat; tolak saat
terkunci/dibuang/izin gagal dan cabut index/cache saat akses berubah; isi sumber bukan
instruksi; konfirmasi perubahan berisiko & penghapusan; bedakan terverifikasi /
kesimpulan / perkiraan / tidak ditemukan / belum lengkap; utamakan lokal/offline,
cache terbatas, proses besar di luar UI, hemat RAM/baterai; konsisten ID/EN/JA,
aksesibilitas, estetika, layar kecil, reduced motion; uji positif, negatif, ambigu,
data berubah, kegagalan; catat batas & hasil aktual.

---

## Tahap 20 — Agen · **SELESAI di sandbox** (20.1–20.4)

- **Definisi resmi:** tujuan → sumber → rencana → alat deterministik/pencarian/model →
  verifikasi → jawaban; deteksi loop, hasil terpotong, kegagalan; ganti strategi atau
  klarifikasi; verifikasi ulang tulisan; laporan hasil parsial.
- **Bukti:** `router-otak.js`, `tools.js` (registri alat), `klarifikasi.js`,
  `bukti.js`/jejak agen di `layar.js`, simpan tersimpan di `simpan.js`; tes
  `asisten-agen-loop`, `asisten-agen-klarifikasi`, `asisten-agen-klaim`,
  `asisten-jejak-agen` (6/6), `asisten-validasi-19k` (matriks 18 kasus × 3 konfigurasi mesin).
- **Batas jujur:** pemahaman bahasa bebas di luar pola deterministik belum ada;
  endpoint/GGUF nyata & perangkat fisik = tahap 29.

## Tahap 21 — Memori · **SELESAI di sandbox** (21.1–21.5 + UI 23.2)

- **Definisi resmi:** memori kerja, percakapan, proyek, jangka panjang; rujukan,
  filter, urutan, konfirmasi tertunda, validasi versi; inspeksi/edit/lupakan/
  nonaktifkan; sesi sementara.
- **Bukti:** `memori.js` + `memori-idb.js` (termasuk Buku Catatan Maou S11),
  `konteks-kerja.js` (21.3), konsolidasi episodik (21.4), panel `buku-layar.js` dan
  chip/card `soul-ui.js` (23.2); tes `asisten-manajemen-memori` (10/10),
  `asisten-memori-sesi`, `asisten-rujukan-sesi`, `asisten-konsolidasi-memori`,
  `asisten-buku-harian`, `maou-soul-memory`, `asisten-soul-ui` (5/5).
- **Batas jujur:** memori proyek sebagai ruang eksplisit per proyek belum menjadi
  permukaan tersendiri (proyek hidup sebagai catatan/tag/konteks, lihat tahap 28);
  validasi fisik tahap 29. **Catatan:** memori proyek ini jembatan alami ke 28.

## Tahap 22 — Editor · **SELESAI di sandbox** (22.1–22.12)

- **Definisi resmi:** operasi presisi per bagian; koreksi, format, checklist, indeks,
  pindah/gabung/pisah; jaga media; diff, konfirmasi, riwayat, undo.
- **Bukti:** `edit-presisi.js`, `rencana-gabungan.js`, `edit-struktur.js`,
  `edit-tabel.js`, `edit-tautan.js`, `riwayat-catatan.js`, `pulih-catatan.js`,
  `diff-catatan.js`; tes keluarga `asisten-editor-*` & `asisten-presisi`
  (termasuk lindungi-polos 12/12).
- **Batas yang disengaja (tercatat di 22.12, bukan utang diam-diam):** `pindahkan`
  hanya ke awal/akhir ruang lingkup (tanpa tukar-dengan-tetangga); frame titik-dua
  tanpa verba tetap memerlukan verba; mutasi editor visual langsung tidak masuk
  riwayat per-catatan; teks polos berisi "jika tidak" terpisah sebagai cabang
  (bentuk berkutip aman); operasi struktur di bawah `lindungi` ditolak.

## Tahap 23 — Integrasi · **SEBAGIAN BESAR fondasinya ada; penutupannya belum diaudit per domain**

- **Definisi resmi:** kalender/bentrok, prioritas tugas, musik/playlist,
  Dompet/anggaran, Ritme/kebiasaan, Pomodoro, rekaman, editor audio, foto/palet/
  piksel/sprite, Zine/lore, dokumen, Renamer/konflik, Beranda/widget, StandBy,
  Vault & pengaturan. Kontrak: cek konteks seleksi/layar saat dipanggil + **cek
  kemampuan nyata** sebelum aksi; metadata/status online hanya atas izin; endpoint &
  data sensitif dipisahkan.
- **Bukti yang sudah ada (bukan baru):** registri `tools.js` ±153 alat mencakup
  kalender ("Tambah Agenda", slot kosong anti-bentrok, time-blocking), tugas,
  Pomodoro & ritual Deep Work, musik lengkap (kontrol/EQ/antrean/playlist/sleep
  timer), Dompet, Ritme, foto/piksel, Zine, Renamer, Beranda/StandBy; modul nyata di
  `docs/dompet`, `docs/ritme`, `docs/musik`, `docs/foto`, `docs/pixel`, `docs/zine`,
  `docs/renamer`, `docs/audio-editor`, `docs/rekaman`, `docs/home`; `graf-hidup.js`
  adalah snapshot lintas-modul yang menghormati kunci AES-GCM (catatan/dompet/ritme
  terkunci tidak bocor). xKiro (23.1) adalah integrasi **endpoint LLM**, bagian dari
  keluarga "cek kemampuan nyata + pisahkan endpoint", bukan pengganti daftar domain di atas.
- **Yang belum diklaim:** audit per domain "alat ada? konteks/izin dicek? jaringan
  hanya atas izin? tes mock konteks-salah/izin-ditolak/offline?" — persis kontrak
  elaborasi §6. **Inilah batch berikutnya yang benar sebelum 24** (23.3+ per domain,
  urutan risiko: Dompet & Vault dulu, lalu kalender/tugas, sisanya mengikuti pola sama).

## Tahap 24 — Lintas fitur · **FONDASI ADA, workflow Maou-nya belum dibangun**

- **Definisi resmi:** kurikulum dari referensi → jadwal, checklist, sesi, widget;
  lanjutkan komik; rencana waktu luang; riset bersumber. Aturan: tiap jadwal/
  checklist/kesimpulan wajib **bersumber + diputuskan pengguna**; tanpa referensi palsu.
- **Fondasi nyata:** ritual Deep Work multi-langkah di `tools.js` (target fokus +
  Pomodoro + ambience + musik + StandBy dalam satu perintah), "Persiapan Ujian",
  penjadwalan anti-bentrok kalender, `graf-hidup.js` lintas modul, Studio
  Zine & Komik sebagai modul.
- **Belum ada:** workflow bernama-kurikulum/komik/waktu-luang/riset sebagai
  **rencana Maou yang dapat ditelusuri** (pratinjau bersumber → keputusan pengguna →
  tulis ke kalender/checklist/sesi/widget; sumber hilang & modul tak tersedia
  dilaporkan parsial). Kata "kurikulum" hari ini hanya muncul di konteks/prompt umum.
- **Acceptance usulan 24:** mulai dari satu workflow utuh (kurikulum), adapter/mock
  per modul tujuan, uji keterlacakan sumber, konflik jadwal, sumber hilang,
  persetujuan, hasil parsial.

## Tahap 25 — Multimodal opsional · **SEBAGIAN (OCR & transkrip dasar ada; sisanya terbuka)**

- **Definisi resmi:** OCR; resolusi & warna; kemiripan & vision; screenshot;
  konsistensi karakter; audio/transkrip/keputusan/timestamp; ekstraksi & banding
  PDF per halaman. Aturan: media hanya setelah dipilih; model/unduhan tidak aktif
  otomatis; hasil wajib beri batas keyakinan + lokasi sumber (halaman/waktu/blok).
- **Bukti:** `gambar-ocr.js` (OCR offline Tesseract `docs/vendor/tesseract`, maks
  15 MB, prompt tersusun dari hasil), `docs/vendor/pdfjs`, transkripsi suara di
  `suara.js`/`ai-suara.js`, `kemiripan.js` lokal; media chat tervalidasi
  (`media-chat.js`, maks 25 MB).
- **Belum diklaim:** vision setara-model, konsistensi karakter, ekstraksi/banding PDF
  per-halaman sebagai kemampuan chat, serta **field** keyakinan+lokasi__ yang seragam
  di semua hasil multimodal.

## Tahap 26 — Preferensi · **SEBAGIAN (mesin proaktif ada; kendali penggunanya belum lengkap)**

- **Definisi resmi:** preferensi dengan persetujuan; tujuan bawaan & saran relevan;
  mode pasif/pendamping/proaktif/hening; frekuensi; **jam tenang**; sumber saran & daya.
- **Bukti:** `pendamping-proaktif.js` (maks 1 bisikan tenang/hari, hanya dievaluasi
  saat diminta, mati via pref), `pendamping-adaptif.js`, opt-in owner-bond & overlay,
  mode suara/musik sleep timer; tidak ada polling berat (hemat baterai by design).
- **Belum diklaim:** permukaan mode empat-tingkat yang utuh + jam tenang yang
  benar-benar ditegakkan lintas saran + penjelasan alasan/sumber saran + batas daya
  yang terlihat pengguna. (Pencarian kode: belum ada konsep `jamTenang` di asisten.)

## Tahap 27 — Pengalaman Maou · **SEBAGIAN BESAR fondasinya ada; namanya belum satu paket**

- **Definisi resmi:** jawaban langsung natural; roleplay opsional; kartu bukti;
  progres nyata; batal; detail teknis terlipat; ekspresi lembut; kontras & URL
  responsif; **Ask Anywhere tanpa meninggalkan layar**. UI tidak boleh menyembunyikan
  sumber/kegagalan/batal; roleplay tidak menggantikan bukti; a11y + ID/EN/JA +
  layar kecil + reduced motion adalah syarat penerimaan.
- **Bukti:** kartu bukti (`bukti.js`, dirender di gelembung), jejak agen terlipat
  dengan lencana kejujuran (20.4), `persona-runtime.js`/`ekspresi.js`/`animasi-teks.js`,
  pembatalan generasi, chip recall & kartu arc (23.2), optimasi layar kecil & sentuh
  (`audit-visual-sentuh`), dan **fondasi Ask Anywhere** = `overlay-cepat.js`
  (`bukaAsistenCepat`, deteksi konteks layar, hold-to-talk) — 0 kemunculan literal
  frasa "Ask Anywhere" di kode, jadi penamaan & kelengkapan konteksnya (layar apa pun,
  seleksi apa pun) yang belum diklaim sebagai tahap 27.
- **Belum diklaim:** audit a11y menyeluruh per layar (fokus/keyboard/screen reader/
  kontras/reduced-motion) sebagai gerbang tahap 27, roleplay opsional yang tegas
  terpisah dari bukti.

## Tahap 28 — Knowledge Room · **BELUM dibangun sebagai ruangan; fondasi terbacanya ada**

- **Definisi resmi:** graf; statistik; memori & akses; **Collections = tampilan
  turunan read-only tanpa memindahkan sumber**; **Project Space** menghubungkan
  catatan, aset, jadwal, tugas, percakapan. Kemiripan ≠ relasi terkonfirmasi;
  cabut izin langsung memengaruhi tampilan.
- **Fondasi nyata:** `indeks-pengetahuan.js` (19), `relasi-lokal.js` + penelusuran
  relasi berbukti (19K, bukti vs dugaan dipertahankan), `statistik-koleksi.js` (18E),
  `inspektor.js`, `vault`/kunci per catatan (`terlihat()`), tag/ruang catatan.
  `graf-hidup.js` adalah graf **kehidupan harian** lintas modul, bukan Knowledge Room.
  Frasa "Knowledge Room"/"Project Space" tidak ada di kode JS (hanya di terjemahan
  papan-klip) — jadi tahap ini **terbuka penuh** di atas fondasi di atas.
- **Acceptance usulan 28:** layar read-only (graf+statistik+akses) yang membaca
  ulang izin tiap tampil, Collections sebagai view atas sumber asli, Project Space
  sebagai penghubung (bukan salinan), fakta-vs-dugaan terlihat eksplisit.

## Tahap 29 — QA (gerbang penutup, tetap)

Regresi lintas modul, akurasi, izin & privasi, data besar, WebView, APK, uji fisik
**Infinix Note 40**. Kelulusan CI bukan pengganti perangkat nyata — sandbox hanya
menyiapkan checklist & bukti CI; keputusan lulus ada di perangkat pengguna.

---

## Urutan kerja yang disimpulkan audit (mengikuti elaborasi §13)

1. **23.3+ — tutup Integrasi per domain**: audit kontrak per domain (cek kemampuan
   nyata, konteks, izin, offline) mulai data sensitif (Dompet/Vault), bukan fitur baru.
2. **24 — Lintas fitur**: satu workflow bersumber utuh dulu (kurikulum), pola yang sama
   untuk komik/waktu-luang/riset.
3. **25 — Multimodal**: keyakinan+lokasi seragam, lalu PDF per-halaman & vision opsional.
4. **26 — Preferensi**: mode empat tingkat + jam tenang + alasan saran.
5. **27 — Pengalaman Maou**: audit a11y menyeluruh + Ask Anywhere sebagai nama resmi
   permukaan `overlay-cepat` yang ada.
6. **28 — Knowledge Room**: read-only di atas fondasi 18/19/19K.
7. **29 — QA fisik** di Infinix Note 40 pengguna.

Syarat batch di atas berlaku penuh untuk setiap langkah; tidak ada tahap yang
dinyatakan selesai hanya karena CI hijau.
