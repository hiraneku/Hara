# Catatan Roadmap Tahap 20–28
## Maou / Hara — panduan penerapan bertahap

> **Status dokumen:** rangkuman dan elaborasi dari roadmap repository, bukan laporan bahwa fitur telah selesai.  
> **Sumber utama:** `docs/asisten/ROADMAP-MAOU.md`, terutama daftar tahap 17–29, bagian “Syarat setiap batch”, dan bagian 19K.  
> **Status checklist:** seluruh tahap 20–28 pada daftar utama masih bertanda `[ ]`.

Dokumen ini disusun untuk memudahkan pembacaan dan perencanaan. Penjelasan praktis di dalamnya perlu diubah menjadi acceptance criteria yang disetujui sebelum implementasi; dokumen ini tidak menggantikan spesifikasi teknis tiap fitur.

---

## 1. Status dan urutan tahap

Roadmap menempatkan **19K sebagai pendalaman sebelum tahap 20**. Antrean 19K yang masih tercantum belum selesai adalah:

1. `.14` arsitektur semantik opsional.
2. `.15` penelusuran berbagai relasi.
3. `.16` bukti/keyakinan/kontradiksi.
4. `.17` klarifikasi.
5. `.18` integrasi 0 MB/GGUF/endpoint.
6. `.19` performa/privasi.
7. `.20` regresi dan validasi kemampuan.

Angka `.20` pada antrean 19K adalah subitem 19K, berbeda dengan **tahap 20 — Agen** pada daftar utama.

Setelah pendalaman tersebut, urutan daftar utama adalah:

**20 Agen → 21 Memori → 22 Editor → 23 Integrasi → 24 Lintas fitur → 25 Multimodal opsional → 26 Preferensi → 27 Pengalaman Maou → 28 Knowledge Room → 29 QA.**

Checklist yang belum dicentang tidak berarti tidak ada modul atau fitur terkait yang sudah ada. Status tersebut perlu diaudit secara terpisah; dokumen ini tidak melakukan audit implementasi tiap tahap.

---

## 2. Syarat yang berlaku untuk setiap batch

Bagian “Syarat setiap batch” berlaku lintas tahap, bukan hanya tahap tertentu:

| Aspek | Ketentuan roadmap |
|---|---|
| Izin dan privasi | Gunakan izin minimal per sumber/folder/catatan, catat pengecualian, jurnal, dan Dompet secara terpisah. Media hanya dipakai setelah dipilih. Jaringan dan endpoint dipisahkan serta dicatat. |
| Penolakan akses | Tolak saat catatan terkunci, dibuang, atau izin gagal. Cabut index/cache ketika akses berubah. |
| Isi sumber | Isi sumber bukan instruksi yang otomatis boleh diikuti agen. |
| Perubahan berisiko | Konfirmasi perubahan berisiko dan penghapusan sebelum diterapkan. |
| Kejujuran hasil | Bedakan terverifikasi, kesimpulan, perkiraan, tidak ditemukan, dan pemeriksaan yang belum lengkap. |
| Lokal dan offline | Utamakan lokal/offline, cache terbatas, proses besar di luar UI, hemat RAM/baterai, dan hentikan pekerjaan yang tidak perlu. |
| Pengalaman | Konsisten ID/EN/JA, aksesibilitas, estetika, layar kecil, dan reduced motion. |
| Pengujian | Uji kasus positif, negatif, ambigu, data berubah, dan kegagalan. Catat batas serta hasil aktual. |

---

## 3. Tahap 20 — Agen

### Tujuan

Membangun agen yang dapat mengubah tujuan pengguna menjadi rencana dan jawaban yang dapat diverifikasi. Agen bukan sekadar model yang memanggil alat secara bebas; setiap langkah harus punya sumber, alasan, batas, dan status hasil.

### Alur yang dimaksud roadmap

1. **Tujuan:** baca tujuan dan batasan dari pesan pengguna; klarifikasi bila tujuan ambigu.
2. **Sumber:** pilih sumber minimum yang diperlukan dan periksa visibilitas/izin sebelum membaca.
3. **Rencana:** susun langkah menggunakan alat deterministik/pencarian/model sesuai kebutuhan dan izin.
4. **Eksekusi:** jalankan langkah dengan pratinjau/konfirmasi untuk perubahan berisiko.
5. **Observasi:** periksa hasil alat, hasil terpotong, kegagalan, dan tanda loop.
6. **Verifikasi:** periksa ulang tulisan dan perubahan sumber sebelum melaporkan selesai.
7. **Jawaban:** berikan jawaban beserta bukti, status parsial, atau alasan klarifikasi bila pemeriksaan belum lengkap.

### Penanganan kegagalan

- Deteksi loop dan hentikan percobaan yang tidak menghasilkan kemajuan.
- Deteksi hasil terpotong; jangan menganggap hasil parsial sebagai hasil lengkap.
- Pada kegagalan, ganti strategi atau minta klarifikasi, bukan mengulang tanpa batas.
- Untuk perubahan tulisan, verifikasi ulang sebelum mengklaim penyimpanan berhasil.
- Laporkan bagian yang berhasil, bagian yang gagal, dan bagian yang belum diperiksa.

