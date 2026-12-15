# Roadmap AI Hara v2 — *Deep App-Aware Operating Companion*

Dokumen acuan pengembangan bertahap untuk menjadikan Asisten Karakter Hara sebagai pendamping operasional yang benar-benar memahami dan mengendalikan seluruh ekosistem Hara secara presisi, aman, dan hemat token.

---

## Fase A — Block-Aware Note Architect (Catatan Kompleks & Knowledge Graph)
- **Upgrade Parser Blok Kaya (`docs/asisten/simpan-catatan.js`):** Konversi Markdown kaya ke blok asli Hara (`table`, `callout` via `> [!info|tip|warn|danger]`, `toggle` via `:::toggle Judul`, `math` via `$$...$$`, `chart` via ```` ```chart ````, `diagram` via ```` ```diagram/mermaid ````) di samping 8 blok teks dasar.
- **Inspeksi Struktur Blok (`catatan_baca_struktur`):** Membaca peta blok bernomor (`[#0 heading]`, `[#1 image · dilindungi]`, `[#2 table 3×4]`, `[#3 todo]`, dst.) dengan paginasi rentang blok untuk catatan super panjang.
- **Operasi Bedah Per-Blok (`catatan_edit_blok`) + Media Guard:** `ubah_blok`, `sisip_setelah`, `hapus_blok`, `pindah_blok`, `rapikan_todo` (deduplikasi & urutkan belum selesai di atas), serta `rapikan_teks_aman` yang **mengunci & mempertahankan** semua blok non-teks (`image`, `audio`, `file`, `bookmark`, `table`, `chart`, `diagram`, `sandbox`, `columns`, `tabs`, `timeline`, `habit`, `progress`, `richcard`, `calc`, `query`).
- **Arsitek Vault & Graf Pengetahuan:** `catatan_tautkan_wikilink` (menghubungkan catatan relevan via `[[Judul]]`), `catatan_triage_inbox` (merapikan Inbox Cerdas), & `catatan_pindah_ruang` / `catatan_pin_arsip`.
- **Full Snapshot Undo 1-Ketuk:** Setiap mutasi `catatan_edit` dan `catatan_edit_blok` otomatis menyimpan snapshot blok asli ke Undo Stack Agen (`batalkanAksiAgenTerakhir`).

## Fase B — AI Audio Engineer & DJ Pro (Tempo, Pitch, DSP Spasial, EQ 10-Band, Antrean, & Lirik)
- **Kontrol Audio Presisi (`musik_atur_audio`):** Tempo (`0.5×–2.0×`), Pitch (`-12..+12` semitone), Kunci Pitch (*preservePitch*), & Volume/Crossfade — plus putar lagu spesifik sekaligus atur tempo/pitch dalam 1 perintah!
- **Kontrol Efek DSP & Resep Komposit (`musik_atur_efek`):** Akses penuh ke 7 modul DSP (`reverb`, `echo`, `delay`, `lebar`, `spasial`, `pantulan`, `konvolusi`) + resep 1-perintah (*Slowed + Reverb*, *Nightcore*, *8D / Ruang 3D*, *Lo-Fi Hangat*, *Aula Konser*, *Studio Lebar*, *Reset Normal*).
- **EQ 10-Band Kustom (`musik_atur_eq_band`)** + preset EQ.
- **Manajer Antrean & Playlist (`musik_antrean_atur`, `musik_playlist_buat`):** Tambah/putar berikutnya/kosongkan antrean, shuffle, repeat, dan buat playlist dari kriteria/kueri.
- **Seek, A-B Loop, Lirik, & Momen Catatan (`musik_seek_loop`, `musik_momen_catatan`):** Lompat ke detik/menit tertentu, atur A-B Loop, baca lirik lagu aktif, & simpan momen lagu langsung menjadi catatan Hara.

## Fase C — Dynamic Tool Router, Hara Self-Knowledge Map, Deep Active Screen Context, & Multi-Step Plan/Undo
- **Dynamic Tool Router (`docs/asisten/tools.js` & `router-otak.js`):** Memuat skema OpenAI tools secara cerdas berdasarkan klaster domain yang relevan agar tetap hemat token & akurat meskipun jumlah tool > 60+.
- **Hara Self-Knowledge Map (`hara_bantuan_fitur`):** Peta pengetahuan internal terstruktur tentang seluruh modul, layar, efek DSP, jenis blok catatan, pintasan, & privasi Hara sehingga AI tidak pernah mengarang tentang fitur aplikasi.
- **Deep Active Screen Context (`rag-lokal.js` & `konteks.js`):** AI otomatis mengetahui layar aktif, detail audio aktif (tempo/pitch/efek/EQ/antrean), ringkasan struktur blok catatan terbuka (termasuk jumlah gambar/tabel/todo), & status Beranda.
- **Batch Undo & Diff Ringkas:** Mengelompokkan perubahan berantai dalam 1 giliran agen sehingga 1 ketuk **Batalkan (Undo)** memulihkan seluruh langkah sekaligus + ringkasan diff pada kartu jejak agen.

## Fase D — Life & Focus Director + Beranda Designer Pro
- **Auto Time-Blocking (`kalender_time_block`):** Membaca Top 3 Fokus, tugas terbuka, & slot kosong untuk menyusun jadwal blok waktu harian otomatis.
- **Ritual Deep Work 1-Prompt (`fokus_ritual_deep_work`):** 1 perintah mengaktifkan Pomodoro + Ambience + Musik Fokus + Top 3 Fokus sekaligus.
- **Habit Tracker, Countdown, & Coretan Cepat (`beranda_habit_atur`, `beranda_countdown_atur`, `beranda_coretan_atur`).**
- **Desainer Beranda Estetik & StandBy (`beranda_desain_atur`):** Mengatur 8 tema kurasi, 5 gaya jam (*tipis, editorial, mono, analog, flip*), font hero, partikel atmosfer, *Liquid Glass Rim*, visibilitas widget, kota cuaca, & buka Mode StandBy.

## Fase E — Deep Creative Co-Pilot, Multimodal Cloud Vision, & AI Routines
- **Studio Foto Pro (`foto_edit_pro`):** Menerapkan resep darkroom/LUT/film/frame langsung ke konfigurasi & proyek Studio Foto.
- **Studio Piksel Pro (`piksel_proyek_lanjut`):** Sprite ukuran fleksibel (16×16 / 32×32), multi-layer, animasi multi-frame sederhana, & remap palet proyek piksel yang ada.
- **Renamer Pro (`renamer_pipeline_pro`):** Pipeline aturan bertingkat dengan metadata EXIF/ID3 & regex aman lengkap dengan diff pratinjau.
- **Multimodal Cloud Vision (`layar.js` & `mesin-llm.js`):** Lampiran gambar dapat dikirim langsung sebagai `image_url` ke model Vision cloud (dengan fallback OCR offline lokal).
- **AI Routines / Rutinitas 1-Ketuk (`rutinitas_kelola`):** Simpan & jalankan makro perintah multi-langkah favorit (mis. *Ritual Pagi*, *Mode Belajar*, *Tutup Hari*).
