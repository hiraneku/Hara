# Roadmap — QR & Barcode Toolkit (Hara)

Satu tempat lokal & offline-first di Hara untuk **membaca, membuat, menyimpan, mengamankan, dan mengelola QR code maupun barcode**.

---

## Ringkasan Kebutuhan Inti Pengguna

- [x] **QR Scanner** — membaca QR dari kamera langsung (*live camera*).
- [x] **Image Scanner** — membaca QR & barcode dari gambar di galeri/berkas lokal.
- [x] **QR Generator** — membuat QR kustom dari URL, teks, Wi-Fi, kontak vCard, event kalender, email, telepon, SMS, dan lokasi (`geo:`).
- [x] **Barcode Scanner** — membaca berbagai format barcode (`EAN-13`, `EAN-8`, `UPC-A`, `Code-128`, `Code-39`, `ITF`).
- [x] **Barcode Generator** — membuat barcode 1D (`EAN-13`, `EAN-8`, `UPC-A`, `Code-128`, `Code-39`, `ITF-14`, `Codabar`) dengan validasi *check digit* otomatis.
- [x] **History** — menyimpan riwayat hasil scan berkategori, pencarian, pin/favorit, dan ekspor.

### Mekanisme Type-Aware Action (Aksi Cerdas Berdasarkan Jenis Konten)

| Jenis Hasil Scan | Pengenalan Format | Tindakan di Hara |
|---|---|---|
| **URL** | `http://`, `https://` | Pratinjau keamanan domain (Anti-Quishing) → Buka / Simpan sebagai blok **`/bookmark`** di Catatan |
| **Wi-Fi** | `WIFI:T:...;S:...;P:...;;` | Tampilkan SSID/enkripsi/sandi (tersembunyi default + lihat/salin), simpan ke Catatan / Kartu Wi-Fi |
| **QRIS / EMVCo** | Payload `000201...` + validasi CRC16 | Ekstrak nama merchant, kota, mata uang, nominal → **1-tap Catat ke Dompet Hara** |
| **Event Kalender** | `BEGIN:VEVENT` | Pratinjau judul/tanggal/jam/lokasi → **1-tap Tambah ke Kalender Hara** |
| **Kontak** | `BEGIN:VCARD` / `MECARD:` | Pratinjau nama/telp/email/org → Unduh `.vcf` (Simpan ke Kontak) / Simpan ke Catatan |
| **Telepon / SMS** | `tel:`, `smsto:`, `sms:` | Panggil / kirim SMS / simpan nomor ke Catatan / salin |
| **Email** | `mailto:`, `MATMSG:` | Buat email / salin alamat / simpan ke Catatan |
| **Lokasi (Geo)** | `geo:lat,lng` | Tampilkan koordinat + salin / buka di peta |
| **Buku (ISBN)** | `EAN-13` awalan `978` / `979` | Kenali sebagai buku → Simpan ke daftar bacaan di Catatan |
| **Barcode Produk** | `EAN-13`/`EAN-8`/`UPC-A`/`Code-128`/`Code-39`/`ITF` | Tampilkan format & validitas *check digit* → Simpan kode / Batch CSV / Catatan |
| **2FA (`otpauth://`)** | `otpauth://totp|hotp/...` | Tandai sensitif, tampilkan peringatan keamanan & **default tidak disimpan ke riwayat** |
| **Teks Bebas** | Fallback | Salin / Simpan ke Catatan Hara |

### Fitur Tambahan & Nilai Unggulan ("Killer Features")

