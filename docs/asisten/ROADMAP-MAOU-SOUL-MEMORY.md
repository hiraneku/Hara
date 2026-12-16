# Roadmap Jiwa, Ekspresi, Memori "Insane" & Estetika Tipografi — Maou Sylvaine

> Acuan kualitas perilaku terbaru: [Roadmap Maou — Pendamping Adaptif 9/10](ROADMAP-MAOU-PENDAMPING-9.md).

**Tujuan:** Membuat **Maou Sylvaine** terasa benar-benar hidup, lembut, mengalir, jujur pada batasnya, memiliki ingatan jangka panjang lintas bulan/tahun yang masif namun tetap disiplin saat *Sesi Baru*, serta tampil estetik secara visual tanpa kehilangan kecerdasan & keamanan AES-GCM.

---

## 4 Poin Utama (M1–M4)
- [x] **M1. Ekspresi Atas Jawaban yang Mengalir & Hidup (Sesuai Konteks)** — `maou-jiwa.js` + `karakter.js` + `persona-runtime.js`: gestur mikro kontekstual (`santai`, `ragu`, `berpikir`, `batas`, `nyaman`, `antusias`) + kontinuitas adegan antar balasan (reset bersih di Sesi Baru), dibersihkan otomatis di mode Voice/TTS.
- [x] **M2. Gaya Bicara Alami, Lembut, Berjeda & Berkarakter** — `karakter.js` + `maou-kanon.js` + `suara.js`: ritme `ahmm..`, `uhm...`, `....`, `ahh..`, penolakan batas lembut-tegas, serta `^~^` secukupnya di momen hangat; adaptif agar kode/langkah/angka tetap jernih; pembersih TTS aman.
- [x] **M3. Memori / Ingatan "Insane" (IndexedDB 4-Lapis + Precision Retrieval)** — `memori-idb.js`: migrasi penyimpanan berkapasitas besar (`hara-maou-memori`) 4 lapis (**Core Identity Vault** dengan riwayat perubahan, **Entity & Topic Graph**, **Deep Episodic Timeline**, **Buku Catatan Maou / Diary**), isolasi 2-kompartemen (`ordinary`/`owner`), anti-rahasia, dan fallback aman in-memory.
- [x] **M4. Bold & Aksen Warna Estetik pada Kata/Kalimat Krusial** — `markdown.js` + `styles/asisten.css` + `suara.js`: `**...**` → `.as-key-bold` (aksen Mint Sylvaine adaptif light/dark), `==...==` → `.as-key-mark` (sorotan lembut transparan), XSS-safe, dan bersih di TTS.

## 12 Ide Pendukung Sepemikiran (S1–S12)
- [x] **S1. Pacing & Jeda Napas Saat Streaming (`hitungJedaStreaming`)** — ritme jeda halus pada `....`, `...`, `..`, `ahmm..`, `uhm...`; otomatis `0` di Mode Ringan / *Reduced Motion* & blok kode.
- [x] **S2. Emotional Inertia / Sisa Emosi (*Afterglow*)** — transisi suasana hati lembut 1–2 giliran **hanya di dalam sesi aktif**, reset bersih saat *Sesi Baru*.
- [x] **S3. Ekspresi Mikro & Gestur Berkelanjutan Antar Balasan** — kontinuitas adegan kecil (`adeganTerakhir`) agar balasan terasa berada di ruang yang sama; reset bersih di *Sesi Baru*.
- [x] **S4. Subtle Dynamic Mood Tint & Aura Gelembung Chat** — `tentukanAuraMood()` → `data-maou-aura="mint|blush|slate|moon"` dengan saturasi rendah yang kalem.
- [x] **S5. Living Recall Organik ("Dulu Kamu Pernah Cerita…")** — `formatRecallOrganik()` + penanda jejak ingatan transparan.
- [x] **S6. Relationship Arc & Memory Milestones** — pencatatan kebiasaan/momen percakapan halus tanpa melanggar batas platonis & status *belum berpacaran*.
- [x] **S7. Mode "Hanya Ditemani" / Quiet Presence** — deteksi permintaan ditemani diam → balasan sangat pendek, hangat, tanpa bullet/nasihat.
- [x] **S8. Kejujuran Ketidakpastian yang Berjiwa** — bank ungkapan manusiawi saat belum tahu, lupa detail, atau prediksi tak pasti.
- [x] **S9. Typography Hierarchy "Soft Editorial"** — serif miring halus di `.as-expr-line`, aksen Mint di `.as-key-bold`/`.as-key-mark`, kutipan bergaris samping mint 2px, jarak baris lega.
- [x] **S10. Ambient Time & World Sense** — sentuhan suasana waktu nyata (pagi, sore, hujan, malam, larut) secara sangat halus di baris ekspresi.
- [x] **S11. Buku Catatan Maou (*Memory Dreaming* Harian)** — store `diary` lokal opsional di `memori-idb.js` (terisolasi `ordinary`/`owner`, dapat dilihat/disunting/dihapus).
- [x] **S12. Protokol Batas Bernuansa (*Graceful Firmness*)** — eskalasi penolakan lembut namun tak tergoyahkan saat batas dilanggar berulang dalam satu sesi, selalu membuka kembali ruang ngobrol aman dengan `^~^`.

---

## Status Pelaksanaan
- **M1–M4 + S1–S12 (core engine, persistensi, keamanan, & styling):** diimplementasikan, diperbaiki secara mendalam (audit bug/konsistensi lintas modul), dan diverifikasi lintas 10 suite uji otomatis + CI APK.
- **Opsional UI lanjutan (belum dipasang di layar chat):** panel visual *Buku Catatan Maou* (S11 — store CRUD IndexedDB sudah siap & teruji), chip jejak recall S5 di bawah bubble, dan kartu milestone hubungan S6.
