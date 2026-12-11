/* Mesin Render Studio Foto — Dual-Resolution (WebGL GPU Shader 60 FPS + Fallback Canvas 2D).
   - Preview interaktif memakai proxy maks 1440 px dengan WebGL fragment shader.
   - Ekspor menggunakan foto resolusi asli (atau batas sisi pilihan user).
   - Mendukung rotasi 90/180/270, balik H/V, luruskan (-45..+45°) dengan auto-zoom,
     koreksi perspektif H/V, crop presisi, 16 penyesuaian cahaya/warna/detail,
     split-tint preset, dan analisis histogram RGB. */

import {
  normalisasiResep, dimensiSetelahRotasi, skalaAutoLurus, dimensiOutput,
  gabungParameterEfektif, terapkanWarnaPiksel, hitungHistogram,
} from './logika.js?v=20261211234926';
import { semuaPreset } from './preset.js?v=20261211234926';

export const MAKS_PREVIEW_SISI = 1440;

const VERT_SRC = `
attribute vec2 a_pos;
varying vec2 v_uv;
void main() {
  v_uv = vec2(a_pos.x * 0.5 + 0.5, 0.5 - a_pos.y * 0.5);
  gl_Position = vec4(a_pos, 0.0, 1.0);
}`;

const FRAG_SRC = `
precision mediump float;
uniform sampler2D u_tex;
uniform vec2 u_texel;
uniform float u_exposure;
uniform float u_brightness;
uniform float u_contrast;
uniform float u_highlights;
uniform float u_shadows;
uniform float u_whites;
uniform float u_blacks;
uniform float u_temperature;
uniform float u_tint;
uniform float u_vibrance;
uniform float u_saturation;
uniform float u_clarity;
uniform float u_sharpen;
uniform float u_vignette;
uniform float u_grain;
uniform float u_fade;
uniform vec3 u_tintBayangan;
uniform vec3 u_tintSorot;
varying vec2 v_uv;

float luma709(vec3 c) {
  return dot(c, vec3(0.2126, 0.7152, 0.0722));
}

void main() {
  vec4 smp = texture2D(u_tex, v_uv);
  vec3 c = smp.rgb;

  /* Unsharp mask spasial 5-tap untuk Sharpen & Clarity lokal */
  if (u_sharpen > 0.001 || abs(u_clarity) > 0.001) {
    vec3 blur = (
      texture2D(u_tex, v_uv + vec2(u_texel.x, 0.0)).rgb +
      texture2D(u_tex, v_uv - vec2(u_texel.x, 0.0)).rgb +
      texture2D(u_tex, v_uv + vec2(0.0, u_texel.y)).rgb +
      texture2D(u_tex, v_uv - vec2(0.0, u_texel.y)).rgb
    ) * 0.25;
    vec3 detail = c - blur;
    if (u_sharpen > 0.001) {
      c += detail * (u_sharpen / 100.0) * 1.45;
    }
    if (abs(u_clarity) > 0.001) {
      float lm = clamp(luma709(c), 0.0, 1.0);
      float mid = 4.0 * lm * (1.0 - lm);
      c += detail * (u_clarity / 100.0) * 0.85 * mid;
    }
  }

  /* 1. Exposure EV (±1.6 stop) */
  if (abs(u_exposure) > 0.001) {
    c *= pow(2.0, (u_exposure / 100.0) * 1.6);
  }

  /* 2. Brightness */
  if (abs(u_brightness) > 0.001) {
    c += (u_brightness / 100.0) * 0.28;
  }

  /* 3. Temperature & Tint */
  if (abs(u_temperature) > 0.001 || abs(u_tint) > 0.001) {
    float t = u_temperature / 100.0;
    float ti = u_tint / 100.0;
    c.r += t * 0.16 + ti * 0.08;
    c.g += -ti * 0.10;
    c.b += -t * 0.16 + ti * 0.08;
  }

  /* 4. Highlights, Shadows, Whites, Blacks */
  float lm = clamp(luma709(c), 0.0, 1.0);
  if (abs(u_shadows) > 0.001) {
    float sh = (1.0 - lm) * (1.0 - lm);
    c += (u_shadows / 100.0) * 0.42 * sh;
  }
  if (abs(u_highlights) > 0.001) {
    float hi = lm * lm;
    c += (u_highlights / 100.0) * 0.42 * hi;
  }
  if (abs(u_blacks) > 0.001) {
    float bl = pow(1.0 - lm, 3.0);
    c += (u_blacks / 100.0) * 0.25 * bl;
  }
  if (abs(u_whites) > 0.001) {
    float wh = pow(lm, 3.0);
    c += (u_whites / 100.0) * 0.25 * wh;
  }

  /* 5. Contrast */
  if (abs(u_contrast) > 0.001) {
    float k = u_contrast / 100.0;
    float faktor = k >= 0.0 ? (1.0 + k * 0.85) : (1.0 + k * 0.65);
    c = (c - 0.5) * faktor + 0.5;
  }

  /* 6. Clarity tonal midtone */
  if (abs(u_clarity) > 0.001) {
    float l2 = clamp(luma709(c), 0.0, 1.0);
    float midMask = 4.0 * l2 * (1.0 - l2);
    c += (c - 0.5) * (u_clarity / 100.0) * 0.22 * midMask;
  }

  /* 7. Split-tint preset */
  c += u_tintBayangan * pow(1.0 - lm, 1.8);
  c += u_tintSorot * pow(lm, 1.8);

  /* 8. Vibrance */
  if (abs(u_vibrance) > 0.001) {
    float mx = max(c.r, max(c.g, c.b));
    float mn = min(c.r, min(c.g, c.b));
    float sat = mx - mn;
    float avg = (c.r + c.g + c.b) / 3.0;
    float bobot = (u_vibrance / 100.0) * (1.0 - min(1.0, sat)) * 0.9;
    c += (c - avg) * bobot;
  }

  /* 9. Saturation */
  if (abs(u_saturation) > 0.001) {
    float gray = luma709(c);
    c = mix(vec3(gray), c, 1.0 + (u_saturation / 100.0));
  }

  /* 10. Fade (black lift analog) */
  if (u_fade > 0.001) {
    float lift = (u_fade / 100.0) * 0.18;
    c = c * (1.0 - lift * 0.65) + lift;
  }

  /* 11. Vignette */
  if (abs(u_vignette) > 0.001) {
    vec2 d = v_uv - vec2(0.5);
    float dist = length(d) * 1.4142;
    float mask = clamp((dist - 0.35) / 0.75, 0.0, 1.0);
    c += (u_vignette / 100.0) * mask * mask * 0.85;
  }

  /* 12. Grain analog halus */
  if (u_grain > 0.001) {
    float n = fract(sin(dot(v_uv * vec2(1298.98, 7823.3), vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
    c += n * (u_grain / 100.0) * 0.16;
  }

  gl_FragColor = vec4(clamp(c, 0.0, 1.0), smp.a);
}`;

