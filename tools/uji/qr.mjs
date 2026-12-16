/* Suite Uji Otomatis — QR & Barcode Toolkit Hara (Lengkap: Round-Trip Encode→Decode, QRIS, Anti-Quishing, AES-GCM, UI & Integrasi) */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { JSDOM } from 'jsdom';

const sandbox = {};
vm.runInNewContext(fs.readFileSync('docs/vendor/jsqr/jsQR.js', 'utf8'), sandbox);
const jsQR = sandbox.jsQR;

const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', { url: 'http://localhost/' });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.localStorage = dom.window.localStorage;
globalThis.jsQR = jsQR;
Object.defineProperty(globalThis, 'navigator', { value: dom.window.navigator, configurable: true });
if (!globalThis.crypto?.subtle) {
  const { webcrypto } = await import('node:crypto');
  Object.defineProperty(globalThis, 'crypto', { value: webcrypto, configurable: true });
}

const verTag = (fs.readFileSync('docs/qr/layar.js', 'utf8').match(/\?v=\d+/) || [''])[0];
const {
  hitungCrc16Ccitt, hitungCekDigitGs1, cekDigitGs1Valid,
  uraiQris, uraiWifi, uraiVcard, uraiEvent, auditKeamananUrl, analisisHasilScan,
  bangunPayloadWifi, bangunPayloadVcard, bangunPayloadEvent, bangunPayloadEmail, bangunPayloadSms, bangunPayloadGeo,
} = await import(`../../docs/qr/parser.js${verTag}`);
const { buatMatriksQr, buatQrKustom, hitungRasioKontras } = await import(`../../docs/qr/qr-gen.js${verTag}`);
const { encodeBarcode1D, buatBarcodeSvg, buatLembarLabelBarcode } = await import(`../../docs/qr/barcode-gen.js${verTag}`);
const { decodeBarcode1DDariImageData } = await import(`../../docs/qr/barcode-scan.js${verTag}`);
const { decodeDariImageData } = await import(`../../docs/qr/scanner.js${verTag}`);
const {
  muatStateQr, resetCacheQrUntukUji, ubahPrefQr,
  catatRiwayatQr, daftarRiwayatQr, togglePinRiwayatQr, hapusRiwayatQr,
  simpanKartuQr, daftarKartuQr, hapusKartuQr,
  kunciBrankasQr, bukaBrankasQr, kunciLagiBrankasQr, hapusKunciBrankasQr, qrTerkunci,
  eksporRiwayatCsv, eksporRiwayatMarkdown, eksporJsonQr, imporJsonQr,
} = await import(`../../docs/qr/simpan.js${verTag}`);
const { renderQr, pasangEventQr, ambilKonteksQr } = await import(`../../docs/qr/layar.js${verTag}`);
const { buatDataUrlQrCode } = await import(`../../docs/foto/desain-pro.js${verTag}`);
const { jalankanTool, daftarToolsOpenAi } = await import(`../../docs/asisten/tools.js${verTag}`);
const { analisisIntent } = await import(`../../docs/asisten/otak-instan.js${verTag}`);

const daftarUji = [];
const tes = (nama, fn) => daftarUji.push({ nama, fn });

/* Helper rasterisasi matriks boolean QR ke ImageData RGBA untuk uji round-trip jsQR */
function matriksKeImageData(mat, skala = 4, margin = 4) {
  const N = mat.length;
  const W = (N + margin * 2) * skala;
  const data = new Uint8ClampedArray(W * W * 4);
  data.fill(255);
  for (let r = 0; r < N; r++) {
    for (let c = 0; c < N; c++) {
      if (!mat[r][c]) continue;
      for (let dy = 0; dy < skala; dy++) {
        for (let dx = 0; dx < skala; dx++) {
          const idx = (((r + margin) * skala + dy) * W + ((c + margin) * skala + dx)) * 4;
          data[idx] = 17; data[idx + 1] = 24; data[idx + 2] = 39; data[idx + 3] = 255;
        }
      }
    }
  }
  return { data, width: W, height: W };
}

