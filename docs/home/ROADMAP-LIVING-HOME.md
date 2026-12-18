# Hara Living Home — rencana kerja dan catatan kemajuan

Tujuan: ruang personal yang tenang, mudah dipakai dengan satu tangan, responsif dan tetap berguna offline. Pertanyaan layar pertama: apa yang penting sekarang, di mana melanjutkan, bagaimana mencatat? Jangan jadikan semua fitur aktif sekaligus. Lanjutkan [fondasi estetika](ROADMAP-BERANDA-ESTETIK.md), bukan membangun Beranda kedua.

## Urutan kerja

Setiap tahap merupakan lingkup, bukan klaim fitur sudah tersedia. Periksa implementasi sebelum menambah komponen. Catat hasil dan pekerjaan tersisa di bawah.

- [x] 0. Audit web awal (validasi perangkat terpisah). Audit kode, screenshot, alur sentuh/keyboard, data ganda, startup, memori dan baterai. Bandingkan kondisi baru/kosong, pengguna lama, data banyak, offline dan kunci aktif.
- [ ] 1. Registri widget tunggal: ID stabil, kategori, ukuran, pengaturan, privasi, sumber data, render/mount/update/unmount. Penjadwal bersama, pembaruan lokal berbasis perubahan data, lazy mount di dekat viewport, lepas timer/media saat keluar. Profil performa otomatis, hemat, seimbang, maksimal; batasi blur, GIF, canvas, partikel dan thumbnail.
- [ ] 2. Hierarki: Hero → perintah → pendamping ringkas → favorit → Hari Ini → aktivitas/lanjutkan → ruang pribadi. Navigasi tetap mudah ditemukan. Hindari pengulangan informasi, kartu kaca dan judul berlebihan. Token warna, tipografi, jarak, radius, ikon dan elevasi bersama; kepadatan ringkas/nyaman/lapang. Umpan balik sentuhan 80–140 ms, komponen 150–240 ms, layout 200–300 ms, wallpaper 400–800 ms. Haptik opsional, hormati pengurangan gerak.
- [ ] 3. Edit langsung via tahan lama dan tombol: grid 4 kolom ponsel (1×1, 2×1, 2×2, 4×1/2/3), drag serta alternatif tombol, ubah ukuran dan isi responsif, sembunyi, duplikasi yang didukung, kunci posisi, jarak, tambah, undo/redo, reset, pratinjau dan simpan. Tumpukan manual/cerdas opsional, indikator halaman, jangan bergeser saat disentuh.
- [x] 4. Dock favorit per profil, label dan ikon, badge opsional, folder, tautan langsung ke fitur, catatan, jurnal, playlist, rekaman, transaksi, percakapan, proyek, preset Renamer dan rutinitas. Direktori semua fitur memakai registri yang sama, pencarian, kategori, grid/daftar.
- [x] 5. Kembangkan pemutar yang ada: mini/penuh, cover adaptif, seek, favorit, antrean, timer dan lirik. Dompet: nominal tersembunyi, anggaran, aman dibelanjakan, transaksi, tagihan dan grafik. Ritme: sinkron mood, energi, kebiasaan, napas dan jurnal. Catatan semat multi-instance dengan checklist dari sumber, hormati kunci.
- [x] 6. Hari Ini: agenda berikutnya, progres, keterlambatan, Top 3 manual/tautan tugas, jadwal ulang dan penyelesaian dua arah. Hubungkan Pomodoro ke tugas dan statistik, tawarkan selesai/lanjut setelah sesi. Ringkasan pagi, siang, sore, malam dan jam tenang tanpa memindahkan layout mendadak.
- [x] 7. Hero minimal, sapaan, editorial, karakter, lanskap, pixel, compact, dashboard. Jam analog/digital/flip, font, bobot, spasi, posisi, warna, efek, detik, tanggal, 12/24 jam dan zona kedua. Playlist wallpaper lokal per fase waktu/hari/buka/cuaca/profil/tema, favorit dan acak tanpa repetisi, crossfade, lapisan PNG/mask kedalaman, kontras per area.
- [x] 8. Home Studio sederhana/lanjutan: pratinjau langsung, bandingkan, batal/terapkan, undo, reset per bagian, duplikat, favorit, impor/ekspor .hara-theme tanpa data privat. Palet wallpaper dengan warna terkunci; preset Signature, Soft/Liquid Glass, Minimal, Material, Paper, Midnight, OLED, Pixel, Pastel, Monochrome, Cozy, Cyber, Editorial, Character. Profil default, belajar, kerja, kreatif, santai, finansial, malam, minimalis, pribadi; jadwal waktu/hari/fokus opsional dan override manual.
- [x] 9. Sahabat Hara: nonaktif, avatar, compact, kartu, Hero, melayang, penuh, pixel. Persona aktif dan paket visual Maou, ekspresi ringan lokal, saran berdasarkan data berizin, chip tindakan dan tunda. Satu saran, tidak mengulang penolakan, tidak mengganggu fokus atau menyimpulkan emosi. Atur frekuensi, gerak dan jam tenang.
- [x] 10. Spotlight Cari/Buat/Tanya AI, suara, hasil lintas modul dengan aksi langsung. Parser lokal tanggal, transaksi, pengingat, fokus, playlist, kalkulasi, catatan, pencarian dan tema. Pratinjau serta konfirmasi perubahan penting; LLM opsional untuk ambiguitas.
- [x] 11. Kapsul aktivitas ganda: musik, fokus, rekaman, ekspor, Renamer, unduhan model, impor, cadangan, pembaruan. Pusat notifikasi lokal terbatas, kategori, pengelompokan, baca/hapus/tunda dan buka sumber. Jangan simpan setiap toast.
- [x] 12. Mode privat global/per widget, samarkan nominal, agenda, foto, mood, catatan, saran dan riwayat; opsi aktif kembali setelah background. Bukan pengganti autentikasi. Onboarding opsional berdasarkan kebutuhan, suasana dan karakter; empty state dengan satu aksi. Audit aksesibilitas menyeluruh.
- [x] 13. Standby jam, musik, fokus, karakter, galeri dan dashboard meja. Landscape, OLED, pergeseran anti-burn-in, redup otomatis, swipe, privasi dan tetap menyala opsional saat mengisi daya.
- [x] 14. Widget opsional: rekam langsung, Inbox lintas konten, lanjutkan Zine/audio/dokumen/draf, belajar, kilas balik dengan tunda/sembunyikan, penyimpanan dan cadangan, penghitung target, rutinitas pagi/belajar/kreatif/tidur dengan izin.
- [x] 15. Eksperimen nonbawaan: ruangan interaktif (rak, radio, jam, jurnal, jendela, kalender, celengan, meja gambar, karakter), kebun tanpa hukuman, konstelasi kenangan dan paket lingkungan karakter.
- [ ] 16. Regresi lengkap, migrasi dan pemulihan, uji WebView Android nyata, ukur ulang dan dokumentasikan perbedaan. Pertahankan jalur kembali ke tampilan lama selama migrasi.

## Syarat setiap tahap

Jangan timpa pilihan lama. Satu sumber per data, tidak ada akses konten terkunci dari pratinjau, pencarian atau AI. Uji bahasa ID/EN/JA, terang/gelap, kontras wallpaper ekstrem, teks besar, keyboard, gerak terbatas, layar 320/390/768 px dan landscape. Periksa navigasi kembali, refresh dan pergantian profil. Jalankan uji Beranda dan modul terdampak. Bedakan hasil otomatis dari bukti visual/perangkat; catat apa yang belum diverifikasi.

## Putaran 1 — audit kode dan fondasi awal

- `beranda-tema.js`: 13 widget, 10 bawaan; Musik dan sinkronisasi tugas Top 3 sudah punya implementasi. Urutan bawaan sebelumnya diduplikasi terpisah dari daftar widget. Pertahankan urutan tersimpan dan deduplikasi saat normalisasi.
- `beranda.js` dan `beranda-bento.js`: dua interval detik untuk Hero dan fokus. Satukan detak visual, jeda saat dokumen tersembunyi, hitung dari waktu aktual saat kembali. Sapaan/cuaca, Spotlight dan Standby masih memiliki siklus sendiri.
- `beranda.css`: bilah gulir sebelumnya memakai target 30 px dan tombol tersembunyi masih bisa menerima Tab. Perbesar sasaran, beri pembeda pencarian dan fokus keyboard.
- Berikutnya: validasi visual, ukur startup, petakan data mood/kebiasaan dan kontrak widget sebelum migrasi layout. Belum ada pengukuran perangkat.

## Putaran 2 — kontras, data dan jarak

- Chromium: sebelum perbaikan, judul gelap di atas senja, teks pencarian pucat, nama Maou terpotong dan `NaN°` dalam briefing. Koreksi kontras, pembungkusan nama dan konversi label suhu. Uji angka nol, label °C dan kondisi offline.
- Visibilitas dan urutan bawaan bersumber dari registri. Atur Beranda → Widget menyediakan jarak 8/12/20 px; konfigurasi lama tetap 12 px. Pilihan tersedia dalam ID/EN/JA.
- Chromium: lebar dokumen tidak melampaui 320/390/768 px dan pilihan Lapang menerapkan gap 20 px. Belum verifikasi WebView fisik, semua tema atau teks besar. Berikutnya: evaluasi tombol mengambang saat sheet terbuka, hierarki kartu, dan sumber data mood/kebiasaan.

## Tahap 0 — penutupan audit web

- Chromium lokal, jaringan eksternal diblokir, data awal: DOMContentLoaded 1,27–1,35 detik, heap JS dilaporkan ~15,2 MB (dua sampel, bukan tolok ukur Android). Uji buka/tutup Widget dan ketiga jarak pada 320×640, 390×844, 768×1024 dan 844×390; pilihan terakhir bertahan setelah reload. Kapsul Asisten disembunyikan selama dialog Atur agar tidak menutupi kontrol.
- `ritme/simpan.js` sudah menjembatani `hara.beranda.bento.mood.v1` dan `hara.beranda.habit.v1` serta membaca data fokus. Jangan menduplikasi penyimpanan atau menyalin balik data terenkripsi. Uji data besar, kunci, baterai dan WebView tetap menjadi gerbang validasi tahap 5/16.