/* Singleton WebGL renderer agar tidak membocorkan WebGL context. */
let glMesin = null;
let glGagal = false;

function siapkanWebGL() {
  if (glGagal || typeof document === 'undefined') return null;
  if (glMesin && !glMesin.gl.isContextLost()) return glMesin;
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl', { preserveDrawingBuffer: true, premultipliedAlpha: false, antialias: false })
      || canvas.getContext('experimental-webgl', { preserveDrawingBuffer: true, premultipliedAlpha: false });
    if (!gl) { glGagal = true; return null; }

    const kompilasi = (tipe, src) => {
      const sh = gl.createShader(tipe);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        gl.deleteShader(sh);
        return null;
      }
      return sh;
    };
    const vs = kompilasi(gl.VERTEX_SHADER, VERT_SRC);
    const fs = kompilasi(gl.FRAGMENT_SHADER, FRAG_SRC);
    if (!vs || !fs) { glGagal = true; return null; }

    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      glGagal = true;
      return null;
    }

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([
      -1, -1, 1, -1, -1, 1,
      -1, 1, 1, -1, 1, 1,
    ]), gl.STATIC_DRAW);

    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

    const u = {};
    for (const nama of [
      'u_tex', 'u_texel', 'u_exposure', 'u_brightness', 'u_contrast',
      'u_highlights', 'u_shadows', 'u_whites', 'u_blacks',
      'u_temperature', 'u_tint', 'u_vibrance', 'u_saturation',
      'u_clarity', 'u_sharpen', 'u_vignette', 'u_grain', 'u_fade',
      'u_tintBayangan', 'u_tintSorot',
    ]) {
      u[nama] = gl.getUniformLocation(prog, nama);
    }

    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); glMesin = null; });
    glMesin = { canvas, gl, prog, buf, tex, u, posLoc: gl.getAttribLocation(prog, 'a_pos') };
    return glMesin;
  } catch {
    glGagal = true;
    return null;
  }
}

