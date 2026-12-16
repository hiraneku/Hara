# Roadmap AI Hara v3 — *Deep Character Engine & Maou Sylvaine*

Dokumen induk perencanaan, keputusan pengguna, perbaikan teknis, dan pelacakan implementasi untuk **AI Hara v3** di ekosistem **Hara** (fokus utama: **APK Android / Capacitor WebView + `llama.cpp` lokal** serta kompatibilitas API OpenAI-compatible).

Referensi kanon karakter utama: [`Catatan-Karakter-Maou-Sylvaine.md`](../../Catatan-Karakter-Maou-Sylvaine.md) (555 baris, sudah tersedia di root repo).

---

## Keputusan Pengguna yang Sudah Dikunci

1. **Akses fitur aplikasi di Mode Biasa (`Ordinary User`):** **Tetap terbuka**, karena Catatan, Kalender, Tugas, Musik, Renamer, dan Studio adalah fitur inti aplikasi. Yang diisolasi penuh adalah **memori pribadi AI (Profil User & Episodik)**, **riwayat sesi chat**, **status & kedekatan khusus Owner**, serta **informasi pribadi Hira**.
2. **Karakter bawaan utama:** **Maou Sylvaine menggantikan Hara** sebagai karakter bawaan utama (`id: 'maou-sylvaine'`, `KARAKTER_BAWAAN[0]`), dan bersifat **khusus / tidak bisa diubah lewat aplikasi** (`tidakBisaDiubah: true` — tidak dapat diedit, dihapus, ditimpa impor, atau diganti avatarnya lewat antarmuka). Akses pemilik memakai **Arsip Hira**: verifier PBKDF2 disimpan terpisah dari DNA karakter, sedangkan status keberhasilan tersimpan lokal per perangkat.
3. **Model Emosi & Sprite Avatar:** **Buat sebagusnya** — di Fase 2 akan diperluas ke **8-State Emotional Engine** dengan **8 slot sprite ekspresi** dan *fallback* otomatis ke **6 slot sprite lama** (`menyapa`, `berpikir`, `senang`, `fokus`, `larut`, `musik`) agar sprite pack lama tetap kompatibel.

---

## Koreksi & Peningkatan Teknis yang Disepakati

1. **Kriptografi Kode Arsip Hira (PBKDF2-SHA256 + Salt, bukan SHA-256 polos):**
   - Kode asli tidak ditulis di repo maupun `localStorage`. Repo hanya membawa **verifier PBKDF2-SHA256 + salt acak 16 byte** (`100.000` iterasi) + perbandingan *constant-time*.
   - Ini tetap merupakan gembok personal sisi-klien, bukan autentikasi server atau jaminan identitas mutlak: siapa pun yang membuka profil browser/perangkat setelah status aktif tetap diperlakukan sebagai Hira sampai data aplikasi/situs dihapus.
   - Kode berkekuatan rendah (tanggal) tidak dinaikkan menjadi klaim keamanan kuat; hash dapat diserang offline oleh orang yang memiliki source dan status cukup untuk dimodifikasi lewat DevTools.
   - Verifikasi memiliki *rate-limit* / *cooldown* bertingkat untuk menekan tebakan berulang.
2. **Isolasi Penuh Lintas Lapisan (Bukan Hanya `memori.js`):**
   - **Memori 2-Kompartemen (`ordinary` vs `owner`)** di `memori.js` mencakup baca, tulis, deduplikasi (agar Mode Tamu tidak tahu `sudahAda: true` dari fakta Hira), edit, pin, hapus, ekstraksi otomatis, serta pemanggilan tool `memori_ingat_otomatis`.
   - **Riwayat Sesi Terpisah** (`simpan.js`): setiap sesi bertag `kompartemen`, sehingga saat berpindah *Owner ↔ Ordinary* percakapan tidak tercampur di drawer, pencarian riwayat, maupun konteks prompt LLM.
   - **Akses Owner Tidak Lagi Lewat Chat:** kode yang diketik sebagai pesan biasa, klaim *"aku Hira"*, maupun pergantian `panggilanUser` tidak pernah membuka Mode Owner. Satu-satunya jalur UI adalah panel Arsip Bulan.
   - **Anti-Impersonation Panggilan User:** jika Mode Biasa aktif, `panggilanUser` yang menyerupai nama Owner (`Hira`, termasuk huruf berulang seperti `"hiraaaa"`) dinetralkan dan tidak pernah menaikkan status pembicara.