## Tahap 1A — siklus hidup Beranda

- Tunda kueri media Lanjutkan dan Kenangan hingga slot mendekati viewport (320 px); fallback langsung pada browser tanpa IntersectionObserver. Observer dilepas saat keluar atau render ulang.
- Sapaan, rotasi Spotlight dan penyegaran cuaca hanya berjalan selama Beranda terlihat. Hapus permintaan cuaca startup tambahan. Batalkan transisi hint saat keluar.
- 16 berkas uji Beranda dan skenario Chromium empat ukuran, termasuk jarak setelah reload, lulus. Berikutnya 1B: kontrak registri, pembaruan parsial dan profil performa. Tahap 1 belum ditutup.

## Tahap 1B — registri runtime

13 kontrak render dengan pembaruan selektif untuk cuaca, waktu, musik dan agenda. Widget tersembunyi dilewati dan diperbarui ketika dibuka kembali. Pemuatan media mengikuti registri. Hapus refresh rangkap Ringkasan dari aksi fokus. 17 uji Beranda dan Chromium empat ukuran lulus.

## Tahap 1C — profil performa visual

Atur Beranda → Gaya: Otomatis memakai indikator RAM/inti/hemat data bila tersedia, Ringan menonaktifkan efek berat, Seimbang mempertahankan ID halus (~30 fps partikel), Maksimal ~60 fps. Kecepatan gerak berdasarkan waktu, bukan hitungan frame. Preferensi pengurangan gerak sistem diprioritaskan. Chromium 320/390/768/844: empat pilihan, ganti reduced-motion saat aktif, jarak dan reload lulus. Belum mengukur FPS/baterai fisik. Tindak lanjut: batas GIF/thumbnail saat pengembangan wallpaper dan galeri, ukuran dan privasi per widget pada tahap 3/12.

## Tahap 2A — token visual

Skala lokal judul, keterangan, padding, radius, elevasi, jarak dan fokus keyboard. Uji otomatis Beranda lulus; tinjauan 320 px menemukan tanggal terpotong, aksi Sahabat berulang dan metrik pagi terlalu tinggi untuk diperbaiki di 2B.

## Tahap 2B — hierarki bagian atas

Aksi Sahabat dua kolom, tanggal briefing dapat membungkus, cuaca tidak tersedia tidak menghabiskan slot metrik. Pilihan urutan pengguna dipertahankan. Tinjauan screenshot 320/390 px, pemeriksaan lebar dan kontrol widget empat ukuran, 18 uji Beranda. Lanjutkan 2C: permukaan dan kontras lintas tema, periksa tumpang tindih kapsul.

## Tahap 2C — permukaan kartu

Agenda menggunakan kelas kartu bersama agar teks terang tidak bertemu permukaan putih. Atur lapisan dasar bening/garis/kaca dan kontras pintasan Lanjutkan. 18 uji Beranda serta perpindahan ketiga gaya melalui UI Chromium di empat ukuran lulus.

## Tahap 2D — Musik dan Bento

Selaraskan teks keadaan kosong Musik, ukuran ikon ambience, angka preset fokus dan pembungkusan progres. Label suara tetap tersedia untuk pembaca layar. Tinjauan visual 390 px dan pemeriksaan lebar di empat ukuran; 18 uji Beranda lulus. Lanjutkan 2E: gerak dan interaksi.

## Tahap 2E — interaksi mikro

Centang dan progres Top 3 serta perubahan fase mengikuti aksi, bukan render rutin. Chromium: tambah prioritas, Space untuk menandai, Enter untuk ganti fase dan pemulihan fokus berhasil. Animasi fase menjadi none dengan reduced motion. 18 uji Beranda lulus.

## Tahap 2F — aksesibilitas Atur Beranda

Tab dengan panah/Home/End, label panel, fokus tetap di dialog, Escape bertingkat dari Intip dan fokus kembali ke pemicu. Posisi gulir dipertahankan di tab yang sama. Chromium 320/390/768/844 dan 18 uji Beranda lulus. Berikutnya 2G: audit visual akhir termasuk teks besar, kontras dan kapsul.

## Tahap 2G — audit web dan penyelesaian visual

Chromium offline dengan 13 widget aktif, nama panjang, ID/EN/JA dan lebar 320/390/768/844. Tidak ditemukan overflow horizontal halaman atau slot pada dua rangkaian (ukuran asli dan simulasi font 16 px dengan tema dibalik). Perbaikan: terjemahan saat startup, sapaan dan 10 kutipan bawaan, nama kebiasaan, dan kapsul 24×48 di tepi layar kecil. Konten karakter dan kebiasaan tersimpan tidak diterjemahkan. Simulasi bukan pengganti uji font Android, wallpaper pengguna, TalkBack dan data besar di tahap 16. Navigasi favorit adaptif dan pengeditan langsung mengikuti tahap 3–4.

## 3A — mesin urutan

Skema urutan/tampil lama dipertahankan. Normalisasi ID dan operasi pindah bersama, draf terisolasi, posisi tersembunyi tetap dan riwayat 60 perubahan. 19 uji Beranda lulus.

## 3B — susun widget langsung

Atur → Widget → Susun widget atau tahan 600 ms pada ruang kosong. Kartu asli menjadi pratinjau noninteraktif. Panah menggeser kartu, urung/ulang mengubah draf, Batal/Escape/Back membatalkan. Selesai menulis urutan saja melalui tema terakhir. Chromium 320 px: pindah, urung, ulang, batal, simpan dan reload. Drag langsung belum termasuk (3C).

## 3C — seret langsung

Gagang titik di samping nomor, garis sisip dan label posisi tanpa menyalin isi widget. Gulir otomatis berbasis jarak dari tepi, satu perubahan draf per lepas. Escape/Back pertama membatalkan seret, kedua membatalkan editor. 20 uji Beranda; Chromium 320 px: mouse, emulasi sentuh, pembatalan, auto-scroll, undo/redo tombol dan simpan/muat ulang. Belum diuji di perangkat fisik. Selanjutnya 3D grid dan ukuran adaptif.

## 3D — grid adaptif dan lebar widget

Grid 4 kolom; tombol 1/½ untuk Musik, Agenda, Coretan, Kebiasaan dan Kilas Balik. Dua pilihan ½ berurutan berbagi baris mulai 320 px. Pilihan tanpa pasangan otomatis memenuhi baris, tinggi mengikuti isi. Draf ukuran bersama urutan, undo/redo, batal, preset pribadi dan penyimpanan tema. Seret horizontal antaranggota satu baris. Chromium: simpan/reload dan undo/redo 320 px; pemeriksaan overflow 12 kombinasi lebar/bahasa. Belum ada ukuran tinggi manual atau pecahan Bento.

## 3E — galeri widget

Tombol + di editor membuka 13 ilustrasi statis tanpa data pribadi, pencarian, kategori dan pilihan lebar yang didukung. Tambah/sembunyikan masuk riwayat draf bersama urutan dan ukuran; widget terakhir dilindungi. Chromium 320 px: filter, cari, tambah Coretan, Escape, urung/ulang, batal, simpan dan muat ulang. Android fisik dan TalkBack belum diuji. Selanjutnya 3F pengaturan dan kunci per widget.

## 3F — kunci urutan individual

Ketuk judul widget di editor untuk mengunci atau membuka urutannya. Tombol dan seret tidak bisa melintasi widget terkunci. Di editor hanya widget terlihat yang ikut pengurutan; di Atur semua baris ikut. Kunci bukan koordinat layar: ukuran dan visibilitas tetap independen. Riwayat draf, simpan dan preset pribadi menyertakan kunci. Chromium 320 px: kunci, tombol tetangga, simpan/muat ulang dan buka kunci. Berikutnya 3G pratinjau dan riwayat lanjutan.

## 3G — pratinjau, perbandingan dan riwayat

Pratinjau menyembunyikan kontrol tanpa menulis preferensi. Tombol Tata letak awal membandingkan dengan kondisi saat editor dibuka. Escape/Back kembali ke draf. Pulihkan awal merupakan satu langkah yang dapat diurungkan, bahkan setelah batas 60 perubahan. Ctrl/Cmd+Z, Shift+Ctrl/Cmd+Z dan Ctrl/Cmd+Y di luar bidang masukan. Uji Chromium 320 px dan riwayat otomatis; perangkat fisik belum diuji. Berikutnya 3H tumpukan manual.

## 3H — tumpukan manual

Gunakan Tumpuk dengan atas pada widget kedua dan seterusnya. Pisahkan memutus sambungan ke pendahulu. Sambungan juga dilepas bila pasangan tidak lagi berurutan setelah pindah/sembunyi. Tumpukan tampil selebar baris, preferensi lebar individual tetap tersimpan. Panah dan indikator halaman tanpa rotasi otomatis; halaman aktif hanya di DOM. Chromium 320 px: gabung, navigasi pratinjau, simpan, muat ulang, ganti halaman dan pisahkan. 20 uji Beranda dan audit 8/8; TalkBack dan perangkat fisik belum diuji. Berikutnya 3I tumpukan cerdas opsional.

## 3I — tumpukan cerdas opsional

Aktifkan di kartu pertama setiap tumpukan. Saat pertama dirender, prioritas lokal dimulai dengan Ringkasan (05–10), Fokus (10–17), Kebiasaan (17–21), lalu Ringkasan (21–05). Gunakan anggota lain yang relevan atau kartu pertama jika tidak cocok. Tanpa membaca isi, timer, jaringan atau rotasi saat digunakan. Pilihan manual hanya di DOM, terpisah dari pratinjau. Pemisahan menghapus opsi bila kepala tidak lagi memiliki anggota. Uji batas jam, urung, pemulihan, Chromium 320 px pukul 06:00 (pratinjau, simpan, muat ulang, pilihan manual dan batal). Android fisik/TalkBack belum diuji. Berikutnya 3J multi-instance.

## 3J — multi-instance terbatas: Coretan Cepat

