/* Pengujian Studio Foto Fase 7 Bagian 4 (F7.15–F7.17):
   - F7.15: Pipeline GPU WebGL2 16-bit Float (RGBA16F + Triangular Dithering + infoPipelineGpu)
   - F7.16: Soft Proofing CMYK (Coated FOGRA39 / Uncoated Matte / Newsprint SNAP) & Out-of-Gamut Warning
   - F7.17: Selective EXIF / IPTC Privacy Editor (Bersih Semua / Hapus GPS Saja / Hak Cipta + roundtrip bacaExifDariBuffer) */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/' });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.localStorage = dom.window.localStorage;
globalThis.HTMLElement = dom.window.HTMLElement;
globalThis.HTMLCanvasElement = dom.window.HTMLCanvasElement;

/* Stub kanvas 2D berbasis Uint8ClampedArray untuk uji piksel renderKeKanvas di Node */
const petaBuf = new WeakMap();
function ambilBuf(cv) {
  const w = Math.max(1, cv.width || 1);
  const h = Math.max(1, cv.height || 1);
  let b = petaBuf.get(cv);
  if (!b || b.w !== w || b.h !== h) {
    b = { w, h, data: new Uint8ClampedArray(w * h * 4) };
    petaBuf.set(cv, b);
  }
  return b;
}

HTMLCanvasElement.prototype.getContext = function getContext(jenis) {
  if (jenis !== '2d') return null;
  const cv = this;
  return {
    canvas: cv,
    save() {}, restore() {}, translate() {}, rotate() {}, scale() {},
    beginPath() {}, rect() {}, clip() {}, closePath() {}, moveTo() {}, lineTo() {},
    stroke() {}, fill() {}, setTransform() {}, setLineDash() {},
    clearRect() { ambilBuf(cv).data.fill(0); },
    fillRect(x, y, rw, rh) {
      const b = ambilBuf(cv);
      const m = String(this.fillStyle || '').match(/rgb\((\d+),\s*(\d+),\s*(\d+)\)/);
      const r = m ? Number(m[1]) : 0, g = m ? Number(m[2]) : 255, bl = m ? Number(m[3]) : 60;
      const x0 = Math.max(0, Math.floor(x || 0)), y0 = Math.max(0, Math.floor(y || 0));
      const x1 = Math.min(b.w, Math.ceil((x || 0) + (rw || b.w)));
      const y1 = Math.min(b.h, Math.ceil((y || 0) + (rh || b.h)));
      for (let yy = y0; yy < y1; yy++) {
        for (let xx = x0; xx < x1; xx++) {
          const idx = (yy * b.w + xx) * 4;
          b.data[idx] = r; b.data[idx + 1] = g; b.data[idx + 2] = bl; b.data[idx + 3] = 255;
        }
      }
    },
    drawImage(src) {
      const dst = ambilBuf(cv);
      const sb = src ? petaBuf.get(src) : null;
      if (!sb) return;
      for (let y = 0; y < dst.h; y++) {
        const sy = Math.min(sb.h - 1, Math.floor((y * sb.h) / dst.h));
        for (let x = 0; x < dst.w; x++) {
          const sx = Math.min(sb.w - 1, Math.floor((x * sb.w) / dst.w));
          const di = (y * dst.w + x) * 4;
          const si = (sy * sb.w + sx) * 4;
          dst.data[di] = sb.data[si];
          dst.data[di + 1] = sb.data[si + 1];
          dst.data[di + 2] = sb.data[si + 2];
          dst.data[di + 3] = sb.data[si + 3];
        }
      }
    },
    getImageData(x = 0, y = 0, w, h) {
      const b = ambilBuf(cv);
      const rw = w || b.w, rh = h || b.h;
      const out = new Uint8ClampedArray(rw * rh * 4);
      for (let yy = 0; yy < rh; yy++) {
        const sy = y + yy;
        if (sy < 0 || sy >= b.h) continue;
        for (let xx = 0; xx < rw; xx++) {
          const sx = x + xx;
          if (sx < 0 || sx >= b.w) continue;
          const di = (yy * rw + xx) * 4;
          const si = (sy * b.w + sx) * 4;
          out[di] = b.data[si]; out[di + 1] = b.data[si + 1]; out[di + 2] = b.data[si + 2]; out[di + 3] = b.data[si + 3];
        }
      }
      return { width: rw, height: rh, data: out };
    },
    putImageData(img, x = 0, y = 0) {
      const b = ambilBuf(cv);
      for (let yy = 0; yy < img.height; yy++) {
        const dy = y + yy;
        if (dy < 0 || dy >= b.h) continue;
        for (let xx = 0; xx < img.width; xx++) {
          const dx = x + xx;
          if (dx < 0 || dx >= b.w) continue;
          const si = (yy * img.width + xx) * 4;
          const di = (dy * b.w + dx) * 4;
          b.data[di] = img.data[si]; b.data[di + 1] = img.data[si + 1]; b.data[di + 2] = img.data[si + 2]; b.data[di + 3] = img.data[si + 3];
        }
      }
    },
  };
};

