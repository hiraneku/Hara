# Roadmap Catatan V3 — Catatan Ultimate (Modern, Smart, Useful & Flagship)

Dokumen ini mencatat seluruh **36 fitur & mesin (engine) generasi baru** untuk modul **Catatan Hara** (`docs/notes/`), dirancang **100% lokal/offline**, ringan di Android APK & Web, menghormati privasi catatan terkunci (`terlihat(n)`), dan memanfaatkan model AI on-demand (`ai-manajer.js`) secara otomatis tanpa konfirmasi rumit saat diperlukan (dengan mesin lokal 0 MB instan yang selalu aktif).

---

## Bagian 1 — Pondasi Smart, Modern & Useful Sehari-hari *(Selesai ✅)*

| Kode | Fitur / Mesin | Ringkasan | Status |
|---|---|---|---|
| **C3.1** | **Mesin RAG Lokal "Tanya Vault"** (`tanya-vault.js`) | Tanya bahasa alami ke seluruh catatan (*"berapa total pengeluaran bulan ini?"*, *"kapan terakhir servis motor?"*), memindai per blok (`data-bid`) dengan `ai-semantik.js` + auto-warm ONNX `semantic-minilm` tanpa konfirmasi, menyajikan ringkasan jawaban & sitasi blok `[1][2][3]` yang bisa diklik langsung melompat ke blok sumber. | ✅ Selesai |
| **C3.2** | **Asisten Penulisan Kontekstual Offline** (`asisten-tulis.js`) | Aksi 1-ketuk pada catatan atau teks terpilih dengan pratinjau + Undo: **Ringkas (TL;DR)**, **Ubah jadi Poin / Notulen Rapat**, **Ekstrak Tugas & Tenggat**, **Rapikan Ejaan & Struktur**, **Saran Judul & Tag Otomatis**, & **Buat Flashcard/Soal Kuis Otomatis**. | ✅ Selesai |
| **C3.3** | **Smart Inbox, Tangkap Cepat (Quick Capture) & Triage** (`inbox-cerdas.js`) | Tangkap ide/URL/to-do/pengeluaran dalam 2 detik ke **Inbox** dari bilah atas Daftar Catatan, lalu rapikan satu per satu lewat mode **Triage Inbox** (Pindah ke Ruang, Gabung ke Catatan yang Ada, Jadikan Tugas, atau Arsipkan) dengan lencana jumlah item aktif. | ✅ Selesai |
| **C3.4** | **Alias Catatan, Backlink Cerdas & "Tautkan Semua" Unlinked Mentions** (`panels.js`, `meta-ui.js`) | Mendukung properti `alias` pada catatan (mis. `alias: Fisdas, Fisika 1`) sehingga Backlink & Sebutan Belum Tertaut otomatis mengenali alias, menampilkan cuplikan konteks, serta tombol 1-ketuk **Tautkan Semua** secara aman. | ✅ Selesai |
| **C3.5** | **Blok Kalkulator & Konverter Pintar Inline (`/calc`)** (`editor/blok-calc.js`) | Parser ekspresi aman murni JS (tanpa `eval`): bahasa natural (`kopi 28rb + makan 45rb * 2 = Rp 118.000`), persen (`15% dari 2.400.000`, `200rb + 10%`), variabel lintas baris, `total`/`rata`, konversi panjang/berat/suhu/data/waktu, & kurs mata uang lokal. | ✅ Selesai |
| **C3.6** | **Blok Grafik & Chart Otomatis dari Tabel (`/chart`)** (`editor/blok-chart.js`) | Render SVG interaktif 100% offline untuk **Bar Chart**, **Line Chart**, **Pie/Donut Chart**, & **Horizontal Progress Bars** — langsung menarik data dari blok Tabel di catatan (tombol `📊 Grafik`) atau data `Label: Nilai`, lengkap dengan legenda & tombol ganti tipe 1-ketuk. | ✅ Selesai |
| **C3.7** | **Blok Diagram dari Teks Offline (`/diagram`)** (`editor/blok-diagram.js`) | Renderer SVG offline ala Mermaid ringan untuk **Flowchart** (`A[Mulai] --> B{Cek}`), **Mindmap** (pohon berindentasi), **Timeline** (`2026-01: Rilis`), & **Sequence Diagram** (`User -> App: Kirim`), lengkap dengan templat 1-ketuk & live preview. | ✅ Selesai |
| **C3.8** | **Blok Tata Letak Multi-Kolom (`/columns`)** (`editor/blok-kolom.js`) | Layout **2 kolom** (50/50, 35/65, 65/35) atau **3 kolom** berdampingan yang dapat disunting langsung per kolom dan otomatis menumpuk vertikal dengan rapi di layar HP sempit. | ✅ Selesai |
| **C3.9** | **Kutipan PDF Tertaut Halaman Asal & Ekosistem Studio Foto 1-Ketuk** (`pdf/penampil.js`, `tata-gambar.js`) | Tombol **Kutip** di Penampil PDF menyisipkan kutipan lengkap nama dokumen + tombol **`Buka Hal. N`** yang melompat langsung ke halaman PDF tersebut; serta integrasi 1-ketuk gambar catatan ↔ Studio Foto Hara. | ✅ Selesai |