Galeri menyediakan tiga ruang tetap (15 slot total, 10 aktif bawaan). ID dan kunci lama tetap untuk ruang pertama termasuk integrasi asisten. Ruang 2 dan 3 opsional, tidak menyalin teks. Setiap ruang punya ukuran, urutan, kunci, visibilitas, tumpukan dan isi sendiri. Teks lokal tidak terenkripsi, tidak dimasukkan ke preset. Sembunyikan bukan hapus. Belum ada duplikasi bebas; catatan semat tetap tahap 5. Uji Chromium 320 px: tambah ketiganya, isi, bersihkan ruang kedua, muat ulang. Uji otomatis konversi ruang pertama tanpa mengubah kedua. Android fisik belum diuji. Berikutnya 3K preset dan profil.

## 3K — profil tata letak

Editor → Profil: Produktif, Belajar, Kreatif, Santai, Minimalis dan susunan preset pribadi. Profil mengganti urutan, visibilitas, lebar, kunci dan tumpukan dalam satu langkah draf, tanpa mengubah jarak atau tema. Simpan di dialog menyimpan profil secara terpisah dari Selesai. Maksimum 8 bersama preset pribadi di Atur; hapus lewat Atur sebelum menambah saat penuh. Uji Chromium 320 px: profil bawaan, simpan pribadi, urung, terapkan, batal, simpan dan muat ulang. Uji otomatis batas dan isolasi tema. Belum diuji di Android fisik. Selanjutnya 3L audit tahap 3.

## 3L — audit integrasi editor web

- Penyimpanan: tidak memberi notifikasi sukses untuk penulisan tema yang ditolak. Editor mempertahankan draf untuk dicoba lagi. Coretan menandai teks yang belum tersimpan; kegagalan hapus tidak mengosongkan input. Juga periksa kegagalan pada aksi asisten, preset dan impor.
- Siklus editor: sinkronkan slot opsional sesudah keluar agar penyegaran tema tidak mengosongkan draf dan Batal tidak meninggalkan isi pratinjau baru di slot tersembunyi. Jangkar gulir mengikuti halaman tumpukan yang tampil.
- Atur: lindungi slot terakhir, pulihkan konfigurasi lama yang kosong dengan Spotlight, reset urutan termasuk lebar, kunci dan tumpukan. Ikon kunci editor tanpa ketergantungan emoji. Perbaikan ruang untuk teks besar di Fokus dan kontrol bawah.
- Regresi permanen: `tools/uji/beranda-paket4.mjs` menguji penolakan penulisan, tidak adanya event sukses semu, isi lama, slot terakhir dan reset. 20 skrip `beranda-*.mjs`, `asisten-v2-faseD.mjs`, audit visual/sentuh/i18n 8/8 dan `git diff --check` lulus. jsdom tidak merender canvas.
- Pemeriksaan Chromium sementara: ID/EN/JA × 320×760, 390×760, 768×760, 844×390 × editor/profil/galeri/pratinjau × normal dan simulasi 18 px pada kontrol. Tidak ada luapan horizontal terdeteksi pada elemen terukur setelah perbaikan. Simulasi kuota, coba lagi, pembaruan tema, empat siklus buka/pratinjau/batal, drag mouse/sentuh emulasi, grid, tumpukan cerdas dan profil. Bukan uji memori jangka panjang atau bukti fisik.
- 3L web selesai untuk fitur terpasang. Checklist induk 3 tetap terbuka: lebar saat ini setengah/penuh dengan tinggi otomatis, belum semua ukuran target 1×1–4×3. Multi-instance terbatas pada tiga Coretan. Android fisik, TalkBack, baterai dan memori jangka panjang belum divalidasi. Tahap berikut: navigasi (4).

## 4A — direktori fitur bersama

Lainnya menampilkan semua aksi registri, layar utama lebih dulu. Kategori dan pencarian multikata dapat digabung; hanya pilihan kisi/daftar disimpan, bukan kata pencarian. Spotlight memakai daftar ID dan aksi yang sama. Kapsul tepi disembunyikan selama direktori terbuka. Chromium: 52 aksi, 13 kategori, ID/EN/JA × 320/390/768/844 × kisi/daftar tanpa luapan horizontal pada elemen terukur. Uji filter Arsip, pemulihan mode setelah muat ulang dan navigasi Catatan. 21 skrip Beranda, audit 8/8. Belum diuji Android fisik. Berikutnya 4B dock favorit dan akses direktori saat widget alat tersembunyi; profil, folder, badge dan tautan objek menyusul.

## 4B — bilah favorit

Atur → Widget → Pintasan favorit. Empat posisi dari 18 tujuan utama registri; memilih favorit yang sama menukar posisi. Simpan langsung, pulihkan pintasan awal secara terpisah dari reset tata letak. Lainnya tetap di posisi kelima. Bila alat tersembunyi atau menjadi anggota tumpukan, Semua fitur tersedia di bawah sapaan. Preferensi masih global hingga 4G. Uji normalisasi, ID hilang, duplikasi dan pertukaran. Chromium ID/EN/JA × 320/390/768/844 dengan empat label panjang; uji muat ulang, direktori saat tersembunyi dan navigasi Musik. Belum diuji pada perangkat fisik. Berikutnya 4C personalisasi ikon dan label.

## 4C — ikon dan nama pintasan

Atur → Widget → Pintasan favorit → tombol ikon di samping tujuan. Nama pendek hingga 16 karakter, ikon asli atau 11 ikon alternatif, Bawaan untuk reset per tujuan, Tampilkan label untuk seluruh bilah. Identitas visual mengikuti fitur saat bertukar posisi. Nama asli tetap di label aksesibilitas dan tooltip. Uji 21 skrip Beranda, audit 8/8, Chromium 320 px simpan/tukar/muat ulang/ikon saja/reset, nama panjang ID/EN/JA × 320/390/768/844. Android fisik dan TalkBack belum diuji. Berikutnya 4D badge opsional.

## 4D — indikator pintasan opsional

Atur → Widget → Pintasan favorit: Mati (bawaan), Titik atau Angka. Tugas mengikuti tenggat 7 hari, Pengingat mengikuti yang perlu perhatian hari ini, keduanya termasuk keterlambatan. Catatan berkunci (termasuk yang dibuka dalam sesi), arsip dan sampah dikecualikan. Tidak menyimpan jumlah atau menambah timer; perbarui ketika agenda berubah, tampilan dimuat dan tanggal berganti melalui detak yang ada. Impor tema mempertahankan mode lokal. Uji batas tanggal, 99+, privasi, mode mati, angka nol, impor; Chromium 320 px dengan 102 tugas sintetis. 21 skrip Beranda dan 8 audit lulus. TalkBack dan Android fisik belum diuji. Berikutnya 4E folder pintasan.

## 4E — folder pintasan

Atur → Widget → Pintasan favorit → ikon tujuan → Folder pintasan. Pilih fitur tambahan, beri nama opsional dan simpan. Folder mengikuti pintasan utama; Kosongkan pilihan → Simpan membubarkan folder tanpa menghapus nama/ikon pintasan. Anggota membuka tujuan langsung tanpa folder bersarang. Angka di ikon folder menunjukkan jumlah anggota, indikator tugas/pengingat tampil di dalam sesuai preferensi. Chromium 320 px: enam anggota, tukar, muat ulang, Escape, buka Musik dan bubarkan. Uji 18 tujuan ID/EN/JA × 320/390/768/844. Belum diuji di perangkat fisik. Berikutnya 4F tautan objek.

## 4F.1 — tujuan Catatan dan jurnal

Atur → Widget → Pintasan favorit → Tujuan pintasan Catatan. Pilihan berlaku untuk Catatan di bilah dan folder, bukan direktori. Daftar biasa, jurnal pada tanggal ketukan, atau satu catatan aktif. Pemilih judul berpaginasi 40, tanpa cuplikan. Hanya jenis dan ID lokal, tidak masuk tema atau preset. Validasi ulang saat ketuk: hilang, arsip, sampah dan berkunci (termasuk sesi terbuka) kembali ke daftar. Chromium 320 px membuka ID pilihan dan jurnal; uji otomatis target tak tersedia, data rusak dan ekspor. 21 skrip Beranda, audit 8/8. Android fisik belum diuji. Selanjutnya 4F.2 playlist dan rekaman; transaksi, percakapan, proyek, preset Renamer dan rutinitas masih terbuka.

## 4F.2 — daftar putar lokal dan rekaman

Atur → Widget → Pintasan favorit → Tujuan pintasan Musik / Rekaman. Pemilih memuat metadata saat dibuka, mendukung pencarian dan 40 hasil per penambahan. Bawaan menghapus tujuan. Bilah dan folder membuka detail tanpa perintah putar. ID hilang kembali ke daftar; hanya ID lokal, bukan tema. Daftar putar manual, bukan daftar pintar. Pemuatan rekaman lama diabaikan saat berpindah, menutup detail atau keluar. Chromium 320 px: pilih, buka dan hapus kedua tujuan, tanpa panggilan play. 21 skrip Beranda, Musik A3 8/8, Rekaman 9/9 dan audit 8/8. Belum diuji di Android fisik atau dengan sesi audio latar aktif. Berikutnya 4F.3 transaksi dan keuangan.

## 4F.3 — pintasan Dompet dan transaksi

Dompet → Transaksi → Pintasan Dompet di Beranda. Pilih tab, transaksi dari periode/filter aktif, atau Bawaan. Pemilih hanya diisi ketika dibuka. Berlaku untuk bilah dan folder. Preferensi disimpan bersama Dompet, termasuk enkripsi bila diaktifkan, bukan tema Beranda. Rincian baca-saja mengikuti penyamaran nominal, sesudah pemeriksaan kunci. ID transaksi yang hilang dilepas saat normalisasi. Chromium 320 px: pilih, buka, lihat periode, kunci/buka dan hapus. Dompet 19/19 termasuk penyimpanan penuh, 21 skrip Beranda, audit 8/8. Android fisik dan TalkBack belum diuji. Berikutnya 4F.4 percakapan asisten.