const {
  PROFIL_CETAK_CMYK, ambilProfilCmyk, rgbKeCmykProfil, cmykKeRgbSimulasi,
  deteksiOutOfGamutCmyk, terapkanSoftProofCmykData,
  muatPreferensiExif, simpanPreferensiExif,
  bangunSegmenExifJpeg, sisipkanExifKeJpegBuffer, terapkanPrivasiExifJpegBlob,
} = await import('../../docs/foto/produksi-cetak.js');
const { bacaExifDariBuffer } = await import('../../docs/foto/exif.js');
const { infoPipelineGpu, dukungWebGL, renderKeKanvas } = await import('../../docs/foto/mesin.js');
const { resepAwal } = await import('../../docs/foto/logika.js');
const { EN } = await import('../../docs/core/bahasa-en.js');
const { JA } = await import('../../docs/core/bahasa-ja.js');

let lulus = 0;
function uji(nama, fn) {
  return Promise.resolve().then(fn).then(() => {
    lulus++;
    console.log(`  ✓ ${nama}`);
  });
}

function buatJpegMinimal() {
  /* SOI (FFD8) + APP0 JFIF kecil + SOS + EOI (FFD9) */
  return new Uint8Array([
    0xFF, 0xD8,
    0xFF, 0xE0, 0x00, 0x08, 0x4A, 0x46, 0x49, 0x46, 0x00, 0x01,
    0xFF, 0xDA, 0x00, 0x04, 0x00, 0x00,
    0x11, 0x22, 0x33,
    0xFF, 0xD9,
  ]);
}

console.log('=== Uji Studio Foto Fase 7D (F7.15–F7.17) ===');

await uji('F7.15: Pipeline GPU WebGL2 16-bit Float (RGBA16F) & fallback aman CPU-2D', () => {
  const srcMesin = fs.readFileSync(new URL('../../docs/foto/mesin.js', import.meta.url), 'utf8');
  assert.ok(srcMesin.includes("getContext('webgl2'"), 'mesin.js harus memprioritaskan konteks webgl2');
  assert.ok(srcMesin.includes('EXT_color_buffer_float'), 'mesin.js harus mengecek EXT_color_buffer_float');
  assert.ok(srcMesin.includes('RGBA16F') && srcMesin.includes('HALF_FLOAT'), 'mesin.js harus membuat FBO RGBA16F HALF_FLOAT');
  assert.ok(srcMesin.includes('FRAG_DITHER_SRC'), 'mesin.js harus memiliki shader triangular dithering pass-2');

  const gpu = infoPipelineGpu();
  assert.equal(gpu.versi, 'CPU-2D');
  assert.equal(gpu.float16, false);
  assert.equal(gpu.siap, false);
  assert.equal(dukungWebGL(), false);
});