/* Helper rasterisasi bitstring 1D ke ImageData RGBA untuk uji round-trip barcode-scan.js */
function bitsKeImageData(bitString, modW = 3, tinggi = 40, quiet = 24) {
  const width = bitString.length * modW + quiet * 2;
  const data = new Uint8ClampedArray(width * tinggi * 4);
  data.fill(255);
  for (let y = 6; y < tinggi - 6; y++) {
    for (let i = 0; i < bitString.length; i++) {
      if (bitString[i] !== '1') continue;
      for (let dx = 0; dx < modW; dx++) {
        const idx = (y * width + quiet + i * modW + dx) * 4;
        data[idx] = 15; data[idx + 1] = 15; data[idx + 2] = 15; data[idx + 3] = 255;
      }
    }
  }
  return { data, width, height: tinggi };
}

/* Helper membuat payload QRIS EMVCo valid dengan CRC16 asli */
function buatQrisUji(merchant = 'KOPI HARA', kota = 'BALIKPAPAN', nominal = '25000') {
  const tlv = (t, v) => `${t}${String(v.length).padStart(2, '0')}${v}`;
  const sub26 = tlv('00', 'ID.CO.QRIS.WWW') + tlv('02', 'ID1020030040050');
  const body = tlv('00', '01') + tlv('01', nominal ? '12' : '11') + tlv('26', sub26)
    + tlv('52', '5812') + tlv('53', '360') + (nominal ? tlv('54', nominal) : '')
    + tlv('58', 'ID') + tlv('59', merchant) + tlv('60', kota) + '6304';
  return body + hitungCrc16Ccitt(body);
}

console.log('=== Uji QR & Barcode Toolkit Hara ===');

tes('1. Parser type-aware (URL, Wi-Fi, vCard, Event, Tel, SMS, Email, Geo, ISBN, otpauth, Teks)', () => {
  const wifiStr = bangunPayloadWifi({ ssid: 'Hara;Net', sandi: 'rahasia:123', enkripsi: 'WPA', tersembunyi: true });
  const w = uraiWifi(wifiStr);
  assert.equal(w.ssid, 'Hara;Net');
  assert.equal(w.sandi, 'rahasia:123');
  assert.equal(w.tersembunyi, true);
  assert.equal(analisisHasilScan(wifiStr).jenis, 'wifi');

  const vcStr = bangunPayloadVcard({ nama: 'Maou Sylvaine', org: 'Hara', telp: '+62812345678', email: 'maou@hara.app' });
  const vc = uraiVcard(vcStr);
  assert.equal(vc.nama, 'Maou Sylvaine');
  assert.equal(vc.telp[0], '+62812345678');
  assert.equal(analisisHasilScan(vcStr).jenis, 'vcard');

  const evStr = bangunPayloadEvent({ judul: 'Rapat Produk', tanggalMulai: '2026-12-20', jamMulai: '09:30', jamSelesai: '10:30', lokasi: 'Studio' });
  const ev = uraiEvent(evStr);
  assert.equal(ev.judul, 'Rapat Produk');
  assert.equal(ev.tanggalMulai, '2026-12-20');
  assert.equal(ev.jamMulai, '09:30');
  assert.equal(analisisHasilScan(evStr).jenis, 'event');

  assert.equal(analisisHasilScan('tel:+628123456').jenis, 'tel');
  assert.equal(analisisHasilScan(bangunPayloadSms({ nomor: '0812', pesan: 'Halo' })).jenis, 'sms');
  assert.equal(analisisHasilScan(bangunPayloadEmail({ alamat: 'a@b.com', subjek: 'Hi' })).jenis, 'email');
  assert.equal(analisisHasilScan(bangunPayloadGeo({ lat: -1.2654, lng: 116.8312, label: 'Balikpapan' })).jenis, 'geo');
  assert.equal(analisisHasilScan('9780306406157', { format: 'EAN_13' }).jenis, 'isbn');
  assert.equal(analisisHasilScan('Halo dunia').jenis, 'teks');

  const otp = analisisHasilScan('otpauth://totp/Hara:user@hara.app?secret=JBSWY3DPEHPK3PXP&issuer=Hara');
  assert.equal(otp.jenis, 'otpauth');
  assert.equal(otp.sensitif, true);
  assert.equal(otp.lewatiRiwayatDefault, true);
});

