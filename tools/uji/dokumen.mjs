/* Suite uji otomatis Document Scanner Hara (pure-JS + fake-indexeddb + jsdom). */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { JSDOM } from 'jsdom';
import 'fake-indexeddb/auto';

const dom = new JSDOM('<!doctype html><html><head></head><body><div id="root"></div></body></html>', {
  url: 'https://hiraneku.github.io/Hara/',
  pretendToBeVisual: true,
});
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.localStorage = dom.window.localStorage;
globalThis.CustomEvent = dom.window.CustomEvent;
Object.defineProperty(globalThis, 'navigator', { value: dom.window.navigator, configurable: true });
if (!globalThis.crypto?.subtle) {
  const { webcrypto } = await import('node:crypto');
  Object.defineProperty(globalThis, 'crypto', { value: webcrypto, configurable: true });
}

const layarSrc = fs.readFileSync('docs/dokumen/layar.js', 'utf8');
const verTag = (layarSrc.match(/\?v=(\d+)/) || [])[1] || '';
const qv = verTag ? `?v=${verTag}` : '';

const {
  deteksiBatasDokumen, evaluasiKualitasFrame, buatPelacakStabilitas,
  hitungMatriksHomografi, terapkanHomografi, koreksiPerspektif,
  deteksiHalamanKosong, urutkanSudut,
} = await import(`../../docs/dokumen/geometri.js${qv}`);
const {
  terapkanFilterDokumen, hapusLatarTandaTangan, terapkanRedaksiBuffer, buatTeksWatermarkKtp,
} = await import(`../../docs/dokumen/filter.js${qv}`);
const {
  UKURAN_KERTAS_PT, hitungTataLetakHalaman, sanitasiTeksWinAnsi,
  tulisPdfDokumen, eksporPdfTargetUkuran,
} = await import(`../../docs/dokumen/pdf-dok.js${qv}`);
const {
  resetCacheDokumenUntukUji, muatStateDokumen,
  aktifkanBrankasDokumen, kunciBrankasDokumen, bukaBrankasDokumen,
  brankasDokumenTerkunci, tambahFolderDokumen, buatDokumen,
  tambahHalamanDokumen, pindahUrutanHalaman, duplikatHalaman,
  gabungDokumen, pisahDokumen, daftarDokumen,
  simpanTandaTangan, daftarTandaTangan,
  usulkanNamaDokumen, analisisStrukUntukDompet, ambilRingkasanAmanDokumen,
} = await import(`../../docs/dokumen/simpan.js${qv}`);
const { renderDokumen, pasangEventDokumen } = await import(`../../docs/dokumen/layar.js${qv}`);
const { jalankanTool, pilihKategoriToolRelevan } = await import(`../../docs/asisten/tools.js${qv}`);
const { analisisIntent } = await import(`../../docs/asisten/otak-instan.js${qv}`);

let lulus = 0;
async function tes(nama, fn) {
  await fn();
  console.log(`  ✓ ${nama}`);
  lulus++;
}

console.log('=== Uji Document Scanner Hara ===');

/* Helper membuat RGBA sintetis kertas putih di atas meja gelap */
function buatGambarKertas(w, h, { miring = false, bayangan = false } = {}) {
  const d = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const p = (y * w + x) * 4;
      const ny = y / h, nx = x / w;
      const left = miring ? 0.16 + (1 - ny) * 0.08 : 0.14;
      const right = miring ? 0.84 - (1 - ny) * 0.08 : 0.86;
      const dalam = ny >= 0.12 && ny <= 0.88 && nx >= left && nx <= right;
      let v = dalam ? 240 : 32;
      if (dalam && bayangan && nx > 0.55) v = 125; /* bayangan HP kuat di kanan */
      if (dalam && ny > 0.3 && ny < 0.34 && nx > 0.28 && nx < 0.72) v = bayangan && nx > 0.55 ? 25 : 20;
      d[p] = v; d[p + 1] = v; d[p + 2] = v; d[p + 3] = 255;
    }
  }
  return d;
}