### 4F.4 — Pintasan obrolan (selesai di web)

Asisten → Riwayat Obrolan → ikon rumah. Bilah dan folder memakai satu ID lokal per kompartemen, tanpa judul atau pesan dalam tema. Saat Asisten menjawab, pintasan tidak mengganti sesi. Chromium: sematkan, muat ulang, buka tanpa pesan tambahan, lepas. Uji Asisten 14 + 9 + 8, 21 skrip Beranda dan audit 8/8 lulus. Android fisik dan TalkBack belum diuji. Berikutnya 4F.5 proyek kreatif.

### 4F.5 — Proyek kreatif (selesai di web)

Atur → Widget → Pintasan favorit → Studio Foto, Studio Piksel atau Zine & Komik. Pencarian, 40 hasil per halaman, Bawaan untuk melepas. Hanya ID lokal, bukan aset atau isi tema. Pemilih Piksel tidak membuat contoh; pemilihan Zine mengalahkan pemuatan otomatis proyek terbaru. Chromium 320 px membuka ketiga editor termasuk Zine lama. Zine 15/15, Paket 4 11/11, skrip Beranda dan audit 8/8 lulus. Android fisik belum diuji.

### 4F.6 — Preset Renamer dan rutinitas (selesai di web)

Atur → Widget → Pintasan favorit. Renamer memuat aturan bawaan atau pribadi ke pratinjau, tidak menjalankan perubahan berkas. Ritme Harian membuka check-in Pagi, Siang atau Malam hari ini setelah pemeriksaan kunci, tanpa mengisi jurnal otomatis. Ini bukan otomasi lintas modul tahap 14. Hanya ID lokal atau slot; Bawaan melepas tautan. Konfirmasi sebelum mengganti aturan yang diedit atau membuang draf check-in. Chromium 320 px: preset pribadi, slot Malam, batal mengganti aturan dan draf Pagi. Paket 4 12/12, Ritme 16/16, mesin Renamer 20/20, skrip Beranda dan audit 8/8 lulus. Alur kunci perangkat, Android fisik dan TalkBack perlu diuji. Berikutnya 4G navigasi per profil dan 4H audit.

### 4G — Navigasi per profil (selesai di web)

Susun widget → Profil → Sertakan bilah favorit. Lima profil bawaan menyarankan empat tujuan sesuai aktivitas, memakai gaya draf. Profil pribadi dapat menyimpan urutan pintasan, ikon, label dan folder. Nonaktifkan untuk menyimpan/menerapkan tata letak saja. Profil lama tanpa navigasi mempertahankan bilah draf. Pratinjau, bandingkan, urung/ulangi, batal dan Selesai berlaku bersama widget. Profil adalah snapshot, bukan sinkronisasi otomatis; simpan profil baru sesudah mengubah bilah. Indikator tetap mengikuti perangkat, begitu pula tautan ke konten. Chromium 320 px: ganti, simpan, batal, terapkan kembali, muat ulang dan pertahankan bilah. 21 skrip Beranda termasuk Paket 4 13/13, audit 8/8. Android fisik dan TalkBack belum diuji. Berikutnya 4H audit navigasi.

### 4H — Audit navigasi (selesai di web)

- Bilah dan folder: batalkan pemuatan lama saat pilihan berubah atau Beranda ditinggalkan, termasuk impor Asisten dan pembacaan Zine. Uji regresi ketukan ganda dan pembatalan.
- Studio Piksel: cegah hasil asinkron yang terlambat setelah keluar; render kembali galeri/editor bila ID hilang agar layar tidak kosong. Pemilih tujuan: hormati atribut hidden tombol halaman berikutnya.
- Chromium: direktori daftar/kisi dan folder 18 fitur pada ID/EN/JA × 320/390/768/844 px, keyboard Enter/Escape, ID Piksel hilang, tiga studio, Renamer dan Ritme, profil termasuk batal dan muat ulang. Muat ulang profil melewati 15 detik sekali saat paralel; lulus ulang terpisah dengan batas sama. Bukan tolok ukur performa Android.
- 21 skrip Beranda (Paket 4 14/14), audit Studio Piksel 7/7, visual/sentuh/i18n 8/8. Android fisik, TalkBack dan konsumsi sumber daya jangka panjang masih perlu diuji. Berikutnya 5A pemutar musik Beranda.

### 5A — Pemutar musik interaktif (selesai di web)

Kartu mini dengan sampul adaptif → Kontrol pemutar untuk panel lanjutan, atau ketuk judul/sampul untuk pemutar penuh. Seek setelah audio dimuat, favorit, akses layar antrean, timer 15/30/45/60 menit atau akhir lagu dan batal, lirik teks atau baris LRC sesuai offset. Memakai mesin, pengaturan fade dan timer Musik yang sama. Tidak ada interval tambahan. Chromium 320 px dengan WAV lokal: putar, jeda, seek keyboard, lirik, favorit, timer, antrean dan lebar kartu penuh/setengah. Musik A1 13/13, A3 9/9, 21 skrip Beranda, audit 8/8. Belum menguji perangkat fisik, timer hingga habis dan pemutaran latar Android. Berikutnya 5B Dompet, 5C Ritme, 5D catatan tersemat, 5E audit.

### 5B — Dompet dalam Bento (selesai di web)

Saldo dan aman belanja, grafik pemasukan/pengeluaran periode gajian, progres anggaran, tiga transaksi terbaru periode aktif hingga hari ini dan tiga tagihan terdekat termasuk tunggakan. Rincian hanya dirender saat dibuka. Penyembunyian nominal, penonaktifan widget dan penguncian melepas rincian. Chromium 320 px: buka, samarkan, aktifkan enkripsi dan kunci ulang. Dompet 19/19, 21 skrip Beranda, audit 8/8. Android fisik belum diuji.

### 5C — Ritme dalam Bento (selesai di web)

Mood Pulse mengisi slot check-in saat ini (energi awal 3 bila belum ada), mempertahankan catatan dan tag. Energi 1–5, progres kebiasaan terjadwal, centang dan ukuran ±1 sesuai hari istirahat. Jurnal membuka kolom refleksi dan Napas membuka latihan tanpa menjalankannya. Konten jurnal tidak ditampilkan di Bento. Hapus cermin mood dan habit sesudah aktivasi enkripsi berhasil; tutup rincian dan blokir input ketika terkunci. Widget Habit terpisah mengarah ke Ritme bila terenkripsi. Chromium 320 px: mood, energi, cek/ukur, jurnal, napas, enkripsi, kunci ulang dan regresi pintasan 4F.6. Ritme 16/16, Asisten 5 + 7, 21 skrip Beranda dan audit 8/8. Android fisik dan TalkBack belum diuji. Berikutnya 5D catatan tersemat, 5E audit.

### 5D — Catatan tersemat (selesai di web)

Atur → Widget → aktifkan Catatan tersemat 1–3, lalu pilih catatan dari kartu. Tiga slot opsional, lebar penuh/½, dukungan tumpukan lewat editor. Mode Judul saja, Cuplikan (180 karakter dan 3 tugas) atau Daftar centang (30 tugas pertama). Ketuk judul untuk seluruh isi. Checklist memakai ID blok dan fungsi Tugas yang sama, termasuk pengulangan; sinkron setelah penyimpanan. Pemilih judul memakai pencarian dan 40 hasil per halaman. Hanya ID dan mode lokal, tidak disalin ke tema/profil. Kunci meski sesi terbuka, arsip dan sampah memblokir pratinjau dan interaksi. Lepas sematan tidak menghapus sumber.

Chromium 320 px: tiga mode, dua lebar, centang lintas kartu, muat ulang, lepas dan buka sumber. 21 skrip Beranda termasuk Paket 4 15/15, kunci 20/20, tugas berulang 14/14, tugas lanjut 34/34, audit 8/8. Android fisik dan TalkBack belum diuji. Berikutnya 5E audit integrasi.

### 5E — Audit integrasi widget (selesai di web)

- Pembaruan tugas, hitung mundur dan fokus dibatasi ke kartu terkait. Rincian Dompet/Ritme yang terbuka bertahan saat berinteraksi, tetapi dibangun dari data terkini dan dilepas saat terkunci/disamarkan. Pemantau periode menggunakan detak sapaan 30 detik dan saat kembali terlihat. Preset, alih mode dan akhir sesi melepas detak fokus.
- Pulse mengecualikan catatan berkunci termasuk sesi PIN terbuka. Tombol Urungkan tugas kini mengembalikan centang dan memperbarui kartu serta agenda. Pemutaran pertama sesuai lagu yang ditampilkan, kegagalan simpan favorit kartu tidak meninggalkan status semu.
- Chromium: ID/EN/JA × 320, 390, 768 dan 844 px (landscape), judul panjang, centang/urungkan, panel terbuka bersamaan, +1, fokus, mood dan privasi. Dua WAV lokal untuk pilihan lagu pertama, seek, lirik dan antrean. 22 skrip Beranda termasuk uji integrasi periode dan privasi, Musik A1–A3/B1–B3 46/46, Dompet 19/19, Ritme 16/16, kunci 20/20, tugas 63/63, audit 8/8. Bukan seluruh suite repositori. Android fisik, TalkBack, pemutaran latar, baterai dan memori jangka panjang masih perlu validasi. Selanjutnya tahap 6 Hari Ini.

### 6A — Agenda Hari Ini (selesai di web)

Kartu Agenda → Agenda hari ini menyoroti kegiatan berlangsung atau jadwal berjam berikutnya, progres tugas bertenggat hari ini (termasuk yang selesai), dan pintasan Tugas terlambat. Jam lokal untuk tenggat eksplisit, tugas tanpa jam baru terlambat besok. Acara sepanjang hari tetap di daftar. Hitung dari seluruh data aktif, tampilkan delapan baris per tahap. Catatan berkunci meski sesi terbuka, arsip, sampah, dan tautan yang tidak tersedia dikecualikan. Perbarui setelah simpan, perubahan kunci, atau batas waktu lewat detak sapaan. Chromium 320 px penuh/½, pilih mode, simpan, kunci dan buka kalender. 23 skrip Beranda, uji tambahan Asia/Makassar, audit 8/8. Android fisik dan TalkBack belum diuji. Selanjutnya 6B Top 3, 6C jadwal ulang, 6D Pomodoro, 6E ringkasan adaptif, 6F audit.

