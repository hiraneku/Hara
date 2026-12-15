# Roadmap Kecerdasan Maou v4 — *Genius Reasoning, Precision Execution & Fresh-Session Isolation*

**Tujuan:** Menaikkan kecerdasan Maou Sylvaine dari sekadar *chat karakter yang halus* menjadi **pendamping jenius yang presisi, cepat di pertanyaan ringan, dalam di masalah berat, patuh pada sesi baru, tidak salah paham, dan tegas saat mengeksekusi fitur Hara** — 100% *local-first*, hemat token, ramah KV-cache, serta menjaga kanon & enkripsi AES-GCM.

---

## 4 Tambahan Kritis Pengguna (Prioritas Utama)
- [x] **U1. Kalibrasi Pertanyaan Sederhana vs Kompleks** — deteksi tier (`ringan` | `sedang` | `mendalam` | `aksi`); pertanyaan ringan mendapat `maxTokens` ketat, `thinkingMode: 'mati'`, & 0 skema tool sehingga respons cepat & tidak bertele-tele.
- [x] **U2. Isolasi Sesi Chat Baru (No Topic Bleed)** — setiap sesi baru (`riwayatPesan.length === 0`) **tidak** melanjutkan topik sesi sebelumnya; injeksi barrier `[SESI CHAT BARU]`, tahan Memori Episodik lintas sesi kecuali pengguna meminta eksplisit (*"tadi"*, *"kemarin"*, *"lanjutkan sesi"*), dan naikkan ambang relevansi episodik (`skor >= 14`).
- [x] **U3. Pemahaman Maksud Presisi (Anti-Misread)** — modul `intent-presisi.js` membedakan negasi (*"jangan"*, *"bukan"*), kalimat hipotetis (*"kalau aku hapus gimana?"*), cerita biasa vs perintah aksi, dan koreksi (*"maksudku X bukan Y"*), disertai jangkar fokus Layer 2 & aturan maks 1 pertanyaan klarifikasi.
- [x] **U4. Eksekusi Fitur Tajam & Tanpa Belibet** — perbaiki bug `daftarToolsOpenAi` yang mengabaikan `t.parameter.properties`, hentikan padding tool acak (pangkas ketat 4–8 tool paling cocok), tambahkan validasi/auto-repair argumen, perbaiki `dompet_ringkas` (`ok: false` saat terkunci) & `await urungkanAksiDompet()`, dan *direct-action fast path*.

---

## 14 Pilar Peningkatan Kecerdasan Maou
- [x] **#1 Adaptive Dual-Model / Thinking Router** — kalibrasi dinamis `temperature`, `maxTokens`, `thinkingMode`, dan jumlah tool sesuai tier kompleksitas + *escalation hook* untuk profil model terkuat pada tugas `mendalam`.
- [x] **#2 Verifikasi & Koreksi Mandiri (*Critique–Revise Pass*)** — evaluasi konsistensi jawaban, anti-halusinasi klaim tool, dan koreksi aritmetika sebelum tampil pada respons `mendalam`.
- [x] **#3 Sandbox Hitung & Analisis Deterministik (`kalkulator-lokal.js`)** — kalkulator ekspresi aman (tanpa `eval`), persen/bunga majemuk, selisih/tambah tanggal kalender, statistik angka, dan validator JSON/Regex.
- [x] **#4 RAG Semantik Hibrida (`rag-lokal.js`)** — BM25 + ekspansi sinonim ID/EN/JA + *semantic chunking* paragraf/heading + *Reciprocal Rank Fusion* (RRF) + sitasi sumber.
- [x] **#5 Cross-Module Life Graph (`graf-hidup.js`)** — menghubungkan deadline Kalender, tugas, tema Catatan, lonjakan Dompet, dan tren mood Ritme secara lokal sambil menghormati kunci AES-GCM.
- [x] **#6 Memori Temporal, Deteksi Kontradiksi & Konsolidasi (`memori.js`)** — skor gabungan (`semantik + recency + pin`), penanda fakta `superseded` saat terjadi kontradiksi/pembaruan, dan konsolidasi duplikat.
- [x] **#7 Checkpointed Multi-Step Planner (`router-otak.js`)** — pelacakan `jejakRencana` eksplisit (`Plan → Execute → Verify → Recover`), auto-repair argumen tool gagal 1x, dan lanjut langkah setelah konfirmasi 1-ketuk.
- [x] **#8 Structured Tool Schema & Validator Ketat (`tools.js`)** — kompatibilitas `params` + `parameter.properties`, validasi tipe/enum otomatis, dan panduan skema ringkas bebas ambiguitas (fondasi GBNF grammar native).
- [x] **#9 Riset Web Multi-Kueri & Sintesis Bersih (`cari-web.js`)** — dekomposisi kueri ID/EN, deduplikasi hasil, penanda tanggal/sumber, dan batas ekstraksi artikel bersih.
- [x] **#10 Pemisahan Reasoning Layer vs Maou Surface Voice** — analisis internal 100% objektif & terstruktur, penyampaian tetap tenang khas Maou Sylvaine dengan *adaptive verbosity* tanpa keluar kanon.
- [x] **#11 Kesiapan Multimodal Terstruktur** — panduan prompt khusus gambar/dokumen/UI/diagram/struk saat dipanggil bersama lampiran visual atau dari Studio Foto/Piksel/Zine.
- [x] **#12 Meta-Cognitive Calibration & Anti-Yes-Man** — menantang asumsi berisiko secara lembut dengan alasan, memisahkan fakta terverifikasi vs inferensi vs ketidakpastian, dan bertanya balik maksimal 1 klarifikasi krusial.
- [x] **#13 Proactive Quiet Companion (`pendamping-proaktif.js`)** — 0 polling latar belakang; maksimal 1 bisikan tenang berbasis deadline besok, langganan jatuh tempo, atau penurunan mood beruntun (menghormati kunci AES-GCM).
- [x] **#14 Benchmark Kecerdasan & Procedural Skill Cards (`skill-lokal.js`, `inspektor.js`)** — simpan pelajaran/preferensi koreksi pengguna lokal yang aktif hanya di konteks relevan + *Maou Genius Benchmark* otomatis di Inspektor.

---

## Gelombang Eksekusi
- **Gelombang A (Fondasi & 4 Tambahan Kritis):** U1, U2, U3, U4, #1, #2, #3, #7, #8, #10, #12
- **Gelombang B (Memori, RAG & Graf Hidup):** #4, #5, #6, #14
- **Gelombang C (Riset Web, Multimodal & Proaktif):** #9, #11, #13
- **Verifikasi:** `node tools/version.mjs`, `node --check`, `tools/uji/asisten-genius-v4.mjs`, seluruh suite regresi, push, & CI APK hijau.

## Catatan Native
- Grammar GBNF sisi Java (`LocalLlmPlugin.java`) dan eksekusi model vision GGUF native tetap disiapkan di lapisan kontrak JS (`skemaToolJson`), karena kompilasi `llama.cpp` native membutuhkan berkas `.gguf` & NDK terpisah.