---

## Bagian 2 — Mesin Ruang Spasial & Visualisasi Pengetahuan *(Selesai ✅)*

| Kode | Fitur / Mesin | Ringkasan | Status |
|---|---|---|---|
| **C3.10** | **Mesin Infinite Canvas / Papan Putih Spasial** (`kanvas-spasial.js`) | Kanvas tak terbatas pan/zoom dengan latar grid titik untuk menempel **kartu catatan nyata Hara** (klik untuk buka), **sticky notes 5 warna**, panah Bézier penghubung antar kartu, banyak papan, & ekspor SVG 100% offline. | ✅ Selesai |
| **C3.11** | **Upgrade Knowledge Graph Interaktif** (`graf-cerdas.js`) | Grafik jaringan catatan 2D dengan **Force-Directed Layout**, filter Ruang/Sub-ruang & `#Tag`, deteksi & filter **catatan yatim (*orphan notes*)**, pengenalan alias wikilink, **tepi kemiripan semantik AI** aktif otomatis (+ auto-download ONNX `semantic-minilm`), & kartu pratinjau simpul. | ✅ Selesai |
| **C3.12** | **Mesin Mindmap Instan dari Outline Catatan** (`mindmap-outline.js`) | 1 ketuk mengubah struktur Heading (`H1–H3`) & daftar berpoin/to-do catatan menjadi peta pikiran SVG interaktif yang bisa dilipat/dibuka per cabang, melompat ke blok sumber, & diekspor ke SVG/PNG offline. | ✅ Selesai |
| **C3.13** | **Mesin Pengenal Entitas Otomatis (Smart Entity Extractor)** (`entitas-cerdas.js`) | Deteksi otomatis tanggal/jam (1-ketuk jadi tugas bertenggat), nominal uang (ringkas total + kirim ke blok `/calc`), email, telepon, URL, & kode resi/invoice dengan tombol aksi cepat. | ✅ Selesai |

---

## Bagian 3 — Mesin Database, Spreadsheet & Query Dinamis *(Selesai)*