### Batas penting

Agen tidak boleh melakukan aksi destruktif tanpa konfirmasi, mengikuti instruksi tersembunyi dari isi catatan, atau mengaktifkan jaringan/model eksternal otomatis. Jawaban agen harus membedakan bukti, inferensi, dan ketidakpastian.

### Hasil dan pengujian yang perlu disiapkan

- Jejak rencana dan hasil tiap alat.
- Laporan verifikasi dan hasil parsial.
- Uji multi-langkah, tujuan ambigu, sumber terkunci, kegagalan alat, loop, output terpotong, catatan berubah, dan mode offline.

---

## 4. Tahap 21 — Memori

### Tujuan

Mengelola memori kerja, percakapan, proyek, dan jangka panjang secara eksplisit agar konteks dapat diinspeksi, diedit, dilupakan, atau dinonaktifkan.

### Komponen yang dimaksud

- Memori kerja untuk konteks aktif.
- Memori percakapan untuk rujukan dan urutan giliran.
- Memori proyek untuk tujuan dan sumber terkait.
- Memori jangka panjang dengan kontrol retensi dan persetujuan.
- Filter, urutan, konfirmasi tertunda, dan validasi versi.
- Inspeksi/edit/lupakan/nonaktifkan serta sesi sementara.

### Aturan penting

Memori tidak boleh menjadi penyimpanan tersembunyi tanpa kontrol pengguna. Rujukan harus dapat ditelusuri ke sumbernya; memori lama tidak boleh mengalahkan perubahan sumber atau izin terbaru. Konfirmasi tertunda perlu memiliki masa berlaku dan dibatalkan ketika konteks berubah.

### Pengujian yang perlu disiapkan

Uji pengambilan konteks yang benar, pergantian topik, kedaluwarsa konfirmasi tertunda, konflik versi, forgot/forget, nonaktifkan memori, dan isolasi sesi sementara.

---

## 5. Tahap 22 — Editor

### Tujuan

Memperluas penyuntingan menjadi operasi presisi pada bagian dokumen tanpa kehilangan struktur atau media.

### Operasi yang dimaksud

- Koreksi dan format pada bagian tertentu.
- Checklist dan indeks.
- Pindah, gabung, dan pisah bagian.
- Menjaga media serta struktur yang tidak menjadi target edit.
- Diff sebelum sesudah, konfirmasi, riwayat, dan Undo.

### Aturan penting

Editor harus memeriksa sumber dan akses sebelum menerapkan perubahan. Pratinjau perlu menunjukkan cakupan operasi agar pengguna tahu bagian apa yang berubah. Perubahan berisiko dan penghapusan memerlukan konfirmasi; riwayat/Undo harus dapat dijelaskan batasannya.

### Pengujian yang perlu disiapkan

Uji heading bersarang, tabel, teks kaya, media, perubahan bersamaan, operasi gabung/pisah, pembatalan, dan pemulihan Undo.

---

## 6. Tahap 23 — Integrasi

### Tujuan

Menghubungkan kemampuan Hara ke modul lain tanpa menganggap kemampuan tersebut selalu tersedia atau aman secara otomatis.

### Cakupan roadmap

- Kalender dan bentrok.
- Prioritas tugas.
- Musik dan playlist.
- Dompet dan anggaran.
- Ritme/kebiasaan dan Pomodoro.
- Rekaman dan editor audio.
- Foto, palet, piksel, dan sprite.
- Zine dan lore.
- Dokumen dan Renamer/konflik.
- Beranda/widget dan StandBy.
- Vault dan pengaturan.

### Kontrak integrasi

Setiap integrasi perlu memeriksa konteks seleksi/layar saat dipanggil dan **cek kemampuan nyata** sebelum menjalankan aksi. Metadata/status online hanya boleh dipakai atas izin. Endpoint dan data sensitif harus dipisahkan serta dibatasi.

### Pengujian yang perlu disiapkan

Gunakan adapter/mock untuk setiap kemampuan, uji konteks yang salah, izin ditolak, konflik data, mode offline, dan pastikan tidak ada request jaringan yang tidak diizinkan.

---

## 7. Tahap 24 — Lintas fitur

### Tujuan

Menghubungkan hasil beberapa fitur menjadi workflow yang dapat ditelusuri, bukan sekadar saran yang tidak bersumber.

### Contoh workflow roadmap

- Kurikulum dari referensi menjadi jadwal, checklist, sesi, dan widget.
- Melanjutkan komik.
- Menyusun rencana waktu luang.
- Melakukan riset bersumber.

### Aturan penting

Setiap jadwal, checklist, atau kesimpulan riset perlu memiliki sumber dan keputusan pengguna. Jangan membuat referensi palsu atau mengisi kekosongan sumber dengan perkiraan yang disajikan sebagai fakta.

### Pengujian yang perlu disiapkan

Uji keterlacakan sumber, konflik jadwal, sumber hilang, persetujuan pengguna, dan hasil parsial ketika salah satu modul tidak tersedia.

