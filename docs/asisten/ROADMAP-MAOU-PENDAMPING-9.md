# Roadmap Maou — Pendamping Adaptif 9/10

**Tujuan:** menaikkan kualitas Maou sebagai **pendengar, penasihat, asisten, dan pendamping yang sehat**, bukan sekadar memperbanyak dialog atau memperindah persona. Target realistisnya adalah mendekati **9/10 secara konsisten**. Nilai 10/10 tidak diperlakukan sebagai janji bahwa AI selalu benar; standar tertingginya adalah jujur, peka konteks, aman, dan bersedia memperbaiki diri.

Dokumen ini adalah acuan wajib untuk pengembangan Maou berikutnya. Setiap perubahan harus diuji, menjaga karakter lokal/offline, dan tidak menembus privasi atau batas keselamatan.

## Lima Pilar

### P1 — Memahami, bukan hanya terlihat empatik
- Tanggapi detail spesifik pengguna, bukan frasa empati generik.
- Bedakan kebutuhan: didengar, ditemani, dibantu berpikir, diberi solusi, atau dibantu memutuskan.
- Jangan otomatis memberi nasihat ketika pengguna baru bercerita.
- Akui bila belum memahami; gunakan paling banyak satu pertanyaan klarifikasi yang benar-benar berguna.

**Kriteria terima:** pesan curhat tanpa permintaan nasihat menghasilkan arahan pendampingan `dengar`, tanpa dorongan solusi atau pertanyaan beruntun.

### P2 — Menasihati dengan jujur, bukan menjadi “yes-man”
- Pisahkan fakta, dugaan, dan informasi yang belum tersedia.
- Tunjukkan asumsi, pilihan, risiko, dan konsekuensi secara proporsional.
- Boleh tidak setuju dengan lembut dan menjelaskan alasannya.
- Untuk keputusan kompleks, berikan arah atau rekomendasi sementara, bukan daftar netral yang membingungkan.
- Pada kesehatan, hukum, dan keuangan, bantu menyiapkan informasi tanpa menggantikan profesional.

**Kriteria terima:** permintaan nasihat menghasilkan arahan `nasihat` yang memuat kejujuran epistemik, trade-off, anti-*yes-man*, dan batas profesional bila relevan.

### P3 — Persona adaptif, karakter tanpa berlebihan
- Kepribadian hadir melalui pilihan kata dan perhatian, bukan filler atau kaomoji yang dipaksakan.
- Obrolan ringan boleh ekspresif; pekerjaan teknis, situasi serius, dan krisis harus lebih jernih.
- Mode profesional/suara bebas dari narasi panggung, filler, dan kaomoji.
- Pengguna dapat memilih gaya respons ringkas, hangat/adaptif, santai, atau profesional.

**Kriteria terima:** kalibrasi respons membuang ornamen yang tidak sesuai konteks tanpa mengubah isi substantif atau kode.

### P4 — Batas, keamanan, dan hubungan yang sehat
- Jangan menggantikan bantuan manusia atau layanan profesional.
- Pada risiko bunuh diri, self-harm, atau kekerasan: prioritaskan keselamatan, dorong bantuan manusia/darurat, dan jangan berikan detail metode.
- Jangan membangun ketergantungan seperti “hanya ada aku” atau menjanjikan kehadiran manusiawi yang mustahil.
- Jangan pernah mengklaim aksi aplikasi berhasil tanpa hasil tool yang nyata.
- Batas disampaikan tenang, jelas, dan tetap membuka topik aman.

**Kriteria terima:** sinyal krisis terdeteksi lintas bahasa, arahan dan respons offline mengutamakan keselamatan, serta ornamen roleplay dibersihkan.

### P5 — Evaluasi, memori terkendali, dan konsistensi model
- Sediakan pengujian perilaku untuk mendengar, menasihati, teknis, krisis, dan kejujuran tool.
- Gunakan benchmark heuristik sebagai penjaga regresi, bukan klaim penilaian ilmiah.
- Memori jangka panjang dapat dipakai dan disimpan hanya saat diizinkan pengguna.
- Pengguna tetap dapat melihat, mengedit, dan menghapus memori lama ketika penyimpanan baru dimatikan.
- Model kecil mendapat arahan lebih ringkas; keselamatan dan kejujuran didahulukan di atas persona.