await tes('1. Deteksi batas dokumen, blur/gelap & pelacak stabilitas Auto-Shutter', async () => {
  const img = buatGambarKertas(160, 200, { miring: true });
  const det = deteksiBatasDokumen(img, 160, 200);
  assert.equal(det.terdeteksi, true, 'Kertas miring di meja gelap wajib terdeteksi');
  assert.ok(det.luas > 0.3 && det.luas < 0.85, `Luas quad tidak wajar: ${det.luas}`);
  assert.ok(det.sudut[0].x > 0.12 && det.sudut[0].x < 0.32);

  /* Gelap & Blur */
  const gelap = new Uint8ClampedArray(100 * 100 * 4).fill(20);
  for (let i = 3; i < gelap.length; i += 4) gelap[i] = 255;
  assert.equal(evaluasiKualitasFrame(gelap, 100, 100).status, 'gelap');

  const rata = new Uint8ClampedArray(100 * 100 * 4).fill(180);
  for (let i = 3; i < rata.length; i += 4) rata[i] = 255;
  assert.equal(evaluasiKualitasFrame(rata, 100, 100).status, 'blur');

  /* Auto-Shutter stabilization */
  const pelacak = buatPelacakStabilitas({ durasiMs: 900, toleransi: 0.04 });
  const qOk = { status: 'bagus' };
  assert.equal(pelacak.perbarui(det, qOk, 1000).siapJepret, false);
  assert.equal(pelacak.perbarui(det, qOk, 1500).stabil, true);
  assert.equal(pelacak.perbarui(det, qOk, 1950).siapJepret, true);
});

await tes('2. Homografi DLT 8×8 & perspective correction bilinear akurat', async () => {
  const src = [{ x: 20, y: 12 }, { x: 85, y: 15 }, { x: 96, y: 112 }, { x: 8, y: 110 }];
  const dst = [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 140 }, { x: 0, y: 140 }];
  const H = hitungMatriksHomografi(src, dst);
  for (let i = 0; i < 4; i++) {
    const p = terapkanHomografi(H, src[i].x, src[i].y);
    assert.ok(Math.abs(p.x - dst[i].x) < 0.01 && Math.abs(p.y - dst[i].y) < 0.01);
  }
  const miring = buatGambarKertas(160, 200, { miring: true });
  const sudut = urutkanSudut([{ x: 0.24, y: 0.12 }, { x: 0.76, y: 0.12 }, { x: 0.84, y: 0.88 }, { x: 0.16, y: 0.88 }]);
  const warp = koreksiPerspektif(miring, 160, 200, sudut, 100, 140);
  assert.equal(warp.w, 100);
  assert.equal(warp.h, 140);
  /* Sudut kiri-atas hasil warp harus kertas terang (>200) */
  assert.ok(warp.data[(4 * 100 + 4) * 4] > 200);
  assert.equal(warp.data[3], 255);
});

await tes('3. Filter dokumen (B&W adaptif tahan bayangan), blank detect, hapus latar TTD & redaksi burn-in', async () => {
  const bayangan = buatGambarKertas(140, 140, { bayangan: true });
  const bw = terapkanFilterDokumen(bayangan, 140, 140, 'bw');
  /* Area kertas berbayang (x=100, y=20) tetap putih; teks berbayang (x=90, y=45) tetap hitam */
  assert.equal(bw[(20 * 140 + 100) * 4], 255, 'Bradley-Roth wajib menjaga kertas berbayang tetap putih!');
  assert.equal(bw[(45 * 140 + 90) * 4], 0, 'Teks di area bayangan wajib tetap hitam!');

  const magic = terapkanFilterDokumen(bayangan, 140, 140, 'magic');
  assert.ok(magic[(20 * 140 + 100) * 4] > 220, 'Magic Color wajib mencerahkan bayangan!');

  /* Blank page detection */
  const kosong = new Uint8ClampedArray(64 * 64 * 4).fill(250);
  for (let i = 3; i < kosong.length; i += 4) kosong[i] = 255;
  assert.equal(deteksiHalamanKosong(kosong, 64, 64).kosong, true);
  assert.equal(deteksiHalamanKosong(bw, 140, 140).kosong, false);

  /* Signature background removal */
  const sig = new Uint8ClampedArray(4 * 1 * 4);
  sig.set([250, 250, 250, 255,   20, 30, 150, 255,   15, 15, 15, 255,   245, 240, 238, 255]);
  const sigOut = hapusLatarTandaTangan(sig, 4, 1);
  assert.equal(sigOut[3], 0, 'Kertas putih jadi transparan');
  assert.equal(sigOut[7], 255, 'Tinta pulpen biru tetap solid');
  assert.equal(sigOut[11], 255, 'Tinta hitam tetap solid');

  /* Burn-in redaksi permanen */
  const red = terapkanRedaksiBuffer(magic, 140, 140, [{ x: 0.1, y: 0.1, w: 0.2, h: 0.2 }]);
  const idx = (Math.floor(140 * 0.2) * 140 + Math.floor(140 * 0.2)) * 4;
  assert.equal(red[idx], 17);
  assert.equal(red[idx + 1], 17);
  assert.equal(red[idx + 2], 17);
  assert.ok(buatTeksWatermarkKtp('lamaran kerja', '2026-12-16').includes('2026-12-16'));
});

