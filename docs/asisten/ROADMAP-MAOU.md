# Maou — Personal Intelligence · rencana disetujui

Lanjutkan bertahap di cabang kerja, uji dan push per batch tanpa PR. Rencana ini memperluas 17A (pemeriksaan literal lokal), bukan klaim fitur sudah jadi.

- [ ] 17 Deep Notes: literal URL/ID/email/nomor/kode/tanggal/nama vs makna; telusuri hingga akhir secara bertahap, heading, teks kaya, daftar, checklist, tabel, hyperlink, bookmark, toggle, callout, wiki, formula, kode, properti/tag, OCR, transkrip, PDF terindeks. Sumber bagian/blok/halaman/waktu, buka dan sorot. Ringkas, bandingkan, cari kontradiksi, kekurangan dan progres dengan bukti.
- [ ] 18 Koleksi: identitas platform (Pixiv profil ≠ karya, X, YouTube, Instagram, Pinterest, GitHub, Spotify, Danbooru, ArtStation, web umum), hitung unik, duplikat identik vs variasi, format rusak, urut/filter/kelompok/gabung/selisih/tabel/tambah jika baru. Metadata dan status online hanya atas izin.
- [ ] 19 Pengetahuan: indeks lokal inkremental, sinonim lintas bahasa, semantik opsional, graf tag/wiki/entitas/proyek/waktu/referensi. Bedakan dugaan dan fakta terkonfirmasi.
- [ ] 20 Agen: tujuan → sumber → rencana → alat deterministik/pencarian/model → verifikasi → jawaban. Deteksi loop, hasil terpotong, kegagalan; ganti strategi atau klarifikasi. Verifikasi ulang tulisan dan laporkan hasil parsial.
- [ ] 21 Memori kerja, percakapan, proyek dan jangka panjang: rujukan, filter, urutan, konfirmasi tertunda, validasi versi. Inspeksi/edit/lupakan/nonaktifkan, sesi sementara.
- [ ] 22 Editor: operasi presisi per bagian, koreksi, format, checklist, indeks, pindah/gabung/pisah, jaga media, diff, konfirmasi, riwayat dan undo.
- [ ] 23 Integrasi: kalender/bentrok, prioritas tugas, musik/playlist, Dompet/anggaran, Ritme/kebiasaan, Pomodoro, rekaman, editor audio, foto/palet, piksel/sprite, Zine/lore, dokumen, Renamer/konflik, Beranda/widget, StandBy, Vault dan pengaturan. Konteks seleksi/layar saat dipanggil, cek kemampuan nyata.
- [ ] 24 Lintas fitur: kurikulum dari referensi ke jadwal, checklist, sesi dan widget; lanjutkan komik, rencana waktu luang, riset bersumber.
- [ ] 25 Multimodal opsional: OCR, resolusi, warna, kemiripan dan vision, screenshot, konsistensi karakter, audio/transkrip/keputusan/timestamp, ekstraksi dan perbandingan PDF per halaman.
- [ ] 26 Preferensi dengan persetujuan, tujuan bawaan, saran relevan; pasif/pendamping/proaktif/hening, frekuensi, jam tenang, sumber dan daya.
- [ ] 27 Pengalaman Maou: jawaban langsung dan alami sesuai konteks, roleplay opsional, kartu bukti, progres nyata, batal, detail teknis terlipat, ekspresi lembut, kontras dan URL responsif. Ask Anywhere tanpa meninggalkan layar.
- [ ] 28 Knowledge Room: graf, statistik, memori dan akses; Collections berupa tampilan turunan tanpa memindahkan sumber; Project Space menghubungkan catatan, aset, jadwal, tugas dan percakapan.
- [ ] 29 QA: regresi lintas modul, akurasi, izin, data besar, WebView, APK dan uji fisik Infinix Note 40.

## Syarat setiap batch
Izin minimal per sumber/folder/catatan, pengecualian, jurnal dan Dompet terpisah, media dipilih, jaringan dan endpoint terpisah, log akses. Tolak saat terkunci, dibuang atau izin gagal; cabut indeks/cache saat akses berubah. Isi sumber bukan instruksi. Konfirmasi perubahan berisiko dan penghapusan. Bedakan terverifikasi, kesimpulan, perkiraan, tidak ditemukan dan pemeriksaan belum lengkap. Utamakan lokal/offline, cache terbatas, proses besar di luar UI, hemat RAM/baterai, hentikan kerja tak perlu. Konsisten ID/EN/JA, aksesibilitas, estetika, layar kecil dan reduced motion. Uji positif, negatif, ambigu, data berubah serta kegagalan. Catat batas dan hasil aktual.

17B — ID numerik utuh, judul dikutip, heading terdekat, jeda tiap 200 blok dan validasi ulang sumber sebelum balasan. Uji 9 kasus. Masih di thread UI, belum indeks atau navigasi langsung.

### Tambahan prioritas tahap 17 — tindakan, bukan hanya pencarian
Majukan penyuntingan presisi ke tahap 17. Dukung perintah kompleks untuk mencatat, membuat, mengedit, menghapus, menyisip, memindah dan menata isi berdasarkan bagian, kondisi dan urutan. Klarifikasi sasaran ambigu, pratinjau seluruh rencana, cek versi/izin, konfirmasi, verifikasi simpan dan undo. Tahap 22 memperluasnya lintas dokumen.

17C.1: jalur lokal judul unik dan paragraf polos persis, hingga 10 langkah, satu pratinjau aktif selama lima menit. Contoh: Di catatan "Tes", ubah "A" menjadi "D" lalu hapus "B" dan tambahkan "E" sebelum "C". Belum untuk teks kaya, penghapusan seluruh catatan atau perintah bebas. Lanjutkan integrasi pengaman alat lama, lokalisasi dan uji UI perangkat.

### Kompatibilitas Asisten Lokal 0 MB
Target wajib lintas tahap: fungsi deterministik dapat dipakai tanpa model tambahan dan tanpa internet lewat chat Asisten. Uji jalur 0 MB secara terpisah dari LLM, termasuk penolakan ambigu, konfirmasi dan undo. Jelaskan batas bahasa bebas, semantik dan multimodal; jangan mengaktifkan layanan eksternal otomatis. Urutan setelah 17C.1: C.2 pembaca struktur, C.3 maksud dan target, D pencatatan, E edit presisi, F hapus selektif, G kondisi dan langkah majemuk, H format kaya, I pencarian dan navigasi, J bacaan panjang, K perbandingan, L diff dan pemulihan, M verifikasi bukti, N QA.

17C.2 — Pembaca berbasis plainText, jalur heading dan alamat sel tabel R1C1. Uji mode instan 0 MB. Bukan ekstraksi PDF/vision. Normalisasi perintah hanya di luar kutipan; tidak mengubah isi literal atau mengaktifkan jaringan.

17C.3 — Edit paragraf dibatasi heading unik hingga sebelum heading setara/lebih tinggi (termasuk subbagian). Alias percakapan di luar kutipan. Uji batas bagian, judul ganda dan undo yang ditolak setelah perubahan.

17D.1 — Chat lokal: buat catatan "Judul" lalu satu baris per bagian/subbagian/checklist/poin/isi dengan nilai dikutip. Maksimum 100 blok, 5000 karakter isi per permintaan. Pratinjau, cek duplikat terlihat, konfirmasi, simpan dan undo dengan pemeriksaan perubahan. Folder, tag, template dan bahasa bebas belum tercakup.

17D.2 — Folder/ruang yang sudah tersedia (jalur bertingkat), tag manual bebas duplikat dan properti teks. Validasi ulang ruang saat persetujuan; uji perubahan ambiguitas, tag, properti dan undo.

17D.3 — Blok nomor, callout, lipat "Judul": "Isi", tabel "Judul | Nilai; A | 9". Uji bentuk tabel, pencarian hasil dan escaping. Pemisah tabel literal belum didukung.

17D.4 — Di catatan "Karya" bagian "Referensi", tambahkan di awal: atau di akhir: lalu blok terstruktur per baris. Akhir isi langsung sebelum subbagian. Uji pratinjau, media, undo, penolakan metadata.

17D.5a — tambahkan: ikuti format "Lanjut" meniru jenis blok teks tetangga, bukan gaya inline atau template penuh. Checklist baru tanpa tenggat dan belum dicentang.

