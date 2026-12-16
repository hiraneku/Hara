# Roadmap Asisten Karakter Hara (Offline-First Hybrid + Character Studio Pro + Training Lab)

> Acuan kualitas perilaku terbaru: [Roadmap Maou — Pendamping Adaptif 9/10](ROADMAP-MAOU-PENDAMPING-9.md).

Dokumen ini menjadi panduan arsitektur dan implementasi modul **Asisten Karakter Hara** (`docs/asisten/`) beserta integrasi native Android (`android/app/src/main/java/id/hara/app/`).

## Prinsip Inti Arsitektur
1. **Kombo Offline 100% (Otak Instan 0 MB + `Qwen3.5 2B` On-Demand):**
   - **Otak Instan (0 MB, bawaan APK):** Selalu aktif tanpa unduhan apa pun, menyelesaikan perintah fitur Hara & pencarian data pribadi dalam `< 10 ms`.
   - **Otak LLM Lokal (`Qwen3.5 2B Q4_K_M`, ~1,3 GB unduhan on-demand):** Menangani obrolan bebas, tanya-jawab mendalam, penulisan/ringkasan, karakter yang terasa hidup, serta perintah multi-langkah 100% offline di perangkat (optimal untuk HP RAM 8 GB seperti Infinix Note 40 Pro).
2. **Satu Tool Registry Terpadu:** Seluruh aksi lintas fitur Hara (Musik, Catatan, Kalender/Tugas, Renamer, Studio Foto, Studio Piksel, Sistem) melalui kontrak tool tunggal dengan konfirmasi wajib untuk aksi destruktif & perlindungan privasi catatan terkunci.
3. **Character Studio Pro & Training Lab Lokal:** Kustomisasi kepribadian, memori bertingkat, Lorebook dinamis, kurikulum belajar dari catatan/dokumen, serta pelatihan berbasis koreksi langsung (*Correct & Teach / Dynamic Few-Shot*).
4. **Privasi & Kendali Penuh (Mode Online Opsional):** Default 100% offline; mode pencarian web (*Online Search Tool*) opsional dengan saklar eksplisit.

---

## Fase 1 — Fondasi Asisten, Tool Registry Seluruh Fitur Hara, & Otak Instan 0 MB ✅
*Target: Langsung aktif tanpa unduhan (0 MB, < 10 ms) dan mampu mengontrol seluruh fitur Hara.*

- [x] **1.1 UI Asisten Hara & Multi-Sesi Chat** (`docs/asisten/index.js`, `docs/asisten/layar.js`, `docs/styles/asisten.css`):
  - Layar `asisten` + akses cepat dari Beranda & navigasi.
  - Multi-sesi riwayat obrolan tersimpan lokal, pencarian riwayat, *quick action chips*, dan kartu hasil aksi interaktif (tombol buka catatan/lagu/agenda langsung dari chat).
- [x] **1.2 Tool Registry Terpadu Seluruh Fitur Hara** (`docs/asisten/tools.js`):
  - **Musik:** putar/jeda/next/prev, cari & putar lagu/daftar putar, atur tempo/nada/EQ/efek, sleep timer, tambah antrean.
  - **Catatan:** buat catatan baru, tambah paragraf/ceklis ke catatan, cari & baca ringkasan catatan (menghormati catatan terkunci/sampah).
  - **Kalender & Tugas:** tambah agenda/pengingat/todo (parser tanggal/jam alami ID/EN/JA: *"besok jam 9"*, *"Jumat depan"*), cek jadwal hari ini/minggu ini, tandai selesai.
  - **Modul Kreatif & Sistem:** buka Studio Foto, Studio Piksel, Renamer (+ preset cepat), ubah tema/bahasa, kalkulator presisi, ringkasan statistik Hara.
  - **Pengaman Aksi:** konfirmasi 1-ketuk wajib sebelum aksi destruktif (hapus/timpa data).
- [x] **1.3 Otak Instan Offline (0 MB)** (`docs/asisten/otak-instan.js`, `docs/asisten/rag-lokal.js`):
  - Pengurai niat + ekstraksi parameter multibahasa (ID / EN / JA).
  - RAG semantik lokal atas Catatan, Kalender/Tugas, & Musik.
  - **Living Context:** membaca jam/waktu, lagu yang sedang diputar, agenda terdekat, progres tugas, dan mood Beranda.
  - Balasan diformat menyesuaikan gaya karakter aktif.

