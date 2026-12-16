# Hara

Hara menyatukan 15 modul dalam satu aplikasi web dan Android. Beranda, navigasi,
palet perintah, tema, bahasa, dan konteks layar menghubungkan modul-modul ini.
Daftar aktual ada di [`MODULES`](docs/app.js).

| Kelompok | Modul |
| --- | --- |
| Pengetahuan dan pendamping | Catatan, Asisten |
| Kehidupan sehari-hari | Dompet, Ritme |
| Kreativitas dan media | Musik, Foto, Pixel, Zine & Komik, Rekaman, Audio Editor |
| Utilitas | Renamer, QR, Dokumen, Kalkulator, Papan Klip |

Catatan memakai IndexedDB untuk data utama dan lampiran. Beberapa preferensi dan
modul memakai localStorage. Data lokal bukan cadangan: ekspor sebelum menghapus
data aplikasi atau berpindah dari browser ke APK.

Asisten mendukung perintah lokal, persona termasuk Maou Sylvaine, memori,
model lokal di Android yang kompatibel, dan endpoint API opsional. Mode API
dapat mengirim pesan dan konteks ke penyedia pilihan. Cuaca, pencarian web,
unduhan model, dan pembaruan memerlukan jaringan.

## Menjalankan dan menguji

Gunakan Node.js 22.22.3 atau versi kompatibel dan shell Bash untuk skrip uji.

```sh
npm ci
npm run preview       # http://localhost:4173
npm run test:cepat    # berkas uji tanpa referensi jsdom
npm run test:ui       # berkas uji dengan referensi jsdom
npm test              # seluruh tools/uji/*.mjs; JOBS=2 untuk mengurangi paralelisme
```

Web memakai ES modules tanpa bundler. Untuk Android, `npm run cap:sync` menyalin
`docs/` ke proyek Capacitor 8 (`id.hara.app`); ini belum membangun APK.
Widget, pintasan Android, layanan musik, dan inferensi native perlu diuji di perangkat.
Lihat [panduan APK](docs/deploy/APK.md) dan [penerbitan web](docs/deploy/README.md).

## Fitur Catatan

- **Editor blok** WYSIWYG: heading, daftar & daftar bernomor, to-do (dengan tenggat),
  kutipan, callout, kode, pembatas, gambar (lebar/zona/kompresi), format inline
  (tebal, miring, coret, sorot, kode, warna, font), tabel (tambah/hapus baris &
  kolom), blok lipat, memo suara, sketsa, rumus matematika, kartu tautan,
  lampiran berkas, dan tanggal hari ini.
- **Jaringan catatan**: wikilink, backlink, rujukan, graf, tag + warna label,
  properti, daftar isi.
- **Kerja harian**: jurnal harian, templat, pencarian (operator `tag:` / `judul:` / `#` / `"frasa"`),
  pilih banyak, sapuan hapus/arsip, tempat sampah 30 hari, mode baca (A−/A+, zen,
  cari di dalam catatan), kunci catatan PIN, bagikan, cadangan ekspor/impor.
- **Layar Tugas & Reminder** (dihitung dari to-do di catatan), tema terang/gelap +
  warna aksen, bahasa Indonesia/Inggris/Jepang, jalan offline (local-first).

Coba langsung di **https://hiraneku.github.io/Hara/** — data tersimpan di perangkat
Anda, tanpa akun.

## Referensi
- [Living Home: tahapan pengembangan Beranda](docs/home/ROADMAP-LIVING-HOME.md).

- [Arsitektur](docs/ARSITEKTUR.md) dan [riwayat pengembangan](ROADMAP.md).
- [Rencana produk awal](docs/PLAN.md), [desain](docs/DESIGN.md), dan [konsep Catatan](docs/NOTES.md) adalah dokumen perencanaan, bukan inventaris fitur terkini.
- [Asisten](docs/asisten/) memuat implementasi dan roadmap per fase. [Referensi Maou](Catatan-Karakter-Maou-Sylvaine.md) membedakan kanon dari rancangan perilaku.