| Kode | Fitur / Mesin | Ringkasan | Status |
|---|---|---|---|
| **C3.14** | **Mesin Tabel → Spreadsheet & Database Mini V2** (`tabel-rumus.js`, `note-model.js`, `blok-modern.js`, `fitur-lanjutan-ui.js`) | Rumus `IF`/`ROUND`/`ABS`/`FLOOR`/`CEIL`/`SUMIF`/`COUNTIF`/`CONCAT`/`DATEDIF`, *Summary Footer* otomatis (`tfoot.tbl-foot`), chip warna properti, & Multi-View (**Tabel · Kanban · Galeri · Kalender**). | ✅ Selesai |
| **C3.15** | **Mesin Query Dinamis Inline (`/query`)** (`editor/blok-query.js`) | Daftar catatan/tugas live berdasarkan kriteria visual (`#tag`, ruang, properti, status tugas, urutan, batas) tanpa menulis kode — menghormati privasi catatan terkunci. | ✅ Selesai |
| **C3.16** | **Linked Properties & Rollup** (`relasi-rollup.js`, `panels.js`, `meta-ui.js`, `fitur-lanjutan-ui.js`) | Properti relasi (`proyek`/`relasi`/`induk`) antar catatan dengan perhitungan otomatis *rollup* progres `% tugas` & total properti numerik (Rp/angka) di panel bawah & database. | ✅ Selesai |

---

## Bagian 4 — Blok Kaya Tambahan & Mesin Menulis/Presentasi *(Selesai)*

| Kode | Fitur / Mesin | Ringkasan | Status |
|---|---|---|---|
| **C3.17** | **Blok Habit Tracker (`/habit`) & Progress Bar (`/progress`)** (`editor/blok-habit-progress.js`) | Pelacak kebiasaan 7/14/28 hari inline dengan *streak counter*, persentase progres, & heatmap warna + bilah progres interaktif. | ✅ Selesai |
| **C3.18** | **Blok Tab Bersarang (`/tabs`) & Timeline Kronologis (`/timeline`)** (`editor/blok-tabs-timeline.js`) | Mengelompokkan sub-isi dalam tab di satu catatan & garis waktu perjalanan/proyek berstatus. | ✅ Selesai |
| **C3.19** | **Blok Kartu Kaya (`/card`: Resep / Patungan / Buku / Film)** (`editor/blok-kartu-kaya.js`) | Kartu terstruktur dengan skala porsi resep otomatis, kalkulasi *split bill* instan, & rating bintang interaktif. | ✅ Selesai |
| **C3.20** | **Blok Code Sandbox Mini (`/sandbox`)** (`editor/blok-sandbox.js`) | Pratinjau aman hasil SVG/HTML (sanitasi anti-XSS), pohon JSON interaktif, & pembanding diff kode. | ✅ Selesai |
| **C3.21** | **Mode Split-View / Dual-Pane Editor** (`split-view.js`) | Buka 2 catatan berdampingan dengan pencarian cepat, tukar panel, & 1-ketuk sisip tautan `[[…]]`. | ✅ Selesai |
| **C3.22** | **Mesin Presentasi Slide Otomatis dari Catatan** (`presentasi.js`) | Ubah catatan menjadi slide layar penuh per Heading/`---` dengan keyboard/swipe, laser pointer sentuh, & *speaker notes*. | ✅ Selesai |
| **C3.23** | **Mesin Text Expander & Snippet Pribadi** (`text-expander.js`) | Ketik pemicu seperti `;tgl`, `;jam`, `;hari`, `;ttd`, `;rapat` atau snippet pribadi + variabel dinamis (`{{tanggal}}`, `{{jam}}`, `{{judul}}`). | ✅ Selesai |
| **C3.24** | **Writing Coach, Typewriter Focus & Komentar Margin** (`writing-coach.js`) | Fokus baris tengah, target kata, analisis keterbacaan lokal, & komentar pinggir tanpa merusak teks utama. | ✅ Selesai |
| **C3.25** | **Diff & Time-Travel Slider Riwayat Versi** (`riwayat-diff.js`) | Geser linimasa versi dengan sorotan kata ditambah/dihapus (`<ins>`/`<del>`) & pulihkan 1 blok secara selektif. | ✅ Selesai |

---

## Bagian 5 — Produktivitas, Jurnal & Belajar Generasi Baru *(Selesai)*