await tes('4. Searchable PDF 1.4 (A4, F4 Indonesia, 3 Tr text layer, WinAnsi & target kompresi)', async () => {
  const f4 = hitungTataLetakHalaman(1200, 1800, { kertas: 'f4', marginPt: 18, nomorHalaman: true });
  assert.equal(f4.pw, UKURAN_KERTAS_PT.f4.w);
  assert.equal(f4.ph, UKURAN_KERTAS_PT.f4.h);
  assert.equal(sanitasiTeksWinAnsi('Rp 50.000 (Lunas) ✓'), 'Rp 50.000 \\(Lunas\\) ');

  const fakeJpeg = new Uint8Array([0xFF, 0xD8, 0xFF, 0xE0, 0x00, 0x10, 0x4A, 0x46, 0x49, 0x46, 0xFF, 0xD9]);
  const pdf = tulisPdfDokumen([
    {
      pxW: 800, pxH: 1100, jpeg: fakeJpeg,
      ocrItems: [
        { str: 'Invoice ', eol: false, box: { x: 0.1, y: 0.1, w: 0.2, h: 0.04 } },
        { str: 'Hara', eol: true, box: { x: 0.32, y: 0.1, w: 0.15, h: 0.04 } },
      ],
    },
  ], { judul: 'Invoice Uji', kertas: 'f4', nomorHalaman: true, searchable: true });

  const teksPdf = new TextDecoder('latin1').decode(pdf.bytes);
  assert.ok(teksPdf.startsWith('%PDF-1.4'));
  assert.ok(teksPdf.includes('3 Tr'), 'Searchable PDF wajib memiliki operator 3 Tr (invisible text)');
  assert.ok(teksPdf.includes('(Invoice) Tj'));
  assert.ok(teksPdf.includes('(Hara) Tj'));
  assert.ok(teksPdf.includes('1 / 1'));
  assert.ok(teksPdf.includes('xref'));
  assert.ok(teksPdf.includes('%%EOF'));

  /* Adaptive compression stops when target satisfied */
  let dipanggil = 0;
  const targetRes = await eksporPdfTargetUkuran(async (sk, kl) => {
    dipanggil++;
    const sz = Math.round(600000 * sk * kl);
    const buf = new Uint8Array(Math.max(100, sz));
    buf[0] = 0xFF; buf[1] = 0xD8; buf[buf.length - 2] = 0xFF; buf[buf.length - 1] = 0xD9;
    return [{ pxW: 600, pxH: 800, jpeg: buf }];
  }, { targetUkuran: '200kb', kertas: 'a4' });
  assert.ok(dipanggil >= 2, 'Harus menurunkan skala/kualitas untuk mencapai ≤200KB');
  assert.equal(targetRes.targetTerpenuhi, true);
});

await tes('5. IndexedDB folder, multi-page reorder, duplikat, gabung/pisah, auto-naming & parser struk', async () => {
  localStorage.clear();
  resetCacheDokumenUntukUji();
  await muatStateDokumen();

  const fld = await tambahFolderDokumen('Kontrak', false);
  const d1 = await buatDokumen({ judul: 'Berkas A', folderId: fld.id });
  const h1 = await tambahHalamanDokumen(d1.id, { ocrTeks: 'Surat Perjanjian Kerja\nPasal 1', w: 800, h: 1000 });
  const h2 = await tambahHalamanDokumen(d1.id, { ocrTeks: 'Halaman Dua', w: 800, h: 1000 });
  await pindahUrutanHalaman(d1.id, 1, 0);
  assert.equal((await daftarDokumen())[0].halaman[0].id, h2.id);
  const dup = await duplikatHalaman(d1.id, h1.id);
  assert.ok(dup);

  const d2 = await buatDokumen({ judul: 'Berkas B', folderId: 'umum' });
  await tambahHalamanDokumen(d2.id, { ocrTeks: 'Lampiran', w: 500, h: 700 });
  const merged = await gabungDokumen(d1.id, d2.id);
  assert.equal(merged.halaman.length, 4);
  const split = await pisahDokumen(d1.id, 2);
  assert.equal(split.halaman.length, 2);
  assert.ok((await daftarDokumen({ kueri: 'Perjanjian' })).length >= 1, 'Pencarian OCR wajib jalan!');

  assert.ok(usulkanNamaDokumen('FAKTUR PENJUALAN\nNo 123', '2026-12-16').includes('FAKTUR PENJUALAN'));
  const struk = analisisStrukUntukDompet('INDOMARET\n15/12/2026\nKopi 12.000\nGRAND TOTAL Rp 47.500,00');
  assert.equal(struk.merchant, 'INDOMARET');
  assert.equal(struk.nominal, 47500);
  assert.equal(struk.tanggal, '2026-12-15');
});