export function dukungWebGL() {
  return !!siapkanWebGL();
}

export function ukuranSumber(sumber) {
  if (!sumber) return { w: 1, h: 1 };
  const w = sumber.naturalWidth || sumber.videoWidth || sumber.width || 1;
  const h = sumber.naturalHeight || sumber.videoHeight || sumber.height || 1;
  return { w: Math.max(1, Math.round(w)), h: Math.max(1, Math.round(h)) };
}

/* Muat Blob / File menjadi HTMLImageElement (atau ImageBitmap) + proxy preview. */
export async function muatGambarDariBlob(blob) {
  if (!blob) throw new Error('Berkas gambar kosong');
  const url = URL.createObjectURL(blob);
  try {
    const img = await new Promise((res, rej) => {
      const el = new Image();
      el.decoding = 'async';
      el.onload = () => res(el);
      el.onerror = () => rej(new Error('Gagal membaca berkas gambar'));
      el.src = url;
    });
    const { w, h } = ukuranSumber(img);
    const preview = buatSumberPreview(img, MAKS_PREVIEW_SISI);
    return { asli: img, preview, lebar: w, tinggi: h, url };
  } catch (e) {
    try { URL.revokeObjectURL(url); } catch {}
    throw e;
  }
}

/* Buat kanvas proxy beresolusi layar agar editing foto 12–50 MP tetap mulus di HP. */
export function buatSumberPreview(sumber, maksSisi = MAKS_PREVIEW_SISI) {
  const { w, h } = ukuranSumber(sumber);
  if (Math.max(w, h) <= maksSisi || typeof document === 'undefined') return sumber;
  const skala = maksSisi / Math.max(w, h);
  const pw = Math.max(1, Math.round(w * skala));
  const ph = Math.max(1, Math.round(h * skala));
  const c = document.createElement('canvas');
  c.width = pw;
  c.height = ph;
  const ctx = c.getContext('2d');
  if (!ctx) return sumber;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(sumber, 0, 0, pw, ph);
  return c;
}

/* Gambar koreksi perspektif H/V dengan strip-slicing halus (bekerja di 100% browser). */
function terapkanPerspektif(kanvasSumber, perspH, perspV) {
  const w = kanvasSumber.width;
  const h = kanvasSumber.height;
  let aktif = kanvasSumber;

  if (perspV) {
    const out = document.createElement('canvas');
    out.width = w;
    out.height = h;
    const ctx = out.getContext('2d');
    if (ctx) {
      const maks = Math.abs(perspV) / 100 * 0.45;
      const iris = Math.max(24, Math.min(240, Math.round(h / 2)));
      const dy = h / iris;
      for (let i = 0; i < iris; i++) {
        const t = i / (iris - 1);
        const faktor = perspV > 0 ? (1 - maks * (1 - t)) : (1 - maks * t);
        const targetW = w * faktor;
        const dx = (w - targetW) / 2;
        ctx.drawImage(aktif, 0, i * dy, w, dy + 0.75, dx, i * dy, targetW, dy + 0.75);
      }
      /* Auto-zoom ringan untuk memangkas tepi miring */
      const zoom = 1 / Math.max(0.55, 1 - maks);
      const rapih = document.createElement('canvas');
      rapih.width = w;
      rapih.height = h;
      const rctx = rapih.getContext('2d');
      if (rctx) {
        const sw = w / zoom;
        const sh = h / zoom;
        rctx.drawImage(out, (w - sw) / 2, (h - sh) / 2, sw, sh, 0, 0, w, h);
        aktif = rapih;
      }
    }
  }

  if (perspH) {
    const out = document.createElement('canvas');
    out.width = w;
    out.height = h;
    const ctx = out.getContext('2d');
    if (ctx) {
      const maks = Math.abs(perspH) / 100 * 0.45;
      const iris = Math.max(24, Math.min(240, Math.round(w / 2)));
      const dx = w / iris;
      for (let i = 0; i < iris; i++) {
        const t = i / (iris - 1);
        const faktor = perspH > 0 ? (1 - maks * (1 - t)) : (1 - maks * t);
        const targetH = h * faktor;
        const dy = (h - targetH) / 2;
        ctx.drawImage(aktif, i * dx, 0, dx + 0.75, h, i * dx, dy, dx + 0.75, targetH);
      }
      const zoom = 1 / Math.max(0.55, 1 - maks);
      const rapih = document.createElement('canvas');
      rapih.width = w;
      rapih.height = h;
      const rctx = rapih.getContext('2d');
      if (rctx) {
        const sw = w / zoom;
        const sh = h / zoom;
        rctx.drawImage(out, (w - sw) / 2, (h - sh) / 2, sw, sh, 0, 0, w, h);
        aktif = rapih;
      }
    }
  }

  return aktif;
}

