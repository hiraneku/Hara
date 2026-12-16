# Roadmap Voice Recorder & Audio Editor Hara

Status: **Fase 0–4 selesai** (build lokal; verifikasi APK mengikuti CI).

## Tujuan
Perekam suara lokal untuk menangkap ide beberapa menit, menandai momen penting, menambahkan catatan, lalu merapikan audio tanpa mengunggah rekaman ke layanan mana pun.

## Fase 0 — Fondasi & privasi
- [x] Modul `rekaman` dan `audio-editor` terpisah dari Catatan.
- [x] IndexedDB untuk blob audio dan waveform; tanpa dependensi/network.
- [x] Izin mikrofon Android `RECORD_AUDIO`; Quick Settings Tile `Rekam Suara`.
- [x] Tidak ada `eval`, prompt/alert native, atau unggahan audio.

## Fase 1 — Perekaman
- [x] `MediaRecorder` dengan pause/resume dan timer waktu aktif.
- [x] Waveform live dari `AnalyserNode`, penanda saat merekam.
- [x] Pilihan format WebM/Opus, Ogg/Opus, M4A/AAC sesuai dukungan browser/WebView.
- [x] Kualitas Hemat 32 kbps, Standar 64 kbps, Tinggi 128 kbps, Studio 192 kbps.
- [x] Sesi perekaman dipegang modul (bukan DOM); chip global tetap dapat menandai/menghentikan.
- [x] Simpan otomatis saat aplikasi ditinggalkan agar mikrofon tidak dibiarkan aktif tanpa kendali.

## Fase 2 — Pemutaran & pengelolaan
- [x] Pemutar dengan waveform, seek sentuh/keyboard, ±10 detik, kecepatan 0.5×–3×.
- [x] Bookmark timestamp dengan label; klik untuk seek.
- [x] Catatan per rekaman dan tautan ke blok memo suara di Catatan.
- [x] Rename, folder, pencarian, favorit, pengurutan, metadata editor.

## Fase 3 — Trim & DSP
- [x] Trim non-destruktif dengan pratinjau dan salinan WAV baru.
- [x] Reduksi bising sederhana: high-pass 80 Hz, low-pass 12 kHz, noise gate ringan.
- [x] Bookmark yang berada di dalam rentang trim ikut digeser ke posisi baru.
- [x] Ekspor asli, WAV, dan metadata JSON.

## Fase 4 — Audio Editor pendamping
- [x] Tombol **Kirim ke Audio Editor** membuat proyek handoff nyata.
- [x] Audio Editor: trim, gain, fade in/out, normalisasi puncak, reduksi bising, pratinjau.
- [x] Impor audio langsung dari perangkat.
- [x] Simpan hasil ke Voice Recorder atau unduh WAV tanpa menimpa audio asli.

## Batasan yang disengaja
- Hasil trim/olah diekspor sebagai **WAV PCM 16-bit**, bukan dipaksakan kembali ke codec lossy.
- Reduksi bising adalah filter DSP ringan, bukan penghilang bising AI/spectral.
- Perekaman latar belakang saat aplikasi ditutup tidak dijanjikan; rekaman disimpan saat halaman disembunyikan.
- Transkripsi offline dapat ditambahkan kemudian dengan memanfaatkan mesin ASR lokal yang sudah ada.