await tes('6. Brankas AES-GCM 256-bit (kunci, wipe plaintext RAM, tolak sandi salah & buka)', async () => {
  localStorage.clear();
  resetCacheDokumenUntukUji();
  await muatStateDokumen();
  await aktifkanBrankasDokumen('rahasia-dok-99');

  const ktp = await buatDokumen({ judul: 'E-KTP Rahasia', folderId: 'identitas' });
  await tambahHalamanDokumen(ktp.id, { ocrTeks: 'NIK 1234567890123456', w: 400, h: 250 });
  await simpanTandaTangan({ nama: 'TTD Pribadi', dataUrl: 'data:image/png;base64,iVBORw0KGgo=' });
  assert.equal((await daftarDokumen()).some(d => d.judul === 'E-KTP Rahasia'), true);

  kunciBrankasDokumen();
  assert.equal(brankasDokumenTerkunci(), true);
  assert.equal((await daftarDokumen()).some(d => d.judul === 'E-KTP Rahasia'), false, 'Plaintext sensitif wajib terhapus saat terkunci!');
  assert.equal((await daftarTandaTangan()).length, 0);
  assert.equal(ambilRingkasanAmanDokumen().terkunci, true);
  assert.equal(ambilRingkasanAmanDokumen().judulTerbaru.includes('E-KTP Rahasia'), false);

  await assert.rejects(() => bukaBrankasDokumen('sandi-salah'), /salah/i);
  await bukaBrankasDokumen('rahasia-dok-99');
  assert.equal((await daftarDokumen()).some(d => d.judul === 'E-KTP Rahasia'), true);
  assert.equal((await daftarTandaTangan()).length, 1);
});

await tes('7. Kontrak router.js renderDokumen(), tanpa prompt/confirm, XSS & navigasi 4 tab', async () => {
  const root = document.getElementById('root');
  pasangEventDokumen();
  const html = renderDokumen();
  assert.equal(typeof html, 'string', 'renderDokumen() wajib mengembalikan string HTML!');
  assert.ok(!html.includes('=>'), 'renderDokumen() tidak boleh merender teks arrow function!');
  root.innerHTML = html;
  assert.ok(root.querySelector('#dk-root'), 'Elemen #dk-root wajib ada!');
  for (const tab of ['dokumen', 'arsip', 'ttd', 'scan']) {
    root.querySelector(`[data-dk-tab="${tab}"]`).click();
    await new Promise(r => setTimeout(r, 10));
    assert.ok(root.innerHTML.length > 200);
  }
  assert.ok(!/window\.prompt|window\.confirm|window\.alert/.test(layarSrc), 'Dilarang memakai prompt/confirm/alert native!');
  const routerSrc = fs.readFileSync('docs/core/router.js', 'utf8');
  assert.ok(routerSrc.includes("'dokumen'"), "router.js wajib mencantumkan 'dokumen'");
});

await tes('8. Integrasi Asisten Maou, Android Native (5/5 static shortcuts) & CSS hygiene', async () => {
  assert.ok(pilihKategoriToolRelevan('scan dokumen pdf ocr ktp', '').has('kreatif'));
  assert.equal(analisisIntent('buka scanner dokumen')?.args?.layar, 'dokumen');
  assert.equal(analisisIntent('cari dokumen kontrak')?.tool, 'dokumen_cari');
  const ring = await jalankanTool('dokumen_ringkas', {});
  assert.equal(ring.ok, true);
  const cari = await jalankanTool('dokumen_cari', { kueri: 'E-KTP' });
  assert.equal(cari.ok, true);

  const mf = fs.readFileSync('android/app/src/main/AndroidManifest.xml', 'utf8');
  assert.ok(mf.includes('.DokumenScanTileService'));
  assert.ok(mf.includes('android.permission.CAMERA'));
  const sc = fs.readFileSync('android/app/src/main/res/xml/shortcuts.xml', 'utf8');
  assert.ok(sc.includes('hara_scan_dokumen'));
  const jmlShortcut = (sc.match(/<shortcut\b/g) || []).length;
  assert.equal(jmlShortcut, 5, 'Static shortcuts Android pas maksimum 5 slot');
  assert.ok(fs.existsSync('android/app/src/main/java/id/hara/app/DokumenScanTileService.java'));
  assert.ok(fs.existsSync('android/app/src/main/res/drawable/ic_tile_dokumen.xml'));

  const css = fs.readFileSync('docs/styles/dokumen.css', 'utf8');
  assert.ok(css.includes('prefers-reduced-motion'));
  assert.ok(css.includes('var(--accent)'));
});

console.log(`Document Scanner: ${lulus}/8 lulus.`);
