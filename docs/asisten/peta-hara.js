/* Hara Self-Knowledge Map (AI Hara v2 — Fase C):
   Peta pengetahuan internal terstruktur tentang seluruh fitur nyata aplikasi Hara.
   Dipakai oleh tool observasi `hara_bantuan_fitur` agar AI selalu menjawab akurat
   sesuai fitur nyata Hara tanpa pernah mengarang menu atau kemampuan yang tidak ada. */

export const PETA_FITUR_HARA = Object.freeze({
  beranda: {
    nama: 'Beranda & Dasbor Fokus',
    ringkas: 'Dasbor harian personal dengan 8 tema kurasi, 5 gaya jam (tipis, editorial, mono, analog, flip), partikel atmosfer, Liquid Glass Rim, Spotlight (/), Top 3 Fokus, Mood Harian, Habit Tracker, Countdown, Coretan Cepat, Briefing AI 1-ketuk, & Mode StandBy.',
    kemampuanAi: ['beranda_fokus_atur', 'beranda_mood_atur', 'beranda_tema_atur', 'beranda_desain_atur', 'beranda_habit_atur', 'beranda_coretan_atur', 'hara_ringkasan'],
  },
  catatan: {
    nama: 'Catatan Kompleks & Knowledge Graph',
    ringkas: 'Editor blok kaya dengan 27 jenis blok (heading, todo, tabel berumus, callout, toggle, math LaTeX, chart, diagram/mermaid, gambar, memo suara, file, timeline, progress, habit, tabs, kolom, richcard, sandbox). Mendukung Graf Pengetahuan [[wikilink]], Inbox Cerdas, Ruang, Jurnal Harian, Kunci Privasi, & Inline AI.',
    kemampuanAi: ['catatan_buat', 'catatan_cari', 'catatan_baca', 'catatan_baca_struktur', 'catatan_edit', 'catatan_edit_blok', 'catatan_tautkan_wikilink', 'catatan_triage_inbox', 'catatan_pin_arsip', 'catatan_tag_atur', 'jurnal_tulis'],
  },
  musik: {
    nama: 'Hara Musik & Audio DSP Pro',
    ringkas: 'Pemutar musik offline dengan kontrol Tempo 50%–200%, Pitch ±12 semitone, 7 efek DSP Web Audio (Reverb, Echo, Delay, Stereo Widening, 3D Spatial Audio, Early Reflections, Convolution Reverb IR aula/ruangan-kecil/gua), resep 1-perintah (Slowed+Reverb, Nightcore, 8D, Lo-Fi, Konser, Studio, Gua), EQ 10-band kustom, A-B Loop, Speed Trainer, Lirik LRC, Antrean, Playlist, Wrapped Mini, & Momen Lagu -> Catatan.',
    kemampuanAi: ['musik_kontrol', 'musik_cari_putar', 'musik_atur_audio', 'musik_atur_efek', 'musik_atur_eq_band', 'musik_eq_preset', 'musik_antre', 'musik_playlist_buat', 'musik_seek_loop_momen', 'musik_status_audio', 'musik_sleep_timer', 'musik_dj_mood', 'musik_wrapped'],
  },
  kalender: {
    nama: 'Kalender, Tugas, & Deep Work',
    ringkas: 'Kalender agenda harian/mingguan/bulanan dengan pengingat, pencarian slot kosong otomatis, Auto Time-Blocking, Pomodoro Fokus, Ambience suara latar, dan sinkronisasi tugas lintas catatan.',
    kemampuanAi: ['kalender_tambah', 'kalender_lihat', 'kalender_cari_slot', 'kalender_time_block', 'kalender_ubah_agenda', 'kalender_hapus_agenda', 'tugas_tambah', 'tugas_selesai', 'fokus_mulai', 'fokus_ritual_deep_work', 'ambience_atur'],
  },
  studio: {
    nama: 'Studio Kreatif (Foto, Piksel, & Renamer)',
    ringkas: 'Studio Foto (Darkroom, LUT, Film Emulation, Blur, Frame, Kolase, Batch), Studio Piksel (Kanvas fleksibel, Multi-layer, Animasi & Onion Skinning, Dither, Palet Remap, Ekspor Sprite), dan Renamer Pro (Batch rename, pola EXIF/ID3, Regex, Pratinjau Diff, Undo).',
    kemampuanAi: ['foto_preset_rekomendasi', 'foto_preset_simpan', 'piksel_palet_buat', 'piksel_sprite_buat', 'piksel_proyek_lanjut', 'renamer_pola_buat', 'renamer_pratinjau', 'renamer_pipeline_pro'],
  },
  asisten: {
    nama: 'Asisten Karakter & Mesin AI Universal',
    ringkas: '3 sumber otak (Otak Instan 0 MB, Offline GGUF native llama.cpp, & API Key Cloud OpenAI-compatible dengan Profil Tersimpan + Multimodal Cloud Vision), akses real-time Asisten Cepat (Bottom Sheet, Omnibar Ctrl+K, Hold-to-Talk, Kapsul Karakter) sadar konteks layar 3-lapis, Character Studio Pro, Lorebook, Memori 3-Lapis, Ruang Multi-Karakter, Voice Companion, OCR Offline, AI Routines, Media Guard, & Batch Undo 1-Ketuk.',
    kemampuanAi: ['memori_ingat_otomatis', 'hara_bantuan_fitur', 'rutinitas_kelola', 'web_search', 'baca_halaman'],
  },
  dompet: {
    nama: 'Dompet Pribadi & Pelacak Langganan',
    ringkas: 'Pencatat keuangan pribadi 100% lokal (Multi-Kantong, transfer bebas double-count, siklus gajian kustom, safe-to-spend harian, kategori kustom & tag, kalender No-Spend, tren 6–12 bulan, langganan & trial H-1, target tabungan, cicilan/utang/piutang, OCR struk terenkripsi AES-GCM, multi-mata uang, wizard impor CSV, & enkripsi vault AES-GCM 256-bit).',
    kemampuanAi: ['dompet_ringkas', 'dompet_catat'],
  },
  ritme: {
    nama: 'Ritme Harian (Kebiasaan & Jurnal Mood)',
    ringkas: 'Pelacak kebiasaan manusiawi (rutinitas pagi/siang/malam, tipe cek/ukur/hindari, hari istirahat tanpa putus streak, jadwal hari spesifik, multi check-in mood & energi 1–5, jurnal syukur 3 baris, panduan napas Box/4-7-8, kurva ganda, Year in Pixels, heatmap 26/52 minggu, korelasi lintas modul, & brankas AES-GCM 256-bit).',
    kemampuanAi: ['ritme_ringkas', 'ritme_catat'],
  },
  zine: {
    nama: 'Studio Zine & Komik',
    ringkas: 'Editor zine/komik multi-halaman offline dengan 9 tata letak (termasuk 4-Koma, Splash, Diagonal), sampul & nomor halaman otomatis, filter tinta/halftone/CMYK/duotone/posterize, risograph & grain, speedline, stiker vektor, sketsa bebas, tarik ekor balon berotasi, imposition Mini-Zine 8-hal A4, storyboard otomatis dari Catatan/Ritme, serta ekspor PNG/Webtoon/PDF-1.4/CBZ/JSON.',
    kemampuanAi: ['zine_ringkas', 'zine_buat_skrip'],
  },
  rekaman: {
    nama: 'Voice Recorder & Audio Editor',
    ringkas: 'Perekam suara offline dengan pause/resume, timer akurat, waveform live, pustaka folder, bookmark timestamp, catatan tertaut ke Catatan, metadata, trim non-destruktif, reduksi bising sederhana, ekspor WAV/JSON, serta Audio Editor pendamping (gain, fade, normalisasi, reduksi bising) untuk hasil olahan tanpa menimpa audio asli.',
    kemampuanAi: ['rekaman_ringkas'],
  },
  papanKlip: {
    nama: 'Papan Klip & Templat Teks',
    ringkas: 'Clipboard + snippet manager lokal: ambil clipboard eksplisit, riwayat, pin, koleksi, pencarian fuzzy/kemiripan offline, deteksi tipe (URL/email/telepon/JSON/kode/Markdown/warna/tanggal), aksi teks & rantai dengan pratinjau, templat variabel, gabung multi-item, antrean tempel, versi, retensi, deteksi sensitif, koleksi PIN/biometrik, enkripsi lokal, serta cadangan terenkripsi.',
    kemampuanAi: [],
  },
  privasi: {
    nama: 'Privasi & Keamanan Local-First',
    ringkas: 'Seluruh data tersimpan lokal di perangkat. Catatan terkunci & Sampah tidak pernah dibaca AI/RAG/Graf Pengetahuan. Mode pencarian web offline secara default, Media Guard melindungi blok gambar/audio/tabel saat edit catatan, dan aksi destruktif wajib konfirmasi 1-ketuk.',
    kemampuanAi: ['sistem_kesehatan_penyimpanan', 'sistem_bersihkan_cache', 'sistem_vault_buka'],
  },
});

export function cariPetaFiturHara(topik = '') {
  const k = String(topik || '').toLowerCase().trim();
  if (!k || k === 'semua' || k === 'all') {
    return Object.entries(PETA_FITUR_HARA).map(([id, v]) => `• **${v.nama}** (${id}): ${v.ringkas}`).join('\n');
  }
  const cocok = [];
  for (const [id, v] of Object.entries(PETA_FITUR_HARA)) {
    const gab = `${id} ${v.nama} ${v.ringkas} ${v.kemampuanAi.join(' ')}`.toLowerCase();
    const kata = k.split(/\s+/).filter(Boolean);
    if (kata.some(w => gab.includes(w))) {
      cocok.push(`• **${v.nama}** (${id}): ${v.ringkas}\n  Tools: ${v.kemampuanAi.join(', ')}`);
    }
  }
  if (!cocok.length) {
    return Object.entries(PETA_FITUR_HARA).map(([id, v]) => `• **${v.nama}** (${id}): ${v.ringkas}`).join('\n');
  }
  return cocok.join('\n\n');
}
