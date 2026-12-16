# Roadmap & catatan rilis — Hara

> **Arsip per ronde.** Status dan keputusan di bawah berlaku saat ditulis,
> bukan daftar pekerjaan aktif. Implementasi berikutnya mencakup Asisten AI,
> widget Android, kalender, tabel dengan rumus, serta riwayat dan diff.
> Lihat [README](README.md) dan [registrasi modul](docs/app.js) untuk kondisi sekarang.

## Bagian A — prioritas cepat (SELESAI)
- [x] A1. Atur ukuran teks saat membaca (A−/A+) — 15–24px, tersimpan, mode baca & tulis
- [x] A2. Mode fokus/zen (tulis tanpa gangguan) — Esc / bulatan kanan-bawah untuk keluar
- [x] A3. Cari di dalam catatan (find-in-note, mode baca) — sorot semua + lompat hasil
- [x] A4. Semat/pin catatan ke atas daftar — menu ··· + tombol pin di baris
- [x] A5. Bagikan catatan (Web Share + salin) — lewat menu ···
- [x] A6. Pilih warna aksen di Pengaturan — 5 pilihan, terang & gelap

## Bagian B — organisasi & produktivitas
- [x] B7. Urutkan & filter daftar catatan (terakhir diedit / dibuat / A–Z / per-tag)
- [x] B8. Daftar isi otomatis dari heading, ketuk untuk lompat
- [x] B9. Tenggat pada todo → muncul di layar Tugas/Reminder
- [x] B10. Tag berwarna (label)
- [x] B11. "Jadikan templat" dari catatan yang sedang dibuka
- [x] B12. Catatan harian / jurnal (tombol catatan hari ini)
- [x] B13. Aksi cepat "/" tambahan

## Bagian C — gambar & media
- [x] C14. Ganti gambar (tanpa mengubah posisi/ukuran/rotasi)
- [x] C15. Sisipkan ulang gambar dari galeri catatan
- [x] C16. Thumbnail gambar di daftar catatan
- [x] C17. Pilihan mutu/kompresi gambar di Pengaturan (hemat/seimbang/tinggi/tanpa kompresi) — berlaku untuk sisipan baru

## Bagian D — ketenangan pikiran & keandalan
- [ ] D18. Riwayat versi catatan (snapshot lintas sesi) — tidak perlu dulu (keputusan pengguna)
- [x] D19. Kunci catatan per-catatan (PIN 1–4 digit; sidik jari perangkat bila lupa PIN)
- [x] D20. Tombol "Unduh cadangan" di Pengaturan
- [x] D21. Sapuan hapus/arsip di daftar catatan

## Bagian E — lebih besar (nanti)
- [ ] E22. Sinkronisasi antar-perangkat (WebDAV/Drive/server)
- [ ] E23. Tabel — SEBAGIAN. Blok tabel dasar (tambah/hapus baris & kolom, navigasi Tab) sudah ada dan bisa disisipkan lewat menu `/`. Belum diuji di perangkat; fitur lanjutan belum diputuskan.
- [ ] E24. Widget / pintasan layar kunci

## Bagian F — ronde 7 (SELESAI)
- [x] F25. Pilih banyak catatan: tahan-lama di baris, bilah mini, aksi sekaligus (semat/arsip/hapus)
- [x] F26. Pencarian lebih tajam: operator tag:/judul:, sorot hasil, riwayat pencarian
- [x] F27. Bilah format di atas teks yang disorot (tebal/miring/sorot/kode/warna/tautan/hapus format)