tes('2. QRIS EMVCo TLV parser + validasi CRC16-CCITT (valid & rusak)', () => {
  const valid = buatQrisUji('WARUNG NUSANTARA', 'BALIKPAPAN', '42500');
  const p = uraiQris(valid);
  assert.ok(p);
  assert.equal(p.crcValid, true);
  assert.equal(p.merchant, 'WARUNG NUSANTARA');
  assert.equal(p.kota, 'BALIKPAPAN');
  assert.equal(p.mataUang, 'IDR');
  assert.equal(p.nominal, 42500);
  assert.equal(p.nmid, 'ID1020030040050');
  assert.equal(analisisHasilScan(valid).aksiUtama, 'dompet');

  const rusak = valid.slice(0, -1) + (valid.endsWith('0') ? '1' : '0');
  const pr = analisisHasilScan(rusak);
  assert.equal(pr.jenis, 'qris');
  assert.equal(pr.data.crcValid, false);
  assert.ok(pr.peringatan.length > 0);
});

tes('3. Anti-Quishing memblokir skema berbahaya & menandai URL mencurigakan', () => {
  for (const bad of ['javascript:alert(1)', 'data:text/html,<script>', 'intent://evil', 'vbscript:msgbox(1)']) {
    assert.equal(analisisHasilScan(bad).jenis, 'berbahaya');
    assert.equal(auditKeamananUrl(bad).diblokir, true);
  }
  assert.equal(auditKeamananUrl('https://bit.ly/3xyz').tingkat, 'waspada');
  assert.equal(auditKeamananUrl('http://contoh.id').tingkat, 'waspada');
  assert.equal(auditKeamananUrl('https://192.168.1.5/login').tingkat, 'tinggi');
  assert.equal(auditKeamananUrl('https://xn--pple-43d.com').tingkat, 'tinggi');
  assert.equal(auditKeamananUrl('https://user:pass@bank.id').tingkat, 'tinggi');
  assert.equal(auditKeamananUrl('https://hara.app/docs').aman, true);
});

tes('4. Round-trip QR v1–40 (UTF-8 panjang, vCard, Wi-Fi) + ECC auto-bump H + Scanability Guard', () => {
  const vcardPanjang = bangunPayloadVcard({
    nama: 'Maou Sylvaine · クラン',
    org: 'Perpustakaan Hara',
    jabatan: 'Penjaga Arsip & Surat',
    telp: '+6281234567890',
    email: 'maou@hara.example',
    url: 'https://hara.app/maou',
    alamat: 'Jalan Bulan Tenang No. 12, Balikpapan',
    catatan: 'Halo! 日本語 dan karakter UTF-8 aman.',
  });
  assert.ok(vcardPanjang.length > 160, 'Payload harus > 100 char (melampaui batas QR lama!)');
  const mat = buatMatriksQr(vcardPanjang, { ecc: 'M' });
  const dec = decodeDariImageData(matriksKeImageData(mat, 3, 4), { jsQrFn: jsQR });
  assert.ok(dec, 'jsQR wajib berhasil membaca QR vCard UTF-8 panjang!');
  assert.equal(dec.teks, vcardPanjang);

  /* Custom QR dengan logo otomatis naik ke ECC Level H */
  const kustom = buatQrKustom('https://hara.app', {
    ecc: 'L', logoTeks: 'H', warnaDepan: '#1C1B18', warnaLatar: '#FFFFFF',
    gaya: 'bulat', gayaMata: 'kapsul', labelBawah: 'Scan Hara',
  });
  assert.equal(kustom.ecc, 'H', 'ECC wajib otomatis naik ke H saat memakai logo');
  assert.ok(kustom.svg.includes('Scan Hara'));
  assert.ok(kustom.scanability.skor >= 80);

  /* Kontras buruk harus diturunkan skornya oleh Scanability Guard */
  const buruk = buatQrKustom('https://hara.app', { warnaDepan: '#e5e7eb', warnaLatar: '#ffffff', margin: 1 });
  assert.ok(buruk.scanability.skor < 50);
  assert.ok(hitungRasioKontras('#000000', '#ffffff') === 21);

  /* Anti-XSS pada label bawah */
  const xss = buatQrKustom('https://hara.app', { labelBawah: '<script>alert(1)</script>' });
  assert.ok(!xss.svg.includes('<script>'));
});