await uji('F7.16: Simulasi kertas cetak CMYK (Coated FOGRA39 vs Uncoated Matte vs Newsprint SNAP)', () => {
  assert.equal(PROFIL_CETAK_CMYK.length, 4);
  const coated = ambilProfilCmyk('coated-fogra39');
  const matte = ambilProfilCmyk('uncoated-matte');
  const koran = ambilProfilCmyk('newsprint-snap');
  assert.equal(coated.id, 'coated-fogra39');
  assert.equal(matte.id, 'uncoated-matte');
  assert.equal(koran.id, 'newsprint-snap');

  /* Kertas putih: koran lebih kusam daripada coated */
  const wCoated = cmykKeRgbSimulasi(rgbKeCmykProfil(255, 255, 255, coated), coated);
  const wKoran = cmykKeRgbSimulasi(rgbKeCmykProfil(255, 255, 255, koran), koran);
  assert.ok(wCoated[0] > wKoran[0], 'Putih kertas coated harus lebih cerah dari kertas koran');
  assert.ok(wKoran[0] > wKoran[2], 'Kertas koran harus memiliki rona hangat kekuningan');

  /* Hitam pekat: black lift pada koran lebih tinggi dari coated */
  const kCoated = cmykKeRgbSimulasi(rgbKeCmykProfil(0, 0, 0, coated), coated);
  const kKoran = cmykKeRgbSimulasi(rgbKeCmykProfil(0, 0, 0, koran), koran);
  assert.ok(kKoran[0] > kCoated[0], 'Hitam kertas koran harus lebih terangkat (black lift) dari coated');
});

await uji('F7.16: Deteksi Out-of-Gamut CIE Lab (neon vs abu-abu) & pratinjau non-destruktif renderKeKanvas', () => {
  const neonHijau = deteksiOutOfGamutCmyk(0, 255, 60, 'coated-fogra39', 10);
  assert.equal(neonHijau.outOfGamut, true, 'Hijau neon (0,255,60) harus terdeteksi Out-of-Gamut');
  assert.ok(neonHijau.deltaE > 10);

  const abuNetral = deteksiOutOfGamutCmyk(128, 128, 128, 'coated-fogra39', 10);
  assert.equal(abuNetral.outOfGamut, false, 'Abu-abu netral harus berada di dalam gamut cetak');

  /* Uji integrasi renderKeKanvas dengan Soft Proof + Gamut Warning */
  const src = document.createElement('canvas');
  src.width = 16; src.height = 16;
  const sctx = src.getContext('2d');
  sctx.fillStyle = 'rgb(0, 255, 60)';
  sctx.fillRect(0, 0, 16, 16);

  const dst = document.createElement('canvas');
  const resep = resepAwal();
  const resepSnapshot = JSON.stringify(resep);
  const info = renderKeKanvas(src, resep, dst, {
    softProofProfil: 'newsprint-snap',
    tampilGamut: true,
  });

  assert.ok(info.softProof, 'renderKeKanvas harus mengembalikan ringkasan softProof');
  assert.equal(info.softProof.profil, 'newsprint-snap');
  assert.ok(info.softProof.persenOog > 80, 'Kanvas hijau neon harus menunjukkan >80% OOG');
  assert.equal(JSON.stringify(resep), resepSnapshot, 'Soft Proofing tidak boleh mengubah resep');

  /* Overlay cyan pada piksel OOG (kanal B & G tinggi, R sangat rendah) */
  const outPx = dst.getContext('2d').getImageData(8, 8, 1, 1).data;
  assert.ok(outPx[2] > 180 && outPx[1] > 180, 'Area Out-of-Gamut harus diberi penanda cyan terang');

  /* Mode tanpa Soft Proof tidak menghasilkan softProof */
  const infoNormal = renderKeKanvas(src, resep, dst, { softProofProfil: 'tanpa' });
  assert.equal(infoNormal.softProof, null);
});