### 6B — Top 3 (selesai di web)

Pertahankan tiga slot manual. Pemilih tugas dapat mencari melewati empat saran, menampilkan asal catatan dan memakai ID catatan/blok, bukan posisi daftar. Cegah sematan ganda, sinkronkan judul dan centang, periksa ulang sumber saat meneruskan tugas lama, lepaskan tautan yang tidak tersedia dari slot aktif. 23 skrip Beranda dan audit 8/8 lulus. Belum diuji di perangkat. Tahap 6C: jadwal ulang dan penyelesaian termasuk aturan berulang.

### 6C — Tindakan tugas (selesai di web)

Agenda: selesai dan pindah tanggal tugas sekali jalan (tanggal teks atau meta.due), pertahankan jam dan prioritas. Agenda dan Top 3 memakai jalur selesai bersama untuk aturan teks dan pengulangan metadata. Urungkan 5 detik hanya pada blok aktif yang belum berubah. Chromium 320 px: pindah, urungkan, selesai, progres dan kunci; 23 skrip Beranda, tugas 63/63, audit 8/8. Belum diuji di Android fisik. Berikutnya 6D Pomodoro.

### 6D — Pomodoro tertaut (selesai di web)

Timer Bento memilih tugas catatan aktif atau tanpa tugas. Pilihan terkunci selama sesi dan jeda. Hitung sesi penuh dan menit per pasangan ID per hari tanpa menyimpan judul di timer. Saat tuntas: istirahat, lanjut fokus, atau tuntaskan melalui aksi Agenda dengan Urungkan. Chromium waktu simulasi dua sesi 15 menit, lanjut, selesai, urungkan; 23 skrip Beranda termasuk pergantian hari dan istirahat, audit 8/8. Belum diuji di Android fisik. Berikutnya 6E ringkasan adaptif.

### 6E — Ringkasan adaptif (selesai di web)

Otomatis: pagi 04, siang 11 (progres Top 3), sore 15 (prioritas terbuka), malam 19 waktu lokal. Pertahankan dua format jurnal dan pilihan manual Pagi/Malam. Jam tenang opsional 22–06 meredam bel timer Bento saja, bukan alarm perangkat. Tidak memindah widget. Uji batas fase dan tengah malam, 23 skrip Beranda, audit 8/8, Chromium 320 px saklar dan kembali otomatis. Android fisik belum diuji. Berikutnya 6F audit Today Hub.

### 6F — Audit Today Hub (selesai di web)

Ringkasan memakai total dan sorotan Agenda lintas batas delapan baris. Perbaiki angka briefing lokal, segarkan rekap setelah Top 3 berubah dan sesi berakhir. Pertahankan pencarian saat detak serta draf tanggal selama sumber tetap cocok. Chromium 320 px: pencarian dan semat, sesi simulasi 15 + 15 menit, rekap langsung, selesai/urungkan, draf saat simpan, mode otomatis dan jam tenang. 23 skrip Beranda, tugas 63/63, kunci 20/20, audit 8/8. Belum diuji di Android fisik, TalkBack atau sesi latar panjang. Selanjutnya tahap 7 Hero dan wallpaper.

### 7A: Fondasi tata letak Hero

Katalog bersama, pemilih Atas dan penerapan langsung. Tema lama atau nilai asing kembali ke Klasik.

### 7B: Hero Minimal, Sapaan dan Editorial

Hierarki sederhana, sapaan terpusat dan komposisi tipografi majalah dengan pemisah. Kontrol jam, nama, kutipan dan cuaca tetap tersedia.

### 7C: Hero Karakter, Lanskap dan Piksel

Ilustrasi SVG lokal Tunas, perbukitan dan lembah piksel; tanpa layanan eksternal atau animasi tambahan.

### 7D: Hero Kompak dan Dasbor interaktif

Atur → Atas: sembilan tata letak termasuk Klasik. Dasbor menyediakan Agenda, progres tugas hari ini dan pencarian. Pemeriksaan Chromium 320/390/768/844 × 9 gaya × 5 mode jam, persistensi, navigasi tugas; 24 skrip Beranda dan audit 8/8. Android fisik belum diuji. Selanjutnya 7E jam.

### 7E: Jam digital, dial analog bermenit, detik dan format 12/24

Atur → Gaya. Pertahankan mode lama dan animasi flip hemat gerak. Uji tengah malam dan tengah hari.

### 7F: Tipografi, posisi, palet dan efek jam Hero

Pengaturan lokal jam tidak mengubah StandBy. 24 skrip Beranda lulus termasuk pembaruan jumlah pilihan jam.

### 7G: Zona kedua dan format tanggal lokal Hero

Atur → Gaya. WIB, WITA, WIT dan zona IANA perangkat; tanggal setempat, format ringkas, lengkap atau numerik. Uji lintas tahun, DST dan nilai impor. Chromium 9 tata letak × 5 jam aktif × 4 lebar (320/390/768/844), 12 jam, WITA, tanpa detik, muat ulang. 24 skrip Beranda dan audit 8/8. Android fisik belum diuji. Berikutnya 7H playlist wallpaper.

### 7H: Koleksi wallpaper Hero lokal dan acak tanpa pengulangan langsung

IndexedDB, hingga 24 gambar, pratinjau, favorit dan mode tunggal. Chromium 320 px: tiga gambar, favorit, acak dan reload.

### 7I: Rotasi wallpaper per kunjungan, fase, hari, cuaca, profil dan tema

Gunakan untuk kondisi ini mengikat pilihan ke fase/hari/cuaca, susunan widget atau tema visual. Tanpa data cuaca gambar dipertahankan. Chromium: simpan profil dan acak saat buka ulang.

### 7J: Crossfade Hero, kedalaman PNG dan kontras adaptif tiga area

Playlist Hero: dekode sebelum mengganti, transisi 520 ms kecuali mode hemat/reduced motion, lapisan alfa PNG per wallpaper dan sampel 24×12 untuk gelap kiri/tengah/kanan. Chromium 320 px: impor, pilih, favorit, rotasi saat masuk, pengaitan profil, PNG setelah reload dan dilepas, kontras, reduced motion dan kembali ke gambar tunggal. 25 skrip Beranda, audit 8/8. Belum diuji pada Android fisik atau penggunaan panjang. Berikutnya 7K.

### 7K — Audit Hero & Wallpaper (selesai di web)

Antrean pilihan playlist, pertahankan gambar utama ketika lapisan berubah, isolasi kegagalan dekode PNG, lepaskan pengamat kontras dan hitung ulang saat dimensi berubah. Cache gambar tunggal diperbarui setelah transaksi berhasil. Chromium: 15 pilihan cepat, perubahan 320→844, kuota dan reload, transaksi dibatalkan, lapisan, reduced motion serta 180 kombinasi Hero/jam/lebar. 25 skrip Beranda dan audit 8/8 lulus. Android fisik, TalkBack, baterai dan memori jangka panjang belum diuji. Berikutnya 8 Home Studio.

### 8A: Fondasi Home Studio dan navigasi visual

Masuk melalui Atur → Home Studio. Panel tema visual terpisah dari tindakan langsung media dan pengaturan cepat.

### 8B: Mode Sederhana dan Lanjutan dengan draf bersama

Lima bagian visual: tema, Hero, jam, latar dan kartu. Mode lanjutan menambahkan kontrol rinci tanpa membuang draf.

### 8C: Pratinjau Home Studio serta perbandingan sebelum dan sesudah

Pratinjau menggunakan Beranda asli tanpa menulis tema, satu pembaruan per frame. Escape kembali dari perbandingan, batal memulihkan tema tersimpan.

### 8D: Riwayat draf, reset bagian, batal dan terapkan dengan pemeriksaan konflik

30 langkah undo/redo; satu geseran satu langkah. Reset visual mempertahankan media, catatan dan navigasi. Chromium 320/390/768/844: mode, panel, perbandingan, batal, reset, simpan, reload, kuota dan konflik. 26 skrip Beranda dan audit 8/8. Android fisik dan TalkBack belum diuji. Berikutnya 8E palet wallpaper.

### 8E: Palet wallpaper lokal dan kunci warna independen

Home Studio → Tema. Sampel lokal 32×32 dari gambar Hero aktif. Aksen dan dua ujung gradasi dapat dikunci saat mencoba palet dan tema.

### 8F: Hara Signature, Soft Glass, Liquid Glass, Minimal dan Material

Galeri Essential dan Klasik. Preset hanya menyentuh visual, mempertahankan warna terkunci, isi dan susunan widget.

### 8G: Koleksi Paper, Midnight, OLED, Pixel dan Pastel

Atmosphere: tekstur kertas gelap, langit malam, latar hitam OLED, geometri piksel dan gradasi pastel. Tidak menghapus wallpaper.

### 8H: Monochrome, Cozy, Cyber, Editorial dan Character di Home Studio

Koleksi Persona. Chromium: 15 tema × 320/390/768/844, draf tanpa tulis otomatis, kunci aksen, simpan, reload dan kembali ke Klasik. 26 skrip Beranda dan audit 8/8. Android fisik belum diuji. Selanjutnya 8I tema pribadi.

### 8I: Koleksi tema pribadi, duplikasi, favorit dan berkas .hara-theme

Tema → Tema pribadi. Koleksi lokal 24 entri disimpan terpisah dari draf. Ekspor hanya atribut gaya, tanpa nama, kutipan, zona kedua, media dan navigasi. Impor tervalidasi masuk draf. Chromium: buat, favorit, salin, ekspor, impor, terapkan, reload.

### 8J: Profil visual manual, Pomodoro dan jadwal mingguan

Home Studio → Tema → Profil visual. Prioritas manual, sesi fokus berjalan, satu rentang mingguan lokal, tema dasar. Lapisan visual mengikuti kunci warna tanpa menulis ulang tema saat berganti. Uji batas lintas malam, prioritas, sehari penuh dan Chromium 320 px simpan/muat ulang.