tes('5. Round-trip 1D Barcode (EAN-13, EAN-8, UPC-A, Code-128, Code-39, ITF-14) & lembar label', () => {
  assert.equal(hitungCekDigitGs1('899276113601'), '7');
  assert.equal(cekDigitGs1Valid('8992761136017'), true);

  const uji = [
    ['EAN_13', '8992761136017', 'EAN_13', '8992761136017'],
    ['EAN_8', '96385074', 'EAN_8', '96385074'],
    ['UPC_A', '036000291452', 'UPC_A', '036000291452'],
    ['CODE_128', 'HARA-2026', 'CODE_128', 'HARA-2026'],
    ['CODE_128', '1234567890', 'CODE_128', '1234567890'],
    ['CODE_39', 'ASSET-42', 'CODE_39', 'ASSET-42'],
    ['ITF_14', '10012345678902', 'ITF_14', '10012345678902'],
  ];
  for (const [fmt, val, expFmt, expVal] of uji) {
    const enc = encodeBarcode1D(val, fmt);
    const svg = buatBarcodeSvg(val, { format: fmt, labelAtas: 'Tes' });
    assert.ok(svg.svg.startsWith('<svg') && svg.dataUrl.startsWith('data:image/svg+xml'));
    const dec = decodeBarcode1DDariImageData(bitsKeImageData(enc.bitString, 3, 36, 24));
    assert.ok(dec, `Decoder 1D gagal membaca ${fmt} (${val})`);
    assert.equal(dec.format, expFmt, `Format mismatch pada ${fmt}`);
    assert.equal(dec.teks, expVal, `Nilai mismatch pada ${fmt}`);
  }
  const lembar = buatLembarLabelBarcode([
    { format: 'EAN_13', kode: '8992761136017', label: 'Kopi' },
    { format: 'CODE_128', kode: 'HARA-01', label: 'Rak A' },
  ]);
  assert.ok(lembar.includes('Kopi') && lembar.includes('Rak A'));
});