| Kode | Fitur / Mesin | Ringkasan | Status |
|---|---|---|---|
| **C3.26** | **Mesin Time-Blocking & Daily Planner Interaktif** (`time-blocking.js`) | Linimasa jam (`06:00–23:00`) di Catatan Harian & menu untuk menjadwalkan To-Do, deteksi benturan, & sinkron langsung ke `state.blokKalender`. | ✅ Selesai |
| **C3.27** | **Tugas Berulang (Recurring Tasks), Prioritas & Sub-Tugas** (`tugas-lanjutan.js`) | Jadwal berulang harian/mingguan/bulanan (aman akhir bulan), prioritas `P1–P3`, & sub-checklist bersarang per tugas. | ✅ Selesai |
| **C3.28** | **Pomodoro & Deep Work Timer Terikat Catatan** (`pomodoro-catatan.js`) | Timer 25/5 · 50/10 · 90/15 dengan pil melayang, catat jam kerja aktual per proyek/catatan, & integrasi `ambience.js`. | ✅ Selesai |
| **C3.29** | **Jurnal Cerdas: Mood Tracker, Prompts & "On This Day"** (`jurnal-cerdas.js`) | Pencatatan mood/energi, grafik SVG tren mood 14 hari, prompts refleksi ID/EN/JA, & kilas balik tahunan/bulanan. | ✅ Selesai |
| **C3.30** | **Active Recall Cloze Deletion `{{...}}` & Cornell Notes** (`belajar-cloze.js`) | Sintaks `{{jawaban}}` / `{{jawaban::petunjuk}}` otomatis jadi kartu hafalan + kirim ke SRS SM-2 (`state.ujian`) & templat Cornell Notes. | ✅ Selesai |

---

## Bagian 6 — Media Pro, Pemindai Dokumen, Publikasi & Ekosistem *(Selesai)*

| Kode | Fitur / Mesin | Ringkasan | Status |
|---|---|---|---|
| **C3.31** | **Mesin Pemindai Dokumen Multi-Halaman & Struk Otomatis** (`pemindai-dokumen.js`) | Foto 1–10 halaman → pra-olah pro (`praolah-pro.js`) → generator PDF offline murni (`%PDF-1.4`) + OCR & ekstraktor struk otomatis. | ✅ Selesai |
| **C3.32** | **Audio Bookmark, Bab Rekaman & Pencarian dalam Suara** (`audio-bab.js`) | Cari kata di seluruh bookmark bab & transkrip memo suara vault (hormat privasi catatan terkunci) + klik langsung lompat ke detik audio. | ✅ Selesai |
| **C3.33** | **Mesin Publikasi & Ekspor Pro (HTML Mandiri, EPUB, DOCX, Kartu Kutipan)** (`ekspor-pro.js`) | Blog HTML5 mandiri 1-berkas, E-Book EPUB 3 valid (1 atau banyak catatan), dokumen Word `.docx` (OOXML), & kartu kutipan SVG 4 tema. | ✅ Selesai |
| **C3.34** | **Impor Obsidian Vault (`.zip`) & Evernote (`.enex`)** (`impor-vault.js`) | Impor massal `.zip` (YAML frontmatter, `[[wikilink]]`, `#tag`, subfolder → Ruang Hara) & `.enex` (ENML `<en-todo>` & tag) 100% offline. | ✅ Selesai |
| **C3.35** | **Soundtrack Catatan (Integrasi Catatan ↔ Musik Hara)** (`soundtrack-catatan.js`) | Sematkan pemutar mini playlist/lagu Musik Hara langsung di bilah kepala catatan untuk fokus belajar & menulis. | ✅ Selesai |
| **C3.36** | **Widget & Quick-Tile Android Tangkap Cepat** (`QuickCaptureTileService.java`, `QuickCaptureWidgetProvider.java`, `app.js`) | Akses Tangkap Cepat & Catatan Baru langsung dari Quick Settings Tile & Home Screen Widget Android + deep-link PWA (`?tangkap=1`). | ✅ Selesai |