---

## Fase 2 — Character Studio Pro (Kustomisasi Persona & Psikologi Mendalam) ✅
*Target: Pengaturan karakter yang sangat mendalam, kaya, dan konsisten menjaga persona.*

- [x] **2.1 Multi-Karakter & Preset Siap Pakai** (`docs/asisten/karakter.js`, `docs/asisten/karakter-layar.js`):
  - Karakter bawaan **Hara** + preset (*Teman Santai*, *Mentor Produktif*, *Coach Belajar*, *Rekan Kreatif*) + buat, duplikat, & hapus karakter kustom tanpa batas.
- [x] **2.2 Editor Identitas & 6 Dimensi Kepribadian:**
  - Nama, panggilan ke user, peran, *backstory*, avatar (ekspresi bawaan / unggah gambar / ambil dari Studio Piksel), serta warna aksen tema obrolan.
  - **6 Slider Kepribadian:** Hangat ↔ Dingin · Santai ↔ Formal · Humoris ↔ Serius · Ringkas ↔ Mendalam · Empatik ↔ Analitis · Proaktif ↔ Tenang.
  - **Gaya Bicara & Aturan:** kebiasaan kata/partikel (*quirks*), pola kalimat, aturan wajib (*always do*), larangan (*never say*), sapaan per waktu (pagi/siang/sore/malam/larut).
- [x] **2.3 Bank Contoh Dialog (*Few-Shot*) & Persona Anchor:**
  - Editor pasangan contoh dialog untuk mengunci gaya bicara model kecil secara presisi.
  - **Persona Anchor** otomatis disisipkan menjelang pesan terakhir agar sifat karakter tidak pernah luntur pada obrolan panjang.
- [x] **2.4 Ekspor & Impor Character Card JSON:**
  - Cadangan & berbagi karakter penuh (kompatibel struktur field Character Card V2 + ekstensi Hara).

---

## Fase 3 — Training Lab & Memori Bertingkat ("Melatih Karakter Makin Pintar") ✅
*Target: Pelatihan mendalam berbasis in-context learning lokal yang instan, transparan, opsional (progressive disclosure), dan 100% bisa diedit.*

- [x] **3.1 Latih dari Koreksi Langsung (*Correct & Teach / Exemplar Bank*)** (`docs/asisten/latihan.js`):
  - Tombol 👍 + **"Ajari"** (*Perbaiki & Ajari*) langsung di gelembung chat.
  - Menyimpan pasangan `[situasi -> jawaban ideal / aturan]` dan memanggilnya otomatis secara semantik pada topik serupa.
- [x] **3.2 Lorebook / World Info Dinamis:**
  - Entri pengetahuan berbasis kata kunci pemicu, prioritas, dan kategori (*Orang, Tempat, Istilah, Aturan, Proyek*).
  - Hanya disuntikkan ke konteks saat kata kunci relevan muncul agar hemat RAM + simulator uji pemicu langsung.
- [x] **3.3 Kurikulum & Bahan Belajar (*Knowledge Binding*):**
  - Mengaitkan catatan/tag Hara tertentu atau dokumen teks materi sebagai bahan belajar khusus per karakter + mode uji kuis tanya-jawab (catatan terkunci tetap aman).
- [x] **3.4 Skill Playbooks:**
  - 5 playbook bawaan (*Ringkas Cornell*, *Brainstorm Ide 3×3*, *Tutor Sokratik*, *Perencana Harian*, *Pengulas Tulisan*) + pembuatan playbook kustom per karakter.
- [x] **3.5 Memori Bertingkat 3-Lapis** (`docs/asisten/memori.js`):
  - **Profil User** (termasuk perintah chat `"Ingat bahwa ..."`) + **Memori Episodik** (ringkasan obrolan lintas sesi otomatis/manual) + panel transparan edit/kunci/hapus di `asisten-lab`.
- [x] **3.6 Context Budget Manager** (`docs/asisten/konteks.js`):
  - Pengalokasi jatah token otomatis (2K / 4K / 8K) agar Persona + Anchor + Memori + Lorebook + Contoh Latihan + Kurikulum/RAG + Riwayat Chat selalu muat optimal dalam batas konteks perangkat + meteran token visual.