tes('6. Riwayat, kategori, skip 2FA sensitif, Batch qty, CSV formula-safe & Kartu Cepat', () => {
  localStorage.clear();
  resetCacheQrUntukUji();

  /* otpauth default dilewati */
  const rOtp = catatRiwayatQr('otpauth://totp/Hara:a@b?secret=ABCDEF');
  assert.equal(rOtp.disimpan, false);
  assert.equal(rOtp.alasan, 'sensitif');

  /* Batch dedupe & qty */
  const b1 = catatRiwayatQr('8992761136017', { format: 'EAN_13', batch: true });
  const b2 = catatRiwayatQr('8992761136017', { format: 'EAN_13', batch: true });
  assert.equal(b1.disimpan, true);
  assert.equal(b2.duplikat, true);
  assert.equal(b2.item.qty, 2);

  /* Pin & filter & kategori */
  const u1 = catatRiwayatQr('https://hara.app');
  togglePinRiwayatQr(u1.item.id);
  assert.equal(daftarRiwayatQr({ hanyaPin: true }).length, 1);
  assert.equal(daftarRiwayatQr({ kategori: 'url' }).length, 1);
  assert.equal(daftarRiwayatQr({ kueri: '899276' }).length, 1);

  /* CSV formula-safe */
  catatRiwayatQr('=HYPERLINK("https://evil.com","klik")');
  const csv = eksporRiwayatCsv();
  assert.ok(csv.includes("'=HYPERLINK"), 'CSV wajib menetralkan awalan formula Excel!');
  const md = eksporRiwayatMarkdown();
  assert.ok(md.includes('| Format | Jenis | Qty | Hasil |'));

  /* Backup JSON round-trip */
  const backup = eksporJsonQr();
  hapusRiwayatQr(u1.item.id);
  const imp = imporJsonQr(backup);
  assert.equal(imp.tambahR, 1);

  /* Kartu cepat */
  const kartu = simpanKartuQr({ judul: 'Wi-Fi Rumah', raw: bangunPayloadWifi({ ssid: 'Rumah', sandi: '12345678' }), jenis: 'wifi' });
  assert.equal(daftarKartuQr().length, 1);
  assert.equal(hapusKartuQr(kartu.id), true);
  assert.equal(daftarKartuQr().length, 0);

  /* Pref batch toggle */
  ubahPrefQr({ izinkanDuplikatBatch: true });
  assert.equal(muatStateQr().pref.izinkanDuplikatBatch, true);
});

tes('7. Brankas AES-GCM 256-bit (kunci, wipe plaintext, tolak sandi salah, buka & konteks aman)', async () => {
  localStorage.clear();
  resetCacheQrUntukUji();
  catatRiwayatQr(bangunPayloadWifi({ ssid: 'Rahasia', sandi: 'SandiSuperKuat!' }));
  await kunciBrankasQr('hara-rahasia-2026');
  assert.equal(qrTerkunci(), true);
  const disk = localStorage.getItem('hara.v1.qr.v1');
  assert.ok(!disk.includes('SandiSuperKuat!'), 'Plaintext wajib hilang dari localStorage setelah dikunci!');
  assert.equal(daftarRiwayatQr().length, 0);
  assert.equal(ambilKonteksQr().terkunci, true);
  assert.equal(ambilKonteksQr().jumlahRiwayat, 0);

  await assert.rejects(() => bukaBrankasQr('salah-sandi'));
  await bukaBrankasQr('hara-rahasia-2026');
  assert.equal(qrTerkunci(), false);
  assert.equal(daftarRiwayatQr().length, 1);

  kunciLagiBrankasQr();
  assert.equal(qrTerkunci(), true);
  await hapusKunciBrankasQr('hara-rahasia-2026');
  assert.equal(qrTerkunci(), false);
});