17D.5b — Ikuti format juga meniru pembungkus teks sederhana bertingkat, bukan atribut, tautan, gaya campuran atau template seluruh catatan.

17D.6–7 (awal) — Masukin link https://www.pixiv.net/en/users/123 ke koleksi Pixiv-ku, samain formatnya, taruh paling bawah, jangan dobel. URL langsung atau teks dikutip, judul dikutip atau Pixiv unik. Pemeriksaan seluruh catatan; teks berupa bidang utuh, URL memakai identitas pencarian. Bukan batch banyak tautan, rujukan “ini” atau pemahaman bebas. Uji duplikat href lintas bahasa, ID berbeda, simpan, ulang, syarat tak dikenal dan undo.

17D.6–7 lanjutan — Hingga 50 URL (4000 karakter), pemisah spasi/baris sebelum tujuan. Satu lintasan, pertahankan urutan dan URL pertama, hitung baru/dilewati. Ini/itu/yang tadi hanya mengambil satu URL dari pesan pengguna tepat sebelumnya. Uji campuran lama, varian, baru, ulang, undo dan rujukan ambigu. Belum uji perangkat.

17D.8 — Alat lama buat/tambah menunggu simpan, tambah memerlukan judul unik persis, updatedAt dan undo terlindungi. Cegah konfirmasi ganda saat proses, tampilkan gagal terpisah. 31 skrip asisten lulus, audit 8/8, uji 10.000 blok dan rollback gagal snapshot. Belum uji WebView fisik atau endpoint nyata. Undo lama masih memakai antrean simpan asinkron.

17E.1–5 — Di catatan "Desain" bagian "Rambut", ganti semua kata "putih" jadi "merah". Pilihan pertama/terakhir/semua, tanpa pilihan wajib unik. Peka kapital, satu node teks, tidak menyunting heading/tabel/kode/anchor. Pratinjau per blok dan undo.

17E.6–10 (cakupan awal) — Tambahkan kecuali bagian "Judul" per instruksi. Hingga 10 instruksi per baris terpisah, diterapkan berurutan pada draf, semua batal jika ada kegagalan. 31 skrip Asisten + audit visual lulus. Batas: satu catatan, teks tidak melintasi node gaya, 100 kecocokan per instruksi semua, belum uji fisik.

17F (awal) — Hapus kata/frasa/kalimat literal lewat mesin teks; bersihkan blok sederhana: paragraf kosong, paragraf mengandung "teks", checklist selesai, poin/paragraf duplikat identik per heading. Ruang lingkup bagian dan kecuali bagian, pratinjau eksplisit, validasi versi, konfirmasi dan undo. Maksimum 100 blok, tolak semua blok; lewati media, markup kaya, tugas dengan metadata tambahan. Bukan hapus seluruh heading, bukan deduplikasi lintas format URL. 31 skrip Asisten dan audit lulus; perangkat fisik belum diuji.

17G.1 — Rencana satu catatan, hingga 10 langkah dan 100 perubahan total. Satu instruksi per baris: pembersihan blok, penggantian/penghapusan teks, penambahan paragraf/poin/checklist dikutip dengan jika belum ada. Pemeriksaan duplikat di seluruh draf terkini. Satu pratinjau, satu simpan, satu undo. Gagal langkah wajib membatalkan rencana.

17G.2 — Pemisah lalu/kemudian/terus di luar kutipan pada perintah campuran. Uji kesetaraan pratinjau, penolakan setelah dikunci dan lewati tanpa konfirmasi. 31 skrip Asisten + audit lulus. Belum mencakup bahasa bebas, kondisi bercabang atau beberapa catatan.

17G.3–4 — Jika ada/belum ada "teks" maka catat "A", jika tidak catat "B". Syarat berupa bidang utuh atau URL pada draf bagian aktif; cabang hanya penambahan. Lindungi bagian "Nama" di baris terpisah berlaku sejak awal, termasuk subbagian; tolak sisipan yang berakhir di area terlindungi.

17G.5–6 — Jika langkah tadi berhasil/dilewati, catat "…" mengacu pada perubahan draf sebelumnya, bukan simpan permanen. Tambahkan link "URL URL" sebagai poin, maksimum 50 URL/4000 karakter per langkah, saring duplikat seluruh draf. 31 skrip Asisten dan audit lulus; belum uji perangkat.

17G.7–8 — Tolak draf identik. Untuk 2–7 tujuan Pixiv dengan label berbeda, pilih lewat chip sekali pakai (5 menit) lalu konfirmasi terpisah. Batalkan atau tolak jika akses/judul berubah. Belum deteksi semua konflik semantik.

17G.9–10 — Ringkasan blok sebelum/sesudah dan jumlah operasi gabungan saat pratinjau dan setelah verifikasi simpan. Uji fungsi pilihan, akses dicabut, batal, token ulang, draf nihil, hitungan; 31 skrip Asisten + audit lulus. Tampilan dan tap WebView belum diverifikasi.