---

## Fase 4 — Mesin Offline Native `Qwen3.5 2B` (Android `llama.cpp`) & Hybrid Router ✅
*Target: Inferensi LLM 100% offline mulus di Android (optimal untuk RAM 8 GB seperti Infinix Note 40 Pro).*

- [x] **4.1 Plugin Native Android `LocalLlmPlugin` (`llama.cpp` ARM64 NEON):**
  - `LocalLlmPlugin.java` + `hara_llama_jni.cpp` + `CMakeLists.txt` (terdaftar di `MainActivity.java` & terhubung ke CI APK `ci-build.sh` dengan `llama.cpp@v1.1.1`).
  - Streaming token per kata ke WebView (aman UTF-8 multi-byte), pembatalan generasi (*Stop*) atomik + `abort_callback`, proteksi batas RAM, dan *auto-unload* saat idle / `onTrimMemory`.
- [x] **4.2 Manajer Model Offline & Impor `.gguf`** (`docs/asisten/mesin-llm.js`, `docs/asisten/mesin-layar.js`):
  - Deteksi RAM perangkat otomatis + rekomendasi aman.
  - Unduhan on-demand dengan *progress bar*, jeda/lanjut (*HTTP Range Resume*), verifikasi integritas header `GGUF` + SHA-256, dan opsi **Impor berkas `.gguf` lokal** lewat Android SAF.
  - Preset model: **Ringan (`Gemma 3 1B`, ~0,72 GB)** · **Direkomendasikan (`Qwen3.5 2B Q4_K_M`, ~1,35 GB)** · **Maksimal (`Qwen3.5 4B Q4_K_M`, ~2,70 GB)**.
- [x] **4.3 Kontrol Parameter Inferensi:**
  - Toggle *Thinking Mode* (Mati / Otomatis / Aktif) + accordion *Proses Berpikir* `<think>` di chat, *Temperature*, *Top-P*, *Repetition Penalty*, panjang respons maksimal, *Auto-Unload Idle*, dan jendela konteks (2K / 4K / 8K tersinkron ke Context Budget Manager).
- [x] **4.4 Hybrid Router & Tool Calling JSON** (`docs/asisten/router-otak.js`):
  - Perintah cepat jelas → **Otak Instan 0 MB** (< 10 ms) + gaya bicara karakter.
  - Chat bebas, tanya-jawab, ringkasan, & perintah berantai → **`Qwen3.5 2B`** + Character Studio + Training Lab + Memori 3-Lapis + Tool Calling JSON ke seluruh fitur Hara (dengan proteksi konfirmasi 1-ketuk untuk aksi destruktif).
  - Slot opsional **Ollama lokal / OpenAI-compatible** dengan SSE streaming & uji koneksi di `asisten-mesin`.

---

## Fase 5 — Mode Online Opsional (Web Search), Pengalaman Karakter Hidup, Suara, & Poles ✅
*Target: Karakter terasa organik, bisa mencari info terbaru saat pengguna mengizinkan koneksi, dan menyatu dengan seluruh Hara.*

- [x] **5.1 Mode Online Opsional — Web Search Tool untuk Qwen Lokal** (`docs/asisten/cari-web.js`, `LocalLlmPlugin.java`, `docs/asisten/tools.js`, `docs/asisten/router-otak.js`):
  - Saklar eksplisit **Offline Murni (default)** vs **Online Search (Saat Diminta / Otomatis)** + tombol cepat 🌐 *"Cari Web"* di kolom chat.
  - `Qwen3.5 2B` tetap berjalan lokal di HP; hanya kata kunci pencarian publik yang dikirim melalui tool `web_search` / `baca_halaman` (via jembatan native Android bebas CORS + proteksi anti-SSRF) — catatan pribadi pengguna tidak pernah dikirim ke server luar.
  - Menampilkan kutipan/tautan sumber web yang dapat diklik pada setiap jawaban hasil pencarian web.