tes('8. Integrasi Studio Foto, Asisten Maou, Render DOM anti-XSS, Android Native & CSS Hygiene', async () => {
  /* Studio Foto sekarang mewarisi QR v1–40 + UTF-8 penuh */
  const fotoQr = buatDataUrlQrCode('https://hara.app/fitur-panjang/' + 'a'.repeat(140), { bulat: true });
  assert.ok(fotoQr.dataUrl.startsWith('data:image/svg+xml') && fotoQr.ukuranModul >= 45);

  /* Asisten Maou mengenali perintah QR & mendaftarkan tool baru */
  assert.equal(analisisIntent('buka qr toolkit').tool, 'navigasi_buka');
  assert.equal(analisisIntent('buka qr toolkit').args.layar, 'qr');
  assert.equal(analisisIntent('buatin qr https://hara.app').tool, 'qr_buat');
  const tools = daftarToolsOpenAi({ pesan: 'buatin qr wifi dan cari riwayat barcode', maks: 10 });
  const ids = tools.map(t => t.function.name);
  assert.ok(ids.includes('qr_buat') && ids.includes('qr_riwayat_cari'), `Shortlist QR hilang: ${ids.join(', ')}`);
  const runBuat = await jalankanTool('qr_buat', { isi: 'https://hara.app', judul: 'Situs Hara', simpanKartu: true });
  assert.equal(runBuat.ok, true);
  const runCari = await jalankanTool('qr_riwayat_cari', { kueri: '' });
  assert.equal(runCari.ok, true);

  /* Render DOM 4 tab persis seperti kontrak router.js (wajib return string HTML, bukan fungsi!) */
  const root = document.getElementById('root');
  pasangEventQr();
  const htmlAwal = renderQr();
  assert.equal(typeof htmlAwal, 'string', 'renderQr() wajib mengembalikan string HTML untuk router.js!');
  assert.ok(!htmlAwal.includes('=>'), 'renderQr() tidak boleh menghasilkan teks arrow function!');
  root.innerHTML = htmlAwal;
  assert.ok(root.querySelector('#qr-root'), 'Elemen #qr-root wajib ter-render!');
  assert.ok(root.innerHTML.includes('QR &amp; Barcode Toolkit'));
  for (const tab of ['buat', 'riwayat', 'kartu', 'scan']) {
    root.querySelector(`[data-qr-tab="${tab}"]`).click();
    await new Promise(r => setTimeout(r, 10));
    assert.ok(root.innerHTML.length > 200);
  }
  const routerSrc = fs.readFileSync('docs/core/router.js', 'utf8');
  assert.ok(routerSrc.includes("'qr'"), "router.js wajib mencantumkan 'qr' di KREATIF_UTIL_LAYAR & LAYAR_ALAT");

  /* Android Native: CAMERA permission + uses-feature required=false + TileService + shortcut */
  const mf = fs.readFileSync('android/app/src/main/AndroidManifest.xml', 'utf8');
  assert.ok(mf.includes('android.permission.CAMERA'));
  assert.ok(mf.includes('android.hardware.camera') && mf.includes('required="false"'));
  assert.ok(mf.includes('.QrScanTileService'));
  assert.ok(fs.existsSync('android/app/src/main/java/id/hara/app/QrScanTileService.java'));
  assert.ok(fs.readFileSync('android/app/src/main/res/xml/shortcuts.xml', 'utf8').includes('qr-scan'));

  /* CSS Hygiene: token terdefinisi & kurung seimbang */
  const tokens = fs.readFileSync('docs/styles/tokens.css', 'utf8');
  const css = fs.readFileSync('docs/styles/qr.css', 'utf8');
  const def = new Set([...tokens.matchAll(/(--[a-z0-9-]+)\s*:/gi)].map(m => m[1]));
  const undef = [...new Set([...css.matchAll(/var\((--[a-z0-9-]+)/gi)].map(m => m[1]))].filter(v => !def.has(v));
  assert.deepEqual(undef, [], `Token CSS qr.css tak terdefinisi: ${undef.join(', ')}`);
  const cleanCss = css.replace(/\/\*[\s\S]*?\*\//g, '');
  let bal = 0;
  for (const ch of cleanCss) { if (ch === '{') bal++; else if (ch === '}') bal--; }
  assert.equal(bal, 0, 'Kurung CSS qr.css tidak seimbang');
});

let gagal = 0;
for (const u of daftarUji) {
  try {
    await u.fn();
    console.log(`  ✓ ${u.nama}`);
  } catch (e) {
    gagal++;
    console.error(`  ✗ ${u.nama} — ${e?.stack || e}`);
  }
}
console.log(`QR & Barcode Toolkit: ${daftarUji.length - gagal}/${daftarUji.length} lulus.`);
process.exit(gagal ? 1 : 0);