await uji('F7.17: Selective EXIF Privacy Editor — 3 mode & roundtrip biner TIFF/EXIF + 100% strip GPS', async () => {
  const jpegAsli = buatJpegMinimal();
  const exifKamera = {
    adaExif: true,
    adaGps: true,
    make: 'Sony',
    model: 'ILCE-7M4',
    kamera: 'Sony ILCE-7M4',
    tanggal: '2026:12:11 10:20:30',
    fokal: '50mm',
    aperture: 'f/2.8',
    shutter: '1/250s',
    iso: 'ISO 400',
  };

  /* 1. Mode bersih-semua */
  const bufBersih = sisipkanExifKeJpegBuffer(jpegAsli, { mode: 'bersih-semua', exifAsli: exifKamera });
  const bacaBersih = bacaExifDariBuffer(bufBersih.buffer);
  assert.equal(bacaBersih.adaExif, false);
  assert.equal(bacaBersih.adaGps, false);

  /* 2. Mode hapus-gps-saja: jaga kamera/lensa/ISO/tanggal, hapus GPS 100% */
  const bufTanpaGps = sisipkanExifKeJpegBuffer(jpegAsli, { mode: 'hapus-gps-saja', exifAsli: exifKamera });
  const bacaTanpaGps = bacaExifDariBuffer(bufTanpaGps.buffer);
  assert.equal(bacaTanpaGps.adaExif, true, 'EXIF harus tetap ada pada mode hapus-gps-saja');
  assert.equal(bacaTanpaGps.adaGps, false, 'GPS wajib terhapus 100%');
  assert.ok(bacaTanpaGps.kamera.includes('Sony') && bacaTanpaGps.kamera.includes('ILCE-7M4'), 'Model kamera harus terjaga');
  assert.equal(bacaTanpaGps.tanggal, '2026-12-11 10:20:30');
  assert.equal(bacaTanpaGps.iso, 'ISO 400');
  assert.equal(bacaTanpaGps.fokal, '50mm');
  assert.equal(bacaTanpaGps.aperture, 'f/2.8');

  /* 3. Mode hak-cipta: sematkan Artist, Copyright, Deskripsi tanpa GPS */
  const bufHakCipta = sisipkanExifKeJpegBuffer(jpegAsli, {
    mode: 'hak-cipta',
    exifAsli: exifKamera,
    artist: 'Hira Studio',
    copyright: 'Copyright 2026 Hira Studio',
    deskripsi: 'Senja Balikpapan',
  });
  const bacaHc = bacaExifDariBuffer(bufHakCipta.buffer);
  assert.equal(bacaHc.adaExif, true);
  assert.equal(bacaHc.adaGps, false, 'GPS tidak boleh ikut tertulis pada mode hak-cipta');
  assert.equal(bacaHc.artist, 'Hira Studio');
  assert.equal(bacaHc.copyright, 'Copyright 2026 Hira Studio');
  assert.equal(bacaHc.deskripsi, 'Senja Balikpapan');
  assert.equal(bacaHc.iso, 'ISO 400');

  /* Uji helper Blob & preferensi lokal */
  simpanPreferensiExif({ mode: 'hak-cipta', artist: 'Budi Foto', copyright: '(c) 2026 Budi', deskripsi: 'Potret' });
  const pref = muatPreferensiExif();
  assert.equal(pref.mode, 'hak-cipta');
  assert.equal(pref.artist, 'Budi Foto');
  assert.equal(pref.copyright, '(c) 2026 Budi');

  const blobIn = new Blob([jpegAsli], { type: 'image/jpeg' });
  const blobOut = await terapkanPrivasiExifJpegBlob(blobIn, {
    mode: 'hak-cipta',
    exifAsli: exifKamera,
    artist: 'Budi Foto',
    copyright: '(c) 2026 Budi',
  });
  assert.equal(blobOut.type, 'image/jpeg');
  assert.ok(blobOut.size > blobIn.size, 'JPEG dengan APP1 EXIF harus lebih besar dari JPEG polos');
  const bacaBlob = bacaExifDariBuffer(await blobOut.arrayBuffer());
  assert.equal(bacaBlob.artist, 'Budi Foto');
  assert.equal(bacaBlob.copyright, '(c) 2026 Budi');
  assert.equal(bacaBlob.adaGps, false);

  /* Verifikasi bangunSegmenExifJpeg mengembalikan null jika benar-benar kosong */
  assert.equal(bangunSegmenExifJpeg({ mode: 'bersih-semua' }), null);
});