### 8K: Audit integrasi Home Studio dan isolasi pratinjau profil

Pratinjau dasar dan perbandingan tanpa mengubah profil tersimpan. Partikel cuaca mengikuti tampilan aktif. Profil pribadi tanpa sumber kembali ke bawaan; kegagalan membaca koleksi tidak boleh menimpa penyimpanan. 26 skrip Beranda, audit 8/8, Chromium 15 tema × 4 ukuran, kunci, koleksi, bandingkan, batal, terapkan dan reload lulus. Tahap 8 web selesai; perangkat fisik belum diuji.

### 9A: Izin lokal terpisah untuk kartu Sahabat Hara

Atur Beranda → Widget. Judul/waktu agenda, jumlah tugas dan lagu aktif nonaktif secara bawaan, mengikuti batas Asisten. Kartu tidak mengambil konteks obrolan penuh atau mood. Izin di luar tema. 26 skrip Beranda, audit 8/8 dan Chromium 320 px (aktifkan, reload, cabut, blokir global) lulus.

### 9B: Delapan mode tampilan Sahabat Hara

Atur Beranda → Widget → Sahabat Hara. Nonaktif mengikuti visibilitas widget; avatar, ringkas, kartu, penuh, pixel, Hero menggantikan pintasan Asisten, melayang dapat dipindah kiri/kanan dan dikecilkan. 26 skrip Beranda, audit 8/8 dan Chromium 320 px: pergantian delapan mode tanpa duplikasi, posisi setelah reload, minimisasi.

### 9C: Paket visual Maou dari tiga ilustrasi pengguna

Potret Hero, tubuh utuh pada mode Penuh dan chibi duduk Melayang memakai WebP transparan dari gambar pengguna. Tidak ada aset pixel baru. Sprite khusus tetap utama. Indikator ekspresi mengikuti waktu dan konteks berizin. Chromium 320 px memuat ketiga gambar; 26 skrip Beranda dan audit 8/8 lulus.

### 9D: Gerak adaptif dan reaksi Sahabat Hara

Napas, apung, irama, tempo malam, respons sentuhan dan kilau saat tugas Agenda atau Top 3 selesai dengan izin. Tanpa mengubah wajah. Pengamat dilepas saat keluar; gerak berhenti di luar layar, saat diminimalkan, tab tersembunyi, hemat dan reduced motion. 26 skrip Beranda; Chromium 320 px apung, izin, akhir perayaan, reduced motion dan minimisasi. Belum diukur di perangkat fisik.

### 9D.1: Rombak kartu Sahabat dengan potret Maou dan akses tampilan langsung

Mode Kartu menampilkan ilustrasi pengguna dengan gerak adaptif, sapaan persona dan akses Tampilan. Aksi cepat bisa dibuka, nama mesin disembunyikan. Chromium 320 dan 390 px, 26 skrip Beranda serta audit 8/8 lulus.

### 9E: Sapaan lokal Maou dan satu saran berizin

Dua variasi per fase, prioritas agenda satu jam ke depan, tugas, lalu musik. Saran dan aksi cepat disembunyikan selama fokus atau jam tenang. Tanpa menyimpan riwayat. Uji batas waktu dan prioritas.

### 9F: Tindakan langsung, Pomodoro dan jeda saran Sahabat

Kartu dan Penuh: akses kalender, tugas, musik serta mulai/lanjut fokus. Nanti menjeda semua saran 30 menit, tutup sampai tengah malam lokal. Hanya waktu kedaluwarsa disimpan. Chromium 320 px tugas, tunda, draf terjaga dan mulai fokus lulus.

### 9G: Preferensi saran, gerak, ukuran dan jam tenang Sahabat

Tampilan → Saran, animasi & jam tenang. Saran nonaktif, tiap tiga jam, per jam (15 menit pertama) atau selalu. Ukuran Hero Maou, Penuh dan Melayang. Gerak nonaktif, lembut atau normal. Jam tambahan lintas malam; fokus dan jam tenang menghentikan animasi. Chromium 320 px dan reload, 26 skrip Beranda serta audit 8/8 lulus.

### 9H: Audit Sahabat, isolasi draf dan cadangan ilustrasi

Draf per karakter hanya selama Beranda terpasang. Aset paket gagal dimuat kembali ke avatar. Chromium 8 mode × 3 bahasa × 4 ukuran tanpa kartu ganda atau luapan horizontal kartu, simulasi galat gambar, pergantian draf, 15 tema × 4 ukuran. 26 skrip Beranda, 13 uji Sahabat dan audit 8/8. Tahap 9 web selesai; Android fisik, TalkBack dan baterai belum diuji.

### 10A: Fondasi pencarian Spotlight multikata dan privasi sumber

Normalisasi NFKC, urutan bebas hingga 12 kata, skor lintas kolom, sorotan sebelum escape. Agenda tertaut hanya dari catatan terlihat. Abaikan penyelesaian asinkron modal lama dan Enter saat komposisi IME. Chromium 320 px buka ulang, sorot dan Escape; 26 skrip Beranda dan audit 8/8 lulus.

### 10B: Revamp panel Spotlight adaptif dan navigasi keyboard

Panel bawah ponsel, tengah layar lebar, tinggi mengikuti visualViewport. Pintasan berwarna, fokus terlihat, Tab dan Shift+Tab, tombol Enter mengikuti fokus. Kapsul tidak lagi menutupi panel. Chromium 320×760, 390×844, 768×1024, 844×390 dan 320×330 tanpa luapan horizontal panel untuk dua mode. Keyboard fisik Android belum diuji.

### 10C: Hasil Spotlight untuk tugas, playlist, rekaman, foto dan Zine

Tugas membuka catatan sumber, media memakai tujuan langsung tanpa menulis pintasan Dock. Pemuatan metadata setelah kueri, hasil dibatasi dan aksi baru tidak mencatat kueri. 26 skrip Beranda, audit 8/8, Chromium 320 px tugas dan navigasi playlist dengan Dock tetap.

### 10D: Cari, Buat dan Tanya AI dengan pratinjau terpisah

Tiga mode dan pintasan Tanya AI. Kueri AI masuk ke draf per karakter hanya selama panel terbuka, bukan riwayat pencarian. Kirim membuka obrolan Asisten. Chromium tiga mode × lima ukuran tanpa luapan horizontal panel, 10 uji Spotlight, 26 skrip Beranda, Ambient AI 3/3 dan audit 8/8.

### 10E: Parser lokal Spotlight dan pemeriksaan draf sebelum simpan

Bahasa Indonesia: waktu, nominal rupiah, persen, pencarian dan playlist. Catatan, agenda dan tugas membuka Buat sebelum simpan. Transaksi, pengingat, tema dan fokus baru pratinjau, bukan eksekusi. Uji waktu lintas tahun, format ambigu, perlindungan draf, Chromium 320 px.

### 10F: Draf transaksi Dompet dan pengingat bertenggat dari Spotlight

Periksa di Dompet membuka formulir IDR tanpa menyimpan otomatis. Pengingat relatif menjadi tugas dengan tanggal dan jam lokal yang bisa diedit, bukan alarm OS. Chromium 320 px: tolak waktu lampau, simpan tugas, periksa transaksi tanpa penulisan dan simpan satu kali. 26 skrip Beranda, Dompet 19/19, audit 8/8.

### 10G: Dikte Spotlight dan aksi fokus, tema serta playlist

Mikrofon mengisi draf aktif, tidak mengirim. Bergantung dukungan perangkat; uji suara simulasi. Pratinjau Home Studio, konfirmasi preset Pomodoro dengan proteksi sesi, putar playlist yang dipilih. Chromium 320 px pratinjau Midnight dan batal, fokus 45 menit. 26 skrip Beranda, enkripsi-suara 24/24, audit 8/8.

### 10H: Audit Spotlight, validasi jadwal dan privasi riwayat

Pisahkan angka judul dari jam, tolak jam ambigu dan cegah fallback sepanjang hari. Kueri AI dan perintah lokal tidak dimasukkan ke riwayat baru. Chromium: playlist WAV, transaksi, pengingat, tema, fokus dan 45 kombinasi panel/bahasa/ukuran tanpa luapan horizontal. 26 skrip Beranda, Spotlight 15, Dompet 19, enkripsi-suara 24, Ambient AI 3 dan audit 8 lulus. Tahap 10 web selesai; suara simulasi, WebView dan mikrofon fisik belum diverifikasi.

### 11A: Registri aktivitas lintas layar dan sumber waktu nyata

Status sementara musik, Pomodoro dan rekaman tanpa judul atau data audio. Deduplikasi per detik, prioritas aktif sebelum jeda, lepas pendengar dan proteksi pembaruan lama. Chromium: WAV + fokus, simulasi rekaman, jeda, lepas/pasang ulang. 27 skrip Beranda. Belum menambahkan UI kapsul (11B).

### 11B: Kapsul aktivitas adaptif di Hero dan bilah gulir

Aktivitas utama, cincin progres, panel detail, warna per sumber, auto-hide dan mode hemat. Chromium 320 px: buka di Hero, gulir, buka di bilah, Escape, reset dan hilang. 27 skrip Beranda serta audit 8/8 lulus.

### 11C: Kapsul ganda dan pilihan aktivitas utama

Dua indikator, jumlah tambahan, daftar aktivitas dalam panel dan pemulihan prioritas saat sumber hilang. Uji DOM pergantian dan pelepasan lulus.

### 11D: Kendali jeda dan lanjut per aktivitas

Kontrol sumber terpilih, validasi status serta penguncian aksi asinkron. Chromium 320 px: pilih, jeda, lanjut Pomodoro dan WAV lulus. Perekaman fisik belum diuji.

### 11E: Hubungkan enam proses dengan registri aktivitas

Pantau ekspor Markdown, cadangan JSON, penerapan impor, arsip ZIP Renamer, unduhan GGUF dan bundel OTA. Progres berdasarkan berkas atau byte bila tersedia, pelepasan otomatis juga saat gagal. Uji proses tumpang tindih, ZIP, cadangan, OTA.