- [x] **Batch Scanning Pintar** — deduplikasi otomatis (bisa toggle hitung *qty*), jeda *cooldown*, umpan balik getar/suara lembut, ekspor **CSV (formula-safe)**, **tabel Markdown di Catatan**, atau salin massal.
- [x] **Custom QR Design** — pilihan warna solid/gradasi, bentuk modul (`kotak`, `bulat`, `titik`, `wajik`), gaya sudut mata (`kotak`, `bulat`, `kapsul`), logo tengah (teks/emoji/gambar lokal) dengan *auto-bump* ECC ke **Level H (30%)**, dan bingkai label bawah.
- [x] **Scanability Guard (Skor Keterbacaan Real-Time)** — menghitung rasio kontras WCAG depan vs latar, status *quiet zone*, cakupan logo, dan level ECC agar QR kustom tetap terjamin mudah dipindai kamera lain.
- [x] **Export QR & Barcode** — unduh sebagai **SVG vektor bersih** maupun **PNG HD** (opsi latar transparan), plus **lembar label cetak barcode batch** (SVG/cetak).
- [x] **Kartu QR Cepat (*Pinned Share Cards*)** — simpan QR pribadi (Wi-Fi rumah, vCard, tautan, catatan) dengan penampil **layar penuh latar putih terang** agar mudah discan saat offline.
- [x] **Anti-Quishing & Keamanan** — blokir skema berbahaya (`javascript:`, `data:`, `intent:`, `vbscript:`), peringatan URL *shortener*, IP literal, `http://` tidak terenkripsi, serta *punycode* (`xn--`).
- [x] **Privasi Riwayat (AES-GCM 256-bit)** — kategori, pencarian, penyamaran sandi Wi-Fi, opsi lewati riwayat untuk data sensitif (`otpauth://`), dan opsi kunci brankas PBKDF2 + AES-GCM (pola konsisten dengan Dompet & Ritme).
- [x] **Integrasi Ekosistem Hara:**
  - Upgrade mesin QR bersama di `docs/foto/desain-pro.js` (memakai `docs/qr/qr-gen.js`: v1–40, UTF-8 penuh, ECC L/M/Q/H).
  - Konteks layar `docs/core/konteks-layar.js` (`qr`) yang menghormati kunci AES-GCM.
  - Perintah & tool lokal **Asisten Maou** (`qr_buat`, `qr_riwayat_cari`, buka toolkit).
  - Android native: izin `android.permission.CAMERA` (`uses-feature required="false"`), **Quick Settings Tile *"Scan QR"*** (`QrScanTileService`), dan **App Shortcut *"Scan QR"***.
  - Paritas penuh i18n **ID / EN / JA** dan tema terang/gelap.

---

## Arsitektur Berkas

```
docs/vendor/qrcode/qrcode_UTF8.mjs (+ LICENSE)   — qrcode-generator@2.0.4 (MIT, v1–40, ECC L/M/Q/H)
docs/vendor/jsqr/jsQR.js (+ LICENSE)              — jsqr@1.4.0 (Apache-2.0, decoder QR offline)
docs/qr/ROADMAP-QR-TOOLKIT.md                     — Dokumen roadmap ini
docs/qr/index.js                                  — Registrasi modul, router & konteks layar
docs/qr/parser.js                                 — Parser type-aware, QRIS EMVCo TLV+CRC16, Anti-Quishing
docs/qr/qr-gen.js                                 — Generator QR kustom, Scanability Guard, SVG/PNG
docs/qr/barcode-gen.js                            — Generator barcode 1D + check digit + lembar label
docs/qr/barcode-scan.js                           — Decoder barcode 1D pure-JS offline (ImageData)
docs/qr/scanner.js                                — Engine kamera/galeri (BarcodeDetector + jsQR + 1D JS) + batch
docs/qr/simpan.js                                 — Riwayat, kategori, Kartu Cepat, ekspor CSV/MD, AES-GCM
docs/qr/layar.js                                  — Antarmuka 4 tab (Scan, Buat, Riwayat, Kartu) & jembatan modul
docs/styles/qr.css                                — Gaya konsisten tokens.css (terang/gelap & reduced-motion)
tools/uji/qr.mjs                                  — Suite uji otomatis lengkap (round-trip encode→decode!)
```

## Tahapan Eksekusi

1. **Fase 0 — Roadmap & Vendor Offline** (`ROADMAP-QR-TOOLKIT.md`, `docs/vendor/qrcode`, `docs/vendor/jsqr`).
2. **Fase 1 — Mesin Inti, Parser, Generator, Decoder & Penyimpanan** (`parser.js`, `qr-gen.js`, `barcode-gen.js`, `barcode-scan.js`, `simpan.js`).
3. **Fase 2 — Scanner Terpadu & UI Toolkit Lengkap** (`scanner.js`, `layar.js`, `index.js`, `docs/styles/qr.css`).
4. **Fase 3 — Integrasi Ekosistem, Android Native, i18n & Verifikasi Penuh** (`app.js`, `index.html`, `foto/desain-pro.js`, `asisten/*`, `bahasa-en.js`, `bahasa-ja.js`, `AndroidManifest.xml`, `QrScanTileService.java`, `shortcuts.xml`, `tools/uji/qr.mjs`, build APK CI).

## Catatan Keterbatasan Jujur (Transparan)

- Di sandbox tanpa kamera fisik & tanpa Chromium, pemindaian live kamera (fokus otomatis, *torch*, perpindahan lensa) diuji lewat logika unit + round-trip `ImageData`, sedangkan uji akhir kamera fisik dilakukan langsung di perangkat Android pada APK hasil build.
- Format 2D selain QR (DataMatrix, PDF417, Aztec) didukung otomatis bila perangkat memiliki `BarcodeDetector` native; jalur fallback 100% offline pure-JS saat ini berfokus pada **QR Code** + **Barcode 1D utama** (`EAN-13`, `EAN-8`, `UPC-A`, `Code-128`, `Code-39`, `ITF`).