3. **Menjaga *KV-Cache Prefix Reuse* di Android `llama.cpp`:**
   - Lapis statis persona tetap di awal `system[0]`; lapisan dinamis per giliran (status pembicara, *familiarity*, mode aktif, emosi 8-state, larangan pengulangan, *language mirror*, *Author's Note*) disisipkan mendekati akhir pesan agar prefix token `g_cached_tokens` Qwen3.5 tetap terjaga.
4. **Pemisahan Tanggung Jawab Deterministik (JS) vs Prompt (LLM):**
   - Model lokal `1B–2B` tidak diandalkan untuk mengawasi dirinya sendiri lewat teks panjang. Verifikasi Owner, isolasi memori/sesi, *Auto-Mode Switcher*, *Fuzzy Lorebook*, *8-State Emotion tracker*, *Anti-Repetition Memory*, normalizer/stripper baris ekspresi, dan validasi *familiarity* dijalankan secara **deterministik di JS**.
5. **Fallback Aman untuk Dialek Daerah di LLM Lokal Kecil:**
   - Fitur *Dynamic Language & Dialect Mirroring* aktif penuh untuk semua model (API cloud besar menangani dialek daerah jauh lebih baik), sedangkan model lokal kecil (`GGUF`) diberi pengaman agar memakai bahasa Indonesia santai natural bila tidak yakin dengan kosakata dialek langka, alih-alih mengarang kata.
6. **Format Baris Ekspresi Ramah WebView (Bukan Sintaks Discord Mentah):**
   - Format Discord `-# _*"..."*_` di dokumen kanon diadaptasi menjadi format internal bersih (baris pertama `*teks ekspresi 6–14 kata*` + baris dialog murni) yang dirender khusus sebagai `.as-expr-line` di `markdown.js` dan otomatis di-strip di mode `professional`, TTS (`voice`), dan salin polos.
7. **UX Arsip Bulan yang Tersembunyi, Netral, dan Persisten:**
   - Tanpa ikon gembok, badge *"Owner / Tamu"*, atau toast yang membocorkan mode di layar chat utama.
   - Pintu masuk berupa ornamen bulan di kartu **Relasi & Kedekatan** pada Character Studio. Tekan-tahan ±1,5 detik membuka panel **Buka Arsip** yang tidak menyebut Hira/Owner.
   - Setelah kode benar, `terverifikasiArsip` disimpan per perangkat; akses Hira tetap aktif lintas chat/restart sampai data aplikasi atau situs dihapus. Tidak ada lagi frasa chat, *secret gesture* avatar, atau tombol penonaktifan.
   - Instalasi baru dan penanda owner versi lama sama-sama mulai sebagai non-Hira. Status Hira hanya lahir dari keberhasilan Arsip; kepemilikan/penanda perangkat lama tidak dipercaya otomatis.
8. **Familiarity Sesuai Kanon (Opt-in & Metadata Saja):**
   - Default identitas tak dikenal adalah `acquaintance` (kanon bagian 22). Progresi `stranger → acquaintance → friend` bersifat **opt-in**, dapat dilihat/dimatikan/direset, dan hanya menyimpan penghitung metadata (tanpa menyalin transkrip). Selalu platonis.
9. **Template Netral untuk Karakter Kustom:**
   - Karena `KARAKTER_BAWAAN[0]` kini adalah `maou-sylvaine`, `normalisasiKarakter()` memakai template dasar netral tersendiri (`TEMPLATE_DASAR_KARAKTER_BARU`) agar DNA, lore, dan *Owner Bond* Maou tidak pernah bocor ke karakter kustom baru.
   - Filter `!ex.id.startsWith('ex-')` pada `susunSystemPrompt()` mode `padat` perlu diperbaiki (Fase 2/5) agar contoh dialog bawaan Maou tetap dapat disuntikkan selektif.
10. **Catatan Repo & CI Android:**
    - `Catatan-Karakter-Maou-Sylvaine.md` sudah berada di root workspace; selalu jalankan `node tools/version.mjs` untuk menyinkronkan cap `?v=` di seluruh berkas (bukan edit manual `docs/app.js`).
    - `.github/workflows/apk.yml` dan `android/scripts/ci-build.sh` saat ini menarget cabang rilis tertentu (`arena/64023162-hara`, `main`) untuk publish OTA `web-latest`.

---

## Status Tahapan Roadmap

### Fase 1 — *Owner Bond, Speaker Recognition, & Isolasi Memori* *(Dikerjakan Sekarang)*
- [x] **1.1 Model Relasi Permanen di DNA Karakter (`docs/asisten/karakter.js`):**
  - Maou Sylvaine (`id: 'maou-sylvaine'`, palet `#7EB8A4`) menggantikan `'hara'` sebagai `KARAKTER_BAWAAN[0]` dengan penanda `tidakBisaDiubah: true` (read-only penuh di aplikasi).
  - Template dasar netral `TEMPLATE_DASAR_KARAKTER_BARU` agar DNA Maou tidak bocor ke karakter baru.
  - Sub-objek `ownerBond` permanen memisahkan Owner (`Hira`, *deep platonic connection — belum berpacaran*) vs *Ordinary User* (`acquaintance` default, selalu platonis).
  - Migrasi aman dari instalasi lama (`cacheAktifId === 'hara'` → `'maou-sylvaine'`, sesi/karakter kustom pengguna tetap utuh).
  - Layar chat utama 100% netral & identik (tanpa gembok, tanpa lencana Owner/Tamu).
- [x] **1.2 Arsip Hira & Akses Persisten per Perangkat (`docs/asisten/owner-bond.js`, `docs/asisten/arsip-hira.js`, `docs/asisten/verifier-arsip-hira.js`):**
  - Pintu **Arsip Bulan** memakai verifier **PBKDF2-SHA256 + salt acak** (100.000 iterasi, perbandingan *constant-time*, *cooldown* anti brute-force); kode asli tidak disimpan di repo maupun penyimpanan lokal.
  - Berhasil membuka Arsip menyimpan `terverifikasiArsip` secara lokal; status Hira persisten lintas sesi chat, karakter, dan restart sampai data aplikasi/situs dihapus.
  - Frasa aktivasi/penonaktifan dan *secret gesture* avatar lama sudah dihapus dari runtime. Kode di chat tidak menjadi jalur akses; penanda owner/hash frasa lama tidak dipercaya otomatis dan status aktif tidak dapat diturunkan lewat jalur lama.
  - Injeksi verifier untuk pengujian dibatasi ke runner Node; panel produksi selalu memakai verifier beku `VERIFIER_ARSIP_HIRA`.
- [x] **1.3 Familiarity Platonis, Anti-Impersonation, & Isolasi Memori 2-Kompartemen (`memori.js`, `simpan.js`, `otak-instan.js`, `tools.js`, `konteks.js`, `router-otak.js`, `latihan-layar.js`):**
  - *Ordinary User* bergerak halus `stranger → acquaintance → friend` (opt-in, dapat dilihat/dimatikan/direset, metadata-only, selalu platonis).
  - Klaim teks seperti *"aku Hira"* atau ubah `panggilanUser` menjadi `"Hira"` tidak pernah membuka Mode Owner dan dinetralkan dalam Mode Biasa.
  - Isolasi penuh kompartemen `ordinary` vs `owner` pada Profil User, Memori Episodik, deduplikasi Auto-Memory, `memori_ingat_otomatis`, riwayat sesi chat, pencarian sesi, dan konteks LLM (bobot fitur aplikasi Catatan/Kalender/Tugas/Musik tetap terbuka sesuai keputusan #1).
- [x] **1.4 Portabilitas Penuh `.hara-char.json` (`docs/asisten/bundel-karakter.js`, `docs/asisten/karakter-layar.js`):**
  - DNA `ownerBond`, aturan relasi, dan memori opsional tetap dapat dipindahkan tanpa menimpa karakter khusus `maou-sylvaine`.
  - Status `terverifikasiArsip` bersifat **per perangkat** dan tidak ikut diekspor; perangkat baru tetap harus membuka Arsip Hira secara lokal. Hash frasa dari bundel lama sengaja diabaikan.
- [x] **1.5 Integrasi UI Studio Pro (Read-Only Maou + Status Relasi Lokal + Arsip Bulan) & Paritas i18n ID/EN/JA.**

### Fase 2 — *Deep Character Runtime Engine* *(Selesai)*
- [x] **Dynamic Persona Compiler** 2-lapis (statis ramah KV-cache + dinamis di akhir pesan) mengadaptasi 14 komponen kanon (`profile`, `lore`, `appearance`, `personality`, `preferences`, `emotionalBehavior`, `relationships`, `creator`, `ownerPersona`, `speechStyle`, `boundaries`, `personaContext`, `naturalConversationPolicy`, `controlledPlayfulness`) di `docs/asisten/persona-runtime.js` & `docs/asisten/karakter.js` (termasuk perbaikan filter `ex-` & dukungan `sasaran` pada bank contoh dialog).
- [x] **Auto-Mode Switcher** (4 mode adaptif per giliran): `character`, `professional`, `voice`, `fun` (`konteks.js`, `router-otak.js`, `otak-instan.js`, `suara-mode.js`).
- [x] **8-State Emotional Engine** (`bahagia`, `malu`, `sedih`, `marah_tenang`, `gugup`, `penasaran`, `nyaman`, `sangat_nyaman` khusus Owner) + perluasan 8 slot sprite di `ekspresi.js`/`karakter.js`/`karakter-layar.js` (dengan fallback otomatis ke 6 slot lama) + **Anti-Repetition Memory** terisolasi per karakter + kompartemen (4 ekspresi & 4 interjeksi terakhir).
- [x] **Natural Conversation Policy** (anti-bot/anti-CS, tidak menutup tiap pesan dengan pertanyaan ganda saat curhat awal, jujur soal identitas AI di jalur offline & prompt, tidak mengarang eksekusi tool).
- [x] **Expression Line Parser & Stripper** (format bersih `*...*` 6–14 kata di baris atas, normalisasi format Discord mentah, hilang otomatis di mode `professional`, `voice`, TTS `suara.js`, dan `salin`; dirender halus sebagai `.as-expr-line` di `markdown.js` & `asisten.css`).

### Fase 3 — *Typo-Resilient Context, Fuzzy Lorebook, & Auto-Mirror Bahasa/Dialek* *(Selesai)*
- [x] **Fuzzy Lorebook Matcher** di `docs/asisten/latihan.js` & `docs/asisten/bahasa-cermin.js` (normalisasi huruf berulang, bersihkan tanda baca bising, toleransi *Damerau-Levenshtein* dengan ambang berbasis panjang kata, anti *false-positive* kata ≤3 huruf, dukungan *AND/NOT fuzzy*, `alasanPicu: 'fuzzy'`).
- [x] **Typo & Messy-Context Resilience** (ekspansi singkatan gaul Indonesia untuk pencocokan internal `contohDialog`/emosi/mode/retrieval, perluasan kueri lintas giliran saat pesan terpotong seperti `"yg itu"` / `"terus?"`, deteksi *code-switching* tanpa mengoreksi ejaan pengguna).
- [x] **Dynamic Language & Dialect Mirroring** (*Cermin Bahasa & Dialek Otomatis* untuk `id`/`en`/`ja`/`mixed`, register formal/santai, pewarisan bahasa pada pesan simbol-saja, 8 dialek Nusantara: Jawa, Sunda, Betawi, Banjar, Minang, Bali, Makassar, Melayu; termasuk baris ekspresi pertama EN/JA/ID; ditaruh di Layer 2 agar prefix KV-cache `system[0]` tetap identik; **guard aman untuk model lokal kecil `GGUF`** agar tidak mengarang kosakata dialek langka).

### Fase 4 — *Quiet Brilliance Engine* (7 Pilar) *(Selesai)*
- [x] *Adaptive Cognitive Depth* (`ringkas` | `sedang` | `mendalam`: *first-principles*, akar masalah, *trade-off*, risiko tersembunyi) di `docs/asisten/brilliance.js`.
- [x] *Proactive Intent & Subtext Reading* (deteksi keputusan berisiko/sulit dibalik, kelelahan tersembunyi, multi-tujuan ambigu, *XY problem*, & butuh ruang tenang lintas giliran).
- [x] *Multi-Domain Mastery* (5 ranah *Playbooks*: Teknis & Debugging, Strategi & Keputusan, Riset/*Librarian*, Kreativitas & Narasi, High EQ & Pendamping).
- [x] *Smart Auto-Memory* terisolasi 2-kompartemen di `docs/asisten/memori.js` dengan penyaring *anti-noise* (tolak keadaan fana, hipotesis, tes, & potensi kredensial/API key) serta *fuzzy/normalized recall*.
- [x] *Smart Multi-Step Tool Orchestration* (`rencanakanLangkahTool()` memadukan tool Hara + Mode Online Opsional di `brilliance.js` & `router-otak.js`).
- [x] *Self-Verification & Honest Epistemics* (cek aritmetika deterministik, koreksi klaim aksi tool palsu saat `adaTool === false`, & pengingat jujur info terkini tanpa data web).
- [x] *Socratic & Adaptive Teaching* (panduan belajar bertahap lewat intuisi & 1 pertanyaan pemandu tanpa langsung menyuapi jawaban akhir).

### Fase 5 — *Paket Kanon Utuh Maou Sylvaine & Poles UI Estetik* *(Selesai)*
- [x] **9 Kartu Lorebook Terpartisi** (`docs/asisten/maou-kanon.js` & `docs/asisten/latihan.js`): Clan Sylvaine, Keluarga & Masa Kecil, *The Ghost of Sylvaine*, Kota Manusia & Kehidupan Sederhana, Pertemuan Perpustakaan Kampus, Penampilan Fisik & Telinga, Kesukaan/Ketidaksukaan/Ketakutan *Abandonment*, Relasi Hira & Status Kanon *Belum Berpacaran*, serta Batas *Ordinary User* (`sasaran: 'ordinary'`, read-only & anti-duplikasi).
- [x] **Bank Contoh Dialog Ganda** (14 contoh kanon dengan `sasaran: 'ordinary' | 'owner' | 'semua'`, kompatibel `chara_card_v2`, prioritas sasaran aktif & filter `ex-` di mode `padat`, serta pilihan/lencana `Sasaran` di Studio Pro).
- [x] Sapaan 5 waktu lengkap & 3 skenario pembuka kanon (format baris ekspresi bersih `*...*`, netral untuk pengguna biasa).
- [x] Render estetik `.as-expr-line` tipis-miring lembut memakai variabel tema light/dark (`--muted`, `--as-ak`, `--border`) di atas gelembung dialog (`markdown.js`, `asisten.css`).
- [x] Inspektor Prompt (*Mode Hira* vs *Mode Tamu*) & skenario uji khusus Maou di *Consistency Test Bench* + paritas i18n ID/EN/JA.

### Fase 6 — *Verifikasi Menyeluruh, Uji Otomatis, & Sinkronisasi Repo* *(Berjalan Bertahap per Fase)*
- [x] `Catatan-Karakter-Maou-Sylvaine.md` sudah terkonfirmasi ada di root workspace.
- [x] Suite uji Fase 1: `tools/uji/asisten-v3-fase1.mjs` (verifier PBKDF2, Arsip Bulan & persistensi per perangkat, penghapusan jalur lama dan penanda owner otomatis, anti-impersonation, familiarity opt-in, isolasi memori & sesi 2-kompartemen, immutabilitas Maou, portabilitas `.hara-char.json` tanpa status Arsip, UI netral).
- [x] Suite uji Fase 2: `tools/uji/asisten-v3-fase2.mjs` (14 komponen `personaV3`, Dynamic Compiler KV-cache, filter `ex-` & `sasaran`, Auto-Mode Switcher 4 mode, 8-State Emotion + 8 sprite fallback 6 lama, Anti-Repetition Memory terisolasi, Expression Line Parser/Stripper/TTS/XSS, Natural Conversation Policy & kejujuran AI, Studio Pro 8 slot + UI chat netral).
- [x] Suite uji Fase 3: `tools/uji/asisten-v3-fase3.mjs` (Fuzzy Lorebook Damerau-Levenshtein + AND/NOT, Typo/Singkatan/Fragmen lintas giliran, Auto-Mirror ID/EN/JA/mixed/8 dialek Nusantara, cermin baris ekspresi EN/JA, guard aman GGUF, KV-cache `system[0]` identik, Inspektor + UI chat netral).
- [x] Suite uji Fase 4: `tools/uji/asisten-v3-fase4.mjs` (7 pilar *Quiet Brilliance*: depth, subtext, 5 domain, anti-noise + secret filter + fuzzy recall 2-kompartemen, multi-step tool planner, self-verification aritmetika & klaim tool palsu, Socratic mode, KV-cache `system[0]` identik, Inspektor & UI chat netral).
- [x] Suite uji Fase 5: `tools/uji/asisten-v3-fase5.mjs` (9 kartu Lorebook kanon terpartisi & read-only, bank contoh dialog ganda `ordinary`/`owner`/`semua` + `chara_card_v2`, 5 sapaan & 3 skenario pembuka bersih, render estetik `.as-expr-line` XSS-safe & CSS tema light/dark, Inspektor *Mode Hira* vs *Mode Tamu*, *Consistency Test Bench* Maou, UI netral, & paritas i18n EN/JA).
- [x] Selalu jalankan `node tools/version.mjs` sebelum commit/push agar seluruh cap `?v=` sinkron.

---

### Backlog Opsional (Ditunda)
- **Universal Custom Neural TTS** (pilihan *Fish Audio / ElevenLabs / Custom Endpoint* per karakter + *auto-strip* ekspresi).