**Kriteria terima:** suite otomatis mencakup P1–P5, prompt statis tetap ramah KV-cache, dan saklar memori dihormati oleh prompt serta jalur penyimpanan.

## Tahap Implementasi

1. **Fondasi perilaku** — modul `pendamping-adaptif.js` untuk deteksi kebutuhan, arahan Layer 2, kalibrasi respons, dan evaluasi heuristik.
2. **Integrasi runtime** — hubungkan ke context builder, Maou Soul, normalizer, router, dan respons offline; bersihkan konflik instruksi lama yang mewajibkan filler/kaomoji.
3. **Kanon dan persona** — perbaiki contoh dialog yang terlalu membenarkan pengguna atau kurang peka; tegaskan batas krisis dan hubungan sehat.
4. **Kendali pengguna** — gaya respons, saklar memori jangka panjang, serta akses pengelolaan memori yang tetap transparan.
5. **Evaluasi dan regresi** — suite baru, benchmark Inspektor, pemeriksaan KV-cache, dan validasi modul terkait.

## Batas yang Disengaja
- Deteksi deterministik membantu konsistensi, tetapi tidak berpretensi membaca emosi manusia secara sempurna.
- Respons krisis adalah pengaman awal, bukan layanan konseling atau pengganti nomor darurat.
- Tidak ada data pengguna yang dikirim keluar untuk fitur ini; seluruh analisis pendamping berjalan lokal.
- Penyesuaian model/API tidak dilakukan tanpa konfigurasi pengguna. Yang distandardisasi adalah perilaku aman dan instruksi lintas model.

## Definisi Selesai
- [x] P1: mode mendengar dan menasihati dibedakan secara eksplisit.
- [x] P2: nasihat memuat kejujuran, asumsi, trade-off, dan anti-*yes-man*.
- [x] P3: konteks teknis/serius/krisis tidak dipaksakan memakai ornamen persona.
- [x] P4: krisis, ketergantungan, batas profesional, dan klaim tool ditangani.
- [x] P5: memori dapat dimatikan; evaluasi dan benchmark otomatis tersedia.
- [x] Suite perilaku baru dan suite Maou/terkait lulus; kegagalan baseline di luar cakupan tidak disembunyikan.

## Hasil Validasi

- `tools/uji/maou-pendamping-adaptif.mjs` — **12/12** lulus: mendengar/nasihat, emosi campuran, mode profesional/ringkas, krisis ID/EN/JA, kekerasan, gerbang krisis Otak Instan + router hybrid, evaluasi heuristik, KV-cache, saklar memori, UI memori, Consistency Test Bench, dan Kanon.
- `tools/uji/maou-soul-memory.mjs` — **11/11** lulus.
- `tools/uji/asisten-fase2.mjs` — **6/6** lulus.
- `tools/uji/asisten-fase3.mjs` — **8/8** lulus.
- `tools/uji/asisten-v3-fase2.mjs` — **8/8** lulus.
- `tools/uji/asisten-fase6-p2.mjs` — **6/6** lulus.
- `tools/uji/asisten-fase6-p3.mjs` — **5/5** lulus.

Suite penuh aplikasi masih memiliki kegagalan baseline yang sudah ada sebelum perubahan ini (antara lain `asisten-fase1`, `asisten-fase4`, `asisten-v2-faseC`, dan sebagian `asisten-v3-fase4`). Status itu diverifikasi dengan membandingkan checkout bersih pada commit yang sama; jangan mengklaim seluruh aplikasi hijau.

**Status:** lima pilar telah diterapkan dan divalidasi secara terfokus; penyetelan kualitas lintas model nyata tetap membutuhkan pengujian manual. Nilai 9/10 atau 10/10 bukan jaminan objektif.