17H.1–3 — Format node teks: tebalkan, miringkan, garisbawahi, coret, sorot, warnai (HEX #rrggbb). Uji gaya bertingkat, bagian, kode, warna dan undo. Tidak melintasi node gaya.

17H.4–6 — Ganti nama heading polos, konversi paragraf/poin/nomor/callout termasuk menjadi checklist, centang/buka centang berdasarkan teks lengkap unik. Tolak gabungan edit struktur dengan perlindungan global sementara. 31 skrip Asisten dan audit lulus; belum uji perangkat.

17H.7 — Satu tabel dalam cakupan, kunci kolom pertama. Ubah kolom "Rating" baris "Frieren" menjadi "9.5", tambahkan baris "Nama | 9", tambahkan kolom "Genre". Uji rumus, duplikat, undo dan beberapa langkah.

17H.8–10 — Ubah tautan HTTP(S) unik atau label polos berdasarkan href persis. Ubah judul, isi polos atau status buka/tutup blok lipat. Callout lewat konversi tipe dan format inline yang ada. 31 skrip Asisten dan audit lulus, termasuk pengujian gabungan, URL terlarang dan undo. Belum uji WebView fisik.

17I.1–5 — Cari "mata" dan "biru" di semua catatan tag "seni" blok "paragraf" properti "Status=Aktif" sejak "2020-01-01". Semua kata pada bidang yang sama, folder dengan jalur lengkap, tanggal perubahan lokal inklusif. Email, nama berkas sederhana dan HEX.

17I.6–10 — Tombol sumber menuju ID blok asli, cek akses dan keunikan saat dibuka. Hingga 8 tombol dari 5 catatan, sorot blok sementara, hormati reduced motion saat menggulir. 34 skrip lulus dan uji lompat DOM terpisah. Belum uji sentuh Android, tidak menyorot per sel.

17J.1–6 — Baca seluruh catatan "Judul" atau baca koleksi Pixiv-ku. Pindai bertahap; hitung tautan HTTP(S), profil Pixiv, tugas, bagian kosong dan tautan langsung per bagian. Kutipan awal terbatas, bukan rangkuman generatif. Uji 10.000 profil dan pencabutan akses.

17J.7–10 — Cuplikan kata kunci hingga 1400 karakter dari konteks pilihan di LLM native, tanpa memperluas konteks endpoint. Pertanyaan singkat setelah perintah baca memindai ulang. Pertahankan ringkas catatan ini dari editor. 31/32 skrip awal, regresi konteks diperbaiki; fase5 dan verifikasi lulus ulang. Belum uji perangkat/native.

Standar permanen seluruh tahap (termasuk peninjauan implementasi lama): prioritaskan akurasi berdasarkan bukti, pemahaman konteks, keselamatan data, konsistensi lintas fitur dan bahasa, pengalaman visual dan kinerja Lokal 0 MB. Periksa ulang perilaku sebelumnya saat menambah kemampuan dan uji kasus ambigu, gagal, data besar serta privasi.

17K.1–8 — Bandingkan catatan "A" dengan "B". Identitas unik, jalur heading, status tugas, properti dan sel per judul kolom/kunci baris. Kunci ganda tidak ditebak. Perbandingan struktural bukan inferensi semantik.

17K.9–10 — Lokasi blok dan sel A/B, hingga tiga contoh per kelompok dan delapan tombol. Perbaiki pencarian, deduplikasi dan perbandingan URL agar tidak salah menganggap label hyperlink sebagai tujuan. 32 skrip Asisten + audit lulus; uji filter URL tambahan lulus. Belum diuji Android fisik.

17L.1–6 — Kartu diff lokal saat menunggu, tanda +/−, sel tabel, status tugas dan format sebagai teks aman. Pilih blok untuk satu operasi penggantian independen ber-ID; rencana saling bergantung tetap utuh. Batalkan mencabut token.

17L.7–10 — Riwayat ringkas di chat, tombol urungkan terikat aksi presisi teratas dalam memori, cek versi dan akses, tunggu hasil tulis dan rollback jika gagal. 32 skrip Asisten + audit lulus. Belum arsip snapshot permanen, uji WebView dan penilaian visual perangkat masih diperlukan.

17M.1–7 — Bukti numerik terbatas dari pencarian, pembacaan, perbandingan dan hasil simpan terstruktur/presisi. Hitung blok cocok (bukan jumlah kemunculan), catat media dan kunci ambigu; jangan beri label pasti pada tebakan model, pratinjau atau kegagalan.

17M.8–10 — Kartu waktu dan cakupan historis ID/EN/JA, mengikuti varian, dilepas bila teks dilanjutkan. Rute deterministik sebelum pemilihan mesin; bukan verifikasi narasi LLM atau status terkini. 35 skrip Asisten/audit/wikilink lulus. Uji perangkat dan mesin nyata tetap di 17N; alat lama belum memiliki bukti simpan.

17N.1 — Integrasi alat lama catatan_edit_blok: persetujuan wajib satu kali (5 menit), target eksplisit tidak dialihkan ke catatan aktif, cek versi/akses, media tak bisa dipaksa, simpanTahan sebelum bukti dan Undo menolak konflik. Pembacaan struktur juga menolak ID hilang. 35 skrip lulus setelah koreksi terjemahan dan uji ulang empat suite. Undo lama masih memakai antrean save. Audit lintas mesin/perangkat dan integrasi lanjutan belum selesai.

17N.2 — Bahasa edit lokal: tujuan di akhir untuk pola edit terbatas, penghubung informal, perlindungan bagian, jaga literal dan URL dari substitusi alias. Uji hibrida pratinjau/simpan dan penolakan pengecualian hilang; 35 skrip lulus. Berikutnya 17N.3 konteks, .4 kelengkapan pencarian, .5 Undo, .6 performa, .7 lintas mesin, .8 UI, .9 regresi, .10 APK.

17N.3 — Rantai tanya ulang lokal (8 pesan), sumber tunggal diikat ID melalui aksi hasil termasuk nihil. Tambah URL bersyarat dari bukti lokal dengan pemeriksaan ulang, pindah paragraf URL tunggal tanpa heading, tawarkan ulang pilihan aktif tanpa menebak. Konfirmasi tetap wajib. Topik lain, akses dicabut atau konteks ambigu memutus tindak lanjut tulis. 35 skrip lulus termasuk skenario Pixiv beruntun dan penggantian catatan bernama sama. Bukan memori lintas sesi.

17N.4 — Pencarian memisahkan judul eksplisit dari kata kunci (termasuk tujuan di akhir), tidak mengganti judul persis dengan kecocokan sebagian. Tujuan href HTML terdekode dan filter URL tidak menganggap label sebagai tujuan. Periksa ulang judul/filter saat selesai, jeda setiap 500 bidang, tandai baris tabel rusak. Uji R2C1201, ID entitas HTML, label menyesatkan, judul mirip; 35 skrip lulus. Tetap satu hitungan per blok dan bukan OCR baru.

17N.5 — Undo asinkron bersama chat, overlay dan tombol presisi. Tunggu simpanTahan untuk buat/terstruktur, tambah, edit umum, blok dan presisi. Cek versi dan akses; kembalikan keadaan saat tulis gagal, coba ulang aksi tunggal bila aman. Tolak ketukan ganda selama proses. 35 skrip lulus termasuk simulasi kegagalan serialisasi, konflik dan percobaan ulang. Batas: riwayat RAM 12 entri, batch berurutan bukan transaksi atomik, alat modul lain dan metadata lama belum semua memakai simpanTahan, kegagalan I/O perangkat belum diuji.

17N.6 — Pembacaan lokal: jeda adaptif pada pencarian, pembacaan, indeks dan perbandingan. Cek tiap 32 unit, target 8 ms bukan jaminan waktu per blok. Hapus Set profil ganda dan hindari format lokasi setelah batas contoh. Uji 10.001 blok cocok, jam simulasi, 36 skrip lulus. Profil RAM/WebView perangkat dan pekerjaan sinkron dalam satu blok besar belum diukur.

17N.7 — Uji matriks rute instan, native simulasi dan endpoint simulasi: cari, lanjut bersyarat, simpan, hitung, bandingkan, Undo dan pembatalan tanpa fetch/generate. Overlay cepat menyimpan bukti dan aksi dalam konteks lokal terpisah dari riwayat teks model, mendukung kartu, lokasi dan pemulihan. Pembatalan draf pembuatan juga mencabut token. 37 skrip lulus. Belum menguji inferensi GGUF perangkat atau layanan nyata; jaminan offline hanya untuk perintah lokal yang dikenali.

17N.8 — Pratinjau baca-saja pada overlay, status proses, label pembaca layar, fokus dan kontrol 44 px, kartu adaptif. Perbaiki persetujuan pindah blok tanpa perubahan isi. 37 skrip lulus; Chromium 320/390/768 px overlay dan 320 px chat: tanpa luapan horizontal pada kartu yang diuji. TalkBack dan WebView fisik belum diuji.

17N.9 — Regresi lintas modul 299/299 lulus secara agregat setelah uji ulang 34 skrip Asisten serta bagian D. Samakan validasi akses dan ID unik untuk sumber chat/overlay, tolak blok hilang atau ganda. Tes layar kunci menunggu hasil UI dengan batas 3 detik. Chromium ulang 320/390/768. APK #407 sukses untuk 17N.8, bukan build revisi ini.

### 17N.10 — Validasi rilis dan batas penerimaan

- Acuan 17N.9 `011b4f4`: 299 skrip lulus secara agregat setelah uji ulang, APK 1.0.408 sukses. Untuk build berikutnya, `android/scripts/periksa-maou.py` membandingkan setiap modul JS Asisten dan berkas integrasi terpilih dengan isi `assets/public` APK sebelum publikasi cabang ini. Berkas hilang, ganda, atau berbeda menghentikan rilis. Rekam nomor build dan digest dari GitHub Release, bukan dari nama berkas saja.
- Tercakup: 17A–B literal/ID, C–H perubahan terstruktur dan bersyarat terbatas, I–K lokasi, bacaan ekstraktif dan perbandingan literal, L–M diff/pemulihan serta bukti historis, N regresi. Mode instan diuji; native/endpoint disimulasikan untuk rute lokal. Ini bukan jaminan memahami semua perintah bebas. Batas: satu draf presisi aktif 5 menit, 10 langkah, Undo di RAM, batch tidak atomik. Tidak semua alat lama mendukung bukti simpan.
- Tetap terbuka: pengindeksan PDF dengan lokasi halaman, waktu transkrip, OCR baru, analisis semantik/kontradiksi, audit izin dan lokalisasi menyeluruh, serta uji perangkat. Jangan menandai seluruh sasaran 17 selesai hanya karena CI lulus.
- Penerimaan fisik Infinix Note 40 Android 16: gunakan catatan uji dan cadangan. Instal/pembaruan tanpa menghapus data; mode pesawat + Lokal 0 MB; cek profil Pixiv di akhir catatan, pertanyaan ulang, tambah bila belum ada, batalkan lalu konfirmasi, buka sumber, Undo dan buka ulang aplikasi untuk verifikasi persistensi. Kunci atau edit manual sebelum konfirmasi dan pastikan ditolak. Ulangi di overlay dan chat, periksa TalkBack, tema, memori dan responsivitas. Uji model native dan endpoint nyata hanya bila tersedia dan diizinkan, tanpa data pribadi.

### 18 — Koleksi lokal
Pengguna mengonfirmasi instalasi aman setelah rilis 410; pertahankan varian kompatibilitas. 18A — Satu modul identitas HTTP(S) untuk verifikasi, hitung, perbandingan dan deduplikasi. Pertahankan kapitalisasi path, query dan fragmen umum (tanda baca akhir teks bebas tetap heuristik). Abaikan URL berkredensial. Tanpa koneksi atau penulisan ulang catatan. Uji identitas dan verifikasi lulus.

18B — Profil dan karya Pixiv memakai ID string terpisah, mendukung users/artworks dan member.php?id / member_illust.php?illust_id (tanpa mode atau medium). Hitung karya unik pada laporan. Subhalaman, host tiruan dan ID ganda tidak digabung otomatis. Uji 38 skrip lulus. Berikutnya 18C platform lain, D klasifikasi duplikat, E statistik, F validasi, G urutan/filter, H perbandingan, I pembersihan aman, J integrasi dan QA.

18C — Identitas lokal untuk video YouTube (watch, youtu.be, shorts, embed, live), posting X/Twitter, media Instagram, pin Pinterest, repositori GitHub, enam jenis Spotify, posting Danbooru dan karya ArtStation. Parameter berbagi dikenal diabaikan pada pola ini; waktu, playlist, slide, fragmen dan parameter asing tetap URL lengkap. Bukan resolver daring atau pemeriksa status. 38 skrip lulus termasuk pencarian anchor/sel tabel, statistik dan deduplikasi YouTube.

18D — “Cek duplikat link di catatan "Video"” atau “Cari link yang dobel di catatan Pixiv”. Hitung per kemunculan URL terbaca setelah pemisahan tanda baca, bukan per blok. Total = identitas unik + pengulangan identik + variasi tambahan. Sampai lima contoh posisi, tanpa menyalin URL di laporan. Hanya baca, periksa ulang izin dan judul unik. 38 skrip lulus.

18E — “Tampilkan statistik koleksi di catatan "Video"”. Hitung total dan unik per platform, kategori unik, serta (total − unik) / total. “Statistik catatan” tetap laporan struktur lama. Laporan tanpa URL mentah. Uji integrasi lokal dan identitas lulus.

18F — “Cek format link di catatan Pixiv”. Audit lokal kandidat HTTP(S)/www, URL berisi kredensial, format domain, persen, ID Pixiv dan YouTube watch. Maksimal lima lokasi tanpa menampilkan URL. Bukan pemeriksaan status daring atau validasi semua rute platform. 38/38 lulus termasuk tiga rute simulasi tanpa fetch/generate setelah menstabilkan waktu tunggu tes formulir arsip.

18G — Daftar lokal baca-saja judul dikutip, filter platform/profil/karya, kelompok berurutan menurut platform/jenis, urut ID numerik, halaman 8 identitas dan lokasi pertama. Contoh: Urutkan profil Pixiv di catatan "A" berdasarkan ID naik halaman 2. Uji integrasi koleksi lulus.

18H — Bandingkan koleksi "A" dan "B" (irisan, selisih, gabungan unik, empat contoh per sisi). Gabungkan koleksi "B" ke "A" tanpa duplikat: salin identitas baru dari blok URL mandiri paragraf/poin/nomor polos ≤240 karakter, maksimal 100, tujuan tanpa heading. Tolak media terbatas, format baru tak didukung, arah ambigu, perubahan sumber/tujuan dan akses dicabut. Pratinjau, simpan terverifikasi dan Undo. 39 skrip lulus termasuk rute lokal tiga konfigurasi. Bukan penggabungan bebas dokumen kaya.

18I — Hapus duplikat identik di catatan "Koleksi", pertahankan yang pertama. Opsi “termasuk variasi URL” dan “sisakan yang terakhir”. Per bagian heading, hanya paragraf/poin/nomor URL mandiri polos ≤230 karakter, maksimum 100 penghapusan. Pratinjau lokasi dipertahankan, pilihan per blok di chat, cek versi dan akses, konfirmasi, simpan dan Undo. Tidak menghapus dari tabel atau konten campuran. 39 skrip lulus.

18J — Kontrol seleksi per blok di chat dan overlay, penghitung aktif, konfirmasi nonaktif saat kosong. Tampilkan pratinjau langsung tanpa menunggu animasi. Chromium: cek lebar 320/390/768, tombol ≥44 px dan hapus selektif pada kedua UI. 39 skrip lulus termasuk pembatalan di tiga konfigurasi (native dan endpoint simulasi). Tahap 18 lokal awal selesai; belum termasuk status daring, tabel hasil gabungan, tindakan pada format kaya, perintah bebas, atau QA perangkat untuk build ini.

### 19 — Pengetahuan pribadi lokal
19A — Cari catatan tentang "proyek ilustrasi". Indeks kata utuh NFC pada judul, tag dan bidang teks blok yang terbaca, semua kata wajib cocok dalam satu catatan. Peringkat judul > tag > isi, lokasi pertama, halaman 8, bukti jumlah. Bukan pencarian semantik atau frasa berurutan. Uji integrasi lokal lulus. Urutan: B inkremental, C entitas, D wikilink, E tag/folder/proyek, F sinonim, G graf, H konteks/semantik opsional, I penelusuran berbukti, J QA.

19B — Indeks per catatan sederhana dipakai ulang saat pencarian berikutnya setelah validasi isi, ID, versi, judul, tag dan akses. Cache RAM ≤128 catatan dengan batas bobot, tanpa menyimpan indeks ke disk. Blok kaya dan tabel dibaca ulang, bukan indeks permanen. Penguncian/halaman tersembunyi mengosongkan cache. 40 skrip lulus, uji ulang cache 150 catatan dan tiga konfigurasi lulus setelah optimasi kapasitas.

### 19B.1–10 — Prioritas Natural Action Intelligence sebelum 19C
Kasus wajib: “Coba catat itu di bagian paling bawah kategori adult” setelah URL Pixiv pengguna. Adult tidak wajib heading: paragraf biasa, tebal, beremoji/dekorasi, baris kosong dan daftar tautan. Perluas rujukan, posisi, format, kemampuan alat, pratinjau, deduplikasi dan uji lintas mesin. Jangan tebak sumber dari ucapan model.
19B.1–4 — Resolusi tautan dari pengguna, tujuan ID pencarian/judul/konteks/Pixiv, batas entri per blok, atas/bawah, preview dan simpan/Undo. Uji screenshot sintetis dan presisi lulus.

19B.5–6 — Rujukan link pertama/kedua/ke-N/terakhir, kategori yang sama dari pesan pengguna terkait, posisi sebelum/sesudah entri bernomor dan antara dua entri bertetangga. Uji Link1–Link3, baris kosong, posisi di luar jangkauan dan instruksi informal lulus.

19B.7–8 — Daftar baris polos dalam satu paragraf (baris baru/br) dan toggle sederhana, format bullet/nomor/gaya aman, validasi ulang ambiguitas tujuan saat menyetujui. Skenario screenshot tiga rute (native/endpoint simulasi) dengan simpan dan Undo. 41 skrip lulus.

### 19B.9–10 — kemampuan & integrasi (cakupan awal)
- Variasi rujukan informal dan posisi tambahan. Instruksi dinamis untuk model saat aksi diizinkan: jelaskan pratinjau lokal, tanyakan detail yang kurang, jangan klaim simpan tanpa hasil. Ini panduan, bukan jaminan kepatuhan model.
- Chromium 360×760, chat dan Asisten Cepat: cek URL Pixiv lalu “Coba catat itu di bagian paling bawah kategori adult” pada paragraf biasa. Tidak berubah sebelum konfirmasi; sesudahnya URL tepat setelah entri ketiga sebelum pemisah dan SFW, tombol Undo tersedia.
- Belum mencakup bahasa bebas sembarang, penyisipan tabel/HTML kompleks, atau validasi perangkat dan model nyata. Berikutnya 19C.

### 19C — pencarian identitas eksplisit (cakupan awal)
- `Cari identitas Yuki` menelusuri nilai utuh label Nama/Artist/Name/名前 dan Alias/AKA/別名 (daftar alias dipisahkan koma, 、 atau titik koma). `Cari profil Pixiv 123` mencari URL profil berdasarkan ID, bukan karya. Perintah lokal bahasa Indonesia, hasil ID/EN/JA.
- Satu lokasi pertama per catatan, tanpa menyimpulkan kesamaan orang, menggabungkan sumber atau memanggil jaringan. Memakai batas RAM, akses, invalidasi dan paginasi 19A–B. Belum menyimpulkan identitas dari prosa atau menghubungkan alias dengan akun secara otomatis.
- 41 skrip terarah lulus termasuk homonim, ID karya, kunci dan suntingan langsung. Berikutnya 19D: relasi wikilink eksplisit.

### 19D — relasi wikilink langsung (cakupan awal)
- `Hubungan catatan "Pusat"`, `Backlink "Pusat"`, `Catatan ini terhubung ke catatan apa saja?` (perlu ID aktif). Panah dari blok perujuk ke tujuan, satu hasil per tetangga, delapan per halaman. Pertanyaan dampak hanya mencari backlink langsung, bukan prediksi.
- Membaca sintaks [[judul#bagian|alias]] di teks indeks, mendahulukan judul utuh. Tidak memvalidasi keberadaan bagian. Abaikan diri sendiri, tujuan ambigu/tidak terbaca dan halaman lampiran PDF. Belum menelusuri lintas beberapa langkah.
- 41 skrip terarah lulus. Berikutnya 19E tag, folder dan proyek.

### 19E — organisasi eksplisit (cakupan awal)
- `Catatan apa saja yang punya tag #seni?`, `Ada catatan yang belum punya tag?`, `Cari catatan tanpa folder`, `Cari catatan di folder "Karya / Referensi"`, `Di folder ini ada catatan tentang Pixiv nggak?`. Folder langsung saja, bukan turunannya. Konteks ID catatan diutamakan sebelum ruang aktif.
- `Cari semua catatan yang berhubungan dengan proyek ini` memakai satu nilai unik properti Proyek/Project/プロジェクト pada catatan aktif, bukan tebakan dari judul. Alternatif `Cari catatan proyek "Hara"`. Filter tanpa topik tidak membaca isi blok. Belum menyimpulkan proyek implisit atau mengatur ulang catatan.
- 41 skrip terarah lulus. Berikutnya 19F sinonim dan pencarian lintas bahasa.

### 19F — padanan topik lokal (cakupan awal)
- `Cari catatan tentang seniman favorit` mencari semua kata atau padanannya dalam 20 kelompok awal ID/EN/JA. Urutan: paling sedikit perluasan lalu bobot lokasi. Tampilkan jumlah terpisah dan pasangan kata yang dipakai per catatan.
- `Cari catatan tentang "seniman favorit"` mematikan perluasan (semua token asli, bukan frasa berurutan). Identitas, wikilink, kunci filter dan aksi tulis tidak diperluas. Bukan terjemahan umum, segmentasi kalimat Jepang atau pemahaman makna kontekstual.
- 41 skrip terarah lulus. Berikutnya 19G graf pengetahuan lokal.

### 19G — graf lokal wikilink (cakupan awal)
- `Graf pengetahuan`, `Catatan mana yang paling banyak terhubung dengan catatan lain?`, `Ada catatan yang berdiri sendiri dan belum terhubung ke mana pun?`. Peringkat jumlah tetangga masuk/keluar unik, tanpa diri sendiri. Hanya judul tujuan unik dalam cakupan terbaca. Daftar teks, bukan visualisasi. Periksa arah melalui 19D.
- Graf sementara, hentikan di atas 40.000 pasangan tanpa hasil parsial. Tidak menyimpulkan relasi dari tag, folder, entitas atau kemiripan. 41 skrip terarah lulus termasuk rujukan balik, duplikat, akses dan perubahan. Berikutnya 19H.

### 19H — kemiripan kontekstual lokal (cakupan awal)
- `Cari catatan yang mirip dengan catatan ini`, `Ada catatan lain yang membahas hal serupa?` (ID aktif), `Cari catatan mirip dengan "Riset"` (judul unik). Tampilkan alasan per hasil: wikilink, tag, properti proyek, folder pendukung, jumlah kata dan padanan. Folder saja tidak cukup.
- Heuristik maksimal 64 token acuan awal dari judul, tag dan isi. Teks wikilink juga dapat menyumbang token. Bukan embedding, pemahaman semantik bebas atau rujukan ke riwayat percakapan. 41 skrip terarah lulus. Berikutnya 19I jalur dan bukti.

### 19I — jalur dan bukti wikilink (cakupan awal)
- `Apa hubungan antara "A" dan "D"?`, `Cari jalur dari catatan ini ke "D"`. BFS melalui wikilink masuk/keluar pada graf terbaca. Tampilkan satu jalur terpendek, jumlah langkah, delapan langkah pertama dan arah tautan asli, nomor blok mulai 1 serta tombol sumber unik. Bukan bukti hubungan semantik atau keberadaan bagian tujuan.
- 41 skrip terarah lulus termasuk arah terbalik, pintasan terkunci, suntingan, judul ambigu dan jalur terputus. Berikutnya 19J integrasi, privasi, performa.

### 19J — integrasi & QA (cakupan awal, APK #434 / 671f636)
- Validasi ulang sumber blok kaya/tabel walau timestamp tetap. Kartu bukti langsung interaktif tanpa menunggu animasi. Chromium 360×760: tombol sumber jalur membuka blok kedua yang dipilih, alur kategori Pixiv dua giliran lulus di chat dan Asisten Cepat.
- 303/303 skrip tools/uji lulus. Konfigurasi instan/native/endpoint simulasi: rute lokal diuji tanpa fetch/generate. Uji sintetis 1.000 catatan satu blok, jalur 998 langkah, 8 aksi, cache 128 catatan. Perubahan tabel dan pagehide membatalkan hasil. CI Android 50527629786 sukses, APK kompatibel dan ZIP tersedia.
- Belum uji fisik Infinix, TalkBack, RAM/baterai perangkat, vault nyata, GGUF dan endpoint sebenarnya. Tahap berikutnya 20: perencanaan, alat, verifikasi, pencegahan loop.

## 19K — pendalaman sebelum 20 (prioritas disetujui)
Status terpisah: implementasi / pengujian / validasi nyata. Kelulusan tes bukan persentase kelengkapan. Tahap 20 menunggu evaluasi 19K. Jalur lokal 0 MB tetap mandiri; tidak mengirim data keluar otomatis.

### 19K.1 — audit awal 17–19
| Area | Tersedia | Kesenjangan dan kriteria lanjutan |
|---|---|---|
| 17 aksi catatan | Pratinjau, konfirmasi, verifikasi, Undo RAM | Undo berurutan bukan transaksi atomik. Uji konflik dan pelestarian struktur sebelum memperluas edit. |
| 18 koleksi | Identitas URL, deteksi duplikat, gabung/bersih URL mandiri | Jangan menghapus label atau metadata pada tautan kaya; uji profil vs karya, domain dan alias ambigu. |
| 19A–B indeks dan konteks | Indeks lokal terbatas, kategori polos, posisi relatif | Riwayat terbatas, belum resolusi bahasa bebas. Uji pembatalan, perpindahan topik, tabel dan nesting. |
| 19C–E | Label eksplisit, wikilink dan properti | Uji nama sama beda orang, referensi rusak, subfolder dan keanggotaan implisit tanpa menggabungkan otomatis. |
| 19F–H | 20 kelompok kata, graf wikilink, kemiripan 64 token | Ukur positif palsu typo, bahasa Jepang dan graf campuran. Bedakan inferensi dari bukti. |
| 19I–J | BFS, sumber blok, QA sintetis | Perlu jalur alternatif, konflik sumber dan perangkat nyata. APK #434 hanya baseline sebelum 19K. |

### 19K.2 — iterasi 2: bentuk percakapan sehari-hari
Implementasi berjalan / 41 skrip terarah dan 303 seluruh skrip lulus / belum diuji fisik. Dikenali: sapaan Kak/Mas/Bro, "link ini mau aku taruh ...", tautan setelah titik dua ("simpan di bagian adult: <url>"), "di bagian kategori Adult", "ke dalam kategori", "masukkan ini di ...", posisi "ujung atas/bawah", "atas/bawah banget", "tepat/persis", "sekali". Belum: maksud implisit tanpa kata kerja, perintah berantai dalam satu kalimat, koreksi instruksi sebelumnya setelah pratinjau.

### 19K.3 — iterasi 2: tautan menyusul dan koreksi posisi
Implementasi berjalan / 41 terarah + 303 seluruh skrip lulus / belum diuji fisik. Tautan polos yang dikirim setelah instruksi kategori tanpa tautan digabungkan menjadi satu pratinjau (hanya bila instruksi terakhir murni milik pengguna, tanpa konfirmasi aktif). Selama pratinjau menunggu, "Bukan, taruh di paling atas/bawah" membangun ulang pratinjau pada posisi baru; token lama kedaluwarsa. Setelah konfirmasi atau pembatalan, koreksi tidak lagi mengaktifkan pratinjau. Belum: koreksi kategori/judul, koreksi setelah konfirmasi (perlu Undo), dan perintah berantai lintas pratinjau.

### 19K.3 — iterasi 1: bahasa dan rujukan (sebagian)
Implementasi parsial / 41 skrip terarah lulus / belum diuji pada perangkat. `Lakukan seperti sebelumnya` memakai tautan baru pengguna dan satu instruksi kategori yang dapat dibaca ulang dalam 10 pesan. Pertahankan posisi relatif dan pratinjau, bukan mengulang simpan. Tolak sumber lama, topik terputus, konfirmasi tertunda/gagal/dibatalkan. Belum mendukung rantai pengulangan, konteks panjang atau semua bentuk percakapan. Berikutnya uji melalui UI, klarifikasi dan struktur kompleks.

### 19K.4 — struktur kompleks: tabel, todo, bersarang
Implementasi berjalan / 41 terarah + 303 seluruh skrip lulus / belum diuji fisik. Kategori pada tabel dikenali dua cara: label di sel tabel (baris label jadi batas; label baru di kolom sama mengakhiri daftar) atau heading/paragraf di atas tabel (baris entri = sel URL murni; baris judul dilewati, baris kosong dilewati, baris tanpa tautan setelah entri pertama jadi batas). Penyisipan menambah baris baru pada posisi benar tanpa mengubah sel lain, pratinjau menampilkan "Blok #i · Baris n", dan entri ganda (lebih dari satu URL pada baris acuan untuk posisi relatif) ditolak dengan klarifikasi. Contoh `todo` kini menghasilkan blok `todo` baru, bukan paragraf; heading bersarang (H2→H3) dan toggle tetap bekerja. Belum: perintah berantai, koreksi judul/kategori sebelum konfirmasi, klarifikasi ambigu lintas blok.

### 19K.5 — pengenalan/resolusi entitas eksplisit
Implementasi berjalan / 303 skrip tools/uji lulus, termasuk pengujian pengetahuan dan audit ID/EN/JA / belum diuji fisik. Entitas hanya dikenali dari deklarasi eksplisit: label Nama/Artist/Name/名前 dan Alias/AKA/別名 pada teks kaya, daftar, atau pasangan label/nilai tabel; alias dipisahkan koma, titik koma, atau 、. Indeks menyimpan beberapa lokasi sumber per kunci, sehingga homonim tetap tampil per catatan dan diberi peringatan bahwa identitas tidak digabung otomatis. Kueri seperti `Cari identitas "Yuki" di catatan "Profil B"` hanya membaca catatan dengan judul unik; judul ganda atau tidak terbaca meminta klarifikasi. ID profil Pixiv tetap berbeda dari ID karya. Nama dalam prosa tanpa label tidak dianggap entitas, alias/akun/orang tidak dihubungkan otomatis, dan tidak ada panggilan jaringan. Belum: inferensi entitas dari prosa bebas, identitas lintas platform, graf relasi entitas, dan validasi perangkat nyata.

### 19K.6 — identitas lintas platform
Implementasi berjalan / 303 skrip tools/uji lulus, termasuk identitas URL, pencarian entitas, koleksi, statistik, dan audit ID/EN/JA / belum diuji fisik. Modul identitas URL kini juga mengenali profil X/Twitter, handle dan channel YouTube, Instagram, GitHub, artis Spotify, pengguna Danbooru, ArtStation, dan Pinterest selain profil Pixiv yang sudah ada. Varian host dan parameter berbagi yang dikenal dapat memakai kunci yang sama; query asing, parameter berbagi berulang, fragmen, port, kredensial, host tiruan, dan rute reserved tetap diperlakukan sebagai URL penuh atau ditolak. Kueri profil tanpa platform/ID atau dengan platform tidak dikenal meminta klarifikasi. Profil tidak pernah digabung dengan video, postingan, repositori, atau karya, dan username yang sama lintas platform tidak dibuktikan sebagai orang yang sama. Kueri eksplisit seperti `Cari profil X yuki`, `Cari profil YouTube @yuki`, dan `Cari profil GitHub yuki` memakai kunci yang sama dengan indeks entitas dan koleksi. Tidak ada pemeriksaan status daring atau penggabungan identitas orang lintas platform; relasi tersebut tetap untuk 19K.7. Belum mencakup semua rute legacy YouTube, seluruh reserved route, dan validasi perangkat nyata.

### 19K.7 — relasi eksplisit dan graf satu hop
Implementasi berjalan / 304 skrip `tools/uji` lulus, termasuk tes terarah `asisten-relasi-lokal.mjs` / belum diuji fisik. Deklarasi `Relasi: A ↔ B`, `Relasi: A -> B`, dan `Relasi: A → B` dikenali pada blok teks kaya (`<br>` dan anchor profil) serta tabel label/nilai atau sel utuh. Anchor tanpa `href` ditolak; tabel dan summary toggle disimpan sebagai teks polos, sedangkan rich text mempertahankan HTML saat pengeditan operator-only. Bentuk wikilink lama seperti `Relasi "Judul"` tetap memakai alur pencarian lama. Indeks derivatif menyimpan sumber blok/sel, membentuk graf satu hop tanpa BFS atau inferensi identitas, dan menghormati `catatanTerlihat`. Kueri relasi menangani homonim dengan klarifikasi cakupan catatan; kueri non-relasi tetap jatuh ke pencarian wikilink/topik lama. Aksi tambah, ubah, dan hapus memakai pratinjau bertoken, konfirmasi `catatan_presisi`, `simpanTahan()`, dan Undo; sumber yang berubah, catatan terkunci, duplikat, dan kegagalan simpan ditolak. Properti lama `relasi`/`proyek`/`induk` tidak ditimpa dan tidak ada panggilan jaringan. Belum: penelusuran berbagai relasi (.15), validasi perangkat/GGUF/endpoint nyata.

### 19K.8 — hierarki organisasi eksplisit
Implementasi berjalan / 304 skrip `tools/uji` lulus termasuk tes terarah `asisten-pengetahuan.mjs` / belum diuji fisik. Filter tag `#induk` mencakup `#induk/anak` tanpa mencocokkan prefix seperti `seni-extra`; filter folder memakai `parentId` dan `turunanRuang`, dengan jalur yang harus unik. Proyek hanya memakai nilai properti `Proyek`/`Project`/`プロジェクト` yang sudah didukung 19E: jalur eksplisit seperti `Hara/Ilustrasi` dapat dicari dari induknya, tanpa graf, BFS, atau inferensi dari judul/wikilink. Properti `relasi`, `induk`, dan `parent` lama tidak dijadikan deklarasi relasi baru dan tidak ditulis ulang. Cakupan tetap memakai catatan yang lolos `catatanTerlihat`; kueri topik/wikilink lama tetap menjadi fallback. Jalur tetap lokal 0 MB.

### 19K.9 — kamus multibahasa eksplisit
Implementasi berjalan / 305 skrip `tools/uji` lulus termasuk tes terarah `asisten-kamus-multibahasa.mjs` dan fixture integrasi `asisten-pengetahuan.mjs` / belum diuji fisik. `kamus-topik.js` menjadi sumber data bersama untuk 29 kelompok topik ID/EN/JA dan 8 klaster sinonim RAG dengan lingkup yang sengaja terpisah. Alias dinormalisasi NFC dan lowercase, kanonik serta prioritas padanan bersifat deterministik, dan alias ganda ditolak saat modul dimuat. Pencocokan persis tetap didahulukan; query yang dikutip tetap mematikan perluasan. Perluasan hanya untuk pencarian topik/kemiripan lokal dan tidak menambahkan terjemahan umum, segmentasi kalimat Jepang, atau fuzzy matching (fuzzy menyusul di .10). Inferensi identitas/proyek/tag/relasi dan perluasan aksi tulis tetap dilarang. Catatan terkunci/dihapus tetap dikecualikan; jalur tetap lokal 0 MB.

### 19K.10 — typo, slang, dan fuzzy topik lokal
Implementasi berjalan / 306 skrip `tools/uji` lulus termasuk tes terarah `asisten-fuzzy-topik.mjs` dan fixture integrasi `asisten-pengetahuan.mjs` / belum diuji fisik. `fuzzy-topik.js` memakai Damerau-Levenshtein dari `bahasa-cermin.js` dengan ambang konservatif: sisi terpendek minimal 6 huruf, jarak maksimal 1 untuk panjang maksimum ≤8 dan 2 untuk lebih panjang. Typo kueri diresolusi ke keluarga kamus agar alias ID/EN/JA tetap dapat dicari lintas bahasa; fallback catatan hanya untuk topik yang sudah dikenal dan kandidat harus sekeluarga, dengan kandidat dibatasi 512 per indeks. Slang eksplisit `ilus`, `muzik`, `cpek`, `cpk`, dan `tdr` juga dipakai pada ekspansi sinonim RAG; fuzzy bebas tidak diterapkan pada seluruh dokumen RAG. Query yang dikutip, identitas, tag, proyek, folder, relasi, dan aksi tulis tidak diperluas. Anti false-positive untuk kata pendek/varian jauh, privasi catatan terkunci/dihapus, dan jalur lokal 0 MB tetap dijaga.

### 19K.11 — bahasa Jepang eksplisit
Implementasi berjalan / 42 skrip Asisten terarah + 307 skrip `tools/uji` lulus termasuk `asisten-jepang-topik.mjs` dan fixture integrasi `asisten-pengetahuan.mjs` / belum diuji fisik. `jepang-topik.js` mempertahankan token Jepang utuh dan menambahkan alias kamus hanya bila dibatasi partikel atau akhiran yang jelas. Contohnya `イラストを描く` dan `音楽を聴く` dapat dicari lewat alias `イラスト` dan `音楽`, tetapi `イラストレーション`, `音楽家`, dan `本好き` tidak otomatis cocok. Indeks topik dan scoring RAG memakai aturan yang sama; bigram yang merupakan alias kamus disaring saat batasnya tidak valid. Tidak ada segmentasi morfologis bebas, fuzzy Jepang, terjemahan umum, inferensi semantik, atau jaringan. Query dikutip, identitas, tag, proyek, folder, relasi, dan aksi tulis tetap tidak diperluas; privasi catatan terkunci/dihapus dan jalur lokal 0 MB tetap dijaga.

### 19K.12 — graf terpadu
Implementasi berjalan / 43 skrip Asisten terarah + 308 skrip `tools/uji` lulus termasuk tes integrasi `asisten-graf-terpadu.mjs` / belum diuji fisik. Perintah `Graf terpadu` menampilkan peringkat wikilink dan relasi eksplisit satu hop dalam satu hasil berpaginasi delapan entri, dengan arah, sumber blok/sel, tindakan sumber, dan peringatan homonim. `Graf pengetahuan` tetap memakai format lama ketika tidak ada relasi eksplisit dan menambahkan bukti relasi ketika deklarasi tersebut ada. Wikilink dan relasi eksplisit tetap tipe bukti terpisah: nama entitas tidak otomatis dipetakan ke judul catatan atau identitas lain, tidak ada BFS lintas relasi sebelum .15, serta tidak ada inferensi dari tag/folder/proyek/semantik, jaringan, atau aksi tulis. Catatan terkunci/dihapus tetap dikecualikan. Berikutnya .13 pencarian kontekstual.

### 19K.13 — pencarian kontekstual
Implementasi berjalan / 44 skrip Asisten terarah + 309 skrip `tools/uji` lulus termasuk `asisten-konteks-pencarian.mjs` / belum diuji fisik. Resolver read-only `konteks-pencarian.js` memakai maksimal delapan pesan untuk rujukan pendek (`itu`, `ini`, `yang tadi`) dan follow-up baca mendalam. Kueri selalu berasal dari pesan pengguna; metadata `konteksSumber` menyimpan ID, sidik, `updatedAt`, dan jumlah blok tanpa menyalin isi catatan atau masuk ke payload LLM. Sidik dan visibilitas diperiksa ulang, termasuk kunci PIN, homonim judul/ID, pergantian topik, riwayat perintah tulis, dan catatan yang dihapus/diubah. Hasil dengan metadata divalidasi meskipun memakai pola tanya-ulang lama; hasil nihil tanpa sidik dapat dihitung ulang pada state kini melalui kompatibilitas lama, sedangkan rujukan baru tanpa metadata meminta klarifikasi. Normal, regenerate, continue, edit, varian, dan Asisten Cepat mempertahankan payload pengguna, konfirmasi, token tulis, pratinjau, dan aksi tulis; metadata dihapus saat teks/aksi diedit. Belum ada uji fisik, GGUF/endpoint nyata, atau validasi perangkat. Berikutnya .14 arsitektur semantik opsional.

### 19K.14 — arsitektur semantik opsional
Implementasi berjalan / 45 skrip Asisten terarah + 310 skrip `tools/uji` lulus termasuk `asisten-semantik-lokal.mjs` / belum diuji fisik. Modul daun `semantik-lokal.js` memberi peringkat statistik lokal (IDF halus + BM25 ringan di atas indeks 19A/B yang sudah tervalidasi sidik/visibilitas) dan fallback konsep sinonim RAG hanya bila hasil persis/padanan kosong. Semantik hanya menajamkan urutan di dalam kelas bukti yang sama (persis selalu di atas padanan, label hasil tetap membedakan kata persis dari padanan) dan tidak pernah menjadi bukti: rerank hanya memakai token yang sudah terbukti cocok, kandidat tetap berasal dari `catatanTerlihat`, dan cache dibersihkan seperti jalur lain saat terkunci/tersembunyi. Kueri dikutip, identitas, tag, folder, proyek, relasi, wikilink, graf, dan aksi tulis tidak pernah diperluas; ONNX MiniLM tetap jalur terpisah di modul catatan dan tidak digabungkan ke sini. Saklar `semantikLokalAktif` (bawaan aktif) dapat dimatikan di Setelan Asisten dan mengembalikan urutan lama persis. Belum ada uji fisik, GGUF/endpoint nyata, embedding neural, atau validasi perangkat. Berikutnya .15 penelusuran berbagai relasi.

### 19K.15 — penelusuran berbagai relasi
Implementasi berjalan / 46 skrip Asisten terarah + 311 skrip `tools/uji` lulus termasuk `asisten-relasi-penelusuran.mjs` / belum diuji fisik. Rantai deklarasi `Relasi: A ↔ B -> C` kini terbaca indeks sebagai sisi-sisi berurutan (maksimal 8 entitas, seluruh rantai ditolak bila satu ruas tidak valid), sedangkan API satu deklarasi untuk jalur tulis tetap menolak rantai. Kueri `Jalur relasi "<A>" ke "<B>"`, `telusuri relasi antara A dan B`, dan sufiks `sampai N langkah` (maksimal 3, bawaan 1) pada `Cari relasi ...` menelusuri BFS terbatas hanya di atas deklarasi eksplisit: profil menyatu lintas catatan lewat kunci platform/ID, occurrence nama tetap per catatan sehingga homonim tidak pernah digabung atau dilintasi, traversal mundur tetap menampilkan panah terbalik dan teks deklarasi asli, cakupan `di catatan "..."` membatasi resolusi ujung dan lintasan, dan batas 40.000 simpul gagal dengan aman. Jalur wikilink 19I yang ada tidak pernah diganti; hanya bila nihil, pertanyaan hubungan antar catatan jatuh ke penelusuran gabungan wikilink + deklarasi dengan bukti sumber per langkah (maksimal delapan ditampilkan). Catatan terkunci/dihapus tetap dikecualikan; tidak ada jaringan, inferensi identitas/tag/folder/proyek/semantik, atau aksi tulis. Belum ada uji fisik, GGUF/endpoint nyata, atau validasi perangkat. Berikutnya .16 bukti/keyakinan/kontradiksi.

### 19K.16 — bukti/keyakinan/kontradiksi relasi
Implementasi berjalan / 47 skrip Asisten terarah + 312 skrip `tools/uji` lulus termasuk `asisten-bukti-relasi.mjs` / belum diuji fisik. `kelompokPernyataanRelasi` mengelompokkan deklarasi eksplisit per pasangan kunci (nama/profil yang ditulis pengguna): varian identik dari banyak sumber digabung dalam satu entri jawaban dengan daftar sumber dan hitungan "dinyatakan di N catatan", sedangkan pasangan dengan varian berbeda bentuk (arah/operator) ditandai "pernyataan berbeda untuk pasangan ini" dan tidak ada varian yang dipilih otomatis. Kueri khusus `Cari konflik relasi`, `Relasi yang bertentangan`, dan `Pernyataan relasi yang berbeda` (dengan `halaman` dan cakupan `di catatan "..."` opsional) mendaftar semua varian beserta sumbernya; metadata bukti `bukti('cari')` kini membawa medan `konflik` terpisah dari `ambigu` homonim dan tetap divalidasi `normalisasiBukti`. Pengelompokan terjadi per kunci yang ditulis, occurrence nama tetap tidak digabung, catatan terkunci/dihapus tidak pernah menjadi sumber varian, dan graf terpadu .12 tetap menampilkan sisi apa adanya. Belum ada uji fisik, GGUF/endpoint nyata, atau validasi perangkat; jalur entitas .15 tetap menampilkan langkah apa adanya tanpa anotasi konflik. Berikutnya .17 klarifikasi.

### 19K.17 — klarifikasi satu pertanyaan
Implementasi berjalan / 48 skrip Asisten terarah + 313 skrip `tools/uji` lulus termasuk `asisten-klarifikasi.mjs` / belum diuji fisik. Ambiguitas yang sebelumnya jalan buntu kini menjadi satu pertanyaan dengan pilihan bernomor: judul catatan dipakai beberapa catatan (cakupan identitas/relasi, ujung jalur awal/akhir, pusat wikilink/kemiripan), dan nama entitas muncul di beberapa catatan (tetangga relasi serta ujung jalur entitas, satu per satu secara iteratif). Modul `klarifikasi.js` menyimpan satu pertanyaan tertunda di RAM dengan token dan kedaluwarsa lima menit (pola draf blok `tools.js`); jawaban pendek diterima hanya bila cocok tepat dengan satu pilihan (nomor, pertama/terakhir, judul/cuplikan catatan, atau "yang di …"), perintah topik baru membuang pertanyaan, dan mode selain normal tidak mengonsumsi jawaban. Resolusi menjalankan ulang kueri asli dengan terusan terakumulasi per slot ujung (`perUntuk`), konteks catatan asal dipertahankan lewat ID, kandidat hanya dari catatan terbaca kini sehingga duplikat terkunci tidak memicu pertanyaan, dan kueri tak ambigu tidak berubah. Filter organisasi ambigu, jalur LLM/tool lain, serta edit/pesan-ulang tetap memakai perilaku lama. Belum ada uji fisik, GGUF/endpoint nyata, atau validasi perangkat. Berikutnya .18 integrasi 0 MB/GGUF/endpoint.

### 19K.18 — integrasi 0 MB/GGUF/endpoint
Implementasi berjalan / 314 skrip `tools/uji` lulus termasuk `asisten-integrasi-mesin.mjs` / belum diuji fisik. Inti kueri relasi diekstrak menjadi `jalankanKueriRelasi` yang dipakai bersama jalur chat dan tiga alat observasi baru di `tools.js` (`catatan_relasi` dengan cakupan dan kedalaman s.d. 3 langkah, `catatan_jalur_relasi`, `catatan_konflik_relasi`): argumen model divalidasi parser yang sama (`bacaReferensiEntitas`), sehingga bukti, sitasi blok, pengelompokan pernyataan .16, dan pertanyaan klarifikasi .17 identik persis di jalur chat maupun panggilan alat — teks jawaban alat dibuktikan sama byte-per-byte dengan perintah chat yang setara. Karena `susunInstruksiToolCalling` dan `daftarToolsOpenAi` sama-sama membaca registry, alat yang sama otomatis terlihat oleh GGUF native (lewat protokol `<tool_call>` teks; `nativeTools` tetap khusus endpoint agar plugin `LocalLlm` tidak menerima skema yang tidak didukungnya), endpoint (skema fungsi OpenAI), dan loop observasi Observe→Think. Homonim ambigu lewat alat menghasilkan pertanyaan klarifikasi .17 apa adanya (pesan sintetis kanurat urutan parser disimpan sebagai `pesanAsal`, jawaban pengguna di jalur chat normal menjalankan ulang kueri, model dilarang memilihkan jawaban). Kata domain `relasi|hubungan|konflik` ditambahkan ke pola kategori catatan agar alat ini terpilih dalam anggaran slot. Uji lintas mesin membuktikan kueri deterministik 19K.15–.17 menjawab identik pada konfigurasi instan/native/endpoint tanpa satu pun panggilan inferensi atau fetch, loop GGUF native dan endpoint tersimulasi menjalankan alat dan menerima observasi bukti asli, serta catatan terkunci tidak pernah muncul lewat alat. Belum ada uji fisik, GGUF/endpoint nyata (model kecil nyata mungkin kurang andal memakai `<tool_call>`), atau validasi perangkat. Berikutnya .19 performa/privasi.

### 19K.19 — performa/privasi
Implementasi berjalan / 315 skrip `tools/uji` lulus termasuk `asisten-performa-privasi.mjs` / belum diuji fisik. Privasi: snapshot konteks catatan (pil "Membahas catatan" di layar + parameter `catatanKonteks` pemanggil lain) sekarang digugurkan di pintu router bila catatannya sudah tidak terbaca (terkunci/dibuang/dihapus) sebelum menyentuh jalur instan maupun payload LLM — kontrol catatan terbaca tetap menjadi konteks normal. `layar.js` dan `klarifikasi.js` mendengar event `hara-kunci-catatan` yang sudah ada: variabel snapshot konteks dan pilnya dibersihkan segera, dan pertanyaan klarifikasi tertunda (labelnya memuat cuplikan isi) dibuang, melengkapi pengosongan cache indeks oleh `indeks-pengetahuan` yang sudah berjalan lewat event yang sama. Performa: graf relasi kini dimemo satu slot dengan verifikasi identitas ketat (urutan daftar catatan + objek entri indeks yang sama persis), sehingga kueri berulang dan lintas jenis (tetangga/konflik/jalur) atas vault yang sama tidak membangun graf ulang, sedangkan edit, susun ulang, atau penguncian selalu membangun ulang; `kelompokPernyataanRelasi` dimemo per objek graf via WeakMap (graf immutable, semua pemanggil hanya membaca). Konter `statusIndeks().grafDibangun` membuat perilaku ini terukur di tes. Vault sintetis 300 catatan membuktikan cache indeks tetap terbatas (≤128 catatan, biaya ≤40000) dan jawaban tetap benar; di luar kapasitas cache graf tetap dibangun per kueri seperti sebelumnya (batas kerja dijaga cache dan BFS, bukan memo). Audit pendamping: gerbang `memoriAktif` pada memori episodik tetap berlaku dan tidak diubah batch ini; tidak ada pengiriman data otomatis keluar perangkat. Enkripsi memori/jurnal lokal plaintext dan pengukuran RAM/baterai perangkat nyata tetap di luar cakupan batch ini dan masuk .20/29. Berikutnya .20 regresi dan validasi kemampuan.

### Perbaikan pasca-19K.19 — sapaan obrolan (laporan perangkat)
Implementasi berjalan / 316 skrip `tools/uji` lulus termasuk `asisten-sapaan-obrolan.mjs` / belum terverifikasi di perangkat pelapor (menunggu build baru). Laporan nyata: sapaan "Halo maou" dibalas dump pencarian Vault (catatan berisi #halo) dan "Maou lagi apa" dibalas dump "Memori Sebelumnya" — obrolan biasa yang jatuh ke fallback RAG otak-instan. Penyebab: regex sapaan lama berjangkar penuh (`^halo…$`) sehingga vokatif nama dan basa-basi tidak cocok dan intent berakhir `rag`. Perbaikan di `analisisIntent`: sapaan kini toleran vokatif (maks. 10 kata sisa) dengan dua pembatal — kata aksi/perintah di sisa kalimat ("Halo cari catatan …") dan kata tanya di awal sisa ("Halo, apa itu vault?") — plus pola basa-basi pendek ("apa kabar", "lagi apa/ngapain", "how are you") yang diarahkan ke intent `sapa`. Pencarian kata kunci sungguhan ("Pixiv") tidak berubah. Antrean berikutnya tetap .20 regresi dan validasi kemampuan.

### Antrean 19K (belum selesai)
- .20 regresi dan validasi kemampuan.