await uji('i18n Fase 7D: seluruh 24 kunci EN & JA simetris dan terisi', () => {
  const kunciBaru = [
    'Bersih Semua', 'Hapus GPS Saja', 'Hak Cipta', 'Privasi EXIF & Hak Cipta (JPEG)',
    'Nama fotografer (Artist)', 'Hak cipta (Copyright © 2026 ...)', 'Deskripsi / judul foto (opsional)',
    'Menjaga info kamera, lensa, tanggal & ISO sambil menghapus koordinat GPS 100%.',
    'Koordinat GPS tetap dibersihkan otomatis demi privasi Anda.',
    'Pipeline GPU', 'Fotografer', 'Hak cipta', 'Deskripsi',
    'Saat ekspor JPEG, Anda dapat membersihkan semua EXIF, menghapus GPS saja, atau menyematkan hak cipta fotografer.',
    'Soft Proof CMYK', 'Matikan Soft Proof CMYK', 'Coated (FOGRA39)', 'Uncoated Matte', 'Newsprint (SNAP)',
    'Gamut', 'Soft Proofing CMYK aktif (pratinjau kertas cetak)', 'Soft Proofing CMYK dimatikan',
    'Peringatan Out-of-Gamut aktif (area cyan di luar gamut cetak)', 'Peringatan Out-of-Gamut dimatikan',
  ];
  for (const k of kunciBaru) {
    assert.ok(typeof EN[k] === 'string' && EN[k].length > 0, `Kunci EN hilang: ${k}`);
    assert.ok(typeof JA[k] === 'string' && JA[k].length > 0, `Kunci JA hilang: ${k}`);
  }
  const enKeys = Object.keys(EN).sort();
  const jaKeys = Object.keys(JA).sort();
  assert.deepEqual(enKeys, jaKeys, 'Kunci EN dan JA harus 100% simetris');
});