### 11F: Pusat notifikasi lokal terbatas di Beranda

Lonceng membuka 30 hasil proses terakhir selama maksimal 7 hari, tanpa nama berkas, isi galat atau toast. Tidak mencatat jeda, ekspor kosong dan konflik impor. Uji batas dan kedaluwarsa, Chromium 320/390/768 px, regresi Beranda dan audit 8/8 lulus.

### 11G: Kelompok, baca, tunda, hapus dan buka sumber notifikasi

Data, berkas dan unduhan. Tunda satu jam, indikator belum dibaca, hapus massal dengan konfirmasi dan navigasi sumber. Uji batas waktu dan identitas saat waktu sama, dialog tiga ukuran Chromium.

### 11H: Audit kapsul, fokus keyboard dan pembaruan panel

Panel detail tertutup tidak lagi diperbarui tiap detik. Fokus tetap di baris terkait sesudah aksi. Chromium: tiga aktivitas simulasi, 12 kombinasi ukuran dan bahasa tanpa luapan horizontal terdeteksi, baca/tunda/buka Pengaturan dan kontrol WAV/Pomodoro. Regresi Beranda dan audit visual lulus. Android fisik, TalkBack dan konsumsi daya belum diukur.

### 12A: Tirai privat global untuk Beranda

Tombol mata pada tanggal menyembunyikan seluruh konten Beranda di balik layar netral. Preferensi lokal terpisah dari Studio, fallback sesi, sinkron tab dan fokus keyboard. Perlindungan visual saja, bukan autentikasi. Chromium 320/390/768 px dan muat ulang, regresi Beranda.

### 12B: Privasi per widget dengan kartu pengganti adaptif

Atur → Widget → Privasi widget. Pilihan perangkat terpisah dari tema dan tirai global. Sembunyikan isi slot serta Sahabat yang berpindah ke Hero/Melayang. Chromium 320 px agenda dan tiga mode Sahabat setelah muat ulang. Privasi hanya per kartu; data serupa di permukaan lain ditangani terpisah.

### 12C: Samarkan tujuh kategori informasi di Beranda

Kontrol terpisah untuk nominal, agenda, foto, mood, catatan, saran dan riwayat Spotlight. Redaksi Dompet serta agenda, kartu pengganti, saran nonkontekstual dan penghentian riwayat baru. Tidak mengunci modul atau hasil pencarian eksplisit. Chromium 320 px aktif/muat ulang/nonaktif, regresi Beranda, Dompet dan audit visual.

### 12D: Privasi Beranda otomatis setelah masuk latar belakang

Pilihan nonaktif, langsung, 30 detik, 1 dan 5 menit. Penanda waktu per tab tanpa polling. Tutup panel Beranda saat tirai aktif. Batas waktu dan peristiwa ganda diuji; Chromium 320 px simulasi pagehide/pageshow: Spotlight tertutup dan Pomodoro tetap berjalan. Belum diuji pada WebView fisik.

### 12E: Panduan opsional prioritas widget Beranda

Atur → Widget → Personalisasi Beranda. Lima kebutuhan, pratinjau daftar urutan, Lewati tanpa menulis dan Terapkan eksplisit. Pertahankan slot tersembunyi, terkunci dan tumpukan. Chromium 320 px lewati/terapkan/muat ulang, regresi Beranda dan audit visual.

### 12F: Palet suasana dan pratinjau karakter dalam panduan

Lima palet Studio, mode Sahabat, skala serta posisi melayang. Contoh visual dengan aset asli Maou. Tidak mengubah karakter aktif atau izin. Uji kegagalan simpan dan pemulihan ukuran; Chromium 320 px Midnight, melayang kiri besar, muat ulang dan regresi panduan. Audit visual 8/8.

### 12G: Satu ajakan kontekstual untuk widget kosong

Agenda, Top 3, Musik, Kenangan, Kilas Balik dan kondisi kosong Habit. Pertahankan draf Spotlight yang belum selesai. Chromium 320 px: lima kartu tanpa luapan, formulir agenda dan catatan, editor fokus serta pemilih foto. Regresi Beranda dan audit visual.

### 12H: Audit privasi, pintasan dan aksesibilitas Beranda

Blokir Spotlight saat tirai aktif, cegah palet ganda dan pendengar berulang, tutup panel saat tab lain mengaktifkan privasi. Fokus keyboard dan target sentuh bilah atas. Chromium: 12 kombinasi bahasa/ukuran dengan teks pilihan 20 px, 96 kombinasi Sahabat, background simulasi dan reg­resi 30 skrip Beranda, audit 8/8. Tahap 12 web selesai. TalkBack, Android fisik dan memori jangka panjang belum diuji.

### 13A: Fondasi StandBy adaptif dan mode Hanya jam

Dialog layar penuh dengan kontrol sentuh, halo tema, garis detik, tanggal lintas hari dan mode jam bersih tersimpan. Detak bersama dan pelepasan wake lock terlambat. Chromium 320/390/768/844 px tanpa luapan pada tampilan awal; Escape, pintasan dan persistensi. Regresi Beranda dan audit visual.

### 13B: Galeri sepuluh gaya jam StandBy

Pemilih visual langsung, kompatibel preferensi lama. Orbital jam/menit/detik, Stacked, Neon, Minimal, OLED, animasi Flip dengan reduced motion. Chromium 40 kombinasi tanpa luapan dialog utama, Escape kembali dari galeri, regresi Beranda dan audit visual.

### 13C: StandBy Music dan pemilih mode meja

Sampul dan rona lokal dengan fallback piringan, judul, artis, seek, transport dan jam kecil. Chromium WAV: jeda, seek 0,1 detik, lanjut.

### 13D: StandBy Focus dengan cincin waktu dan ambience

Timer bersama Bento, pilihan 15/25/45, jeda, istirahat, reset dan empat suara. Chromium 320 px: 45 menit, mulai, proteksi reset, jeda dan sinkron istirahat.

### 13E: StandBy Maou dengan tiga potret asli

Hero, Penuh, Chibi dari aset pengguna. Sapaan lokal tanpa data pribadi, gerak lembut mengikuti jam tenang, fokus dan reduced motion. Chromium 320 px: ketiga gambar termuat.

### 13F: Slideshow StandBy dari foto pilihan Papan Kenangan

Galeri khusus pin lokal, jeda dan navigasi, pergantian setiap 15 detik, reduced motion, pelepasan URL, penyaringan mode privat. Chromium: dua foto IndexedDB, kontrol, privasi, 16 kombinasi mode dan ukuran. Regresi Beranda dan audit visual.

### 13G: Dasbor meja adaptif dengan agenda dan kontrol langsung

Jam, cuaca, jadwal aktif/berikut, progres tugas, timer dan musik. Abaikan sumber privat, segarkan agenda pada batas waktu dan kunci catatan. Chromium 4 ukuran, data uji agenda dan tugas, WAV, kontrol Pomodoro; regresi Beranda dan audit visual.

### 13H: Navigasi geser StandBy dan tata letak lanskap ringkas

Geser horizontal, panah, indikator dan transisi mengikuti mode tersedia. Hindari slider, tombol dan galeri jam; hormati reduced motion. Chromium CDP gesture sentuh, rotasi Maou, 30 kombinasi mode dan ukuran termasuk 568×320 tanpa luapan dialog saat pengujian. Regresi Beranda dan audit 8/8.

### 13I: Latar OLED, pergeseran piksel dan redup otomatis StandBy

Panel Layar StandBy: latar hitam opsional, 8 posisi hingga 3 px per menit, redup dua tingkat setelah 30/60/300 detik atau nonaktif. Detak bersama, tanpa perubahan kecerahan sistem. Chromium simulasi 62 detik, sentuh, Escape, persistensi dan 5 lebar. Mitigasi saja, belum diukur pada panel AMOLED.

### 13J: Privasi StandBy dan Wake Lock opsional saat mengisi daya

Pilihan nonaktif (bawaan), saat mengisi atau sepanjang StandBy. Tidak meminta Wake Lock jika status pengisian tidak diketahui pada mode isi. Lepas saat tersembunyi, keluar dan perubahan daya. Mode privat menyembunyikan lokasi, agenda, foto, musik dan kutipan. Chromium 320 px dengan simulasi baterai/Wake Lock, regresi Beranda dan audit visual. Android fisik belum diuji.

### 13K: Audit StandBy, fokus keyboard dan pembersihan saat pagehide

Chromium: 10 jam × 4 ukuran, 6 mode × 5 ukuran tanpa luapan dialog utama. Uji Maou, Galeri, Fokus, Dasbor, sentuh, OLED, privasi dan pagehide dengan simulasi Wake Lock. Regresi Beranda dan audit 8/8 lulus. Android fisik, TalkBack, konsumsi daya dan stabilitas jangka panjang belum diuji.

### 14A: Katalog widget opsional tersinkron dengan editor

Atur → Widget: katalog mengikuti urutan editor dan metadata bawaan. Penyimpanan parsial mempertahankan pilihan yang tidak disertakan. Chromium 320 px: aktifkan Habit via katalog dan matikan melalui daftar utama, penghitung 0/8. Regresi Beranda lulus.

### 14B: Rekam cepat dari Beranda dengan mesin perekam bersama

Widget opsional, durasi dan gelombang suara, jeda/lanjut, simpan, konfirmasi buang, pintasan terbaru. Kunci permintaan mikrofon paralel. Chromium 320 px dengan sumber audio sintetis: rekam, jeda, lanjut, simpan, buka terbaru. Regresi Beranda dan 9 uji perekam lulus. Izin mikrofon Android fisik belum diuji.

### 14C: Inbox lintas konten di Beranda

Kartu opsional memakai Inbox Cerdas: ide, URL, tugas dan pengingat bertanggal. Tiga terbaru, jumlah, triase dan keluarkan tanpa menghapus. Chromium 320 px empat input, keluarkan satu dan buka triase. Regresi Beranda lulus.

### 14D: Lanjutkan karya lintas modul dan posisi rekaman