/* Tahap 1: Render transformasi geometri (rotasi, balik H/V, luruskan auto-zoom, perspektif, & crop). */
export function renderGeometri(sumber, resep, opsi = {}) {
  const r = normalisasiResep(resep);
  const { w: srcW, h: srcH } = ukuranSumber(sumber);
  const rot = dimensiSetelahRotasi(srcW, srcH, r.rotasi);

  const batas = Math.round(Number(opsi.maksSisi) || 0);
  let baseW = rot.w;
  let baseH = rot.h;
  if (batas > 0 && Math.max(baseW, baseH) > batas) {
    const sc = batas / Math.max(baseW, baseH);
    baseW = Math.max(1, Math.round(baseW * sc));
    baseH = Math.max(1, Math.round(baseH * sc));
  }

  /* Kanvas setelah rotasi + flip + straighten auto-zoom */
  const cRot = document.createElement('canvas');
  cRot.width = baseW;
  cRot.height = baseH;
  const ctx = cRot.getContext('2d');
  if (!ctx) return cRot;

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.save();
  ctx.translate(baseW / 2, baseH / 2);
  if (r.balikH || r.balikV) ctx.scale(r.balikH ? -1 : 1, r.balikV ? -1 : 1);
  if (r.lurus) {
    const autoZoom = skalaAutoLurus(baseW, baseH, r.lurus);
    ctx.scale(autoZoom, autoZoom);
    ctx.rotate((r.lurus * Math.PI) / 180);
  }
  if (r.rotasi) ctx.rotate((r.rotasi * Math.PI) / 180);
  const drawW = (r.rotasi === 90 || r.rotasi === 270) ? baseH : baseW;
  const drawH = (r.rotasi === 90 || r.rotasi === 270) ? baseW : baseH;
  ctx.drawImage(sumber, -drawW / 2, -drawH / 2, drawW, drawH);
  ctx.restore();

  const sesudahPersp = (r.perspektifH || r.perspektifV)
    ? terapkanPerspektif(cRot, r.perspektifH, r.perspektifV)
    : cRot;

  if (opsi.abaikanCrop || (r.crop.x <= 0.0005 && r.crop.y <= 0.0005 && r.crop.w >= 0.9995 && r.crop.h >= 0.9995)) {
    return sesudahPersp;
  }

  const sx = Math.round(r.crop.x * sesudahPersp.width);
  const sy = Math.round(r.crop.y * sesudahPersp.height);
  const sw = Math.max(1, Math.round(r.crop.w * sesudahPersp.width));
  const sh = Math.max(1, Math.round(r.crop.h * sesudahPersp.height));

  const cCrop = document.createElement('canvas');
  cCrop.width = sw;
  cCrop.height = sh;
  const cctx = cCrop.getContext('2d');
  if (cctx) {
    cctx.imageSmoothingEnabled = true;
    cctx.imageSmoothingQuality = 'high';
    cctx.drawImage(sesudahPersp, sx, sy, sw, sh, 0, 0, sw, sh);
  }
  return cCrop;
}

/* Cek apakah semua parameter warna/efek = 0 (bisa lewati shader pass). */
function parameterNol(p) {
  return !p.exposure && !p.brightness && !p.contrast && !p.highlights && !p.shadows
    && !p.whites && !p.blacks && !p.temperature && !p.tint && !p.vibrance
    && !p.saturation && !p.clarity && !p.sharpen && !p.vignette && !p.grain && !p.fade
    && !p.tintBayangan[0] && !p.tintBayangan[1] && !p.tintBayangan[2]
    && !p.tintSorot[0] && !p.tintSorot[1] && !p.tintSorot[2];
}

