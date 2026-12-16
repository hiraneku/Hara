# Roadmap: Calculator Suite (Aplikasi Android Hara)

> **Fokus branch `arena/7430b9fe-hara`:** **Aplikasi Android (`id.hara.app` / APK & WebView)** — offline 100%, responsif sentuh (tombol ≥48 dp, `touch-action: manipulation`, haptics opsional), 0 dependensi eksternal.
> **Modul:** `docs/kalkulator/` · **Gaya:** `docs/styles/kalkulator.css` · **Uji:** `tools/uji/kalkulator.mjs`

## 1. Tujuan & Cakupan Utama

Menghadirkan kumpulan kalkulator serba guna dalam satu modul rapi & cepat di APK Android Hara:

### A. Basic Calculator
- Penjumlahan, pengurangan, perkalian, pembagian (bebas bug floating-point `0.1 + 0.2 = 0.3`).
- Persentase pintar (`100 + 10% = 110`, `50% = 0.5`).
- Fungsi memori lengkap (`MC`, `MR`, `M+`, `M-`, `MS`) + indikator nilai tersimpan & `Ans`.
- Riwayat kertas hitung (*calculation history tape*) dengan label opsional, ketuk untuk ulang pakai, hapus, dan kirim ke Notes.

### B. Scientific Calculator
- Trigonometri (`sin`, `cos`, `tan` + invers `asin`, `acos`, `atan` via toggle `2nd`) & hiperbolik (`sinh`, `cosh`, `tanh`).
- Logaritma (`log` basis 10, `ln`, `10^x`, `e^x`).
- Eksponen (`x²`, `x³`, `x^y`), akar (`√`, `³√`), faktorial (`n!`), tanda kurung `()`, perkalian implisit (`2(3+4)`, `3π`), konstanta `π` & `e`.
- Toggle **`DEG` / `RAD`**, mode notasi **`SCI`**, dan pesan error manusiawi (tanpa `NaN`/`Infinity`).

### C. Specialized Calculators
- **Percentage Calculator** (`X% dari Y`, `X berapa % dari Y`, kenaikan/penurunan %).
- **Discount Calculator** (diskon tunggal & **bertingkat**, mis. `50% + 20%`, + opsi **PPN 11%/12%**).
- **Tip Calculator** (tagihan, tip %, pajak %, bagi N orang).
- **Split Bill Pro** (bagi rata atau nominal custom per orang, service charge, pajak, tip, **pembulatan Rp500 / Rp1.000**, **ringkasan siap kirim WhatsApp**, & **kirim porsiku ke Dompet**).
- **Date Calculator** (selisih hari, **hari kerja Senin–Jumat**, tambah/kurang hari/minggu/bulan).
- **Age Calculator** (usia tepat tahun/bulan/hari, total hari/minggu hidup, **hitung mundur ulang tahun berikutnya**).
- **Loan / Cicilan Calculator** (mode **Anuitas** & **Flat**, bar visual pokok vs bunga, **jadwal amortisasi bulan ke bulan**, & **simpan snapshot untuk dibanding**).
- **Simple & Compound Interest** (memakai ulang `hitungBungaMajemuk`, plus simulasi setoran rutin bulanan).
- **Bonus Harian:** **BBM / Perjalanan**, **BMI**, **IPK / GPA**, dan **Rasio / Skala**.

### D. Live Two-Way Unit Converter
- Semua kolom satuan di kategori aktif **langsung bisa diketik dua arah tanpa tombol konversi**.
- 8 kategori wajib: **Length**, **Weight**, **Temperature**, **Area**, **Volume**, **Speed**, **Data** (toggle **SI 1000** vs **IEC 1024**), **Time**.
- Tambahan: **Pressure**, **Energy**, **Angle**, **Currency Offline** (kurs manual berbasis `MATA_UANG_LIST` Dompet).
- Pencarian satuan instan & daftar favorit.

## 2. Aset Hara yang Dipakai Ulang
- `docs/asisten/kalkulator-lokal.js` (`hitungBungaMajemuk`).
- `docs/dompet/logika.js` (`MATA_UANG_LIST`) & `docs/dompet/simpan.js` (`apakahDompetTerkunci`, `tambahTransaksi`).
- `docs/notes/note-model.js` & `docs/core/store.js` (simpan riwayat/amortisasi ke Notes).
- `docs/core/konteks-layar.js` & `docs/asisten/{tools,otak-instan,markdown}.js`.
- **Android Native:** slot *static shortcut* sudah penuh 5/5 di `shortcuts.xml` → tambahkan **`KalkulatorTileService.java`** (Quick Settings Tile tanpa batas 5 item!).

## 3. Rencana Bertahap
- [x] **Fase 0:** Dokumentasi roadmap di `docs/kalkulator/ROADMAP-KALKULATOR.md`.
- [x] **Fase 1 (Mesin Pure-JS & Penyimpanan):** `mesin.js`, `khusus.js`, `konverter.js`, `simpan.js`.
- [x] **Fase 2 (UI 4-Tab Ramah Sentuh Android):** `docs/styles/kalkulator.css`, `docs/kalkulator/layar.js` (kontrak `renderKalkulator()` string HTML), `docs/kalkulator/index.js`.
- [x] **Fase 3 (Integrasi Aplikasi, Tile Android, i18n, Uji & APK):** `app.js`, `index.html`, `router.js`, `asisten/*`, `KalkulatorTileService.java` + `ic_tile_kalkulator.xml` + `AndroidManifest.xml`, `bahasa-en.js`/`bahasa-ja.js`, `tools/uji/kalkulator.mjs`, rilis **`Hara.apk` murni** ke `apk-arena-7430b9fe`.

## 4. Catatan Jujur & Batasan Sandbox
- Umpan balik getar (`navigator.vibrate`), kenyamanan jempol & keyboard angka Android, serta Quick Settings Tile `KalkulatorTileService` perlu dicoba langsung di perangkat Android fisik setelah memasang APK.
- Konverter mata uang bersifat **100% offline** dengan kurs manual yang dapat diubah pengguna (bukan live FX API).