Terbaru per jenis menurut waktu perubahan: proyek Zine, rekaman, dokumen nonsensitif dan draf Inbox. Posisi rekaman lokal saat jeda, bukan riwayat halaman Zine. Chromium 320 px: pilih dokumen dan verifikasi nama di input editor. Regresi Beranda dan perekam.

### 14E: Latihan kartu terjadwal langsung dari Beranda

Antrean kartu yang tersedia, jumlah perlu diulas, progres tidak jatuh tempo, balik dan empat penilaian dengan jadwal bersama. Chromium 320 px: kartu uji → jawab → Ingat → progres 1/1. Regresi Beranda lulus.

### 14F: Tunda dan sembunyikan catatan Kilas Balik

Jeda per ID 24 jam, sembunyikan sampai Pulihkan semua, tanpa menyalin isi atau mengubah catatan. Gunakan updatedAt/createdAt untuk usia catatan. Chromium 320 px tunda, sembunyikan dan pulihkan. Uji kedaluwarsa, regresi Beranda dan audit visual.

### 14G: Kuota situs dan akses Vault di Beranda

Estimasi penggunaan/kuota situs bila tersedia. Tanggal ekspor Vault sejak fitur aktif, bukan verifikasi file cadangan. Pintasan Vault dan kesehatan penyimpanan.

### 14H: Penghitung target pribadi dengan progres lokal

Hingga enam target, nama dan jumlah, tambah/kurang dengan batas, konfirmasi hapus, progres dan sinkronisasi antartab. Uji validasi dan batas nilai.

### 14I: Rutinitas harian dengan langkah pilihan pengguna

Empat daftar langkah, pilihan awal berdasarkan jam lokal, centang disimpan per hari dan terpisah dari tombol membuka fitur. Tidak memulai pemutaran atau aktivitas otomatis. Uji pergantian hari dan validasi.

### 14J: Audit Living Widgets dan stabilitas formulir target

Chromium: 8 widget × 4 ukuran, termasuk 320 px, tanpa luapan horizontal slot. Progres target dipertahankan setelah reload, penyamaran widget, empat rutinitas, StandBy dan Vault. Cegah render ulang formulir yang tidak perlu dan pencatatan ekspor tanpa sarana unduh. Regresi Beranda, Vault dan audit 8/8 lulus. Android fisik belum diuji.

### 15A: Gerbang opsional Living World di Atur Widget

Dialog Ruang senja dengan fokus modal, Escape dan penutupan bersama Beranda. Tidak mengganti preset atau tata letak.

### 15B: Ilustrasi Ruang senja lokal dan komposisi adaptif

Ilustrasi orisinal WebP 928×1152 dimuat hanya saat dibuka. Bingkai mempertahankan proporsi tanpa crop. Chromium 320 px: buka, dekode dan Escape.

### 15C: Delapan objek interaktif dan navigasi teks Ruang senja

Delapan titik, pratinjau sebelum buka dan daftar alternatif. Chromium 320/390/568/844 px: pilih 8 objek, buka StandBy dan Musik. Uji geometri 44 px pada ilustrasi 235 px, regresi Beranda dan audit 8/8.

### 15D: Pencahayaan ruangan mengikuti fase lokal

Empat fase dengan filter ilustrasi, warna kaca dan cahaya lampu. Detak menit berhenti ketika tersembunyi atau ditutup. Hormati jam tenang dan reduced motion.

### 15E: Maou Chibi di atas bantal Ruang senja

Pakai aset asli, sapaan fase tanpa data pribadi, pilihan tampil lokal, buka Asisten, hormati privasi Sahabat dan preferensi gerak. Chromium pagi 320 px: dekode, pilih, sembunyikan, tampilkan dan buka.

### 15F: Kebun pribadi dengan pertumbuhan tanpa penalti

Tanaman meja membuka kebun SVG lima tahap. Satu siraman per tanggal lokal, absen tidak mengurangi progres. Uji tujuh hari tak berurutan, duplikasi, jam mundur, geometri. Chromium 320 px dan 568×320: buka, siram, kembali, buka ulang, pilih semua objek. Regresi Beranda dan audit 8/8.

### 15G: Konstelasi kenangan lokal dengan pemeriksaan privasi

Hingga delapan catatan terbaru tanpa kunci atau jeda; judul setelah dipilih. Periksa lagi sebelum membuka dan kosongkan saat privasi berubah.

### 15H: Paket Atap bintang dan Rumah rimba

Dua ilustrasi WebP lokal dengan geometri furnitur yang sama. Pilihan tersimpan di perangkat dan fallback ke Senja bila aset tidak tersedia.

### 15I: Kontrol suasana dan izin konstelasi

Cahaya otomatis atau manual, animasi dan penanda tiga tingkat. Konstelasi nonaktif secara bawaan dan tetap mengikuti penyamaran Beranda.

### 15J: Audit tiga lingkungan dan tata letak layar pendek

Chromium: 3 lingkungan × 3 ukuran × 10 titik tengah terjangkau tanpa luapan dialog. Uji izin konstelasi, delapan catatan uji, judul setelah pemilihan, buka catatan, persistensi paket, rute modul dan panel cuaca. Regresi Beranda dan audit 8/8. WebView fisik dan pengukuran memori berkelanjutan belum dilakukan.

### 16A: Audit dependensi dan tombol Kembali berlapis

Uji modul Beranda untuk jalur dan versi impor. Hubungkan Atur, Spotlight, StandBy dan Living World ke router Back. Chromium memanggil handler perangkat 21 kali dalam tiga siklus, dialog anak dahulu dan tanpa handler tertinggal. Bukan pengujian hardware.

### 16B: Uji tombol Tanya melalui panel AI Spotlight

Jalankan seluruh skrip uji dengan log per berkas. Perbaiki asumsi lama data-go di uji Asisten Fase 5 dengan klik nyata, periksa tab aktif dan bidang pesan. Hasil lengkap dicatat setelah regresi selesai.

### 16B.1: Muat mesin dikte saat diminta, bukan saat startup

Regresi catatan mendeteksi core/suara di jalur awal. Muat dinamis, cek ulang sesi dan koneksi bidang sebelum membuka mikrofon. Spotlight 15/15, Catatan Gelombang 2 20/20.

### 16C: Validasi migrasi setup dan pemulihan Vault selektif

Skema lama diterima, tolak versi asing, struktur kosong dan berkas >512 KiB. Vault mengenali kunci Beranda bertitik, lewati izin perangkat, jangan timpa preferensi saat gabung atau pulihkan seluruh modul saat pilihan kosong. Kalender: skenario reschedule di luar jam tenang. Uji Vault 5/5 dan kalender 9/9.

### 16D: Titik pemulihan dan jalur kembali ke tata letak klasik

Atur → Gaya: konfirmasi impor atau klasik, simpan tema sebelumnya secara lokal, pulihkan dua arah tanpa mengganti media. Gagal menyimpan membatalkan pergantian. Chromium 320 px editorial → klasik → editorial dan uji migrasi.

### 16E: Kurangi pemindaian DOM dan pekerjaan di latar belakang

Profil editor: indeks tombol sekali per seleksi. Enam uji editor yang sempat timeout selesai pada pengulangan. Hentikan pembaruan visual perekam saat tertutup dan timer notifikasi saat tersembunyi. 12 siklus × 4 panel Chromium, setelah GC siklus 6–12 tetap 2963 node dan 537 listener. Ctrl+K dibedakan antara Beranda dan Catatan.

### 16F: Perjelas fokus dan jarak kontrol pemulihan

Chromium: panel privasi dan panduan dengan teks diperbesar, 320/390/768/844 px × id/en/ja tanpa luapan horizontal pada elemen yang diukur.

### 16G: Konfirmasi privasi sebelum ekspor dan hilangkan nama otomatis

Peringatan ekspor dalam tiga bahasa. Mode privat dan pemulihan diuji di Chromium. Berkas setup tetap untuk penggunaan pribadi, bukan tema publik.

### 16H–J: Catat hasil integrasi dan prosedur penerimaan Android

Regresi lintas batch: 282/292 langsung lulus, 4 kegagalan dan 6 timeout lulus saat diuji ulang setelah perbaikan, ditambah 2 skrip baru dependensi dan pemulihan. Bukan satu eksekusi seluruh suite pada commit terakhir. Audit visual/sentuh/i18n 8/8.

Dibanding sampel awal 1,27–1,35 detik dan 15,2 MB, dua pengukuran Chromium tanpa regresi paralel berat mencatat DOMContentLoaded 1,47–1,51 detik dan heap 16,1 MB. Angka lebih tinggi, bukan bukti percepatan; ulang dengan data dan perangkat identik. Beban paralel sempat menghasilkan 4,59 detik. Node dan listener stabil di akhir uji panel singkat, bukan jaminan bebas kebocoran jangka panjang.

Android min SDK 24, target 36. Periksa run Build APK Hara untuk SHA terbaru dan unduh APK langsung dari rilis yang sesuai. Jangan hapus data jika instalasi pembaruan gagal.

#### Gerbang perangkat fisik — Infinix Note 40, Android 16 (belum diuji)

- [ ] Cadangkan Vault, pastikan berkas terbaca, pasang APK di atas versi lama. Periksa catatan, foto dan susunan lama setelah buka ulang tanpa internet.
- [ ] Atur → Gaya → Klasik → pulihkan. Pastikan tata letak kembali; batalkan ekspor dan pastikan unduhan tidak dimulai.
- [ ] Putar layar, besarkan huruf dan gunakan TalkBack. Periksa fokus dan tombol Kembali pada Studio, Spotlight, Dunia dan StandBy.
- [ ] Aktifkan privasi otomatis langsung, pindah aplikasi, kunci lalu kembali. Pastikan isi tersembunyi. Uji tolak izin mikrofon dan penghentian rekaman.
- [ ] Catat waktu buka, suhu dan perubahan baterai selama 30 menit StandBy dan 30 menit di latar. Pastikan layar bisa tidur setelah keluar. Laporkan versi APK/WebView, langkah, hasil aktual dan tangkapan layar yang disamarkan.