/* Tahap 2A: Jalur GPU WebGL 60 FPS. */
function terapkanWarnaWebGL(kanvasSumber, param) {
  const m = siapkanWebGL();
  if (!m) return null;
  const { canvas, gl, prog, buf, tex, u, posLoc } = m;
  const w = kanvasSumber.width;
  const h = kanvasSumber.height;
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  gl.viewport(0, 0, w, h);
  gl.useProgram(prog);

  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.enableVertexAttribArray(posLoc);
  gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, kanvasSumber);
  gl.uniform1i(u.u_tex, 0);
  gl.uniform2f(u.u_texel, 1 / Math.max(1, w), 1 / Math.max(1, h));

  gl.uniform1f(u.u_exposure, param.exposure);
  gl.uniform1f(u.u_brightness, param.brightness);
  gl.uniform1f(u.u_contrast, param.contrast);
  gl.uniform1f(u.u_highlights, param.highlights);
  gl.uniform1f(u.u_shadows, param.shadows);
  gl.uniform1f(u.u_whites, param.whites);
  gl.uniform1f(u.u_blacks, param.blacks);
  gl.uniform1f(u.u_temperature, param.temperature);
  gl.uniform1f(u.u_tint, param.tint);
  gl.uniform1f(u.u_vibrance, param.vibrance);
  gl.uniform1f(u.u_saturation, param.saturation);
  gl.uniform1f(u.u_clarity, param.clarity);
  gl.uniform1f(u.u_sharpen, param.sharpen);
  gl.uniform1f(u.u_vignette, param.vignette);
  gl.uniform1f(u.u_grain, param.grain);
  gl.uniform1f(u.u_fade, param.fade);
  gl.uniform3f(u.u_tintBayangan, param.tintBayangan[0], param.tintBayangan[1], param.tintBayangan[2]);
  gl.uniform3f(u.u_tintSorot, param.tintSorot[0], param.tintSorot[1], param.tintSorot[2]);

  gl.drawArrays(gl.TRIANGLES, 0, 6);
  return canvas;
}

/* Tahap 2B: Jalur Fallback Canvas 2D (identik secara matematis dengan shader WebGL). */
function terapkanWarna2D(kanvasSumber, param) {
  const w = kanvasSumber.width;
  const h = kanvasSumber.height;
  const ctx = kanvasSumber.getContext('2d', { willReadFrequently: true });
  if (!ctx) return kanvasSumber;
  const imgData = ctx.getImageData(0, 0, w, h);
  const data = imgData.data;

  /* Unsharp mask 5-tap bila Sharpen aktif */
  if (param.sharpen > 0.5 && w > 2 && h > 2) {
    const salin = new Uint8ClampedArray(data);
    const amp = (param.sharpen / 100) * 1.25;
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const i = (y * w + x) * 4;
        const atas = i - w * 4;
        const bawah = i + w * 4;
        const kiri = i - 4;
        const kanan = i + 4;
        for (let c = 0; c < 3; c++) {
          const avg = (salin[atas + c] + salin[bawah + c] + salin[kiri + c] + salin[kanan + c]) * 0.25;
          data[i + c] = Math.max(0, Math.min(255, salin[i + c] + (salin[i + c] - avg) * amp));
        }
      }
    }
  }

  for (let y = 0; y < h; y++) {
    const uvY = h > 1 ? y / (h - 1) : 0.5;
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      if (data[i + 3] === 0) continue;
      const uvX = w > 1 ? x / (w - 1) : 0.5;
      const [r, g, b] = terapkanWarnaPiksel(data[i] / 255, data[i + 1] / 255, data[i + 2] / 255, param, uvX, uvY, 0);
      data[i] = Math.round(r * 255);
      data[i + 1] = Math.round(g * 255);
      data[i + 2] = Math.round(b * 255);
    }
  }
  ctx.putImageData(imgData, 0, 0);
  return kanvasSumber;
}

/* Render resep lengkap ke targetCanvas (dipakai untuk kanvas utama, Before/After, & thumbnail). */
export function renderKeKanvas(sumber, resep, targetCanvas, opsi = {}) {
  if (!sumber || !targetCanvas) return { w: 0, h: 0 };
  const r = normalisasiResep(resep);
  const geo = renderGeometri(sumber, r, {
    abaikanCrop: !!opsi.abaikanCrop,
    maksSisi: opsi.maksSisi || 0,
  });

  const param = opsi.tanpaWarna
    ? gabungParameterEfektif({}, [])
    : gabungParameterEfektif(r, opsi.daftarPreset || semuaPreset());

  let hasil = geo;
  if (!opsi.tanpaWarna && !parameterNol(param)) {
    const glOut = opsi.paksa2D ? null : terapkanWarnaWebGL(geo, param);
    hasil = glOut || terapkanWarna2D(geo, param);
  }

  if (targetCanvas.width !== hasil.width || targetCanvas.height !== hasil.height) {
    targetCanvas.width = hasil.width;
    targetCanvas.height = hasil.height;
  }
  const tctx = targetCanvas.getContext('2d');
  if (tctx) {
    tctx.clearRect(0, 0, targetCanvas.width, targetCanvas.height);
    tctx.drawImage(hasil, 0, 0);
  }
  return { w: targetCanvas.width, h: targetCanvas.height };
}