- [x] **5.2 Living Context & Sapaan Adaptif** (`docs/asisten/rag-lokal.js`, `docs/asisten/simpan.js`, `docs/asisten/layar.js`):
  - Sapaan kontekstual berdasarkan waktu, lagu aktif, jadwal terdekat, dan mood Beranda dengan saklar izin privasi granular per sumber (`izinMusik`, `izinKalender`, `izinMood`).
- [x] **5.3 Avatar Ekspresif & Mode Suara Lokal** (`docs/asisten/ekspresi.js`, `docs/asisten/suara.js`, `LocalLlmPlugin.java`):
  - 6 ekspresi avatar dinamis (`menyapa`, `berpikir`, `senang`, `fokus`, `larut`, `musik`) dengan badge & animasi ringan yang menghormati *reduced motion*.
  - Input suara (*dikte*) + *Text-to-Speech* lokal Android/Web (tombol 🔊 per pesan, auto-baca opsional, serta kecepatan & nada yang dapat diatur per karakter).
- [x] **5.4 Integrasi Lintas Modul, i18n, & Uji Menyeluruh** (`docs/notes/menus/note-menu.js`, `docs/home/beranda-spotlight.js`, `docs/core/bahasa-{en,ja}.js`, `tools/uji/asisten-fase5.mjs`):
  - Tombol cepat *"Tanya [Nama Karakter]"* di Editor Catatan (membawa konteks catatan aktif dengan proteksi catatan terkunci) & Beranda (tetap super ringan).
  - Paritas penuh kamus ID / EN / JA + suite uji otomatis menyeluruh `tools/uji/asisten-fase5.mjs`.

---

## Fase 6 — Fondasi & Pengayaan Karakter Kompleks *(Persiapan Sebelum Karakter Flagship)*
*Target: Mengangkat performa inferensi, kontrol percakapan, kedalaman lore, ekspresi visual, dan perkakas tuning sebelum membangun karakter kompleks penuh.*

### Prioritas 1 — Fondasi Wajib Karakter Kompleks ✅
- [x] **6.1 KV-Cache Prefix Reuse di Native `llama.cpp`** (`android/app/src/main/cpp/hara_llama_jni.cpp`, `LocalLlmPlugin.java`, `docs/asisten/mesin-llm.js`):
  - Pertahankan prefix token KV-cache yang identik antar giliran (*Longest Common Prefix*) via `llama_memory_seq_rm` dengan fallback bersih ke `llama_memory_clear` untuk arsitektur hybrid/recurrent non-partial-evictable.
  - Simpan token generasi ke cache, sediakan `clearKvCache()`, & laporkan statistik `cacheReusedTokens` untuk TTFT jauh lebih cepat dan baterai lebih hemat.
- [x] **6.2 Kontrol Percakapan Chat Esensial & Sesi per Karakter** (`docs/asisten/simpan.js`, `docs/asisten/router-otak.js`, `docs/asisten/layar.js`):
  - **Regenerate & Swipe (`◀ 1/3 ▶`)** multi-varian pada balasan AI.
  - **Edit & Cabang Ulang** pada pesan user, **Continue (Lanjutkan)** pada balasan AI terakhir, & **Hapus Pesan**.
  - **Riwayat sesi terikat per karakter** + filter *"Karakter Ini"* vs *"Semua Karakter"* di drawer riwayat.
- [x] **6.3 Lorebook Multi-Turn Pintar** (`docs/asisten/latihan.js`, `docs/asisten/konteks.js`, `docs/asisten/latihan-layar.js`):
  - **Scan Depth** (pindai 1–8 pesan terakhir, default 4), flag **Selalu Aktif (*Constant/Sticky*)**, **Prioritas (1–100)**, serta **Kata Kunci Sekunder** dengan mode **AND / NOT**.
- [x] **6.4 Ekspor & Impor Bundel Utuh Karakter (`.hara-char.json`)** (`docs/asisten/bundel-karakter.js`, `docs/asisten/karakter-layar.js`):
  - Satu berkas bundel `hara_character_bundle_v1` (tetap menyertakan `chara_card_v2`) berisi Karakter + Lorebook + Exemplar Bank + Kurikulum + Playbook + Setelan Suara TTS + Memori Episodik (opsional Profil User).