await uji('Regresi Bug #2: Strict WebGL2 16-bit Float — bebas feedback loop, RGBA16F NEAREST, Auto Cahaya & fallback runtime', async () => {
  const prevGetCtx = HTMLCanvasElement.prototype.getContext;
  let drawKeFbo = 0, drawKeLayar = 0, simulasikanErrorFbo = false;

  HTMLCanvasElement.prototype.getContext = function getContextStrict(jenis) {
    if (jenis !== 'webgl2') return prevGetCtx.call(this, jenis);
    const gl = {
      VERTEX_SHADER: 0x8B31, FRAGMENT_SHADER: 0x8B30, COMPILE_STATUS: 0x8B81, LINK_STATUS: 0x8B82,
      ARRAY_BUFFER: 0x8892, STATIC_DRAW: 0x88E4, FLOAT: 0x1406, TRIANGLES: 0x0004,
      TEXTURE_2D: 0x0DE1, TEXTURE0: 0x84C0, TEXTURE1: 0x84C1, TEXTURE2: 0x84C2,
      TEXTURE_WRAP_S: 0x2802, TEXTURE_WRAP_T: 0x2803, CLAMP_TO_EDGE: 0x812F,
      TEXTURE_MIN_FILTER: 0x2801, TEXTURE_MAG_FILTER: 0x2800, LINEAR: 0x2601, NEAREST: 0x2600,
      RGBA: 0x1908, RGBA16F: 0x881A, UNSIGNED_BYTE: 0x1401, HALF_FLOAT: 0x140B,
      FRAMEBUFFER: 0x8D40, COLOR_ATTACHMENT0: 0x8CE0, FRAMEBUFFER_COMPLETE: 0x8CD5,
      BLEND: 0x0BE2, DEPTH_TEST: 0x0B71, MAX_TEXTURE_SIZE: 0x0D33,
      _unit: 0, _boundTex: [null, null, null], _boundFbo: null, _fboAttach: null, _lastErr: 0, _prog: null,
      isContextLost: () => false,
      getExtension: n => (n === 'EXT_color_buffer_float' ? {} : null),
      getParameter: p => (p === 0x0D33 ? 4096 : 0),
      createShader: () => ({}),
      shaderSource() {},
      compileShader() {},
      getShaderParameter: () => true,
      deleteShader() {},
      createProgram: () => ({ id: Math.random() }),
      attachShader() {},
      linkProgram() {},
      getProgramParameter: () => true,
      createBuffer: () => ({}),
      bindBuffer() {},
      bufferData() {},
      createTexture: () => ({ filterMin: 0, filterMag: 0, fmt: 0, hasData: false }),
      activeTexture(u) { this._unit = u - this.TEXTURE0; },
      bindTexture(_t, tex) { this._boundTex[this._unit] = tex || null; },
      texParameteri(_t, p, v) {
        const cur = this._boundTex[this._unit];
        if (!cur) return;
        if (p === this.TEXTURE_MIN_FILTER) cur.filterMin = v;
        if (p === this.TEXTURE_MAG_FILTER) cur.filterMag = v;
      },
      texImage2D(_t, _l, internalFmt) {
        const cur = this._boundTex[this._unit];
        if (cur) { cur.fmt = internalFmt; cur.hasData = true; }
      },
      createFramebuffer: () => ({}),
      bindFramebuffer(_t, fbo) { this._boundFbo = fbo || null; },
      framebufferTexture2D(_t, _a, _tt, tex) { this._fboAttach = tex; },
      checkFramebufferStatus: () => 0x8CD5,
      getUniformLocation: (_p, name) => ({ name }),
      getAttribLocation: () => 0,
      enableVertexAttribArray() {},
      vertexAttribPointer() {},
      useProgram(p) { this._prog = p; },
      viewport() {},
      disable() {},
      uniform1i() {}, uniform1f() {}, uniform2f() {}, uniform3f() {}, uniform3fv() {}, uniform4f() {},
      getError() { const e = this._lastErr; this._lastErr = 0; return e; },
      drawArrays() {
        if (this._boundFbo) {
          /* Deteksi ketat Feedback Loop WebGL2! */
          assert.notEqual(this._boundTex[0], this._fboAttach, 'FEEDBACK LOOP: fbo tex terikat di TEXTURE0!');
          assert.notEqual(this._boundTex[1], this._fboAttach, 'FEEDBACK LOOP: fbo tex terikat di TEXTURE1!');
          assert.ok(this._boundTex[0]?.hasData, 'TEXTURE0 (u_tex) harus sudah diupload');
          assert.ok(this._boundTex[1]?.hasData, 'TEXTURE1 (u_kurvaLut) harus sudah diinisialisasi (complete)');
          assert.equal(this._fboAttach.filterMin, this.NEAREST, 'RGBA16F FBO wajib NEAREST agar tidak hitam di GPU mobile!');
          assert.equal(this._fboAttach.filterMag, this.NEAREST, 'RGBA16F FBO wajib NEAREST agar tidak hitam di GPU mobile!');
          drawKeFbo++;
          if (simulasikanErrorFbo) this._lastErr = 0x0502;
        } else {
          drawKeLayar++;
        }
      },
    };
    return gl;
  };

  try {
    const mesinGl = await import('../../docs/foto/mesin.js?glstrict=1');
    const { hitungAutoCahaya } = await import('../../docs/foto/logika.js');
    const infoGpu = mesinGl.infoPipelineGpu();
    assert.equal(infoGpu.versi, 'WebGL2');
    assert.equal(infoGpu.float16, true);
    assert.equal(infoGpu.siap, true);

    /* Simulasikan klik Auto di tab Cahaya */
    const src = document.createElement('canvas');
    src.width = 24; src.height = 24;
    const sctx = src.getContext('2d');
    sctx.fillStyle = 'rgb(60, 75, 90)';
    sctx.fillRect(0, 0, 24, 24);

    const resep = resepAwal();
    const saran = hitungAutoCahaya(mesinGl.ambilHistogramDariKanvas(src, 64));
    Object.assign(resep, saran);
    assert.ok(resep.exposure > 0, 'Foto gelap harus diberi saran exposure positif oleh Auto Cahaya');

    const dst = document.createElement('canvas');
    mesinGl.renderKeKanvas(src, resep, dst);
    assert.equal(drawKeFbo, 1, 'Pass-1 harus merender ke FBO RGBA16F');
    assert.equal(drawKeLayar, 1, 'Pass-2 harus melakukan blit dither ke layar');

    /* Simulasikan GPU HP yang error pada FBO 16-bit -> harus otomatis fallback ke layar (bukan hitam!) */
    simulasikanErrorFbo = true;
    mesinGl.renderKeKanvas(src, resep, dst);
    assert.equal(mesinGl.infoPipelineGpu().float16, false, 'Harus otomatis nonaktifkan float16 bila GPU error');
    assert.equal(drawKeLayar, 2, 'Fallback harus tetap menggambar ke layar');
  } finally {
    HTMLCanvasElement.prototype.getContext = prevGetCtx;
  }
});