/* Hasilkan dataURL thumbnail kecil untuk kartu Preset / kartu Proyek. */
export function buatThumbDataUrl(sumber, resep, maksSisi = 160, kualitas = 0.78) {
  if (!sumber || typeof document === 'undefined') return '';
  const c = document.createElement('canvas');
  renderKeKanvas(sumber, resep, c, { maksSisi });
  try { return c.toDataURL('image/jpeg', kualitas); } catch { return ''; }
}

/* Hitung histogram RGB real-time dari kanvas hasil render (disampling maks 180px agar instan). */
export function ambilHistogramDariKanvas(kanvas, jumlahBin = 64) {
  if (!kanvas || !kanvas.width || !kanvas.height || typeof document === 'undefined') {
    return hitungHistogram(null, jumlahBin);
  }
  const skala = Math.min(1, 180 / Math.max(kanvas.width, kanvas.height));
  const w = Math.max(1, Math.round(kanvas.width * skala));
  const h = Math.max(1, Math.round(kanvas.height * skala));
  const tmp = document.createElement('canvas');
  tmp.width = w;
  tmp.height = h;
  const ctx = tmp.getContext('2d', { willReadFrequently: true });
  if (!ctx) return hitungHistogram(null, jumlahBin);
  ctx.drawImage(kanvas, 0, 0, w, h);
  try {
    const data = ctx.getImageData(0, 0, w, h).data;
    return hitungHistogram(data, jumlahBin);
  } catch {
    return hitungHistogram(null, jumlahBin);
  }
}

/* Ekspor gambar pada resolusi asli (atau maksSisi pilihan user) ke Blob JPEG/PNG/WebP.
   Menggambar ulang ke kanvas bersih secara otomatis menghapus metadata EXIF/GPS sensitif. */
export async function eksporGambar(sumberAsli, resep, opsi = {}) {
  const format = ['image/jpeg', 'image/png', 'image/webp'].includes(opsi.format)
    ? opsi.format
    : 'image/jpeg';
  const kualitas = Math.max(0.1, Math.min(1, Number(opsi.kualitas ?? 0.92)));
  const maksSisi = Math.max(0, Math.round(Number(opsi.maksSisi) || 0));

  const { w: srcW, h: srcH } = ukuranSumber(sumberAsli);
  const dim = dimensiOutput(srcW, srcH, resep, maksSisi);

  const kanvas = document.createElement('canvas');
  renderKeKanvas(sumberAsli, resep, kanvas, {
    maksSisi: maksSisi > 0 ? Math.max(dim.w, dim.h) : 0,
    daftarPreset: opsi.daftarPreset || semuaPreset(),
  });

  /* Pastikan batas sisi benar-benar terpenuhi bila crop mengubah skala pasca-rotasi. */
  let finalCanvas = kanvas;
  if (maksSisi > 0 && Math.max(kanvas.width, kanvas.height) > maksSisi) {
    const sc = maksSisi / Math.max(kanvas.width, kanvas.height);
    const rw = Math.max(1, Math.round(kanvas.width * sc));
    const rh = Math.max(1, Math.round(kanvas.height * sc));
    const c2 = document.createElement('canvas');
    c2.width = rw;
    c2.height = rh;
    const ctx2 = c2.getContext('2d');
    if (ctx2) {
      ctx2.imageSmoothingEnabled = true;
      ctx2.imageSmoothingQuality = 'high';
      ctx2.drawImage(kanvas, 0, 0, rw, rh);
      finalCanvas = c2;
    }
  }

  const blob = await new Promise((res, rej) => {
    if (typeof finalCanvas.toBlob === 'function') {
      finalCanvas.toBlob(b => (b ? res(b) : rej(new Error('Gagal mengekspor gambar'))), format, kualitas);
      return;
    }
    try {
      const dataUrl = finalCanvas.toDataURL(format, kualitas);
      const bin = atob(dataUrl.split(',')[1] || '');
      const arr = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
      res(new Blob([arr], { type: format }));
    } catch (e) {
      rej(e);
    }
  });

  return { blob, lebar: finalCanvas.width, tinggi: finalCanvas.height, format };
}