### Prioritas 2 — Karakter Kompleks Terasa Hidup ✅
- [x] **6.5 Avatar Ekspresi Kustom (*Sprite Pack*)** (`docs/asisten/karakter.js`, `docs/asisten/ekspresi.js`, `docs/asisten/karakter-layar.js`, `docs/asisten/layar.js`, `docs/asisten/bundel-karakter.js`):
  - Gambar terpisah untuk 6 ekspresi (Menyapa, Berpikir, Senang, Fokus, Larut Malam, Musik), terintegrasi dengan Unggah Foto, Studio Piksel, & Studio Foto, serta ikut dikemas dalam bundel `.hara-char.json`.
- [x] **6.6 Author's Note Dinamis, Mood/Relasi, & *Alternate Greetings*** (`docs/asisten/karakter.js`, `docs/asisten/simpan.js`, `docs/asisten/konteks.js`, `docs/asisten/router-otak.js`, `docs/asisten/karakter-layar.js`, `docs/asisten/layar.js`):
  - Sisipan *Author's Note* pada kedalaman riwayat yang dapat diatur (1–6 pesan sebelum akhir, lengkap dengan override per sesi & mood sesi), konteks Relasi/Keakraban/Mood karakter, serta beberapa skenario pembuka siap pakai 1-ketuk (*Alternate Greetings* kompatibel Character Card V2).
- [x] **6.7 Render Markdown Kaya & Gaya Dialog vs Narasi** (`docs/asisten/markdown.js`, `docs/asisten/layar.js`, `docs/styles/asisten.css`):
  - Blok kode berpagar dengan tombol Salin 1-ketuk, heading, daftar terstruktur, blockquote, garis pemisah, kode inline, serta pembedaan halus narasi/aksi (`*...*`) dan dialog (`"..."`), 100% anti-XSS.
- [x] **6.8 Ekstraksi Memori Otomatis 1-Ketuk (*Auto-Memory*)** (`docs/asisten/memori.js`, `docs/asisten/layar.js`):
  - Ekstraksi kandidat fakta Profil User (dengan deteksi duplikat) & Ringkasan Episodik secara lokal dari sesi untuk ditinjau, diedit, dan disetujui pengguna sebelum disimpan.
- [x] **Optimasi AI Native v3** (`android/app/src/main/cpp/hara_llama_jni.cpp`, `LocalLlmPlugin.java`, `docs/asisten/mesin-layar.js`, `docs/asisten/layar.js`):
  - Sampler `min_p(0.05f)` + stop-sequence delimiter guard (`<|im_end|>`, `<|im_start|>`, `<|endoftext|>`), exact-prefix `\n` pada seluruh giliran assistant untuk 100% KV-cache reuse arsitektur hybrid Qwen3.5 Gated DeltaNet, batch streaming WebView ~35 ms / 24 karakter (token pertama 0 ms), dan `requestAnimationFrame` DOM throttling.

### Prioritas 3 — Perkakas Tuning & Integrasi Lanjut ✅
- [x] **6.9 Inspektor Prompt Penuh & *Consistency Test Bench*** (`docs/asisten/inspektor.js`, `docs/asisten/karakter-layar.js`, `docs/styles/asisten.css`):
  - Pratinjau payload prompt aktual persis seperti yang dikirim ke LLM lokal + rincian token per lapisan (Persona, Memori, Lorebook, Author's Note, Riwayat) + daftar Lorebook terpicu.
  - *Consistency Test Bench* di tab *Anchor & Prompt* Studio Pro: uji otomatis skor 0–100 untuk kelengkapan/efisiensi persona, placeholder `{user}`, pemicu Lorebook multi-turn, kepatuhan larangan (*Never Say*), & fitur karakter hidup.
- [x] **6.10 Simpan Balasan AI → Catatan** (`docs/asisten/simpan-catatan.js`, `docs/asisten/layar.js`):
  - Tombol 1-ketuk di setiap balasan AI untuk menyimpan sebagai **Catatan Baru** (tag `#asisten`) atau **Tempel ke Catatan yang Dibahas / Dipilih**, lengkap dengan konversi otomatis Markdown → blok asli Catatan Hara (`heading`, `bullet`, `ordered-list`, `todo`, `quote`, `code`, `divider`, `paragraph`) serta proteksi catatan terkunci & Sampah.