## Bagian G — ronde 8 (SELESAI)
- [x] G28. Tempel dari luar aplikasi ikut mekanik: "1. / 2. / 3." jadi daftar bernomor,
      butir & to-do, heading, kutipan, callout, pembatas, pagar kode ``` ```,
      dan tautan (https://…, www.…, surel, [teks](alamat), <alamat>) jadi tautan a.lk

## Bagian H — ronde 9 (SELESAI)
- [x] H29. Tempelan dari luar benar-benar berderet: batas baris ditentukan `<br>`
      DAN elemen blok di kedalaman mana pun (dulu `<div>1. a<br>2. b</div>` jadi
      satu baris "1. a 2. b"), kalimat yang sudah ada tidak ditelan jadi butir
      pertama ("…kalimat" + "1. Halo / 2. Dunia" → kalimat utuh, daftarnya di
      bawahnya bernomor 1-2), baris ber-markup tetap ikut mekanik (nomor tebal),
      daftar bersarang & indentasi `&nbsp;` jadi indentasi Hara, kotak centang
      dari halaman lain jadi to-do, dan baris tunggal berjenis di blok kosong
      langsung jadi blok jenisnya (seperti mengetik "1. ") sementara di tengah
      kalimat penandanya tidak dibuang.

## Bagian I — ronde 10 (SELESAI, bersih-bersih)
- [x] I30. Bersih-bersih repo: kode mati dibuang (19 ekspor/fungsi: `$`, `$$`,
      `isInggris`, `BUKA_TAGWARNA`, `fontLekat`/`adaPendingNone`/`modeBawaan`/
      `fontPerluKeluar`, `adaPendingHapusSorot`/`reBungkusSorotanLekat`/
      `sorotPerluKeluar`, `adaPendingHapus`/`modeBawaanWarna`/`reBungkusLekat`/
      `warnaPerluKeluar`, `varianJudulJurnalHari`, `bilaTenggat`, `tutupSwipe`,
      `kueriCariSekarang`), CSS mati (`.emb`, `.emb-h`, `.row-kunci`), dan 3 ikon
      SVG yang tak dirujuk (`i-tbl`, `i-restore`, `i-ul`).
- [x] I31. Berkas basi dihapus: `docs/BACKLOG-BAR.md` (statusnya bertentangan
      dengan isinya), `docs/deploy/github-pages-workflow.yml` (menunjuk branch
      lama + folder `docs/prototype` yang sudah tidak ada), `docs/demo-zona.html`
      (halaman demo desain yang tak dirujuk).
- [x] I32. Dokumen yang salah diperbarui: peta folder `docs/ARSITEKTUR.md` (modul
      baru + aturan localStorage yang sebenarnya), `README.md` (status fitur),
      `docs/deploy/README.md` (angka aset & bagian Actions yang basi), dan tautan
      `prototype/index.html` di `docs/DESIGN.md` yang berkasnya sudah tidak ada.
- [ ] I33. Ditahan: dokumen rencana jangka panjang (`docs/PLAN.md`, `docs/NOTES.md`,
      `docs/DESIGN.md`, `docs/deploy/APK.md`) dan data terjemahan lama
      (`tools/en/*.json`) — dibiarkan sampai pengguna memutuskan.

## Bagian J — Modul Bulk Renamer (SELESAI)
- [x] J34. Modul Ganti Nama Massal (Bulk Renamer) local-first & touch-friendly:
      • Model data berkas & 8 tipe aturan transformasi (Cari & Ganti / Regex dengan capture group `$1/$2`,
        Sisip Awalan/Akhiran/Indeks, Penomoran Urut `01/001`, Ubah Huruf `kebab/camel/UPPER/lower`,
        Pangkas Karakter, Ekstensi Berkas, Pembersihan Cepat `%20` & karakter OS, Pola Token Dinamis `{date}_{name}_{num}`);
      • Live interactive preview dengan badge status (Siap, Sama, Konflik, Invalid) & pencarian hasil instan;
      • Deteksi tabrakan nama (name collision) otomatis dengan 3 strategi (Peringatkan, Auto-nomor `(1)`, Auto-nomor `_1`);
      • Keamanan OS: validasi Windows Reserved Names (CON, PRN, AUX, NUL), batas 255 karakter, dan larangan spasi/titik ujung;
      • Integrasi Web File System Access API (ganti nama native di disk) + Fallback Ekspor Arsip ZIP biner;
      • Preset resep bawaan + penyimpanan resep kustom pengguna (`localStorage`);
      • Full Undo / Rollback ganti nama;
      • Suite uji otomatis 78/78 hijau (`tools/uji/renamer-*.mjs`).


## Bagian M — ronde 12 (SEBAGIAN, bertahap)

> Keputusan pengguna (ronde 12): P5 ya · S6 ditunda sampai APK siap · MB3 kunci
> enkripsi = kunci acak yang dilindungi sidik jari perangkat, migrasi = sekali saat
> update dengan konfirmasi. Butir yang belum selesai ditandai di bawah.

### P · Perbaikan
- [x] P1. Toolbar mobile (≤ 640 px). Kendali baca (A−/A+, cari, cari & ganti, daftar
      isi, mode fokus) pindah ke menu ··· di header editor; baris lipat di atas judul
      dihapus. Bar format sembunyi saat keyboard tidak aktif (tidak ada fokus teks dan
      tidak ada menu terbuka), dan sembunyi saat menggulir ke bawah; muncul lagi saat
      menggulir ke atas atau saat fokus teks baru. Gulir yang terjadi tepat setelah
      mengetik diabaikan. Di layar lebar bar tidak berubah. Diuji di jsdom
      (`tools/uji/p-mobile-daftar.mjs`, P1a–P1n); **belum diuji di HP**.
- [~] P2. Undo, Redo, `/`, B, I tidak tampak. Penyebab paling mungkin: bar sudah
      tergulir ke kanan (kelima tombol itu ada di awal bar). Perbaikan: pudaran di
      tepi bar bila masih ada tombol tersembunyi, dan bar kembali ke ujung kiri setiap
      kali editor digambar (P2a). **Belum terverifikasi di perangkat**: sandbox tidak
      punya browser atau HP, jadi gejala asli belum direproduksi.
- [~] P3. Daftar catatan dirender bertahap: 40 baris per langkah, dengan tombol
      "Muat N lagi" dan pengamat (IntersectionObserver) di `#wrap`. Pilih semua dan
      hitungan memakai daftar penuh (`idDaftarNotes`), bukan baris di DOM. Render ulang
      tanpa `onBeforeLeave` (`go(v, {segar:true})`) agar mode pilih tidak dibatalkan.
      **Ini BUKAN virtualisasi DOM penuh** (K34): baris yang sudah dimuat tetap ada di
      DOM. Virtualisasi penuh butuh tinggi baris yang stabil dan uji gulir di perangkat,
      jadi ditunda. Diuji di jsdom (P3a–P3h).
- [x] P4. `npm test` paralel (`JOBS`, default 4) untuk semua 56 berkas. Ditambah
      `npm run test:cepat` (13 berkas murni tanpa jsdom, ±1 detik) dan
      `npm run test:ui` (43 berkas jsdom). Catatan: di sandbox 2 core, `npm test`
      tetap ±5 menit karena tes jsdom mendominasi (±530 detik serial). Pengurangannya
      butuh penulisan ulang tes jsdom yang berat, belum dikerjakan.
- [x] P5. `docs/PLAN.md` diperbarui: ditambah bagian "Stack nyata (dipakai sekarang)".
      Rencana awal tetap dibiarkan sebagai arsip, diberi penanda.

### S · Fitur pintar (lokal, tanpa cloud)
Logika murni di `docs/notes/pintar.js` (diuji `tools/uji/pintar.mjs`, 40 pengujian).
Integrasi di `docs/notes/pintar-aksi.js`, muncul di palette (Ctrl/⌘+K).
- [x] S1. Mirip dengan: catatan serupa, TF-IDF + kosinus. Hanya catatan yang terlihat
      (tidak terkunci) yang dipakai.
- [x] S2. Saran tag: kata khas catatan ini. Tombol "Tambah tag #…" menulis ke
      `tagsManual`. Tidak ada tampilan penerimaan/penolakan terpisah.
- [x] S3. Tangkap cepat: parser jam kini mengenali "jam 3 sore", "pukul 7.30",
      "7 malam", dan "12 pagi" (`bacaJam` di `pengingat.js`). Input lewat `prompt()`
      sederhana. **Belum:** tampilan input khusus. Diuji: parser di `pintar.mjs`
      (jam 3 sore → 15:00, 12 pagi → 00:00, 25.00 ditolak) dan alur palette di
      `pintar-ui.mjs` (prompt dibatalkan tidak membuat catatan).
- [x] S4. Tinjauan minggu ini: membuat catatan baru berisi tag paling aktif, jumlah
      catatan dibuat/diedit, tugas selesai, dan daftar terakhir diedit. Catatan
      terkunci dikecualikan.
- [x] S5. Ringkasan ekstraktif: 3 kalimat asli dari catatan, jadi catatan baru.
      **Ditolak untuk catatan terkunci** agar isinya tidak bocor ke catatan tak terkunci.
- [ ] S6. OCR foto (K14) dan dikte suara (K15). **Ditunda** sampai APK siap (keputusan
      pengguna).

### MB · Fitur modern (lanjutan dari E22–E24)
- [x] MB1. Kanban dan kalender dari properti catatan (K19). Kolom mengikuti properti
      apa pun (default `status`), urutan dari contoh, catatan tanpa nilai di "(kosong)".
      Kalender mulai Senin, sumbu default `tenggat` lalu `tanggal`. Pindah kartu
      mengubah satu properti. Hanya catatan terlihat. Diuji `papan.mjs` (35) dan
      `papan-ui.mjs`. **Belum diuji di perangkat.**
- [x] MB2. Tabel lanjutan: urut naik/turun per kolom (mengubah urutan baris, tersimpan),
      saring per kolom (hanya menyembunyikan baris, data utuh), rumus A1 dengan SUM,
      AVERAGE, MIN, MAX, COUNT, operator + - * /. Hasil rumus tidak ikut tersimpan
      sebagai teks (`data-hasil`). Galat: `#DIV/0!`, `#REF!`, `#NILAI!`, `#SIKLUS!`.
      Diuji `tabel-rumus.mjs` (51) dan `tabel-lanjut-ui.mjs`.
- [~] MB3. Penyelesaian enkripsi (K17, K18). SEBAGIAN:
      - SELESAI (diuji di Node): `core/kunci-data.js` (kunci data acak 256-bit,
        bungkus/buka, segel isi catatan; `kunci-data.mjs`, 20 pemeriksaan);
        `core/kunci-perangkat.js` (WebAuthn PRF sebagai kunci pembungkus, dengan
        kredensial tiruan; `kunci-data.mjs` bagian A–B); K18 berkas ±10 MB
        (`cadangan-besar.mjs`, 9 pemeriksaan).
      - **BELUM:** disambungkan ke penyimpanan catatan terkunci. Catatan terkunci
        masih polos di IndexedDB, dan kunci hanya gerbang akses (`kunci.js`).
        Menyambungkannya mengubah bentuk data yang dibaca pencarian, statistik,
        tugas, ekspor, dan pemulihan cadangan. Itu butuh keputusan (lihat di bawah)
        dan uji di perangkat.
      - **BELUM:** migrasi sekali saat update dengan dialog konfirmasi.
      - **Keputusan yang masih terbuka:** cadangan catatan terkunci pada perangkat lain
        (kunci data terikat sidik jari perangkat asal); PRF tidak didukung di semua
        perangkat, dan jalur cadangannya belum ditentukan.
      - Autentikator asli tidak bisa diuji di sandbox.

### Tidak diambil pada ronde ini
- Sinkronisasi antar-perangkat (E22): belum diputuskan.
- Tangkap dari share sheet dan widget (K13, E24): menunggu APK. Manifest Android
  belum punya intent SEND, dan belum ada manifest web.
- Fitur AI: non-goal v1 di `docs/PLAN.md`, dan ditahan.

## Bagian L — perapian bar & menu editor (SELESAI)
- [x] L1. Aksi non-blok tidak lagi ganda di bar: "Tanggal" dan "Warna tag" hanya di menu `/` (dibuka lewat tombol `/` di bar). Jenis blok (Gambar, Pembatas) tetap di keduanya — aturannya ada di `docs/ARSITEKTUR.md`.
- [x] L2. Ikon tidak lagi bentrok: Rumus memakai `i-sigma`, Dari galeri memakai `i-gallery` (keduanya baru di sprite), Warna tag memakai `i-palette`.
- [x] L3. "Dari galeri" punya teks bantuan (ID/EN/JA), jadi tombol info muncul di grup Sisipkan.
- [x] L4. Dokumen disesuaikan dengan kode: fitur editor di README, peta folder editor di ARSITEKTUR, status E23 di sini.
- [x] L5. Baris pintas di atas editor (`#qk-strip`) tidak lagi mengulang bar bawah: Indent, Outdent, ↑, ↓, To-do, [[ ]] dan # dihapus darinya (sudah ada di bar). Sisa: Cap jam, Hitung ekspresi, Alat teks pintar, Aksi blok.
- Ditunda (bukan bagian ronde ini): menggabungkan `blok-modern.js` dan `blok-generasi-baru.js` — perlu keputusan dulu, lihat ARSITEKTUR.

## Bagian K — ronde 11 (BERJALAN, bertahap)
> Dikerjakan per tahap; tiap tahap punya suite uji sendiri. Butir yang butuh
> keputusan pengguna DITAHAN (lihat paling bawah) dan tidak dikerjakan sendiri.

### K · Tahap 1 — Tugas & Reminder (SELESAI)
- [x] K2. Tata bahasa tenggat diperkaya: `lusa`, `minggu depan`, `N hari lagi`,
      jam sesudah tanggal (`besok jam 14:00 …`, `09.30` juga diterima).
- [x] K2. To-do BERULANG: `setiap hari`, `setiap <nama hari>`, `setiap tanggal N`.
      Dicentang → tenggat bergeser ke kejadian berikutnya setelah hari ini (yang
      terlewat dilompati) dan kotak kembali kosong. Disimpan sebagai `data-ulang`.
      Tanggal bulan 29–31 dibatasi akhir bulan (31 Jan → 28/29 Feb).
- [x] K5. Prioritas `!` / `!!` / `!!!` (di mana pun sebagai kata tersendiri);
      tampil di chip dan jadi urutan kedua setelah tenggat.
- [x] Perbaikan uji `toast-tak-menutup-bar.mjs` yang salah memilih blok @media.
- Uji: `tools/uji/tugas-lanjut.mjs` (33) · `tools/uji/ulang-tugas.mjs` (14).

### K · Tahap 2 (SELESAI, kecuali yang ditandai)
- [x] K1. Command palette (Ctrl/⌘+K): lompat layar, buka catatan lewat judul,
      aksi (catatan baru, jurnal, ganti tema). Sumber perintah didaftarkan di
      `app.js`; mesinnya di `core/palette.js` dan tidak tahu isi modul.
- [x] K3. Token foto & audio: `{iso}`, `{aperture}`, `{shutter}`, `{focal}`,
      `{res}`, `{width}`, `{height}`, `{genre}`. Parser EXIF kini juga membaca
      Exif SubIFD (ISO, bukaan, rana, fokus, dimensi). Data kosong → `unknown`.
      Catatan: `{camera}`, `{artist}`, `{title}`, `{album}`, `{track}` dan
      `{date}` (tanggal EXIF) sudah ada sebelumnya.
- [x] K4 (sebagian). Tenggat yang lewat dan belum selesai sudah tampil di
      "Perlu perhatian" sejak B9. Tahap ini menambahkan tombol **Hari ini /
      Besok / Minggu depan** di kartu Tugas untuk memindahkannya. Belum ada
      layar "Rencana hari ini" terpisah.
- [x] K6 (sebagian). Tunda/jadwal ulang lewat tombol di kartu (hari, besok,
      minggu depan). Opsi "10 menit / nanti" belum ada: tenggat di aplikasi ini
      berbasis hari, bukan jam, dan notifikasi terjadwal belum dibuat.
- Uji: `renamer-k3.mjs` (19) · `tunda-tugas.mjs` (15) · `palette.mjs` (18).

### K · Tahap 3 (K7–K11 selesai)
- [x] K7. Matriks prioritas di layar Tugas: 2×2 dari "mendesak" (tenggat hari
      ini/besok/lewat) × "penting" (prioritas !! atau !!!). Kuadran: Kerjakan
      sekarang · Jadwalkan · Selesaikan cepat · Nanti. Murni (`notes/kalender.js`).
- [x] K8. Kalender terbuka .ics (RFC 5545): ekspor semua to-do bertenggat
      (seharian / 1 jam, RRULE untuk berulang, PRIORITY, UID stabil, lipatan 75
      karakter) dan impor → catatan baru berisi to-do bertanggal. Impor tidak
      menerjemahkan aturan berulang (hanya kejadian pertama). Modul `notes/ics.js`.
- [x] K9. Kalender bulanan di layar Tugas: sel bertitik jumlah tenggat, pilih
      hari untuk melihat daftarnya, navigasi bulan, dan "Hari ini". Berulang ikut
      muncul di hari yang sesuai aturan.
- [x] K10. Transklusi blok `![[Judul#^id]]` sebagai panel baca-saja "Rujukan
      blok" di bawah editor. Isi dibaca langsung dari blok sumber (tidak disalin).
      Status rusak untuk catatan/blok yang hilang, dan terkunci untuk catatan
      terkunci yang belum dibuka (isinya tidak dibaca). Rujukan tidak ditandai
      sebagai tautan mati. Modul `notes/transklusi.js`.
      Keputusan: transklusi INLINE di editor ditunda karena menyentuh mesin
      caret. Jika ingin inline, itu keputusan terpisah.
- [x] K11. Sebutan tanpa tautan, graf lokal, dan catatan yatim. Dua yang pertama
      sudah ada sebelumnya. Catatan yatim (`catatanYatim`) ditambahkan sebagai
      panel "Catatan yatim".
- Uji: `matriks-kalender-ics.mjs` (45) · `transklusi-yatim.mjs` (29).

### Inti (sebelum APK)
- [x] Command palette (K1) sudah terpasang di `app.js` dengan sumber perintah
      untuk layar dan catatan. Catatan lama yang menyebut "belum dipasang" sudah usang.
- [x] Penyimpanan utama pindah dari localStorage ke IndexedDB (`core/db-catatan.js`).
      Data dimigrasi tanpa destruktif: kunci `hara.v1` di localStorage TIDAK dihapus.
      Bila IndexedDB tidak tersedia, mode localStorage dipakai. `save()` tetap
      fire-and-forget, dan `simpanTahan()` menunggu sampai benar-benar tersimpan.
      Autosave menerapkan isi ke memori secara sinkron; penulisan diantre dan digabung.
      Uji: `migrasi-idb.mjs` (4) · `penyimpanan-idb.mjs` (9).
      Belum diuji: kegagalan tulis IndexedDB sungguhan (kuota penuh) dan mode fallback.
      Keduanya perlu uji di perangkat.

### K · Tahap berikutnya (BELUM)
- [x] K12. Pencarian fuzzy + peringkat relevansi (indeks di Web Worker). Indeks
      (judul, tag, isi polos) dikirim ke Worker hanya bila daftar catatan terlihat
      berubah. Urutan: skor relevansi (judul diawali > kata judul > judul > tag >
      isi), lalu terbaru. Bila hasil persis kosong, kata biasa boleh beda 1 huruf
      (≥4 huruf) atau 2 huruf (≥8 huruf) dan diberi label "Mungkin maksudnya".
      Operator tag:/judul: tetap persis. Cadangan sinkron bila Worker tidak ada.
      Modul `notes/cari-inti.js`, `notes/cari-worker.js`.
      Uji: `cari-peringkat.mjs` (27). `tag-cari-tampil.mjs` disesuaikan (hasil kini asinkron).
- [ ] K13. Tangkap cepat dari share sheet (Web Share Target) — BELUM. Butuh intent Android (native); menunggu Capacitor.
- [ ] K14. OCR gambar (offline) agar teks di foto bisa dicari — BELUM. OCR offline: rencana @capacitor-mlkit/text-recognition (Apache-2.0), butuh native & Capacitor.
- [ ] K15. Baca keras (SpeechSynthesis) dan dikte suara (Web Speech API) — SEBAGIAN. Perintah palette: baca catatan keras, hentikan, dikte jadi catatan baru. Jalur web (Web Speech) & adapter Capacitor siap. Plugin native belum dipasang dan belum diuji di perangkat. Uji `enkripsi-suara.mjs`.
- [x] K16. Templat dengan variabel `{tanggal}` `{hari}` `{bulan}` `{tahun}` `{judul}`
      (diisi otomatis) dan isian `{nama}` lain yang diminta lewat formulir saat
      catatan dibuat. Nilai di-escape di isi HTML; variabel yang tak diisi tetap
      apa adanya. Catatan: kurung kurawal di templat tersimpan lama juga kini
      dibaca sebagai variabel. Modul `notes/templat-var.js`.
      Uji: `templat-variabel.mjs` (23).
- [ ] K17. Enkripsi nyata catatan terkunci (WebCrypto AES-GCM + PBKDF2) — SEBAGIAN (lihat MB3). `core/enkripsi.js`: PBKDF2-SHA256 310.000 + AES-GCM-256, uji tamper & sandi salah. BELUM disambungkan ke catatan terkunci: perlu keputusan dari audit PIN.
- [ ] K18. Cadangan terenkripsi (frasa sandi) — SEBAGIAN. Perintah palette unduh & pulihkan cadangan terenkripsi (frasa ≥ 8 karakter), format diuji. Belum diuji dengan berkas besar atau di perangkat.
- [ ] K19. Tampilan database: tabel, papan Kanban, kalender (catatan dengan properti) — SEBAGIAN. Tabel properti (perintah palette) membaca `props` dari semua catatan. Tampilan Kanban dan kalender BELUM dibuat.
- [x] K20. Statistik & heatmap jurnal / to-do selesai per minggu — `notes/statistik.js` (heatmap 26 minggu, tugas per minggu, rentetan jurnal), dialog dari palette. Uji `statistik.mjs` 19/19.
- [x] K21. Belajar dari contoh (flash fill) di renamer — Dialog 'Belajar dari contoh' (palette). Logika `renamer/lanjutan.js` diuji 41/41; alur klik diuji jsdom `alat-renamer.mjs` 12/12.
- [x] K22. Deteksi duplikat (SHA-256 + dHash gambar) — Dialog 'Cari berkas duplikat' (palette): SHA-256 persis + dHash gambar mirip. Uji logika & alur klik.
- [x] K23. Aturan bersyarat & grup aturan di renamer — Dialog 'Syarat & grup aturan' (palette): kondisi when (all/any) dan grup aturan. Uji logika & alur klik.
- [x] K24. Regex dengan penjelasan + pustaka pola — Dialog 'Regex: penjelasan & pustaka' (palette): penjelas per token, 7 pola pustaka, tombol 'Jadikan Cari & Ganti'.
- [ ] K25. Ekspor/impor resep renamer (JSON, QR) — SEBAGIAN. Ekspor & impor resep JSON via palette, round-trip diuji. QR BELUM dibuat.
- [x] K26. Riwayat undo lintas sesi (IndexedDB) + ekspor log CSV — Riwayat undo CATATAN disimpan ke IndexedDB dan dipulihkan lintas sesi (`editor/history.js`, `core/riwayat-sesi.js`); catatan terkunci tidak pernah ditulis. Log ganti nama ke CSV (perintah palette, ada BOM dan proteksi rumus). BATASAN: undo renamer tetap di memori karena objek berkas tidak bisa dipulihkan setelah reload. Uji `riwayat-sesi.mjs` 15/15.
- [x] K27. Normalisasi Unicode & hapus diakritik di renamer — Aturan NORMALIZE (NFC, NFKC, hapus diakritik) di mesin dan editor. Uji `renamer-lanjutan.mjs`.
- [ ] K28. Pindah ke subfolder (tanggal/jenis) lewat File System Access — BELUM. Butuh filesystem native (Capacitor Filesystem) untuk pindah ke subfolder; File System Access tidak tersedia di WebView.
- [ ] K29. Web Worker untuk batch besar di renamer — SEBAGIAN. `renamer/pekerja.js` + worker siap dan diuji untuk jalur sinkron. BELUM dipakai oleh pipeline UI (semua pemanggilan masih sinkron). Worker belum diuji di browser.
- [x] K30. Satu indeks pencarian lintas modul — Palette mencari perintah, catatan, tugas yang belum selesai, dan berkas renamer dalam satu kotak (`sumberTugasTerbuka`, `daftarkanSumber`).
- [x] K31. Aksi lintas modul: catatan → Reminder/tugas sekali langkah — Perintah 'Ubah baris bertenggat jadi tugas': baris yang mengandung tenggat (parser pengingat) menjadi to-do. Uji `fitur-catatan-ui.mjs`. Pembuatan Reminder terpisah belum dipasang.
- [ ] K32. Penyimpanan OPFS untuk berkas besar — BELUM. OPFS bukan pilihan untuk WebView Android; rencana: Capacitor Filesystem.
- [ ] K33. Pembaruan PWA eksplisit ("versi baru tersedia") — TIDAK BERLAKU. Target produk APK, bukan PWA.
- [ ] K34. Virtualisasi daftar catatan — SEBAGIAN. Daftar kini bertahap (40 baris, "Muat lagi"; lihat P3). Virtualisasi DOM penuh BELUM, menunggu uji gulir di perangkat.
- [ ] K35. Aksesibilitas & navigasi keyboard penuh — SEBAGIAN. Palette (Ctrl/⌘+K) bisa dinavigasi keyboard. Navigasi keyboard penuh untuk daftar dan editor BELUM.

### Ditahan — menunggu keputusan pengguna
- D18 riwayat versi · E22 sync (CRDT) · E23 tabel (fitur lanjutan) · E24 widget (butir lama)
- Fitur AI (ringkas / tanya-jawab catatan) — bertentangan dengan non-goal v1 di PLAN
- Notifikasi terjadwal (web terbatas saat aplikasi tertutup; APK lewat Capacitor)