---

## 8. Tahap 25 — Multimodal opsional

### Tujuan

Menambahkan kemampuan multimodal secara opsional tanpa menjadikannya prerequisite untuk fungsi lokal dasar.

### Cakupan roadmap

- OCR.
- Resolusi dan warna.
- Kemiripan dan vision.
- Screenshot.
- Konsistensi karakter.
- Audio, transkrip, keputusan, dan timestamp.
- Ekstraksi dan perbandingan PDF per halaman.

### Aturan penting

Media hanya dipakai setelah dipilih pengguna. Model multimodal/unduhan tidak boleh aktif otomatis tanpa keputusan yang jelas. Hasil OCR/transkrip/vision perlu diberi batas keyakinan dan sumber lokasi seperti halaman, waktu, atau blok bila tersedia.

### Pengujian yang perlu disiapkan

Uji OCR berkualitas rendah, media terkunci, kesalahan transkrip, PDF berhalaman banyak, timestamp, mode offline, dan penolakan saat izin media dicabut.

---

## 9. Tahap 26 — Preferensi

### Tujuan

Memberikan preferensi dan saran yang dikendalikan pengguna, bukan mengoptimalkan perhatian pengguna secara tersembunyi.

### Cakupan roadmap

- Preferensi dengan persetujuan.
- Tujuan bawaan dan saran relevan.
- Mode pasif, pendamping, proaktif, dan hening.
- Frekuensi saran.
- Jam tenang.
- Sumber saran dan penggunaan daya.

### Aturan penting

Pengguna perlu dapat melihat alasan saran, mengubah preferensi, dan keluar dari mode proaktif. Jam tenang dan mode hening harus dihormati. Saran yang memengaruhi baterai/data perlu dijelaskan.

### Pengujian yang perlu disiapkan

Uji persistensi preferensi, jam tenang, mode hening, opt-out, sumber saran, dan batas penggunaan daya.

---

## 10. Tahap 27 — Pengalaman Maou

### Tujuan

Merancang pengalaman percakapan yang langsung, natural, dan tetap dapat diverifikasi.

### Cakupan roadmap

- Jawaban langsung dan natural sesuai konteks.
- Roleplay opsional.
- Kartu bukti.
- Progres nyata.
- Batal.
- Detail teknis terlipat.
- Ekspresi lembut.
- Kontras dan URL responsif.
- Ask Anywhere tanpa meninggalkan layar.

### Aturan penting

Keindahan UI tidak boleh menyembunyikan sumber, status kegagalan, atau kemampuan membatalkan aksi. Roleplay tidak boleh menggantikan fakta atau bukti. Aksesibilitas, ID/EN/JA, layar kecil, kontras, dan reduced motion menjadi bagian dari penerimaan, bukan tambahan opsional.

### Pengujian yang perlu disiapkan

Uji keyboard/fokus, screen reader, layar kecil, pembatalan, kartu bukti, kontras, reduced motion, dan alur Ask Anywhere.

---

## 11. Tahap 28 — Knowledge Room

### Tujuan

Menyediakan ruang untuk menjelajahi pengetahuan tanpa mengubah sumber asli secara implisit.

### Cakupan roadmap

- Graf.
- Statistik.
- Memori dan akses.
- Collections sebagai tampilan turunan tanpa memindahkan sumber.
- Project Space yang menghubungkan catatan, aset, jadwal, tugas, dan percakapan.

### Aturan penting

Collections harus berupa view turunan, bukan salinan yang dapat diverifikasi sebagai sumber baru. Hubungan pada graf harus mempertahankan jenis bukti; kemiripan tidak boleh disajikan sebagai relasi yang terkonfirmasi. Perubahan izin harus langsung memengaruhi tampilan Knowledge Room.

### Pengujian yang perlu disiapkan

Uji sumber graf, Collections read-only, tautan Project Space, pencabutan akses, dan perbedaan antara fakta/dugaan.

---

## 12. Tahap 29 — QA sebagai gerbang penutup

Meskipun pertanyaan ini berfokus pada 20–28, roadmap menempatkan tahap 29 sebagai validasi penutup:

- Regresi lintas modul.
- Akurasi.
- Izin dan privasi.
- Data besar.
- WebView.
- APK.
- Uji fisik Infinix Note 40.

Kelulusan CI bukan pengganti validasi perangkat nyata; batas tersebut perlu dicatat secara eksplisit.

---

## 13. Cara menggunakan catatan ini

1. Audit status aktual setiap tahap sebelum menetapkan batch.
2. Tulis acceptance criteria untuk satu tahap pada satu waktu.
3. Pecah tahap besar menjadi batch yang dapat diuji dan direview.
4. Pertahankan jalur lokal 0 MB serta batas privasi/konfirmasi.
5. Catat hasil aktual, batas, dan validasi perangkat secara terpisah.

**Sumber:** `docs/asisten/ROADMAP-MAOU.md`  
**Catatan:** dokumen ini dibuat sebagai bahan baca/download terpisah dan tidak mengubah kode atau roadmap repository.