await uji('Regresi Bug #1, #3, #6, #8, #9, #12, #13: Layout mobile, tanpa scrollIntoView, tanpa ft-vp, menu scrollable', () => {
  const layarSrc = fs.readFileSync(new URL('../../docs/foto/layar.js', import.meta.url), 'utf8');
  const cssSrc = fs.readFileSync(new URL('../../docs/styles/foto.css', import.meta.url), 'utf8');
  const proSrc = fs.readFileSync(new URL('../../docs/foto/panel-pro.js', import.meta.url), 'utf8');
  const f3Src = fs.readFileSync(new URL('../../docs/foto/panel-fase3.js', import.meta.url), 'utf8');

  assert.ok(!/\.scrollIntoView\s*\(/.test(layarSrc), 'layar.js tidak boleh memanggil .scrollIntoView() (menggeser .ft-studio di Android WebView)');
  assert.ok(layarSrc.includes('gulirTabAktifDalamNav'), 'layar.js harus memakai gulirTabAktifDalamNav khusus #ft-tabs');
  assert.ok(!layarSrc.includes("'ft-vp'"), 'layar.js tidak boleh mengandung typo ID ft-vp');
  assert.ok(layarSrc.includes('!uiPro.lihatSnapA && !uiPro.slotLihat'), 'segarkanSplitUI harus menjaga badge Snapshot A-D');
  assert.ok(cssSrc.includes('overflow: clip;'), '.ft-studio harus memakai overflow: clip agar tak bisa digeser programatik');
  assert.ok(/\.ft-menu-pop\s*\{[^}]*overflow-y:\s*auto/s.test(cssSrc), '.ft-menu-pop harus scrollable di HP');
  assert.ok(/\.ft-scope-wrap \.ft-hist\s*\{[^}]*pointer-events:\s*auto/s.test(cssSrc), '.ft-scope-wrap .ft-hist harus bisa diklik');
  assert.ok(!proSrc.includes('ft-strip-chip" style="justify-content:center"'), 'panel-pro tidak boleh memakai justify-content:center pada strip scrollable');
  assert.ok(!f3Src.includes('ft-strip-chip" style="justify-content:center"'), 'panel-fase3 tidak boleh memakai justify-content:center pada strip scrollable');
});

console.log(`=== Semua ${lulus} uji Studio Foto Fase 7D LULUS ===`);
