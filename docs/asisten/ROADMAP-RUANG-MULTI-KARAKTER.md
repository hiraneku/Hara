# Ruang Multi-Karakter — Grup Hidup

Dokumen acuan untuk pekerjaan lanjutan. Ditulis agar arahan pengguna tidak hilang saat pengembangan bertahap.

## Arahan pengguna (wajib)

1. Setiap AI harus **memahami satu sama lain** melalui konteks percakapan bersama, bukan hanya membaca pesan pengguna.
2. Tidak wajib memakai `@Nama`. Memanggil **“Maou”**, **“Sora”**, atau nama karakter lain secara natural harus cukup.
3. AI harus dapat **menanggapi satu sama lain**, termasuk saat dipanggil oleh rekan dalam balasan.
4. Semua AI harus terasa berada di **satu grup yang sama**, bukan chat kaku yang terpisah-pisah atau sekadar estafet jawaban.
5. **Roleplay ditunda.** Ini konsep besar mendatang dan menjadi fokus tersendiri nanti, bukan bagian implementasi grup saat ini.
6. Grup harus dibuat **smart dan cerdas**, bukan semua karakter berbicara pada setiap pesan.
7. Setiap AI tetap memakai **persona masing-masing**. Perbedaannya hanya mereka kini berada dalam satu grup.

Kualitas yang diminta: bertahap, baik, sesuai, konsisten, dan dipikirkan dari segala aspek.

## Keputusan desain fase ini

- **Sutradara lokal, bukan semua bicara.** Pesan ringan biasanya cukup dijawab satu karakter; dua suara dipakai bila diminta/relevan. Meja Bundar memberi semua peserta satu giliran.
- **Tanggapan silang otomatis** dipicu oleh panggilan nama di dalam balasan, permintaan saling menanggapi, atau mode Debat Sehat. Satu giliran dibatasi agar tidak menjadi loop/ramai.
- **Konteks beridentitas.** Transkrip memakai label `Pengguna`, `Maou`, `Sora`, dan seterusnya. Pesan rekan tidak lagi dianggap sebagai pesan pengguna atau tulisan karakter penerima.
- **Satu sesi grup persisten per komposisi + kompartemen.** Grup tidak dicampur ke sesi pribadi karakter. Komposisi berbeda memperoleh sesi grupnya sendiri; mode dan tanggapan silang tetap tersimpan.
- **Persona tetap utama.** Setiap panggilan memakai karakter, gaya, batas, memori, dan kompartemen karakter tersebut. Lensa khas membantu kontribusi berbeda tanpa memaksa konflik.
- **Keselamatan sebelum grup.** Sinyal krisis hanya menghasilkan satu respons pengaman; tidak ada tanggapan silang atau perayaan grup.
- **Tanpa roleplay.** Tidak ada latar adegan, narasi roleplay, atau tokoh peran tambahan pada fase ini.

## Yang sudah diterapkan

- [x] Panggilan nama natural tanpa `@`, termasuk nama depan bila tidak ambigu.
- [x] Sutradara pembicara: relevansi topik, rotasi agar tidak didominasi, dan batas jumlah suara.
- [x] Mode **Ngobrol**, **Meja Bundar**, **Debat Sehat**, dan **Tim Ahli**.
- [x] Tanggapan antar-karakter otomatis saat dipanggil rekan atau diminta; batas giliran dan tombol stop.
- [x] Konteks grup dinamis masuk sebagai arahan sistem, bukan dipalsukan sebagai pesan pengguna.
- [x] Identitas pembicara (`karakterId`/`karakterNama`) dan sasaran tanggapan disimpan di pesan.
- [x] Metadata sesi grup, isolasi dari daftar sesi pribadi, dan penyaringan kompartemen owner/tamu.
- [x] Panggung grup: avatar bertumpuk, strip peserta, indikator pembicara, welcome grup, dan chip aksi grup.
- [x] Tombol panggil peserta tanpa mengetik `@`, mode pengaturan grup, serta “Minta rekan menanggapi”.
- [x] Regenerate/Lanjutkan memakai persona pemilik pesan, bukan karakter aktif yang kebetulan terpilih.
- [x] Terjemahan EN/JA untuk seluruh label grup baru.

## Catatan implementasi

- Mesin murni: `docs/asisten/multi-karakter.js`.
- Integrasi chat/UI: `docs/asisten/layar.js`.
- Sesi & persistensi pesan: `docs/asisten/simpan.js`.
- Injeksi konteks grup ke LLM: `docs/asisten/router-otak.js` (`konteksGrup` sebagai system dinamis).
- Gaya panggung: `docs/styles/asisten.css`.
- Uji khusus: `tools/uji/asisten-multi-grup.mjs`.

## Batas yang tetap berlaku

- Transkrip yang memang dikirim ke grup boleh dibaca peserta grup; memori pribadi/lintas-sesi tidak otomatis dibagikan.
- Jangan menambahkan roleplay tanpa permintaan baru.
- Jangan mengklaim seluruh suite hijau. Kegagalan baseline lama harus dibandingkan pada checkout bersih sebelum diatribusikan ke pekerjaan ini.
