/* Mesin Render Studio Foto (Fase 1 + Fase 2):
   - Tahap 1: Geometri (rotasi, balik H/V, luruskan auto-zoom, perspektif H/V, crop)
   - Tahap 2: Warna GPU WebGL 60 FPS (atau fallback Canvas 2D identik):
              16 slider cahaya/warna/detail + preset split-tint +
              HSL 8-saluran + Split Toning Color Grading + Tone Curve 256-LUT
   - Tahap 3: Alat Kreatif & Privasi (Sensor Mosaic/Blur, Kuas, Panah, Kotak, Lingkaran)
   - Tahap 4: Lapisan Teks & Tipografi (font, latar, outline, bayangan, spasi, rotasi)
   - Tahap 5: Bingkai Estetik (Polos, Polaroid + caption, Rasio sosial tanpa potong, latar buram)
   - Plus: Render Kolase Multi-Foto (2–6 foto) & Ekspor Resolusi Penuh. */

import {
  HSL_SALURAN, FONT_TEKS, GRADIEN_BINGKAI, GRADIEN_TEKS,
  normalisasiResep, dimensiSetelahRotasi, skalaAutoLurus, dimensiOutput,
  gabungParameterEfektif, terapkanWarnaPiksel, hitungHistogram,
  bangunLutGabunganKurva, hslKeRgb, hitungGeometriBingkai, ekstrakPaletWarna,
  daftarSlotScrapbook, maskerPunyaEdit, adaEfekAktif, adaWatermarkAktif,
  adaKeystoneAktif, adaLensaAktif, jepit,
} from './logika.js?v=20261216003849';
import { semuaPreset } from './preset.js?v=20261216003849';
import { ambilLut, terapkanLutKeKanvas } from './lut.js?v=20261216003849';
import { terapkanOptikBioskop, adaOptikBioskopAktif } from './optik-bioskop.js?v=20261216003849';
import {
  hitungStatistikLab, terapkanMatchColorData, terapkanChromaKeyData,
  terapkanScanDokumenData, deteksiWarnaTepiHex, terapkanKeystoneKeKanvas,
} from './alat-cerdas.js?v=20261216003849';
import {
  terapkanDehazeData, terapkanDenoiseBilateralData, terapkanSharpenProData,
  terapkanDistorsiLensaKeKanvas, terapkanDefringeData, terapkanOverlayClippingData,
  parseHexRgb, hitungBobotMaskerRentang, terapkanRetouchProData, terapkanLiquifyKeKanvas,
} from './darkroom-pro.js?v=20261216003849';
import {
  adaMaskerLapisan, buatKanvasLapisanBermasker,
  adalahJenisMockup, gambarLatarMeshNoise, gambarMockupBingkai,
  gambarOutpaintFill, cariFontKustom,
} from './desain-pro.js?v=20261216003849';
import { gambarAnotasiModern } from './produksi-pro.js?v=20261216003849';
import {
  terapkanLatarAiSubjek, ambilBobotMaskerSubjek, gambarTeksDenganDepthSubjek,
} from './ai-subjek.js?v=20261216003849';
import { terapkanPotretAi } from './ai-wajah-objek.js?v=20261216003849';
import {
  terapkanMagicEraserData, terapkanFotoMalamAi, terapkanRestorasiWajahAi,
} from './ai-restorasi.js?v=20261216003849';
import {
  ambilBobotMaskerLangit, terapkanDepth3dAi, terapkanLangitAi,
  terapkanPewarnaBwAi, terapkanGayaIlustrasiAi,
} from './ai-kreatif.js?v=20261216003849';
import {
  terapkanPointColorData, terapkanHalationData,
  terapkanGrainFilmOrganikData, terapkanFrequencySeparationData,
} from './film-darkroom.js?v=20261216003849';
import {
  adaGayaLayerAktif, terapkanGayaLayerKeKanvas,
  adaWarpLayerAktif, renderLayerTerwarp,
  terapkanAdjustmentLayerData,
} from './komposit-pro.js?v=20261216003849';
import {
  terapkanRelight3dData, terapkanMotionDeblurData, terapkanAntiGlareDanMoireData,
} from './ai-lanjut.js?v=20261216003849';
import { terapkanSoftProofCmykData } from './produksi-cetak.js?v=20261216003849';

export const MAKS_PREVIEW_SISI = 1440;
export const MAKS_DRAFT_SISI = 640;
export const MAKS_DRAFT_CPU_SISI = 480;

const _hslUploadBuf = new Float32Array(24);
let _cacheGeo = null;
let _kanvasKerjaGl = null;
let _geoVersi = 0;

function pastikanKanvasKerja(w, h) {
  if (typeof document === 'undefined') return null;
  if (!_kanvasKerjaGl) _kanvasKerjaGl = document.createElement('canvas');
  if (_kanvasKerjaGl.width !== w || _kanvasKerjaGl.height !== h) {
    _kanvasKerjaGl.width = w;
    _kanvasKerjaGl.height = h;
  }
  return _kanvasKerjaGl;
}

export function lepasCacheRender() {
  _cacheGeo = null;
  _kanvasKerjaGl = null;
  if (glMesin) {
    glMesin.texKey = '';
    glMesin.texW = 0;
    glMesin.texH = 0;
    glMesin.lutSig = '';
    glMesin.fboReady = false;
  }
}

const VERT_SRC = `
attribute vec2 a_pos;
varying vec2 v_uv;
void main() {
  v_uv = vec2(a_pos.x * 0.5 + 0.5, 0.5 - a_pos.y * 0.5);
  gl_Position = vec4(a_pos, 0.0, 1.0);
}`;

const FRAG_SRC = `
precision highp float;
uniform sampler2D u_tex;
uniform sampler2D u_kurvaLut;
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
uniform float u_kurvaAktif;
uniform float u_hslAktif;
uniform vec3 u_hsl[8];
uniform float u_gradeAktif;
uniform vec4 u_gradeBay;
uniform vec4 u_gradeTeng;
uniform vec4 u_gradeSor;
uniform float u_gradeImbang;
uniform float u_dither;
varying vec2 v_uv;

float luma709(vec3 c) {
  return dot(c, vec3(0.2126, 0.7152, 0.0722));
}

float amanPow(float base, float exp) {
  return pow(max(base, 0.0001), exp);
}

vec3 rgb2hsl(vec3 c) {
  float mx = max(c.r, max(c.g, c.b));
  float mn = min(c.r, min(c.g, c.b));
  float l = (mx + mn) * 0.5;
  float d = mx - mn;
  if (d < 0.0001) return vec3(0.0, 0.0, l);
  float s = l > 0.5 ? d / max(0.0001, 2.0 - mx - mn) : d / max(0.0001, mx + mn);
  float h = 0.0;
  if (mx == c.r) h = (c.g - c.b) / d + (c.g < c.b ? 6.0 : 0.0);
  else if (mx == c.g) h = (c.b - c.r) / d + 2.0;
  else h = (c.r - c.g) / d + 4.0;
  return vec3(h * 60.0, s, l);
}

float hue2rgb(float p, float q, float t) {
  float u = t;
  if (u < 0.0) u += 1.0;
  if (u > 1.0) u -= 1.0;
  if (u < 0.1666667) return p + (q - p) * 6.0 * u;
  if (u < 0.5) return q;
  if (u < 0.6666667) return p + (q - p) * (0.6666667 - u) * 6.0;
  return p;
}

vec3 hsl2rgb(vec3 hsl) {
  float h = mod(hsl.x, 360.0) / 360.0;
  if (h < 0.0) h += 1.0;
  float s = clamp(hsl.y, 0.0, 1.0);
  float l = clamp(hsl.z, 0.0, 1.0);
  if (s < 0.0001) return vec3(l);
  float q = l < 0.5 ? l * (1.0 + s) : l + s - l * s;
  float p = 2.0 * l - q;
  return vec3(
    hue2rgb(p, q, h + 0.3333333),
    hue2rgb(p, q, h),
    hue2rgb(p, q, h - 0.3333333)
  );
}

vec3 terapkanHsl(vec3 c) {
  vec3 hsl = rgb2hsl(clamp(c, 0.0, 1.0));
  if (hsl.y < 0.015) return c;
  float sudut[8];
  sudut[0] = 0.0;   sudut[1] = 30.0;  sudut[2] = 60.0;  sudut[3] = 120.0;
  sudut[4] = 180.0; sudut[5] = 225.0; sudut[6] = 275.0; sudut[7] = 320.0;
  float dh = 0.0;
  float ds = 0.0;
  float dl = 0.0;
  for (int i = 0; i < 8; i++) {
    vec3 adj = u_hsl[i];
    if (abs(adj.x) + abs(adj.y) + abs(adj.z) < 0.001) continue;
    float diff = abs(hsl.x - sudut[i]);
    if (diff > 180.0) diff = 360.0 - diff;
    float lebar = (i == 1 || i == 2) ? 34.0 : 46.0;
    if (diff < lebar) {
      float t = 1.0 - diff / lebar;
      float w = t * t * (3.0 - 2.0 * t);
      dh += (adj.x / 100.0) * 32.0 * w;
      ds += (adj.y / 100.0) * w;
      dl += (adj.z / 100.0) * 0.35 * w;
    }
  }
  hsl.x = mod(hsl.x + dh + 360.0, 360.0);
  hsl.y = clamp(hsl.y * (1.0 + ds), 0.0, 1.0);
  hsl.z = clamp(hsl.z + dl * min(1.0, hsl.y * 2.2), 0.0, 1.0);
  return hsl2rgb(hsl);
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
    if (u_sharpen > 0.001) c += detail * (u_sharpen / 100.0) * 1.45;
    if (abs(u_clarity) > 0.001) {
      float lm0 = clamp(luma709(c), 0.0, 1.0);
      c += detail * (u_clarity / 100.0) * 0.85 * (4.0 * lm0 * (1.0 - lm0));
    }
  }

  if (abs(u_exposure) > 0.001) c *= pow(2.0, (u_exposure / 100.0) * 1.6);
  if (abs(u_brightness) > 0.001) c += (u_brightness / 100.0) * 0.28;

  if (abs(u_temperature) > 0.001 || abs(u_tint) > 0.001) {
    float t = u_temperature / 100.0;
    float ti = u_tint / 100.0;
    c.r += t * 0.16 + ti * 0.08;
    c.g += -ti * 0.10;
    c.b += -t * 0.16 + ti * 0.08;
  }

  float lm = clamp(luma709(c), 0.0, 1.0);
  if (abs(u_shadows) > 0.001) c += (u_shadows / 100.0) * 0.42 * (1.0 - lm) * (1.0 - lm);
  if (abs(u_highlights) > 0.001) c += (u_highlights / 100.0) * 0.42 * lm * lm;
  if (abs(u_blacks) > 0.001) c += (u_blacks / 100.0) * 0.25 * amanPow(1.0 - lm, 3.0);
  if (abs(u_whites) > 0.001) c += (u_whites / 100.0) * 0.25 * amanPow(lm, 3.0);

  if (abs(u_contrast) > 0.001) {
    float k = u_contrast / 100.0;
    float faktor = k >= 0.0 ? (1.0 + k * 0.85) : (1.0 + k * 0.65);
    c = (c - 0.5) * faktor + 0.5;
  }

  if (abs(u_clarity) > 0.001) {
    float l2 = clamp(luma709(c), 0.0, 1.0);
    c += (c - 0.5) * (u_clarity / 100.0) * 0.22 * (4.0 * l2 * (1.0 - l2));
  }

  if (dot(abs(u_tintBayangan), vec3(1.0)) > 0.0001) c += u_tintBayangan * amanPow(1.0 - lm, 1.8);
  if (dot(abs(u_tintSorot), vec3(1.0)) > 0.0001) c += u_tintSorot * amanPow(lm, 1.8);

  /* Fase 2: HSL 8-Saluran */
  if (u_hslAktif > 0.5) c = terapkanHsl(c);

  /* Fase 2: Split Toning / Color Grading */
  if (u_gradeAktif > 0.5) {
    float gl = clamp(luma709(c), 0.0, 1.0);
    float piv = clamp(0.5 - (u_gradeImbang / 100.0) * 0.25, 0.2, 0.8);
    float wBay = amanPow(clamp(1.0 - gl / max(0.05, piv), 0.0, 1.0), 1.5);
    float wSor = amanPow(clamp((gl - piv) / max(0.05, 1.0 - piv), 0.0, 1.0), 1.5);
    float wTeng = clamp(1.0 - wBay - wSor, 0.0, 1.0);
    c += (u_gradeBay.rgb - 0.5) * u_gradeBay.a * 0.26 * wBay;
    c += (u_gradeTeng.rgb - 0.5) * u_gradeTeng.a * 0.26 * wTeng;
    c += (u_gradeSor.rgb - 0.5) * u_gradeSor.a * 0.26 * wSor;
  }

  if (abs(u_vibrance) > 0.001) {
    float mx = max(c.r, max(c.g, c.b));
    float mn = min(c.r, min(c.g, c.b));
    float avg = (c.r + c.g + c.b) / 3.0;
    c += (c - avg) * (u_vibrance / 100.0) * (1.0 - min(1.0, mx - mn)) * 0.9;
  }

  if (abs(u_saturation) > 0.001) {
    float gray = luma709(c);
    c = mix(vec3(gray), c, 1.0 + (u_saturation / 100.0));
  }

  /* Fase 2: Tone Curve 256-LUT */
  if (u_kurvaAktif > 0.5) {
    vec3 cl = clamp(c, 0.0, 1.0);
    c.r = texture2D(u_kurvaLut, vec2((cl.r * 255.0 + 0.5) / 256.0, 0.5)).r;
    c.g = texture2D(u_kurvaLut, vec2((cl.g * 255.0 + 0.5) / 256.0, 0.5)).g;
    c.b = texture2D(u_kurvaLut, vec2((cl.b * 255.0 + 0.5) / 256.0, 0.5)).b;
  }

  if (u_fade > 0.001) {
    float lift = (u_fade / 100.0) * 0.18;
    c = c * (1.0 - lift * 0.65) + lift;
  }

  if (abs(u_vignette) > 0.001) {
    vec2 d = v_uv - vec2(0.5);
    float mask = clamp((length(d) * 1.4142 - 0.35) / 0.75, 0.0, 1.0);
    c += (u_vignette / 100.0) * mask * mask * 0.85;
  }

  if (u_grain > 0.001) {
    float n = fract(sin(dot(v_uv * vec2(1298.98, 7823.3), vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
    c += n * (u_grain / 100.0) * 0.16;
  }

  /* F7.15: Sub-LSB Triangular Dithering halus mencegah color banding pada gradasi langit/kulit */
  if (u_dither > 0.5) {
    float d1 = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
    float d2 = fract(sin(dot(gl_FragCoord.xy + vec2(37.0, 17.0), vec2(12.9898, 78.233))) * 43758.5453);
    c += (d1 - d2) / 255.0;
  }

  gl_FragColor = vec4(clamp(c, 0.0, 1.0), smp.a);
}`;

/* F7.15 · Shader Pass-2 WebGL2 16-bit Float -> Layar dengan Triangular Dithering bebas banding */
const FRAG_DITHER_SRC = `
precision highp float;
varying vec2 v_uv;
uniform sampler2D u_tex;
void main() {
  vec4 smp = texture2D(u_tex, vec2(v_uv.x, 1.0 - v_uv.y));
  float d1 = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
  float d2 = fract(sin(dot(gl_FragCoord.xy + vec2(37.0, 17.0), vec2(12.9898, 78.233))) * 43758.5453);
  vec3 c = clamp(smp.rgb + (d1 - d2) / 255.0, 0.0, 1.0);
  gl_FragColor = vec4(c, smp.a);
}`;

let glMesin = null;
let glGagal = false;

function siapkanWebGL() {
  if (glGagal || typeof document === 'undefined') return null;
  if (glMesin && !glMesin.gl.isContextLost()) return glMesin;
  try {
    const canvas = document.createElement('canvas');
    const opsiGl = { preserveDrawingBuffer: true, premultipliedAlpha: false, antialias: false, powerPreference: 'high-performance' };
    let gl = canvas.getContext('webgl2', opsiGl);
    let versi = gl ? 'WebGL2' : '';
    if (!gl) {
      gl = canvas.getContext('webgl', opsiGl) || canvas.getContext('experimental-webgl', opsiGl);
      if (gl) versi = 'WebGL1';
    }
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
    const buatProgram = (vSrc, fSrc) => {
      const vs = kompilasi(gl.VERTEX_SHADER, vSrc);
      const fs = kompilasi(gl.FRAGMENT_SHADER, fSrc);
      if (!vs || !fs) return null;
      const p = gl.createProgram();
      gl.attachShader(p, vs);
      gl.attachShader(p, fs);
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return null;
      return p;
    };

    const prog = buatProgram(VERT_SRC, FRAG_SRC);
    if (!prog) { glGagal = true; return null; }

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);

    const buatTex = (filter = gl.LINEAR) => {
      const t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
      return t;
    };
    const tex = buatTex(gl.LINEAR);
    const texLut = buatTex(gl.LINEAR);
    /* Inisialisasi 1×1 piksel valid agar sampler u_kurvaLut selalu complete pada WebGL2 strict */
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));

    /* F7.15 · Aktifkan Framebuffer 16-bit Float (RGBA16F) pada WebGL2 bila didukung GPU.
       WAJIB gl.NEAREST karena RGBA16F di GPU mobile (Mali/Adreno) tidak mendukung gl.LINEAR
       tanpa OES_texture_half_float_linear (bila LINEAR, tekstur menjadi incomplete -> hitam!). */
    let float16 = false;
    let fbo16 = null, texFbo16 = null, progDither = null, uDitherTex = null, posDitherLoc = -1;
    if (versi === 'WebGL2' && gl.RGBA16F && gl.HALF_FLOAT) {
      const extF16 = gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float');
      if (extF16) {
        const pd = buatProgram(VERT_SRC, FRAG_DITHER_SRC);
        if (pd) {
          texFbo16 = buatTex(gl.NEAREST);
          fbo16 = gl.createFramebuffer();
          progDither = pd;
          uDitherTex = gl.getUniformLocation(pd, 'u_tex');
          posDitherLoc = gl.getAttribLocation(pd, 'a_pos');
          float16 = true;
        }
      }
    }
    gl.bindTexture(gl.TEXTURE_2D, null);
    gl.disable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);

    const maxTex = (typeof gl.getParameter === 'function' ? gl.getParameter(gl.MAX_TEXTURE_SIZE) : 0) || 4096;

    const u = {};
    for (const nama of [
      'u_tex', 'u_kurvaLut', 'u_texel', 'u_exposure', 'u_brightness', 'u_contrast',
      'u_highlights', 'u_shadows', 'u_whites', 'u_blacks',
      'u_temperature', 'u_tint', 'u_vibrance', 'u_saturation',
      'u_clarity', 'u_sharpen', 'u_vignette', 'u_grain', 'u_fade',
      'u_tintBayangan', 'u_tintSorot', 'u_kurvaAktif',
      'u_hslAktif', 'u_hsl', 'u_gradeAktif',
      'u_gradeBay', 'u_gradeTeng', 'u_gradeSor', 'u_gradeImbang', 'u_dither',
    ]) {
      u[nama] = gl.getUniformLocation(prog, nama);
    }

    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); glMesin = null; });
    glMesin = {
      canvas, gl, versi, float16, maxTex,
      prog, buf, tex, texLut, u, posLoc: gl.getAttribLocation(prog, 'a_pos'),
      fbo16, texFbo16, fboW: 0, fboH: 0, fboReady: false, progDither, uDitherTex, posDitherLoc,
      texKey: '', texW: 0, texH: 0, lutSig: '',
    };
    return glMesin;
  } catch {
    glGagal = true;
    return null;
  }
}

export function dukungWebGL() { return !!siapkanWebGL(); }

export function infoPipelineGpu() {
  const m = siapkanWebGL();
  if (!m) return { versi: 'CPU-2D', float16: false, siap: false };
  return { versi: m.versi, float16: !!m.float16, siap: true };
}

export function ukuranSumber(sumber) {
  if (!sumber) return { w: 1, h: 1 };
  const w = sumber.naturalWidth || sumber.videoWidth || sumber.width || 1;
  const h = sumber.naturalHeight || sumber.videoHeight || sumber.height || 1;
  return { w: Math.max(1, Math.round(w)), h: Math.max(1, Math.round(h)) };
}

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
    if (typeof img.decode === 'function') {
      try { await img.decode(); } catch { /* tetap lanjut bila onload sudah selesai */ }
    }
    const { w, h } = ukuranSumber(img);
    const preview = buatSumberPreview(img, MAKS_PREVIEW_SISI);
    return { asli: img, preview, lebar: w, tinggi: h, url };
  } catch (e) {
    try { URL.revokeObjectURL(url); } catch {}
    throw e;
  }
}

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

function terapkanPerspektif(kanvasSumber, perspH, perspV) {
  const w = kanvasSumber.width;
  const h = kanvasSumber.height;
  let aktif = kanvasSumber;

  if (perspV) {
    const out = document.createElement('canvas');
    out.width = w; out.height = h;
    const ctx = out.getContext('2d');
    if (ctx) {
      const maks = Math.abs(perspV) / 100 * 0.45;
      const iris = Math.max(24, Math.min(240, Math.round(h / 2)));
      const dy = h / iris;
      for (let i = 0; i < iris; i++) {
        const t = i / (iris - 1);
        const faktor = perspV > 0 ? (1 - maks * (1 - t)) : (1 - maks * t);
        const targetW = w * faktor;
        ctx.drawImage(aktif, 0, i * dy, w, dy + 0.75, (w - targetW) / 2, i * dy, targetW, dy + 0.75);
      }
      const zoom = 1 / Math.max(0.55, 1 - maks);
      const rapih = document.createElement('canvas');
      rapih.width = w; rapih.height = h;
      const rctx = rapih.getContext('2d');
      if (rctx) {
        const sw = w / zoom, sh = h / zoom;
        rctx.drawImage(out, (w - sw) / 2, (h - sh) / 2, sw, sh, 0, 0, w, h);
        aktif = rapih;
      }
    }
  }

  if (perspH) {
    const out = document.createElement('canvas');
    out.width = w; out.height = h;
    const ctx = out.getContext('2d');
    if (ctx) {
      const maks = Math.abs(perspH) / 100 * 0.45;
      const iris = Math.max(24, Math.min(240, Math.round(w / 2)));
      const dx = w / iris;
      for (let i = 0; i < iris; i++) {
        const t = i / (iris - 1);
        const faktor = perspH > 0 ? (1 - maks * (1 - t)) : (1 - maks * t);
        const targetH = h * faktor;
        ctx.drawImage(aktif, i * dx, 0, dx + 0.75, h, i * dx, (h - targetH) / 2, dx + 0.75, targetH);
      }
      const zoom = 1 / Math.max(0.55, 1 - maks);
      const rapih = document.createElement('canvas');
      rapih.width = w; rapih.height = h;
      const rctx = rapih.getContext('2d');
      if (rctx) {
        const sw = w / zoom, sh = h / zoom;
        rctx.drawImage(out, (w - sw) / 2, (h - sh) / 2, sw, sh, 0, 0, w, h);
        aktif = rapih;
      }
    }
  }
  return aktif;
}

export function renderGeometri(sumber, resep, opsi = {}) {
  const r = opsi._sudahNormal ? resep : normalisasiResep(resep);
  const { w: srcW, h: srcH } = ukuranSumber(sumber);
  const rot = dimensiSetelahRotasi(srcW, srcH, r.rotasi);

  const batas = Math.round(Number(opsi.maksSisi) || 0);
  let baseW = rot.w, baseH = rot.h;
  if (batas > 0 && Math.max(baseW, baseH) > batas) {
    const sc = batas / Math.max(baseW, baseH);
    baseW = Math.max(1, Math.round(baseW * sc));
    baseH = Math.max(1, Math.round(baseH * sc));
  }

  const cRot = document.createElement('canvas');
  cRot.width = baseW; cRot.height = baseH;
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
  cCrop.width = sw; cCrop.height = sh;
  const cctx = cCrop.getContext('2d');
  if (cctx) {
    cctx.imageSmoothingEnabled = true;
    cctx.imageSmoothingQuality = 'high';
    cctx.drawImage(sesudahPersp, sx, sy, sw, sh, 0, 0, sw, sh);
  }
  return cCrop;
}

function parameterNol(p) {
  return !p.exposure && !p.brightness && !p.contrast && !p.highlights && !p.shadows
    && !p.whites && !p.blacks && !p.temperature && !p.tint && !p.vibrance
    && !p.saturation && !p.clarity && !p.sharpen && !p.vignette && !p.grain && !p.fade
    && !p.tintBayangan[0] && !p.tintBayangan[1] && !p.tintBayangan[2]
    && !p.tintSorot[0] && !p.tintSorot[1] && !p.tintSorot[2]
    && !p.kurvaAktif && !p.hslAktif && !p.gradingAktif
    && !p.duotone && !p.channelMix
    && !p.kalibrasiAktif && !p.bwAktif;
}

function tandaTanganKurva(kurva) {
  if (!kurva) return '';
  return JSON.stringify(kurva);
}

function terapkanWarnaWebGL(kanvasSumber, param, opsiGl = {}) {
  const m = siapkanWebGL();
  if (!m) return null;
  const { canvas, gl, prog, buf, tex, texLut, u, posLoc } = m;
  const w = kanvasSumber.width, h = kanvasSumber.height;
  if (!w || !h || w > m.maxTex || h > m.maxTex) return null;
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.viewport(0, 0, w, h);
  gl.useProgram(prog);

  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.enableVertexAttribArray(posLoc);
  gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, tex);
  const texKey = opsiGl.texKey || '';
  if (!texKey || m.texKey !== texKey || m.texW !== w || m.texH !== h) {
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, kanvasSumber);
    m.texKey = texKey;
    m.texW = w;
    m.texH = h;
  }
  gl.uniform1i(u.u_tex, 0);

  /* Upload 256×1 Tone Curve LUT texture hanya saat titik kurva berubah */
  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D, texLut);
  if (param.kurvaAktif) {
    const lutSig = tandaTanganKurva(param.kurva);
    if (m.lutSig !== lutSig) {
      const lutData = bangunLutGabunganKurva(param.kurva);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, lutData);
      m.lutSig = lutSig;
    }
  }
  gl.uniform1i(u.u_kurvaLut, 1);
  gl.uniform1f(u.u_kurvaAktif, param.kurvaAktif ? 1 : 0);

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

  /* HSL 8-saluran — gunakan ulang buffer Float32Array tanpa alokasi GC per frame */
  gl.uniform1f(u.u_hslAktif, param.hslAktif ? 1 : 0);
  if (param.hslAktif) {
    for (let i = 0; i < 8; i++) {
      const a = param.hsl[HSL_SALURAN[i].id];
      _hslUploadBuf[i * 3] = a ? a.h : 0;
      _hslUploadBuf[i * 3 + 1] = a ? a.s : 0;
      _hslUploadBuf[i * 3 + 2] = a ? a.l : 0;
    }
    gl.uniform3fv(u.u_hsl, _hslUploadBuf);
  }

  /* Split Toning / Color Grading */
  gl.uniform1f(u.u_gradeAktif, param.gradingAktif ? 1 : 0);
  if (param.gradingAktif) {
    const g = param.grading;
    const z4 = z => {
      const [r, gr, b] = hslKeRgb(z.h, 1, 0.5);
      return [r, gr, b, z.s / 100];
    };
    const bay = z4(g.bayangan), teng = z4(g.tengah), sor = z4(g.sorot);
    gl.uniform4f(u.u_gradeBay, bay[0], bay[1], bay[2], bay[3]);
    gl.uniform4f(u.u_gradeTeng, teng[0], teng[1], teng[2], teng[3]);
    gl.uniform4f(u.u_gradeSor, sor[0], sor[1], sor[2], sor[3]);
    gl.uniform1f(u.u_gradeImbang, g.imbang);
  }

  /* F7.15 · WebGL2 16-bit Float Render Target (RGBA16F) -> Pass-2 Dither ke Layar.
     Lewati double-pass saat draft seretan slider agar 60 FPS ringan di GPU mobile;
     status FBO & getError hanya diperiksa ulang ketika ukuran berubah (cegah stall GPU). */
  if (!opsiGl.skipFloat16 && m.float16 && m.fbo16 && m.texFbo16 && m.progDither) {
    if (m.fboW !== w || m.fboH !== h || !m.fboReady) {
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, m.texFbo16);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
      gl.bindTexture(gl.TEXTURE_2D, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, m.fbo16);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, m.texFbo16, 0);
      m.fboW = w; m.fboH = h;
      m.fboReady = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    } else {
      gl.bindFramebuffer(gl.FRAMEBUFFER, m.fbo16);
    }
    if (m.fboReady) {
      gl.uniform1f(u.u_dither, 0.0);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
      const err1 = typeof gl.getError === 'function' ? gl.getError() : 0;
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      if (err1 === 0) {
        gl.useProgram(m.progDither);
        gl.bindBuffer(gl.ARRAY_BUFFER, buf);
        gl.enableVertexAttribArray(m.posDitherLoc);
        gl.vertexAttribPointer(m.posDitherLoc, 2, gl.FLOAT, false, 0, 0);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, m.texFbo16);
        gl.uniform1i(m.uDitherTex, 0);
        gl.drawArrays(gl.TRIANGLES, 0, 6);
        gl.bindTexture(gl.TEXTURE_2D, null);
        return canvas;
      }
      m.float16 = false;
      m.fboReady = false;
      gl.useProgram(prog);
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.enableVertexAttribArray(posLoc);
      gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, tex);
    } else {
      m.float16 = false;
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }
  }

  gl.uniform1f(u.u_dither, 1.0);
  gl.drawArrays(gl.TRIANGLES, 0, 6);
  return canvas;
}

function terapkanWarna2D(kanvasSumber, param) {
  const w = kanvasSumber.width, h = kanvasSumber.height;
  const ctx = kanvasSumber.getContext('2d', { willReadFrequently: true });
  if (!ctx) return kanvasSumber;
  const imgData = ctx.getImageData(0, 0, w, h);
  const data = imgData.data;

  if (param.sharpen > 0.5 && !param._pakaiSharpenPro && w > 2 && h > 2) {
    const salin = new Uint8ClampedArray(data);
    const amp = (param.sharpen / 100) * 1.25;
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const i = (y * w + x) * 4;
        for (let c = 0; c < 3; c++) {
          const avg = (salin[i - w * 4 + c] + salin[i + w * 4 + c] + salin[i - 4 + c] + salin[i + 4 + c]) * 0.25;
          data[i + c] = Math.max(0, Math.min(255, salin[i + c] + (salin[i + c] - avg) * amp));
        }
      }
    }
  }

  const lutKurva = param.kurvaAktif ? bangunLutGabunganKurva(param.kurva) : null;
  const pakaiJalurCepat = !param.kalibrasiAktif && !param.hslAktif && !param.gradingAktif
    && !param.channelMix && !param.duotone && !param.bwAktif;

  if (pakaiJalurCepat) {
    /* Jalur skalar tanpa alokasi array per piksel (4-6x lebih cepat untuk slider Light/Color/Tone di CPU 2D). */
    const adaExp = !!param.exposure;
    const ev = adaExp ? Math.pow(2, (param.exposure / 100) * 1.6) : 1;
    const br = param.brightness ? (param.brightness / 100) * 0.28 : 0;
    const t = (param.temperature || 0) / 100;
    const ti = (param.tint || 0) / 100;
    const adaTemp = !!(t || ti);
    const dR = t * 0.16 + ti * 0.08;
    const dG = -ti * 0.10;
    const dB = -t * 0.16 + ti * 0.08;
    const shK = param.shadows ? (param.shadows / 100) * 0.42 : 0;
    const hiK = param.highlights ? (param.highlights / 100) * 0.42 : 0;
    const blK = param.blacks ? (param.blacks / 100) * 0.25 : 0;
    const whK = param.whites ? (param.whites / 100) * 0.25 : 0;
    const adaCon = !!param.contrast;
    const conF = adaCon ? (param.contrast >= 0 ? 1 + (param.contrast / 100) * 0.85 : 1 + (param.contrast / 100) * 0.65) : 1;
    const clK = param.clarity ? (param.clarity / 100) * 0.28 * 4 : 0;
    const tb = param.tintBayangan;
    const adaTb = !!(tb && (tb[0] || tb[1] || tb[2]));
    const ts = param.tintSorot;
    const adaTs = !!(ts && (ts[0] || ts[1] || ts[2]));
    const vibK = param.vibrance ? (param.vibrance / 100) * 0.9 : 0;
    const adaSat = !!param.saturation;
    const satF = adaSat ? 1 + (param.saturation / 100) : 1;
    const adaFade = !!param.fade;
    const fadeLift = adaFade ? (param.fade / 100) * 0.18 : 0;
    const fadeSkala = adaFade ? 1 - fadeLift * 0.65 : 1;
    const vigK = param.vignette ? (param.vignette / 100) * 0.85 : 0;
    const grainAmp = param.grain ? (param.grain / 100) * 0.16 : 0;
    const inv255 = 1 / 255;
    const invHm = h > 1 ? 1 / (h - 1) : 0;
    const invWm = w > 1 ? 1 / (w - 1) : 0;

    for (let y = 0; y < h; y++) {
      const uvY = h > 1 ? y * invHm : 0.5;
      const dy = uvY - 0.5;
      const dy2 = dy * dy;
      const rowOff = y * w * 4;
      for (let x = 0; x < w; x++) {
        const i = rowOff + x * 4;
        if (data[i + 3] === 0) continue;
        let r = data[i] * inv255;
        let g = data[i + 1] * inv255;
        let b = data[i + 2] * inv255;

        if (adaExp) { r *= ev; g *= ev; b *= ev; }
        if (br) { r += br; g += br; b += br; }
        if (adaTemp) { r += dR; g += dG; b += dB; }

        if (shK || hiK || blK || whK || adaTb || adaTs) {
          let lm = 0.2126 * r + 0.7152 * g + 0.0722 * b;
          if (lm < 0) lm = 0; else if (lm > 1) lm = 1;
          const inv = 1 - lm;
          let d = 0;
          if (shK) d += shK * inv * inv;
          if (hiK) d += hiK * lm * lm;
          if (blK) d += blK * inv * inv * inv;
          if (whK) d += whK * lm * lm * lm;
          if (d) { r += d; g += d; b += d; }
          if (adaTb) {
            const m = Math.pow(inv > 0.0001 ? inv : 0.0001, 1.8);
            r += tb[0] * m; g += tb[1] * m; b += tb[2] * m;
          }
          if (adaTs) {
            const m = Math.pow(lm > 0.0001 ? lm : 0.0001, 1.8);
            r += ts[0] * m; g += ts[1] * m; b += ts[2] * m;
          }
        }

        if (adaCon) {
          r = (r - 0.5) * conF + 0.5;
          g = (g - 0.5) * conF + 0.5;
          b = (b - 0.5) * conF + 0.5;
        }

        if (clK) {
          let l2 = 0.2126 * r + 0.7152 * g + 0.0722 * b;
          if (l2 < 0) l2 = 0; else if (l2 > 1) l2 = 1;
          const ck = clK * l2 * (1 - l2);
          r += (r - 0.5) * ck; g += (g - 0.5) * ck; b += (b - 0.5) * ck;
        }

        if (vibK) {
          const mx = r > g ? (r > b ? r : b) : (g > b ? g : b);
          const mn = r < g ? (r < b ? r : b) : (g < b ? g : b);
          const avg = (r + g + b) * 0.3333333333333333;
          const dif = mx - mn;
          const bobot = vibK * (1 - (dif < 1 ? dif : 1));
          r += (r - avg) * bobot; g += (g - avg) * bobot; b += (b - avg) * bobot;
        }

        if (adaSat) {
          const gray = 0.2126 * r + 0.7152 * g + 0.0722 * b;
          r = gray + (r - gray) * satF;
          g = gray + (g - gray) * satF;
          b = gray + (b - gray) * satF;
        }

        if (lutKurva) {
          const ir = Math.round((r < 0 ? 0 : (r > 1 ? 1 : r)) * 255);
          const ig = Math.round((g < 0 ? 0 : (g > 1 ? 1 : g)) * 255);
          const ib = Math.round((b < 0 ? 0 : (b > 1 ? 1 : b)) * 255);
          r = lutKurva[ir * 4] * inv255;
          g = lutKurva[ig * 4 + 1] * inv255;
          b = lutKurva[ib * 4 + 2] * inv255;
        }

        if (adaFade) {
          r = r * fadeSkala + fadeLift;
          g = g * fadeSkala + fadeLift;
          b = b * fadeSkala + fadeLift;
        }

        if (vigK || grainAmp) {
          const uvX = w > 1 ? x * invWm : 0.5;
          if (vigK) {
            const dx = uvX - 0.5;
            let mask = (Math.sqrt(dx * dx + dy2) * 1.4142 - 0.35) / 0.75;
            if (mask < 0) mask = 0; else if (mask > 1) mask = 1;
            const vig = vigK * mask * mask;
            r += vig; g += vig; b += vig;
          }
          if (grainAmp) {
            const s = Math.sin((uvX * 1298.98 + uvY * 7823.3) * 12.9898) * 43758.5453;
            const n = (s - Math.floor(s)) - 0.5;
            const gn = n * grainAmp;
            r += gn; g += gn; b += gn;
          }
        }

        data[i] = r <= 0 ? 0 : (r >= 1 ? 255 : Math.round(r * 255));
        data[i + 1] = g <= 0 ? 0 : (g >= 1 ? 255 : Math.round(g * 255));
        data[i + 2] = b <= 0 ? 0 : (b >= 1 ? 255 : Math.round(b * 255));
      }
    }
  } else {
    for (let y = 0; y < h; y++) {
      const uvY = h > 1 ? y / (h - 1) : 0.5;
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        if (data[i + 3] === 0) continue;
        const uvX = w > 1 ? x / (w - 1) : 0.5;
        const [r, g, b] = terapkanWarnaPiksel(data[i] / 255, data[i + 1] / 255, data[i + 2] / 255, param, uvX, uvY, 0, lutKurva);
        data[i] = Math.round(r * 255);
        data[i + 1] = Math.round(g * 255);
        data[i + 2] = Math.round(b * 255);
      }
    }
  }
  ctx.putImageData(imgData, 0, 0);
  return kanvasSumber;
}

/* ── Tahap 3: Sensor Privasi (Mosaic / Blur) & Coretan Kuas / Bentuk ── */
function buatKanvasSensor(sumber, jenis, kuat) {
  const w = sumber.width, h = sumber.height;
  const k = jepit(kuat, 10, 100);
  const out = document.createElement('canvas');
  out.width = w; out.height = h;
  const ctx = out.getContext('2d');
  if (!ctx) return out;

  if (jenis === 'sensor-mosaic') {
    const ukuranBlok = Math.max(6, Math.round((Math.min(w, h) / 70) * (0.45 + (k / 100) * 1.9)));
    const sw = Math.max(4, Math.round(w / ukuranBlok));
    const sh = Math.max(4, Math.round(h / ukuranBlok));
    const kecil = document.createElement('canvas');
    kecil.width = sw; kecil.height = sh;
    const kctx = kecil.getContext('2d');
    if (kctx) {
      kctx.imageSmoothingEnabled = true;
      kctx.drawImage(sumber, 0, 0, sw, sh);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(kecil, 0, 0, sw, sh, 0, 0, w, h);
    }
    return out;
  }

  /* Sensor Blur cepat 60 FPS (GPU 2-pass bilinear downscale -> upscale tanpa software ctx.filter
     yang sangat lambat di Android WebView; hasil bokeh halus dan 15-20x lebih cepat!) */
  const skala = Math.max(0.04, 0.24 - (k / 100) * 0.19);
  const sw = Math.max(6, Math.round(w * skala));
  const sh = Math.max(6, Math.round(h * skala));
  const sw2 = Math.max(4, Math.round(sw * 0.6));
  const sh2 = Math.max(4, Math.round(sh * 0.6));
  const kecil1 = document.createElement('canvas');
  kecil1.width = sw; kecil1.height = sh;
  const kctx1 = kecil1.getContext('2d');
  const kecil2 = document.createElement('canvas');
  kecil2.width = sw2; kecil2.height = sh2;
  const kctx2 = kecil2.getContext('2d');
  if (kctx1 && kctx2) {
    kctx1.imageSmoothingEnabled = true;
    kctx1.imageSmoothingQuality = 'low';
    kctx1.drawImage(sumber, 0, 0, sw, sh);
    kctx2.imageSmoothingEnabled = true;
    kctx2.imageSmoothingQuality = 'low';
    kctx2.drawImage(kecil1, 0, 0, sw2, sh2);
    kctx1.clearRect(0, 0, sw, sh);
    kctx1.drawImage(kecil2, 0, 0, sw, sh);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(kecil1, 0, 0, sw, sh, 0, 0, w, h);
  }
  return out;
}

function gambarGoresan(kanvas, daftarGoresan) {
  if (!Array.isArray(daftarGoresan) || !daftarGoresan.length) return;
  const ctx = kanvas.getContext('2d');
  if (!ctx) return;
  const w = kanvas.width, h = kanvas.height;
  const skalaTebal = Math.min(w, h) / 600;
  /* Cache 1 kanvas sensor per (jenis, kuat) & 1 scratch canvas masker untuk seluruh goresan
     agar tidak mengalokasikan & mem-blur ulang berkali-kali dalam satu frame drag! */
  const cacheSensor = new Map();
  let maskCanvas = null;
  let maskCtx = null;

  for (const g of daftarGoresan) {
    ctx.save();
    ctx.globalAlpha = jepit((g.opasitas ?? 100) / 100, 0.1, 1);

    if (g.jenis === 'loupe' || g.jenis === 'spotlight' || g.jenis === 'langkah') {
      gambarAnotasiModern(kanvas, g, ctx, skalaTebal);
      ctx.restore();
      continue;
    }

    if (g.jenis === 'sensor-mosaic' || g.jenis === 'sensor-blur') {
      const keyS = `${g.jenis}:${Math.round(g.kuat || 65)}`;
      let buram = cacheSensor.get(keyS);
      if (!buram) {
        buram = buatKanvasSensor(kanvas, g.jenis, g.kuat);
        cacheSensor.set(keyS, buram);
      }
      ctx.beginPath();
      if (g.mode === 'kuas' && Array.isArray(g.titik) && g.titik.length) {
        /* Gunakan ulang 1 masker kuas offscreen agar tidak memicu GC & lag saat dragging */
        if (!maskCanvas) {
          maskCanvas = document.createElement('canvas');
          maskCanvas.width = w; maskCanvas.height = h;
          maskCtx = maskCanvas.getContext('2d');
        }
        const mctx = maskCtx;
        if (mctx) {
          mctx.globalCompositeOperation = 'source-over';
          mctx.clearRect(0, 0, w, h);
          mctx.lineCap = 'round';
          mctx.lineJoin = 'round';
          mctx.lineWidth = Math.max(8, (g.tebal || 24) * skalaTebal * 2.2);
          mctx.strokeStyle = '#fff';
          mctx.fillStyle = '#fff';
          if (g.titik.length === 1) {
            mctx.beginPath();
            mctx.arc(g.titik[0][0] * w, g.titik[0][1] * h, mctx.lineWidth / 2, 0, Math.PI * 2);
            mctx.fill();
          } else {
            mctx.beginPath();
            mctx.moveTo(g.titik[0][0] * w, g.titik[0][1] * h);
            for (let i = 1; i < g.titik.length; i++) mctx.lineTo(g.titik[i][0] * w, g.titik[i][1] * h);
            mctx.stroke();
          }
          mctx.globalCompositeOperation = 'source-in';
          mctx.drawImage(buram, 0, 0);
          ctx.drawImage(maskCanvas, 0, 0);
        }
      } else {
        const x = Math.min(g.x1, g.x2) * w;
        const y = Math.min(g.y1, g.y2) * h;
        const bw = Math.abs(g.x2 - g.x1) * w;
        const bh = Math.abs(g.y2 - g.y1) * h;
        if (bw > 1 && bh > 1) {
          ctx.rect(x, y, bw, bh);
          ctx.clip();
          ctx.drawImage(buram, 0, 0);
        }
      }
      ctx.restore();
      continue;
    }

    const tebal = Math.max(2, (g.tebal || 10) * skalaTebal);
    ctx.strokeStyle = g.warna;
    ctx.fillStyle = g.warna;
    ctx.lineWidth = tebal;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (g.jenis === 'kuas' && Array.isArray(g.titik) && g.titik.length) {
      if (g.titik.length === 1) {
        ctx.beginPath();
        ctx.arc(g.titik[0][0] * w, g.titik[0][1] * h, tebal / 2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.moveTo(g.titik[0][0] * w, g.titik[0][1] * h);
        for (let i = 1; i < g.titik.length - 1; i++) {
          const xc = ((g.titik[i][0] + g.titik[i + 1][0]) * 0.5) * w;
          const yc = ((g.titik[i][1] + g.titik[i + 1][1]) * 0.5) * h;
          ctx.quadraticCurveTo(g.titik[i][0] * w, g.titik[i][1] * h, xc, yc);
        }
        const ak = g.titik[g.titik.length - 1];
        ctx.lineTo(ak[0] * w, ak[1] * h);
        ctx.stroke();
      }
    } else if (g.jenis === 'kotak') {
      const x = Math.min(g.x1, g.x2) * w;
      const y = Math.min(g.y1, g.y2) * h;
      const bw = Math.abs(g.x2 - g.x1) * w;
      const bh = Math.abs(g.y2 - g.y1) * h;
      if (g.isi) ctx.fillRect(x, y, bw, bh);
      ctx.strokeRect(x, y, bw, bh);
    } else if (g.jenis === 'lingkaran') {
      const cx = ((g.x1 + g.x2) * 0.5) * w;
      const cy = ((g.y1 + g.y2) * 0.5) * h;
      const rx = Math.max(1, Math.abs(g.x2 - g.x1) * w * 0.5);
      const ry = Math.max(1, Math.abs(g.y2 - g.y1) * h * 0.5);
      ctx.beginPath();
      if (typeof ctx.ellipse === 'function') ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      else ctx.arc(cx, cy, Math.max(rx, ry), 0, Math.PI * 2);
      if (g.isi) ctx.fill();
      ctx.stroke();
    } else if (g.jenis === 'panah') {
      const x1 = g.x1 * w, y1 = g.y1 * h, x2 = g.x2 * w, y2 = g.y2 * h;
      const sudut = Math.atan2(y2 - y1, x2 - x1);
      const panjangKepala = Math.max(tebal * 3.2, 16 * skalaTebal);
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x2, y2);
      ctx.lineTo(x2 - panjangKepala * Math.cos(sudut - Math.PI / 6), y2 - panjangKepala * Math.sin(sudut - Math.PI / 6));
      ctx.moveTo(x2, y2);
      ctx.lineTo(x2 - panjangKepala * Math.cos(sudut + Math.PI / 6), y2 - panjangKepala * Math.sin(sudut + Math.PI / 6));
      ctx.stroke();
    }
    ctx.restore();
  }
}

/* ── Tahap 4: Lapisan Teks & Tipografi ── */
function hexKeRgba(hex, alpha01) {
  const h = String(hex || '#000000').replace('#', '');
  const full = h.length === 3 ? h.split('').map(c => c + c).join('') : h.padEnd(6, '0');
  const r = parseInt(full.slice(0, 2), 16) || 0;
  const g = parseInt(full.slice(2, 4), 16) || 0;
  const b = parseInt(full.slice(4, 6), 16) || 0;
  return `rgba(${r},${g},${b},${jepit(alpha01, 0, 1).toFixed(2)})`;
}

function gambarRectBulat(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function gambarTeksBerjarak(ctx, teks, x, y, spasi, stroke) {
  if (!spasi || Math.abs(spasi) < 0.2) {
    if (stroke) ctx.strokeText(teks, x, y);
    else ctx.fillText(teks, x, y);
    return;
  }
  const chars = [...teks];
  const widths = chars.map(ch => ctx.measureText(ch).width);
  const total = widths.reduce((a, b) => a + b, 0) + spasi * Math.max(0, chars.length - 1);
  let cx = x;
  if (ctx.textAlign === 'center') cx = x - total / 2;
  else if (ctx.textAlign === 'right') cx = x - total;
  const alignLama = ctx.textAlign;
  ctx.textAlign = 'left';
  for (let i = 0; i < chars.length; i++) {
    if (stroke) ctx.strokeText(chars[i], cx, y);
    else ctx.fillText(chars[i], cx, y);
    cx += widths[i] + spasi;
  }
  ctx.textAlign = alignLama;
}

function buatFillTeks(ctx, t, lebar) {
  if (t.gradien && typeof ctx.createLinearGradient === 'function') {
    const def = GRADIEN_TEKS.find(g => g.id === t.gradien);
    if (def && def.warna && def.warna.length >= 2) {
      const hw = Math.max(24, lebar / 2);
      const grad = ctx.createLinearGradient(-hw, 0, hw, 0);
      const n = def.warna.length - 1;
      def.warna.forEach((c, idx) => grad.addColorStop(idx / n, c));
      return grad;
    }
  }
  return t.warna || '#ffffff';
}

function gambarTeksMelengkung(ctx, teks, yPusat, px, spasiPx, lengkung, stroke, fillStyle) {
  const chars = [...teks];
  if (!chars.length) return;
  const widths = chars.map(ch => (ctx.measureText ? ctx.measureText(ch).width : px * 0.6));
  const totalW = widths.reduce((a, b) => a + b, 0) + spasiPx * Math.max(0, chars.length - 1);
  /* lengkung > 0 = melengkung ke atas (cembung), lengkung < 0 = melengkung ke bawah (cekung) */
  const arah = lengkung >= 0 ? 1 : -1;
  const kuat = jepit(Math.abs(lengkung) / 100, 0.05, 1);
  const sudutTotal = Math.min(Math.PI * 1.45, Math.max(0.22, kuat * Math.PI * 1.15));
  const radius = Math.max(px * 1.2, totalW / sudutTotal);
  const alignLama = ctx.textAlign;
  ctx.textAlign = 'center';

  let akum = 0;
  for (let i = 0; i < chars.length; i++) {
    const cw = widths[i];
    const posisi = (akum + cw * 0.5) / Math.max(1, totalW) - 0.5;
    const sudut = posisi * sudutTotal * arah;
    ctx.save();
    ctx.translate(0, yPusat + arah * radius);
    ctx.rotate(sudut);
    if (stroke) {
      ctx.strokeText(chars[i], 0, -arah * radius);
    } else {
      ctx.fillStyle = fillStyle;
      ctx.fillText(chars[i], 0, -arah * radius);
    }
    ctx.restore();
    akum += cw + spasiPx;
  }
  ctx.textAlign = alignLama;
}

function gambarLapisanTeks(kanvas, daftarTeks) {
  if (!Array.isArray(daftarTeks) || !daftarTeks.length) return;
  const ctx = kanvas.getContext('2d');
  if (!ctx) return;
  const w = kanvas.width, h = kanvas.height;

  for (const t of daftarTeks) {
    if (!t.isi || !t.isi.trim()) continue;
    const fontKustom = cariFontKustom(t.font);
    const fontDef = FONT_TEKS.find(f => f.id === t.font) || FONT_TEKS[0];
    const cssFont = fontKustom ? `"${fontKustom.family}", Inter, system-ui, sans-serif` : fontDef.css;
    const px = Math.max(12, Math.round((t.ukuran / 100) * h));
    const baris = t.isi.split('\n');
    const lineH = px * 1.24;
    const spasiPx = (t.spasi || 0) * (px / 32);

    ctx.save();
    ctx.globalAlpha = jepit((t.opasitas ?? 100) / 100, 0.1, 1);
    ctx.translate(t.x * w, t.y * h);
    if (t.rotasi) ctx.rotate((t.rotasi * Math.PI) / 180);
    ctx.font = `${t.miring ? 'italic ' : ''}${t.tebal ? '700 ' : '400 '}${px}px ${cssFont}`;
    ctx.textAlign = t.rata || 'center';
    ctx.textBaseline = 'middle';

    /* Hitung kotak pembungkus teks untuk latar belakang pill / glassmorphism */
    let maksW = 0;
    for (const b of baris) {
      const mw = (ctx.measureText ? ctx.measureText(b).width : b.length * px * 0.6)
        + Math.max(0, [...b].length - 1) * spasiPx;
      if (mw > maksW) maksW = mw;
    }
    const totalH = baris.length * lineH;

    if (t.latar && t.latar !== 'none' && !t.lengkung) {
      const padX = px * 0.46;
      const padY = px * 0.26;
      let bx = -maksW / 2 - padX;
      if (t.rata === 'left') bx = -padX;
      else if (t.rata === 'right') bx = -maksW - padX;
      const bw = maksW + padX * 2;
      const bh = totalH + padY * 2;
      const by = -totalH / 2 - padY;
      const radPill = t.gayaLatar === 'glass' ? Math.min(bh / 2, px * 0.48) : px * 0.26;

      if (t.gayaLatar === 'glass') {
        /* F5.7: Latar Glassmorphism (pil kaca frosted + kilau atas + tepi kristal) */
        ctx.save();
        ctx.shadowColor = 'rgba(0,0,0,0.34)';
        ctx.shadowBlur = Math.max(8, px * 0.35);
        ctx.shadowOffsetY = Math.max(2, px * 0.08);
        ctx.fillStyle = hexKeRgba(t.latar === '#ffffff' ? '#ffffff' : '#0f1115', jepit((t.latarAlpha ?? 48) / 100, 0.2, 0.72));
        gambarRectBulat(ctx, bx, by, bw, bh, radPill);
        ctx.fill();
        ctx.restore();

        if (typeof ctx.createLinearGradient === 'function') {
          const kilau = ctx.createLinearGradient(0, by, 0, by + bh);
          kilau.addColorStop(0, 'rgba(255,255,255,0.28)');
          kilau.addColorStop(0.55, 'rgba(255,255,255,0.05)');
          kilau.addColorStop(1, 'rgba(255,255,255,0.12)');
          ctx.fillStyle = kilau;
          gambarRectBulat(ctx, bx, by, bw, bh, radPill);
          ctx.fill();
        }
        ctx.strokeStyle = 'rgba(255,255,255,0.48)';
        ctx.lineWidth = Math.max(1.2, px * 0.04);
        gambarRectBulat(ctx, bx, by, bw, bh, radPill);
        ctx.stroke();
      } else if (t.gayaLatar === 'garis') {
        /* Bingkai garis editorial / stempel */
        ctx.fillStyle = 'rgba(15,17,21,0.28)';
        gambarRectBulat(ctx, bx, by, bw, bh, px * 0.16);
        ctx.fill();
        ctx.strokeStyle = hexKeRgba(t.latar, jepit((t.latarAlpha ?? 88) / 100, 0.25, 1));
        ctx.lineWidth = Math.max(1.8, px * 0.065);
        gambarRectBulat(ctx, bx, by, bw, bh, px * 0.16);
        ctx.stroke();
      } else {
        ctx.fillStyle = hexKeRgba(t.latar, (t.latarAlpha ?? 72) / 100);
        gambarRectBulat(ctx, bx, by, bw, bh, radPill);
        ctx.fill();
      }
    }

    const fillTeks = buatFillTeks(ctx, t, maksW);
    const startY = -((baris.length - 1) * lineH) / 2;

    for (let i = 0; i < baris.length; i++) {
      const y = startY + i * lineH;
      const pakaiLengkung = Math.abs(t.lengkung || 0) >= 5;

      /* Pendar Neon Glow berlapis ganda */
      if (t.neon) {
        ctx.save();
        const warnaNeon = t.gradien === 'senja' ? '#f43f5e'
          : (t.gradien === 'emas' ? '#facc15' : (t.warna || '#22d3ee'));
        ctx.shadowColor = warnaNeon;
        ctx.shadowBlur = Math.max(12, px * 0.55);
        ctx.fillStyle = warnaNeon;
        if (pakaiLengkung) gambarTeksMelengkung(ctx, baris[i], y, px, spasiPx, t.lengkung, false, warnaNeon);
        else gambarTeksBerjarak(ctx, baris[i], 0, y, spasiPx, false);
        ctx.shadowBlur = Math.max(5, px * 0.22);
        if (pakaiLengkung) gambarTeksMelengkung(ctx, baris[i], y, px, spasiPx, t.lengkung, false, '#ffffff');
        else { ctx.fillStyle = '#ffffff'; gambarTeksBerjarak(ctx, baris[i], 0, y, spasiPx, false); }
        ctx.restore();
      }

      ctx.save();
      if (t.bayangan && !t.neon) {
        ctx.shadowColor = 'rgba(0, 0, 0, 0.58)';
        ctx.shadowBlur = Math.max(4, px * 0.22);
        ctx.shadowOffsetY = Math.max(1, px * 0.06);
      }

      if (t.outline > 0) {
        ctx.strokeStyle = t.outlineWarna || '#000000';
        ctx.lineWidth = Math.max(1.5, t.outline * (px / 28));
        ctx.lineJoin = 'round';
        if (pakaiLengkung) gambarTeksMelengkung(ctx, baris[i], y, px, spasiPx, t.lengkung, true, fillTeks);
        else gambarTeksBerjarak(ctx, baris[i], 0, y, spasiPx, true);
      }
      ctx.fillStyle = fillTeks;
      if (pakaiLengkung) gambarTeksMelengkung(ctx, baris[i], y, px, spasiPx, t.lengkung, false, fillTeks);
      else gambarTeksBerjarak(ctx, baris[i], 0, y, spasiPx, false);
      ctx.restore();
    }
    ctx.restore();
  }
}

/* ── Tahap 5: Bingkai Estetik (13 Jenis Pro: Polos, Polaroid, Kamera EXIF, Film 35mm,
   Instax Mini, Galeri Museum, Majalah, Kartu Palet Warna, Washi Tape, & 4 Rasio Sosial) ── */
function lumWarnaHex(hex, defaultLum = 255) {
  const s = String(hex || '').replace('#', '');
  if (s.length < 6) return defaultLum;
  return parseInt(s.slice(0, 2), 16) * 0.299 + parseInt(s.slice(2, 4), 16) * 0.587 + parseInt(s.slice(4, 6), 16) * 0.114;
}

function terapkanBingkai(kanvasFoto, bingkai) {
  if (!bingkai || bingkai.jenis === 'tanpa') return kanvasFoto;
  const g = hitungGeometriBingkai(kanvasFoto.width, kanvasFoto.height, bingkai);
  const out = document.createElement('canvas');
  out.width = g.outW;
  out.height = g.outH;
  const ctx = out.getContext('2d');
  if (!ctx) return kanvasFoto;

  const jenis = bingkai.jenis;
  const filmMode = jenis === 'film-35mm';
  const mockupMode = adalahJenisMockup(jenis);
  const outpaintAktif = !mockupMode && bingkai.isianPerluas && bingkai.isianPerluas !== 'standar' && jenis.startsWith('rasio-');
  const warnaDasar = filmMode && bingkai.warna.toLowerCase() === '#ffffff' ? '#111214' : (bingkai.warna || '#ffffff');
  const gradDef = bingkai.gradien ? GRADIEN_BINGKAI.find(x => x.id === bingkai.gradien) : null;

  /* 1. Latar belakang: Outpaint Fill / Mesh Gradient + Noise / latar buram / gradien estetik / warna solid */
  if (outpaintAktif) {
    gambarOutpaintFill(ctx, kanvasFoto, g, bingkai.isianPerluas, buatKanvasSensor);
  } else if ((bingkai.mesh || mockupMode) && !filmMode) {
    gambarLatarMeshNoise(ctx, g.outW, g.outH, bingkai.mesh || 'aurora', bingkai.noise || 0);
  } else if (bingkai.latarBuram && jenis !== 'polaroid' && jenis !== 'instax-mini' && !filmMode) {
    const buram = buatKanvasSensor(kanvasFoto, 'sensor-blur', 85);
    const scale = Math.max(g.outW / buram.width, g.outH / buram.height);
    const dw = buram.width * scale;
    const dh = buram.height * scale;
    ctx.drawImage(buram, (g.outW - dw) / 2, (g.outH - dh) / 2, dw, dh);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
    ctx.fillRect(0, 0, g.outW, g.outH);
  } else if (gradDef && !filmMode) {
    const rad = ((gradDef.sudut || 135) * Math.PI) / 180;
    const cx = g.outW / 2, cy = g.outH / 2;
    const dx = Math.cos(rad) * g.outW * 0.6;
    const dy = Math.sin(rad) * g.outH * 0.6;
    const lg = ctx.createLinearGradient(cx - dx, cy - dy, cx + dx, cy + dy);
    lg.addColorStop(0, gradDef.dari);
    lg.addColorStop(1, gradDef.ke);
    ctx.fillStyle = lg;
    ctx.fillRect(0, 0, g.outW, g.outH);
  } else {
    ctx.fillStyle = warnaDasar;
    ctx.fillRect(0, 0, g.outW, g.outH);
  }

  /* F6.11: Screenshot Beautifier & Smart Mockup (Browser macOS / Ponsel / Kartu 3D) */
  if (mockupMode) {
    gambarMockupBingkai(ctx, kanvasFoto, g, bingkai);
    return out;
  }

  /* Tentukan kecerahan latar agar teks & garis aksen selalu kontras */
  const lumLatar = bingkai.latarBuram
    ? 80
    : (gradDef ? (lumWarnaHex(gradDef.dari) + lumWarnaHex(gradDef.ke)) * 0.5 : lumWarnaHex(warnaDasar));
  const teksGelap = lumLatar > 135;
  const warnaTeksUtama = teksGelap ? '#18181b' : '#f4f4f5';
  const warnaTeksSub = teksGelap ? 'rgba(24,24,27,0.62)' : 'rgba(244,244,245,0.68)';

  /* Efek tekstur kertas halus khusus Instax & Washi */
  if (jenis === 'instax-mini' || jenis === 'washi') {
    ctx.save();
    ctx.fillStyle = teksGelap ? 'rgba(120,90,45,0.035)' : 'rgba(255,255,255,0.03)';
    ctx.fillRect(0, 0, g.outW, g.outH);
    ctx.restore();
  }

  /* 2. Bayangan jatuh 3D lembut (bila aktif atau bawaan Galeri Museum) */
  const radSudut = bingkai.sudut > 0
    ? Math.round((bingkai.sudut / 100) * Math.min(g.fw, g.fh) * 0.5)
    : 0;
  const kuatBay = bingkai.bayangan > 0 ? bingkai.bayangan : (jenis === 'galeri' ? 28 : 0);
  if (kuatBay > 0 && !filmMode) {
    ctx.save();
    const sisi = Math.min(g.outW, g.outH);
    ctx.shadowColor = `rgba(0, 0, 0, ${(0.12 + (kuatBay / 100) * 0.34).toFixed(3)})`;
    ctx.shadowBlur = Math.max(8, Math.round(sisi * (0.015 + (kuatBay / 100) * 0.055)));
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = Math.max(3, Math.round(sisi * (0.006 + (kuatBay / 100) * 0.02)));
    ctx.fillStyle = teksGelap ? '#ffffff' : '#111111';
    if (radSudut > 0) {
      gambarRectBulat(ctx, g.fx, g.fy, g.fw, g.fh, radSudut);
      ctx.fill();
    } else {
      ctx.fillRect(g.fx, g.fy, g.fw, g.fh);
    }
    ctx.restore();
  }

  /* 3. Gambar foto di tengah (dengan sudut melengkung opsional) */
  ctx.save();
  if (radSudut > 0) {
    gambarRectBulat(ctx, g.fx, g.fy, g.fw, g.fh, radSudut);
    ctx.clip();
  }
  ctx.drawImage(kanvasFoto, g.fx, g.fy, g.fw, g.fh);
  ctx.restore();

  /* 4. Garis tepi dalam (Inner Border) atau Passe-Partout Galeri Museum */
  if (bingkai.garisDalam || jenis === 'galeri' || jenis === 'instax-mini') {
    ctx.save();
    const lw = Math.max(1, Math.round(Math.min(g.outW, g.outH) * 0.0025));
    ctx.lineWidth = lw;
    ctx.strokeStyle = teksGelap ? 'rgba(0, 0, 0, 0.16)' : 'rgba(255, 255, 255, 0.24)';
    if (radSudut > 0) {
      gambarRectBulat(ctx, g.fx, g.fy, g.fw, g.fh, radSudut);
      ctx.stroke();
    } else {
      ctx.strokeRect(g.fx + lw * 0.5, g.fy + lw * 0.5, g.fw - lw, g.fh - lw);
    }
    /* Garis luar tipis passe-partout khusus Galeri */
    if (jenis === 'galeri') {
      const m = Math.max(6, Math.round(g.fx * 0.28));
      ctx.strokeStyle = teksGelap ? 'rgba(0, 0, 0, 0.10)' : 'rgba(255, 255, 255, 0.14)';
      ctx.strokeRect(m, m, g.outW - m * 2, g.outH - m * 2);
    }
    ctx.restore();
  }

  /* 5. Detail khusus tiap jenis bingkai */
  const ruangBawah = g.ruangBawah || 60;

  if (jenis === 'polaroid' && bingkai.teksBawah && bingkai.teksBawah.trim()) {
    const px = Math.max(14, Math.round(ruangBawah * 0.34));
    ctx.save();
    ctx.font = `400 ${px}px "Instrument Serif", Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = warnaTeksUtama;
    ctx.fillText(bingkai.teksBawah.trim(), g.outW / 2, g.fy + g.fh + ruangBawah * 0.52);
    ctx.restore();
  } else if (jenis === 'instax-mini') {
    const teksUtama = (bingkai.teksBawah || '').trim();
    const teksTgl = (bingkai.teksSub || '').trim();
    if (teksUtama) {
      const px = Math.max(13, Math.round(ruangBawah * 0.28));
      ctx.save();
      ctx.font = `italic 400 ${px}px "Instrument Serif", Georgia, serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = warnaTeksUtama;
      ctx.fillText(teksUtama, g.outW / 2, g.fy + g.fh + ruangBawah * 0.44);
      ctx.restore();
    }
    if (teksTgl) {
      const pxSub = Math.max(10, Math.round(ruangBawah * 0.14));
      ctx.save();
      ctx.font = `500 ${pxSub}px "JetBrains Mono", ui-monospace, monospace`;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = warnaTeksSub;
      ctx.fillText(teksTgl, g.fx + g.fw, g.fy + g.fh + ruangBawah * 0.8);
      ctx.restore();
    }
  } else if (jenis === 'exif-kamera') {
    /* Gaya Leica / Fujifilm: nama kamera di kiri, garis aksen merah & detail lensa/ISO di kanan */
    const judul = (bingkai.teksJudul || '').trim() || 'HARA CAMERA';
    const sub = (bingkai.teksSub || '').trim() || '28mm · f/1.8 · 1/125s · ISO 100';
    const cy = g.fy + g.fh + ruangBawah * 0.52;
    const padX = Math.max(16, g.fx + Math.round(g.fw * 0.025));
    const pxJudul = Math.max(13, Math.round(ruangBawah * 0.24));
    const pxSub = Math.max(10, Math.round(ruangBawah * 0.165));

    ctx.save();
    /* Titik aksen merah Leica + nama kamera di kiri */
    const dotR = Math.max(3, Math.round(pxJudul * 0.26));
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.arc(padX + dotR, cy, dotR, 0, Math.PI * 2);
    ctx.fill();

    ctx.font = `700 ${pxJudul}px Inter, system-ui, sans-serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = warnaTeksUtama;
    ctx.fillText(judul, padX + dotR * 3, cy);

    /* Info parameter kamera di kanan */
    ctx.font = `500 ${pxSub}px "JetBrains Mono", ui-monospace, monospace`;
    ctx.textAlign = 'right';
    ctx.fillStyle = warnaTeksSub;
    ctx.fillText(sub, g.outW - padX, cy);
    ctx.restore();
  } else if (jenis === 'film-35mm') {
    /* Lubang perforasi sproket 35mm di tepi atas & bawah + label film analog */
    const pTepi = g.ruangAtas || Math.max(22, g.fy);
    const holeH = Math.max(7, Math.round(pTepi * 0.42));
    const holeW = Math.round(holeH * 0.72);
    const step = Math.max(holeW + 8, Math.round(holeW * 2.15));
    const jumlah = Math.max(4, Math.floor((g.outW - 12) / step));
    const offsetX = Math.round((g.outW - (jumlah - 1) * step - holeW) / 2);
    const radH = Math.max(2, Math.round(holeW * 0.24));

    ctx.save();
    ctx.fillStyle = teksGelap ? 'rgba(20,20,24,0.75)' : 'rgba(245,245,240,0.88)';
    for (let i = 0; i < jumlah; i++) {
      const hx = offsetX + i * step;
      const yAtas = Math.round((pTepi - holeH) * 0.45);
      const yBawah = g.fy + g.fh + Math.round((pTepi - holeH) * 0.55);
      gambarRectBulat(ctx, hx, yAtas, holeW, holeH, radH);
      ctx.fill();
      gambarRectBulat(ctx, hx, yBawah, holeW, holeH, radH);
      ctx.fill();
    }

    /* Teks kode film & nomor frame khas Kodak warna kuning-oranye */
    const labelFilm = (bingkai.teksJudul || '').trim() || 'HARA PORTRA 400';
    const noFrame = (bingkai.teksSub || '').trim() || '36A';
    const pxFilm = Math.max(9, Math.round(pTepi * 0.2));
    ctx.font = `700 ${pxFilm}px "JetBrains Mono", ui-monospace, monospace`;
    ctx.fillStyle = '#f59e0b';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillText(labelFilm, Math.max(10, g.fx), g.fy + g.fh + pTepi * 0.22);
    ctx.textAlign = 'right';
    ctx.fillText(`▸ ${noFrame}`, g.outW - Math.max(10, g.fx), g.fy + g.fh + pTepi * 0.22);
    ctx.restore();
  } else if (jenis === 'majalah') {
    const judul = (bingkai.teksJudul || '').trim() || 'HARA JOURNAL';
    const sub = (bingkai.teksSub || '').trim() || 'VOL. 01 · ARCHIVE EDITION';
    const pxJudul = Math.max(16, Math.round(ruangBawah * 0.34));
    const pxSub = Math.max(10, Math.round(ruangBawah * 0.145));
    const yJudul = g.fy + g.fh + ruangBawah * 0.38;
    const yGaris = g.fy + g.fh + ruangBawah * 0.62;
    const ySub = g.fy + g.fh + ruangBawah * 0.78;

    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `400 ${pxJudul}px "Instrument Serif", Georgia, serif`;
    ctx.fillStyle = warnaTeksUtama;
    ctx.fillText(judul, g.outW / 2, yJudul);

    ctx.strokeStyle = warnaTeksSub;
    ctx.lineWidth = Math.max(1, Math.round(g.outW * 0.0018));
    const halfLine = Math.min(g.fw * 0.14, 48);
    ctx.beginPath();
    ctx.moveTo(g.outW / 2 - halfLine, yGaris);
    ctx.lineTo(g.outW / 2 + halfLine, yGaris);
    ctx.stroke();

    ctx.font = `600 ${pxSub}px Inter, system-ui, sans-serif`;
    ctx.fillStyle = warnaTeksSub;
    gambarTeksBerjarak(ctx, sub.toUpperCase(), g.outW / 2, ySub, Math.max(1.5, pxSub * 0.2), false);
    ctx.restore();
  } else if (jenis === 'palet-warna') {
    /* Ekstrak 5 warna dominan dari foto secara real-time lalu tampilkan swatch + kode #HEX */
    let palet = ['#264653', '#2A9D8F', '#E9C46A', '#F4A261', '#E76F51'];
    try {
      const fctx = kanvasFoto.getContext('2d', { willReadFrequently: true });
      if (fctx) {
        const rgba = fctx.getImageData(0, 0, kanvasFoto.width, kanvasFoto.height).data;
        palet = ekstrakPaletWarna(rgba, 5);
      }
    } catch {}

    const jml = palet.length;
    const celah = Math.max(6, Math.round(g.fw * 0.022));
    const swW = Math.max(16, Math.floor((g.fw - celah * (jml - 1)) / jml));
    const swH = Math.max(16, Math.round(ruangBawah * 0.44));
    const startX = g.fx + Math.round((g.fw - (swW * jml + celah * (jml - 1))) / 2);
    const swY = g.fy + g.fh + Math.round(ruangBawah * 0.18);
    const swRad = Math.max(4, Math.round(Math.min(swW, swH) * 0.18));
    const pxHex = Math.max(9, Math.round(ruangBawah * 0.155));

    ctx.save();
    ctx.font = `600 ${pxHex}px "JetBrains Mono", ui-monospace, monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    for (let i = 0; i < jml; i++) {
      const x = startX + i * (swW + celah);
      ctx.fillStyle = palet[i];
      gambarRectBulat(ctx, x, swY, swW, swH, swRad);
      ctx.fill();
      ctx.strokeStyle = teksGelap ? 'rgba(0,0,0,0.12)' : 'rgba(255,255,255,0.2)';
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.fillStyle = warnaTeksSub;
      ctx.fillText(palet[i], x + swW / 2, swY + swH + Math.round(ruangBawah * 0.22));
    }
    ctx.restore();
  } else if (jenis === 'washi') {
    /* Dua selotip washi tape semi-transparan di sudut kiri-atas & kanan-atas foto */
    const tapeW = Math.max(36, Math.round(g.fw * 0.22));
    const tapeH = Math.max(12, Math.round(tapeW * 0.28));
    const sudutTape = [
      { cx: g.fx + tapeW * 0.28, cy: g.fy + tapeH * 0.1, rot: -0.58, warna: 'rgba(244, 162, 97, 0.52)' },
      { cx: g.fx + g.fw - tapeW * 0.28, cy: g.fy + tapeH * 0.1, rot: 0.56, warna: 'rgba(138, 177, 125, 0.52)' },
    ];
    for (const tp of sudutTape) {
      ctx.save();
      ctx.translate(tp.cx, tp.cy);
      ctx.rotate(tp.rot);
      ctx.fillStyle = tp.warna;
      ctx.fillRect(-tapeW / 2, -tapeH / 2, tapeW, tapeH);
      /* Motif garis diagonal halus pada washi tape */
      ctx.strokeStyle = 'rgba(255,255,255,0.38)';
      ctx.lineWidth = Math.max(1, Math.round(tapeH * 0.08));
      const jarakGaris = Math.max(6, Math.round(tapeH * 0.45));
      for (let gx = -tapeW / 2 + 4; gx < tapeW / 2; gx += jarakGaris) {
        ctx.beginPath();
        ctx.moveTo(gx, -tapeH / 2);
        ctx.lineTo(gx - tapeH * 0.35, tapeH / 2);
        ctx.stroke();
      }
      ctx.restore();
    }
    if (bingkai.teksBawah && bingkai.teksBawah.trim()) {
      const px = Math.max(13, Math.round(ruangBawah * 0.34));
      ctx.save();
      ctx.font = `italic 400 ${px}px "Instrument Serif", Georgia, serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = warnaTeksUtama;
      ctx.fillText(bingkai.teksBawah.trim(), g.outW / 2, g.fy + g.fh + ruangBawah * 0.54);
      ctx.restore();
    }
  }

  return out;
}

/* ── F3.3: Retouch Lokal (Spot Healing dengan luminance matching + Clone Stamp) ── */
function terapkanRetouch(kanvas, daftarRetouch) {
  if (!Array.isArray(daftarRetouch) || !daftarRetouch.length) return;
  const ctx = kanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return;
  const w = kanvas.width, h = kanvas.height;
  const minSisi = Math.min(w, h);
  if (w < 2 || h < 2) return;

  let img;
  try { img = ctx.getImageData(0, 0, w, h); } catch { return; }
  const data = img.data;
  /* Salinan bersih sebagai sumber agar sapuan berurutan tetap stabil */
  const salin = new Uint8ClampedArray(data);

  for (const r of daftarRetouch) {
    /* AI-4: Magic Eraser (Onion-Peel Harmonic Inpainting non-destruktif) */
    if (r.jenis === 'magic') {
      terapkanMagicEraserData(data, w, h, [r]);
      salin.set(data);
      continue;
    }
    /* F6.8: Kuas Retouch Pro (Dodge, Burn, Soft Skin, Detail Brush, Red-Eye Fix) */
    if (r.jenis !== 'heal' && r.jenis !== 'clone') {
      terapkanRetouchProData(data, salin, w, h, r);
      continue;
    }
    const rad = Math.max(2, Math.round((r.ukuran / 100) * minSisi * 0.5));
    const lembut = jepit((r.lembut ?? 65) / 100, 0.05, 1);
    const opas = jepit((r.opasitas ?? 100) / 100, 0.1, 1);
    const ox = (r.sx - r.dx) * w;
    const oy = (r.sy - r.dy) * h;
    const titik = Array.isArray(r.titik) && r.titik.length ? r.titik : [[r.dx, r.dy]];

    for (const [nx, ny] of titik) {
      const cx = Math.round(nx * w);
      const cy = Math.round(ny * h);
      const x0 = Math.max(0, cx - rad);
      const x1 = Math.min(w - 1, cx + rad);
      const y0 = Math.max(0, cy - rad);
      const y1 = Math.min(h - 1, cy + rad);

      /* Khusus mode Heal: samakan rata-rata luminansi patch sumber dengan cincin tepi tujuan */
      let deltaLuma = 0;
      if (r.jenis === 'heal') {
        let sumDst = 0, sumSrc = 0, cnt = 0;
        const rDalam = rad * 0.65;
        for (let py = y0; py <= y1; py += 2) {
          for (let px = x0; px <= x1; px += 2) {
            const dist = Math.hypot(px - cx, py - cy);
            if (dist >= rDalam && dist <= rad) {
              const sx = Math.round(jepit(px + ox, 0, w - 1));
              const sy = Math.round(jepit(py + oy, 0, h - 1));
              const di = (py * w + px) * 4;
              const si = (sy * w + sx) * 4;
              sumDst += 0.299 * data[di] + 0.587 * data[di + 1] + 0.114 * data[di + 2];
              sumSrc += 0.299 * salin[si] + 0.587 * salin[si + 1] + 0.114 * salin[si + 2];
              cnt++;
            }
          }
        }
        if (cnt > 0) deltaLuma = jepit((sumDst - sumSrc) / cnt, -55, 55);
      }

      const inti = rad * (1 - lembut * 0.85);
      const bentang = Math.max(1, rad - inti);

      for (let py = y0; py <= y1; py++) {
        for (let px = x0; px <= x1; px++) {
          const dist = Math.hypot(px - cx, py - cy);
          if (dist > rad) continue;
          let wgt = dist <= inti ? 1 : (1 - (dist - inti) / bentang);
          /* Smoothstep agar tepi transisi halus tanpa cincin keras */
          wgt = wgt * wgt * (3 - 2 * wgt) * opas;
          const sx = Math.round(jepit(px + ox, 0, w - 1));
          const sy = Math.round(jepit(py + oy, 0, h - 1));
          const di = (py * w + px) * 4;
          const si = (sy * w + sx) * 4;
          const sr = jepit(salin[si] + deltaLuma, 0, 255);
          const sg = jepit(salin[si + 1] + deltaLuma, 0, 255);
          const sb = jepit(salin[si + 2] + deltaLuma, 0, 255);
          data[di]     = Math.round(data[di] * (1 - wgt) + sr * wgt);
          data[di + 1] = Math.round(data[di + 1] * (1 - wgt) + sg * wgt);
          data[di + 2] = Math.round(data[di + 2] * (1 - wgt) + sb * wgt);
        }
      }
    }
    /* Perbarui buffer sumber setelah tiap sapuan selesai agar sapuan berikutnya bisa menimpa */
    salin.set(data);
  }

  ctx.putImageData(img, 0, 0);
}

/* ── F3.2: Selective Edit & Masking (Gradien Linear, Radial, & Kuas Masker) ── */
function hitungBobotMasker(px, py, w, h, m) {
  const nx = px / Math.max(1, w - 1);
  const ny = py / Math.max(1, h - 1);
  let a = 0;

  if (m.jenis === 'linear') {
    const vx = m.x2 - m.x1;
    const vy = m.y2 - m.y1;
    const len2 = vx * vx + vy * vy;
    if (len2 < 1e-6) {
      a = ny < m.y1 ? 1 : 0;
    } else {
      const t = jepit(((nx - m.x1) * vx + (ny - m.y1) * vy) / len2, 0, 1);
      /* 1 di titik awal (x1,y1), turun mulus ke 0 di titik akhir (x2,y2) */
      a = 1 - t * t * (3 - 2 * t);
    }
  } else if (m.jenis === 'radial') {
    const dx = (nx - m.cx) / Math.max(0.02, m.rx);
    const dy = (ny - m.cy) / Math.max(0.02, m.ry);
    const d = Math.hypot(dx, dy);
    const feather = jepit((m.feather ?? 55) / 100, 0.04, 1);
    const dalam = Math.max(0, 1 - feather);
    if (d <= dalam) a = 1;
    else if (d >= 1) a = 0;
    else {
      const t = 1 - (d - dalam) / Math.max(0.01, 1 - dalam);
      a = t * t * (3 - 2 * t);
    }
  }
  return m.balik ? 1 - a : a;
}

function bangunPetaKuasMasker(w, h, m) {
  const peta = new Float32Array(w * h);
  if (!Array.isArray(m.titik) || !m.titik.length) {
    if (m.balik) peta.fill(1);
    return peta;
  }
  const rad = Math.max(3, Math.round((m.ukuran / 100) * Math.min(w, h) * 0.5));
  const feather = jepit((m.feather ?? 55) / 100, 0.05, 1);
  const inti = rad * (1 - feather * 0.85);
  const bentang = Math.max(1, rad - inti);

  for (const [nx, ny] of m.titik) {
    const cx = Math.round(nx * w);
    const cy = Math.round(ny * h);
    const x0 = Math.max(0, cx - rad);
    const x1 = Math.min(w - 1, cx + rad);
    const y0 = Math.max(0, cy - rad);
    const y1 = Math.min(h - 1, cy + rad);
    for (let py = y0; py <= y1; py++) {
      for (let px = x0; px <= x1; px++) {
        const dist = Math.hypot(px - cx, py - cy);
        if (dist > rad) continue;
        let v = dist <= inti ? 1 : (1 - (dist - inti) / bentang);
        v = v * v * (3 - 2 * v);
        const idx = py * w + px;
        if (v > peta[idx]) peta[idx] = v;
      }
    }
  }
  if (m.balik) {
    for (let i = 0; i < peta.length; i++) peta[i] = 1 - peta[i];
  }
  return peta;
}

function terapkanMaskerSelektif(kanvas, daftarMasker, overlayMaskerId = '', aiSubjekMask = '', aiLangitMask = '') {
  if (!Array.isArray(daftarMasker) || !daftarMasker.length) return;
  const perluKerja = daftarMasker.some(m => m && ((m.tampil && maskerPunyaEdit(m)) || m.id === overlayMaskerId));
  if (!perluKerja) return;

  const ctx = kanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return;
  const w = kanvas.width, h = kanvas.height;
  let img;
  try { img = ctx.getImageData(0, 0, w, h); } catch { return; }
  const data = img.data;

  for (const m of daftarMasker) {
    if (!m) continue;
    const adaEdit = m.tampil && maskerPunyaEdit(m);
    const adalahOverlay = m.id === overlayMaskerId;
    if (!adaEdit && !adalahOverlay) continue;

    const petaKuas = m.jenis === 'kuas' ? bangunPetaKuasMasker(w, h, m) : null;
    const petaSubjek = (m.jenis === 'subjek' || m.jenis === 'latar')
      ? ambilBobotMaskerSubjek(w, h, aiSubjekMask, m.jenis === 'latar', !!m.balik)
      : (m.jenis === 'langit' ? ambilBobotMaskerLangit(w, h, aiLangitMask, !!m.balik) : null);
    if ((m.jenis === 'subjek' || m.jenis === 'latar' || m.jenis === 'langit') && !petaSubjek) continue;
    const adalahRentang = m.jenis === 'luminance' || m.jenis === 'color';
    const rgbTarget = m.jenis === 'color' ? parseHexRgb(m.cTarget) : null;
    const paramLokal = adaEdit ? gabungParameterEfektif({
      exposure: m.exposure,
      contrast: m.contrast,
      highlights: m.highlights,
      shadows: m.shadows,
      temperature: m.temperature,
      saturation: m.saturation,
      clarity: m.clarity,
    }, []) : null;

    for (let py = 0; py < h; py++) {
      for (let px = 0; px < w; px++) {
        const idx = py * w + px;
        const i = idx * 4;
        const a = petaSubjek
          ? petaSubjek[idx]
          : (adalahRentang
            ? hitungBobotMaskerRentang(data[i], data[i + 1], data[i + 2], m, rgbTarget)
            : (petaKuas ? petaKuas[idx] : hitungBobotMasker(px, py, w, h, m)));
        if (a <= 0.004) continue;
        if (adaEdit && paramLokal) {
          const [nr, ng, nb] = terapkanWarnaPiksel(
            data[i] / 255, data[i + 1] / 255, data[i + 2] / 255,
            paramLokal, 0.5, 0.5, 0, null
          );
          data[i]     = Math.round(data[i] * (1 - a) + nr * 255 * a);
          data[i + 1] = Math.round(data[i + 1] * (1 - a) + ng * 255 * a);
          data[i + 2] = Math.round(data[i + 2] * (1 - a) + nb * 255 * a);
        }
        if (adalahOverlay) {
          const ov = a * 0.36;
          data[i]     = Math.round(data[i] * (1 - ov) + 239 * ov);
          data[i + 1] = Math.round(data[i + 1] * (1 - ov) + 68 * ov);
          data[i + 2] = Math.round(data[i + 2] * (1 - ov) + 68 * ov);
        }
      }
    }
  }

  ctx.putImageData(img, 0, 0);

  /* Gambar panduan visual ringan (garis/lingkaran) saat overlay masker aktif di editor */
  if (overlayMaskerId) {
    const m = daftarMasker.find(x => x.id === overlayMaskerId);
    if (m && (m.jenis === 'linear' || m.jenis === 'radial')) {
      ctx.save();
      ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      ctx.fillStyle = '#60a5fa';
      ctx.lineWidth = Math.max(1.5, Math.min(w, h) / 360);
      if (m.jenis === 'linear') {
        ctx.beginPath();
        ctx.moveTo(m.x1 * w, m.y1 * h);
        ctx.lineTo(m.x2 * w, m.y2 * h);
        ctx.stroke();
        for (const [px, py] of [[m.x1 * w, m.y1 * h], [m.x2 * w, m.y2 * h]]) {
          ctx.beginPath();
          ctx.arc(px, py, Math.max(5, Math.min(w, h) / 90), 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      } else if (m.jenis === 'radial') {
        ctx.beginPath();
        if (typeof ctx.ellipse === 'function') {
          ctx.ellipse(m.cx * w, m.cy * h, m.rx * w, m.ry * h, 0, 0, Math.PI * 2);
        } else {
          ctx.arc(m.cx * w, m.cy * h, Math.max(m.rx * w, m.ry * h), 0, Math.PI * 2);
        }
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(m.cx * w, m.cy * h, Math.max(5, Math.min(w, h) / 95), 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }
  }
}

/* ── F3.1: Sistem Multi-Layer Overlay & Blend Modes ── */
const cacheOverlayImg = new Map(); /* dataUrl -> HTMLImageElement */

export async function muatOverlayDataUrl(blob, maksSisi = 1024) {
  const loaded = await muatGambarDariBlob(blob);
  try {
    const { w, h } = ukuranSumber(loaded.asli);
    const skala = Math.min(1, maksSisi / Math.max(w, h));
    const dw = Math.max(1, Math.round(w * skala));
    const dh = Math.max(1, Math.round(h * skala));
    const c = document.createElement('canvas');
    c.width = dw; c.height = dh;
    const ctx = c.getContext('2d');
    if (ctx) {
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(loaded.asli, 0, 0, dw, dh);
    }
    const transparan = /png|webp|gif/i.test(blob.type || '') || /\.png$/i.test(blob.name || '');
    const dataUrl = c.toDataURL(transparan ? 'image/png' : 'image/jpeg', transparan ? 1 : 0.9);
    const img = new Image();
    img.src = dataUrl;
    cacheOverlayImg.set(dataUrl, img);
    return {
      dataUrl,
      rasio: dw / Math.max(1, dh),
      nama: (blob.name || 'Overlay').replace(/\.[^.]+$/, '').slice(0, 48),
    };
  } finally {
    try { URL.revokeObjectURL(loaded.url); } catch {}
  }
}

export function siapkanSemuaLapisan(daftarLapisan) {
  if (!Array.isArray(daftarLapisan) || !daftarLapisan.length) return Promise.resolve();
  const janji = [];
  for (const l of daftarLapisan) {
    if (!l || !l.dataUrl) continue;
    let img = cacheOverlayImg.get(l.dataUrl);
    if (!img) {
      img = new Image();
      cacheOverlayImg.set(l.dataUrl, img);
      janji.push(new Promise(res => {
        img.onload = () => res();
        img.onerror = () => res();
        img.src = l.dataUrl;
      }));
    } else if (!img.complete) {
      janji.push(new Promise(res => {
        const prev = img.onload;
        img.onload = () => { if (typeof prev === 'function') prev(); res(); };
        img.onerror = () => res();
      }));
    }
  }
  return Promise.all(janji);
}

function gambarLapisanOverlay(kanvas, daftarLapisan, onAssetSiap) {
  if (!Array.isArray(daftarLapisan) || !daftarLapisan.length) return;
  const ctx = kanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return;
  const w = kanvas.width, h = kanvas.height;
  const basis = Math.min(w, h);

  for (const l of daftarLapisan) {
    if (!l || !l.tampil || l.opasitas <= 0) continue;

    /* F7.10 · Adjustment Layer non-destruktif di urutan tumpukan saat ini */
    if (l.tipe === 'penyesuaian') {
      let imgData;
      try { imgData = ctx.getImageData(0, 0, w, h); } catch { continue; }
      terapkanAdjustmentLayerData(imgData.data, w, h, l);
      ctx.putImageData(imgData, 0, 0);
      continue;
    }

    if (!l.dataUrl) continue;
    let img = cacheOverlayImg.get(l.dataUrl);
    if (!img) {
      img = new Image();
      cacheOverlayImg.set(l.dataUrl, img);
      img.onload = () => { if (typeof onAssetSiap === 'function') onAssetSiap(); };
      img.src = l.dataUrl;
    }
    const iw = img.naturalWidth || img.width || 0;
    const ih = img.naturalHeight || img.height || 0;
    if (!iw || !ih) continue;

    const rasio = l.rasio || (iw / ih);
    const drawW = basis * l.skala;
    const drawH = drawW / Math.max(0.05, rasio);
    let sumberGambar = adaMaskerLapisan(l)
      ? (buatKanvasLapisanBermasker(img, drawW, drawH, l) || img)
      : img;

    /* F7.9 · Perspective 4-Sudut / Mesh Warp Lengkung */
    if (adaWarpLayerAktif(l)) {
      const terwarp = renderLayerTerwarp(sumberGambar, drawW, drawH, l);
      if (terwarp) sumberGambar = terwarp;
    }

    /* F7.7 · Layer Styles (Contour Outline / Drop Shadow / Outer Glow) */
    let outW = drawW, outH = drawH;
    if (adaGayaLayerAktif(l.gaya)) {
      const bergaya = terapkanGayaLayerKeKanvas(sumberGambar, drawW, drawH, l.gaya);
      if (bergaya) {
        sumberGambar = bergaya.kanvas;
        outW = bergaya.lebar;
        outH = bergaya.tinggi;
      }
    }

    ctx.save();
    ctx.globalAlpha = jepit((l.opasitas ?? 100) / 100, 0, 1);
    ctx.globalCompositeOperation = l.blend || 'source-over';
    ctx.translate(l.x * w, l.y * h);
    if (l.rotasi) ctx.rotate((l.rotasi * Math.PI) / 180);
    ctx.drawImage(sumberGambar, -outW / 2, -outH / 2, outW, outH);
    ctx.restore();
  }
}

/* ── Tahap 3d (F4.5): Efek Optik & Analog (Tilt-Shift/Bokeh Blur, Light Leak, Film Date Stamp) ── */
function boxBlurPisah(src, w, h, rad) {
  const r = Math.max(1, Math.min(24, Math.round(rad)));
  const tmp = new Uint8ClampedArray(src.length);
  const out = new Uint8ClampedArray(src.length);
  const diam = r * 2 + 1;

  /* Pass Horizontal (sliding sum O(W*H)) */
  for (let y = 0; y < h; y++) {
    const row = y * w;
    let sr = 0, sg = 0, sb = 0;
    for (let dx = -r; dx <= r; dx++) {
      const idx = (row + jepit(dx, 0, w - 1)) * 4;
      sr += src[idx]; sg += src[idx + 1]; sb += src[idx + 2];
    }
    for (let x = 0; x < w; x++) {
      const di = (row + x) * 4;
      tmp[di] = Math.round(sr / diam);
      tmp[di + 1] = Math.round(sg / diam);
      tmp[di + 2] = Math.round(sb / diam);
      tmp[di + 3] = 255;
      const keluar = (row + jepit(x - r, 0, w - 1)) * 4;
      const masuk = (row + jepit(x + r + 1, 0, w - 1)) * 4;
      sr += src[masuk] - src[keluar];
      sg += src[masuk + 1] - src[keluar + 1];
      sb += src[masuk + 2] - src[keluar + 2];
    }
  }

  /* Pass Vertikal (sliding sum O(W*H)) */
  for (let x = 0; x < w; x++) {
    let sr = 0, sg = 0, sb = 0;
    for (let dy = -r; dy <= r; dy++) {
      const idx = (jepit(dy, 0, h - 1) * w + x) * 4;
      sr += tmp[idx]; sg += tmp[idx + 1]; sb += tmp[idx + 2];
    }
    for (let y = 0; y < h; y++) {
      const di = (y * w + x) * 4;
      out[di] = Math.round(sr / diam);
      out[di + 1] = Math.round(sg / diam);
      out[di + 2] = Math.round(sb / diam);
      out[di + 3] = 255;
      const keluar = (jepit(y - r, 0, h - 1) * w + x) * 4;
      const masuk = (jepit(y + r + 1, 0, h - 1) * w + x) * 4;
      sr += tmp[masuk] - tmp[keluar];
      sg += tmp[masuk + 1] - tmp[keluar + 1];
      sb += tmp[masuk + 2] - tmp[keluar + 2];
    }
  }
  return out;
}

function terapkanBokehTiltShift(kanvas, efek) {
  if (!efek || efek.bokehJenis === 'tanpa' || efek.bokehKuat <= 0) return;
  const ctx = kanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return;
  const w = kanvas.width, h = kanvas.height;
  if (w < 4 || h < 4) return;
  let imgData;
  try { imgData = ctx.getImageData(0, 0, w, h); } catch { return; }
  const d = imgData.data;

  /* 2-pass separable box blur -> mendekati Gaussian bokeh halus & sangat cepat */
  const rad = Math.max(1, Math.round((efek.bokehKuat / 100) * Math.min(w, h) * 0.022));
  const pass1 = boxBlurPisah(d, w, h, rad);
  const blur = boxBlurPisah(pass1, w, h, Math.max(1, Math.round(rad * 0.8)));

  const cx = efek.bokehCx ?? 0.5;
  const cy = efek.bokehCy ?? 0.5;
  const zona = jepit((efek.bokehUkuran ?? 32) / 100, 0.08, 0.85);
  const transisi = Math.max(0.14, zona * 0.65);
  const sudutRad = ((efek.bokehSudut || 0) * Math.PI) / 180;
  const sinA = Math.sin(sudutRad);
  const cosA = Math.cos(sudutRad);
  const rasio = w / Math.max(1, h);

  for (let y = 0; y < h; y++) {
    const ny = (y + 0.5) / h;
    for (let x = 0; x < w; x++) {
      const nx = (x + 0.5) / w;
      let dist;
      if (efek.bokehJenis === 'linear') {
        /* Jarak tegak lurus terhadap pita fokus bersudut */
        dist = Math.abs(-(nx - cx) * sinA + (ny - cy) * cosA) * 2;
      } else {
        /* Jarak melingkar terkoreksi rasio aspek untuk bokeh radial */
        const dx = (nx - cx) * Math.min(1.6, Math.max(0.625, rasio));
        const dy = (ny - cy);
        dist = Math.hypot(dx, dy) * 2;
      }
      let t = jepit((dist - zona) / transisi, 0, 1);
      t = t * t * (3 - 2 * t);
      if (t <= 0.002) continue;
      const i = (y * w + x) * 4;
      d[i]     = Math.round(d[i] * (1 - t) + blur[i] * t);
      d[i + 1] = Math.round(d[i + 1] * (1 - t) + blur[i + 1] * t);
      d[i + 2] = Math.round(d[i + 2] * (1 - t) + blur[i + 2] * t);
    }
  }
  ctx.putImageData(imgData, 0, 0);
}

function terapkanLightLeak(kanvas, efek) {
  if (!efek || efek.leakJenis === 'tanpa' || efek.leakKuat <= 0) return;
  const ctx = kanvas.getContext('2d');
  if (!ctx || typeof ctx.createRadialGradient !== 'function') return;
  const w = kanvas.width, h = kanvas.height;
  const k = jepit(efek.leakKuat / 100, 0, 1);

  const palet = {
    hangat: [
      { x: 0.04, y: 0.22, r: 0.72, c0: `rgba(255,118,38,${(0.68 * k).toFixed(2)})`, c1: `rgba(255,186,73,${(0.24 * k).toFixed(2)})` },
      { x: 0.94, y: 0.84, r: 0.55, c0: `rgba(255,76,41,${(0.42 * k).toFixed(2)})`, c1: `rgba(255,148,77,${(0.12 * k).toFixed(2)})` },
    ],
    senja: [
      { x: 0.92, y: 0.16, r: 0.78, c0: `rgba(236,72,153,${(0.58 * k).toFixed(2)})`, c1: `rgba(249,115,22,${(0.22 * k).toFixed(2)})` },
      { x: 0.08, y: 0.88, r: 0.62, c0: `rgba(139,92,246,${(0.45 * k).toFixed(2)})`, c1: `rgba(236,72,153,${(0.14 * k).toFixed(2)})` },
    ],
    pelangi: [
      { x: 0.12, y: 0.15, r: 0.62, c0: `rgba(244,63,94,${(0.50 * k).toFixed(2)})`, c1: `rgba(250,204,21,${(0.22 * k).toFixed(2)})` },
      { x: 0.85, y: 0.75, r: 0.68, c0: `rgba(56,189,248,${(0.46 * k).toFixed(2)})`, c1: `rgba(168,85,247,${(0.18 * k).toFixed(2)})` },
    ],
    film: [
      { x: 0.0, y: 0.5, r: 0.52, c0: `rgba(255,58,28,${(0.72 * k).toFixed(2)})`, c1: `rgba(255,152,48,${(0.26 * k).toFixed(2)})` },
      { x: 0.24, y: 0.06, r: 0.45, c0: `rgba(255,214,102,${(0.36 * k).toFixed(2)})`, c1: `rgba(255,120,40,${(0.10 * k).toFixed(2)})` },
    ],
  }[efek.leakJenis];
  if (!palet) return;

  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const basis = Math.max(w, h);
  for (const g of palet) {
    const gr = ctx.createRadialGradient(g.x * w, g.y * h, 0, g.x * w, g.y * h, g.r * basis);
    gr.addColorStop(0, g.c0);
    gr.addColorStop(0.48, g.c1);
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = gr;
    ctx.fillRect(0, 0, w, h);
  }
  ctx.restore();
}

function teksTanggalDefault() {
  const d = new Date();
  const yy = String(d.getFullYear()).slice(2);
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `'${yy} ${mm} ${dd}`;
}

function gambarStempelTanggal(kanvas, efek) {
  if (!efek || !efek.tanggalAktif) return;
  const ctx = kanvas.getContext('2d');
  if (!ctx) return;
  const w = kanvas.width, h = kanvas.height;
  const teks = (efek.tanggalTeks || '').trim() || teksTanggalDefault();
  const px = Math.max(13, Math.round(Math.min(w, h) * 0.038));
  const padX = Math.round(w * 0.045);
  const padY = Math.round(h * 0.045);

  ctx.save();
  ctx.font = `700 ${px}px "Courier New", ui-monospace, monospace`;
  ctx.fillStyle = efek.tanggalWarna || '#ff7b29';
  ctx.shadowColor = efek.tanggalWarna || '#ff7b29';
  ctx.shadowBlur = Math.max(4, px * 0.36);
  ctx.globalAlpha = 0.92;

  let x = w - padX, y = h - padY;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'bottom';
  if (efek.tanggalPosisi === 'bl') {
    x = padX; ctx.textAlign = 'left';
  } else if (efek.tanggalPosisi === 'tr') {
    y = padY; ctx.textBaseline = 'top';
  }
  gambarTeksBerjarak(ctx, teks, x, y, px * 0.12, false);
  ctx.restore();
}

/* ── F5.5: Efek Visual Kreatif & Artistik Lanjutan ── */
function terapkanCermin(kanvas, mode) {
  if (!mode || mode === 'tanpa') return;
  const ctx = kanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return;
  const w = kanvas.width, h = kanvas.height;
  if (w < 4 || h < 4) return;
  let img;
  try { img = ctx.getImageData(0, 0, w, h); } catch { return; }
  const src = new Uint8ClampedArray(img.data);
  const d = img.data;
  const hw = Math.floor(w / 2);
  const hh = Math.floor(h / 2);

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let sx = x, sy = y;
      if (mode === 'kiri') {
        sx = x < hw ? x : (w - 1 - x);
      } else if (mode === 'kanan') {
        sx = x >= hw ? x : (w - 1 - x);
      } else if (mode === 'atas') {
        sy = y < hh ? y : (h - 1 - y);
      } else if (mode === 'kaleidoskop') {
        sx = x < hw ? x : (w - 1 - x);
        sy = y < hh ? y : (h - 1 - y);
      }
      const si = (sy * w + sx) * 4;
      const di = (y * w + x) * 4;
      d[di] = src[si]; d[di + 1] = src[si + 1]; d[di + 2] = src[si + 2];
    }
  }
  ctx.putImageData(img, 0, 0);
}

function terapkanColorPop(kanvas, efek) {
  if (!efek || !efek.colorPopAktif) return;
  const ctx = kanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return;
  const w = kanvas.width, h = kanvas.height;
  let img;
  try { img = ctx.getImageData(0, 0, w, h); } catch { return; }
  const d = img.data;
  const targetHue = ((efek.colorPopHue || 0) % 360 + 360) % 360;
  const rentang = jepit(efek.colorPopRentang ?? 34, 12, 90);

  for (let i = 0; i < d.length; i += 4) {
    const r = d[i] / 255, g = d[i + 1] / 255, b = d[i + 2] / 255;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    const delta = mx - mn;
    const luma = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
    const sat = mx > 0 ? delta / mx : 0;

    if (delta < 0.04 || sat < 0.14) {
      d[i] = d[i + 1] = d[i + 2] = Math.round(luma);
      continue;
    }
    let hue = 0;
    if (mx === r) hue = 60 * (((g - b) / delta) % 6);
    else if (mx === g) hue = 60 * ((b - r) / delta + 2);
    else hue = 60 * ((r - g) / delta + 4);
    if (hue < 0) hue += 360;

    let diff = Math.abs(hue - targetHue);
    if (diff > 180) diff = 360 - diff;

    /* Falloff lembut dari warna target ke B&W */
    let simpan = 0;
    if (diff <= rentang * 0.65) simpan = 1;
    else if (diff < rentang * 1.35) {
      const t = 1 - (diff - rentang * 0.65) / (rentang * 0.7);
      simpan = t * t * (3 - 2 * t);
    }
    if (simpan < 0.999) {
      d[i]     = Math.round(luma * (1 - simpan) + d[i] * simpan);
      d[i + 1] = Math.round(luma * (1 - simpan) + d[i + 1] * simpan);
      d[i + 2] = Math.round(luma * (1 - simpan) + d[i + 2] * simpan);
    }
  }
  ctx.putImageData(img, 0, 0);
}

function terapkanGayaArtistik(kanvas, efek) {
  if (!efek || !efek.gayaJenis || efek.gayaJenis === 'tanpa') return;
  const ctx = kanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return;
  const w = kanvas.width, h = kanvas.height;
  if (w < 4 || h < 4) return;
  const k = jepit(efek.gayaKuat ?? 55, 10, 100) / 100;

  if (efek.gayaJenis === 'pixel') {
    const blok = Math.max(3, Math.round((Math.min(w, h) / 68) * (0.45 + k * 2.1)));
    let img;
    try { img = ctx.getImageData(0, 0, w, h); } catch { return; }
    const d = img.data;
    const levels = Math.max(4, Math.round(14 - k * 8));
    const step = 255 / levels;

    for (let by = 0; by < h; by += blok) {
      for (let bx = 0; bx < w; bx += blok) {
        const cx = Math.min(w - 1, bx + (blok >> 1));
        const cy = Math.min(h - 1, by + (blok >> 1));
        const ci = (cy * w + cx) * 4;
        const qr = Math.round(Math.round(d[ci] / step) * step);
        const qg = Math.round(Math.round(d[ci + 1] / step) * step);
        const qb = Math.round(Math.round(d[ci + 2] / step) * step);
        const yMax = Math.min(h, by + blok);
        const xMax = Math.min(w, bx + blok);
        for (let py = by; py < yMax; py++) {
          for (let px = bx; px < xMax; px++) {
            const di = (py * w + px) * 4;
            d[di] = qr; d[di + 1] = qg; d[di + 2] = qb;
          }
        }
      }
    }
    ctx.putImageData(img, 0, 0);
    return;
  }

  if (efek.gayaJenis === 'halftone') {
    let img;
    try { img = ctx.getImageData(0, 0, w, h); } catch { return; }
    const d = img.data;
    const sel = Math.max(4, Math.round((Math.min(w, h) / 72) * (0.65 + k * 1.45)));
    ctx.save();
    ctx.fillStyle = '#f8f5ee';
    ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += sel) {
      for (let x = 0; x < w; x += sel) {
        const cx = Math.min(w - 1, x + (sel >> 1));
        const cy = Math.min(h - 1, y + (sel >> 1));
        const ci = (cy * w + cx) * 4;
        const r = d[ci], g = d[ci + 1], b = d[ci + 2];
        const luma = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
        const rad = (1 - luma) * (sel * 0.54);
        if (rad < 0.6) continue;
        ctx.fillStyle = `rgb(${Math.round(r * 0.45)},${Math.round(g * 0.45)},${Math.round(b * 0.48)})`;
        ctx.beginPath();
        ctx.arc(x + sel * 0.5, y + sel * 0.5, rad, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
    return;
  }

  if (efek.gayaJenis === 'sketsa') {
    /* Deteksi tepi Sobel terbalik -> arsiran pensil grafit di atas kertas hangat */
    let img;
    try { img = ctx.getImageData(0, 0, w, h); } catch { return; }
    const d = img.data;
    const gray = new Float32Array(w * h);
    for (let i = 0; i < w * h; i++) {
      const pi = i * 4;
      gray[i] = 0.299 * d[pi] + 0.587 * d[pi + 1] + 0.114 * d[pi + 2];
    }
    const kuatTepi = 1.15 + k * 1.85;
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const idx = y * w + x;
        const gx = -gray[idx - w - 1] - 2 * gray[idx - 1] - gray[idx + w - 1]
          + gray[idx - w + 1] + 2 * gray[idx + 1] + gray[idx + w + 1];
        const gy = -gray[idx - w - 1] - 2 * gray[idx - w] - gray[idx - w + 1]
          + gray[idx + w - 1] + 2 * gray[idx + w] + gray[idx + w + 1];
        const mag = Math.min(255, Math.hypot(gx, gy) * kuatTepi * 0.42);
        const arsir = 250 - mag * 0.86 - (255 - gray[idx]) * 0.14;
        const v = Math.round(jepit(arsir, 22, 250));
        const pi = idx * 4;
        d[pi] = v; d[pi + 1] = Math.max(0, v - 2); d[pi + 2] = Math.max(0, v - 6);
      }
    }
    ctx.putImageData(img, 0, 0);
    return;
  }

  if (efek.gayaJenis === 'lukisan') {
    /* Lukisan cat minyak / gouache: blur lembut + kuantisasi warna kaya + saturasi hangat */
    let img;
    try { img = ctx.getImageData(0, 0, w, h); } catch { return; }
    const rad = Math.max(1, Math.round(1 + k * 3));
    const halus = boxBlurPisah(img.data, w, h, rad);
    const d = img.data;
    const levels = Math.max(4, Math.round(10 - k * 5));
    const step = 255 / levels;
    for (let i = 0; i < d.length; i += 4) {
      d[i]     = Math.round(jepit(Math.round(halus[i] / step) * step, 0, 255));
      d[i + 1] = Math.round(jepit(Math.round(halus[i + 1] / step) * step, 0, 255));
      d[i + 2] = Math.round(jepit(Math.round(halus[i + 2] / step) * step, 0, 255));
    }
    ctx.putImageData(img, 0, 0);
  }
}

function terapkanRgbSplit(kanvas, efek) {
  if (!efek || efek.rgbSplit <= 0) return;
  const ctx = kanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return;
  const w = kanvas.width, h = kanvas.height;
  if (w < 4 || h < 4) return;
  let img;
  try { img = ctx.getImageData(0, 0, w, h); } catch { return; }
  const src = new Uint8ClampedArray(img.data);
  const d = img.data;
  const k = efek.rgbSplit / 100;
  const geser = Math.max(1, Math.round(k * Math.min(w, h) * 0.028));

  for (let y = 0; y < h; y++) {
    /* Aksen scanline glitch halus ketika intensitas > 55% */
    const barisGlitch = (k > 0.55 && ((y * 17) % 53) < 2) ? Math.round(geser * 1.4) : 0;
    const row = y * w;
    for (let x = 0; x < w; x++) {
      const xr = jepit(x - geser - barisGlitch, 0, w - 1);
      const xb = jepit(x + geser + barisGlitch, 0, w - 1);
      const di = (row + x) * 4;
      d[di]     = src[(row + xr) * 4];
      d[di + 2] = src[(row + xb) * 4 + 2];
    }
  }
  ctx.putImageData(img, 0, 0);
}

function terapkanCineBloom(kanvas, efek) {
  if (!efek || efek.bloomKuat <= 0) return;
  const ctx = kanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return;
  const w = kanvas.width, h = kanvas.height;
  if (w < 4 || h < 4) return;
  let img;
  try { img = ctx.getImageData(0, 0, w, h); } catch { return; }
  const d = img.data;
  const k = efek.bloomKuat / 100;

  /* Ekstrak sorotan terang (> 165) lalu blur sebagai pendar halation hangat */
  const sorot = new Uint8ClampedArray(d.length);
  for (let i = 0; i < d.length; i += 4) {
    const luma = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
    const wgt = jepit((luma - 155) / 100, 0, 1);
    sorot[i]     = Math.round(d[i] * wgt * 1.08);
    sorot[i + 1] = Math.round(d[i + 1] * wgt * 0.96);
    sorot[i + 2] = Math.round(d[i + 2] * wgt * 0.88);
    sorot[i + 3] = 255;
  }
  const rad = Math.max(2, Math.round(Math.min(w, h) * 0.025 * (0.4 + k * 0.9)));
  const pendar = boxBlurPisah(boxBlurPisah(sorot, w, h, rad), w, h, Math.max(1, Math.round(rad * 0.7)));
  const alpha = k * 0.78;

  /* Screen blend: 1 - (1 - a)(1 - b) */
  for (let i = 0; i < d.length; i += 4) {
    for (let c = 0; c < 3; c++) {
      const a = d[i + c] / 255;
      const b = (pendar[i + c] / 255) * alpha;
      d[i + c] = Math.round(jepit((1 - (1 - a) * (1 - b)) * 255, 0, 255));
    }
  }
  ctx.putImageData(img, 0, 0);
}

function terapkanRainbowFlare(kanvas, efek) {
  if (!efek || !efek.flareJenis || efek.flareJenis === 'tanpa' || efek.flareKuat <= 0) return;
  const ctx = kanvas.getContext('2d');
  if (!ctx || typeof ctx.createRadialGradient !== 'function') return;
  const w = kanvas.width, h = kanvas.height;
  const cx = jepit(efek.flareX ?? 0.28, 0.02, 0.98) * w;
  const cy = jepit(efek.flareY ?? 0.24, 0.02, 0.98) * h;
  const k = jepit(efek.flareKuat / 100, 0, 1);
  const radMax = Math.max(w, h) * 0.55;

  ctx.save();
  ctx.globalCompositeOperation = 'screen';

  if (efek.flareJenis === 'pelangi') {
    /* Busur pelangi optik + pendar inti lembut */
    const inti = ctx.createRadialGradient(cx, cy, 0, cx, cy, radMax * 0.65);
    inti.addColorStop(0, `rgba(255,250,235,${(0.75 * k).toFixed(2)})`);
    inti.addColorStop(0.28, `rgba(255,214,140,${(0.32 * k).toFixed(2)})`);
    inti.addColorStop(0.55, `rgba(244,114,182,${(0.18 * k).toFixed(2)})`);
    inti.addColorStop(0.72, `rgba(56,189,248,${(0.18 * k).toFixed(2)})`);
    inti.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = inti;
    ctx.fillRect(0, 0, w, h);

    const warnaBusur = ['#ef4444', '#facc15', '#34d399', '#38bdf8', '#a855f7'];
    for (let i = 0; i < warnaBusur.length; i++) {
      ctx.strokeStyle = warnaBusur[i];
      ctx.globalAlpha = 0.18 * k;
      ctx.lineWidth = Math.max(3, radMax * 0.032);
      ctx.beginPath();
      ctx.arc(cx, cy, radMax * (0.42 + i * 0.045), 0, Math.PI * 2);
      ctx.stroke();
    }
  } else if (efek.flareJenis === 'matahari') {
    /* Sinar surya keemasan + berkas cahaya radial */
    const surya = ctx.createRadialGradient(cx, cy, 0, cx, cy, radMax * 0.85);
    surya.addColorStop(0, `rgba(255,252,224,${(0.88 * k).toFixed(2)})`);
    surya.addColorStop(0.24, `rgba(255,204,102,${(0.48 * k).toFixed(2)})`);
    surya.addColorStop(0.65, `rgba(249,115,22,${(0.14 * k).toFixed(2)})`);
    surya.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = surya;
    ctx.fillRect(0, 0, w, h);

    ctx.translate(cx, cy);
    for (let i = 0; i < 12; i++) {
      ctx.rotate(Math.PI / 6);
      const ray = ctx.createLinearGradient(0, 0, radMax * 0.72, 0);
      ray.addColorStop(0, `rgba(255,244,200,${(0.28 * k).toFixed(2)})`);
      ray.addColorStop(1, 'rgba(255,200,100,0)');
      ctx.fillStyle = ray;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(radMax * 0.72, -radMax * 0.04);
      ctx.lineTo(radMax * 0.72, radMax * 0.04);
      ctx.closePath();
      ctx.fill();
    }
  } else if (efek.flareJenis === 'prisma') {
    /* Pantulan cincin lensa diagonal melewati pusat foto */
    const dx = w * 0.5 - cx;
    const dy = h * 0.5 - cy;
    const titik = [
      { t: 0,    r: 0.34, c: `rgba(255,248,225,${(0.72 * k).toFixed(2)})` },
      { t: 0.75, r: 0.16, c: `rgba(56,189,248,${(0.28 * k).toFixed(2)})` },
      { t: 1.35, r: 0.22, c: `rgba(244,114,182,${(0.26 * k).toFixed(2)})` },
      { t: 1.85, r: 0.14, c: `rgba(250,204,21,${(0.28 * k).toFixed(2)})` },
    ];
    for (const p of titik) {
      const px = cx + dx * p.t;
      const py = cy + dy * p.t;
      const rr = radMax * p.r;
      const g = ctx.createRadialGradient(px, py, 0, px, py, rr);
      g.addColorStop(0, p.c);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }
  }
  ctx.restore();
}

function terapkanDebuFilm(kanvas, efek) {
  if (!efek || efek.debuKuat <= 0) return;
  const ctx = kanvas.getContext('2d');
  if (!ctx) return;
  const w = kanvas.width, h = kanvas.height;
  const k = efek.debuKuat / 100;

  /* PRNG deterministik agar pola debu & goresan stabil tidak berkedip */
  let seed = 133791;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  ctx.save();
  ctx.globalCompositeOperation = 'screen';

  /* 1. Partikel debu film halus */
  const jmlDebu = Math.round(28 + k * 95);
  for (let i = 0; i < jmlDebu; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const r = Math.max(0.7, (0.5 + rand() * 1.9) * (Math.min(w, h) / 720));
    ctx.fillStyle = `rgba(255,248,236,${((0.18 + rand() * 0.45) * k).toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  /* 2. Serat & goresan vertikal film 35mm */
  const jmlGores = Math.round(2 + k * 8);
  for (let i = 0; i < jmlGores; i++) {
    const x = rand() * w;
    const y0 = rand() * h * 0.6;
    const panj = h * (0.25 + rand() * 0.65);
    ctx.strokeStyle = `rgba(255,244,226,${((0.12 + rand() * 0.25) * k).toFixed(2)})`;
    ctx.lineWidth = Math.max(0.7, (0.6 + rand() * 0.8) * (w / 900));
    ctx.beginPath();
    ctx.moveTo(x, y0);
    ctx.lineTo(x + (rand() - 0.5) * 3, Math.min(h, y0 + panj));
    ctx.stroke();
  }
  ctx.restore();
}

function terapkanScanDokumen(kanvas, efek) {
  if (!efek || !efek.scanDokumen || efek.scanDokumen === 'tanpa') return;
  const ctx = kanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return;
  const w = kanvas.width, h = kanvas.height;
  let img;
  try { img = ctx.getImageData(0, 0, w, h); } catch { return; }
  terapkanScanDokumenData(img.data, w, h, efek.scanDokumen, boxBlurPisah);
  ctx.putImageData(img, 0, 0);
}

function terapkanMatchColor(kanvas, efek) {
  if (!efek || !efek.matchStat || (efek.matchKuat ?? 0) <= 0) return;
  const ctx = kanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return;
  const w = kanvas.width, h = kanvas.height;
  let img;
  try { img = ctx.getImageData(0, 0, w, h); } catch { return; }
  terapkanMatchColorData(img.data, efek.matchStat, (efek.matchKuat ?? 80) / 100);
  ctx.putImageData(img, 0, 0);
}

function terapkanChromaKey(kanvas, efek) {
  if (!efek || !efek.chromaAktif) return;
  const ctx = kanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return;
  const w = kanvas.width, h = kanvas.height;
  let img;
  try { img = ctx.getImageData(0, 0, w, h); } catch { return; }
  terapkanChromaKeyData(img.data, efek.chromaTarget || '#ffffff', efek.chromaToleransi ?? 34, efek.chromaGanti || 'transparan');
  ctx.putImageData(img, 0, 0);
}

export async function hitungStatistikReferensiDariBlob(blob) {
  const loaded = await muatGambarDariBlob(blob);
  try {
    const c = document.createElement('canvas');
    const sc = Math.min(1, 240 / Math.max(loaded.lebar, loaded.tinggi));
    c.width = Math.max(8, Math.round(loaded.lebar * sc));
    c.height = Math.max(8, Math.round(loaded.tinggi * sc));
    const ctx = c.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;
    ctx.drawImage(loaded.asli, 0, 0, c.width, c.height);
    const rgba = ctx.getImageData(0, 0, c.width, c.height).data;
    return hitungStatistikLab(rgba);
  } finally {
    try { URL.revokeObjectURL(loaded.url); } catch {}
  }
}

export function deteksiWarnaLatarDariKanvas(kanvas) {
  if (!kanvas) return '#ffffff';
  const ctx = kanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return '#ffffff';
  try {
    const img = ctx.getImageData(0, 0, kanvas.width, kanvas.height);
    return deteksiWarnaTepiHex(img.data, kanvas.width, kanvas.height);
  } catch {
    return '#ffffff';
  }
}

function terapkanDarkroomF7Awal(kanvas, efek) {
  const adaPc = Array.isArray(efek.pointColor) && efek.pointColor.some(p => p && p.aktif && (p.hue || p.sat || p.lum));
  const adaFs = (efek.fsRatakan || 0) > 0 || (efek.fsTekstur || 0) !== 0;
  if (!adaPc && !adaFs) return;
  const ctx = kanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return;
  let img;
  try { img = ctx.getImageData(0, 0, kanvas.width, kanvas.height); } catch { return; }
  if (adaPc) terapkanPointColorData(img.data, kanvas.width, kanvas.height, efek.pointColor);
  if (adaFs) {
    terapkanFrequencySeparationData(img.data, kanvas.width, kanvas.height, {
      ratakan: efek.fsRatakan,
      tekstur: efek.fsTekstur,
      seluruhFoto: !!efek.fsSeluruh,
      aiKulitMask: efek.aiKulitMask || '',
    });
  }
  ctx.putImageData(img, 0, 0);
}

function terapkanFilmF7Akhir(kanvas, efek) {
  const adaHal = (efek.halasiKuat || 0) > 0;
  const adaGr = (efek.grainFilmKuat || 0) > 0;
  if (!adaHal && !adaGr) return;
  const ctx = kanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return;
  let img;
  try { img = ctx.getImageData(0, 0, kanvas.width, kanvas.height); } catch { return; }
  if (adaHal) terapkanHalationData(img.data, kanvas.width, kanvas.height, efek.halasiKuat, efek.halasiAmbang, efek.halasiRadius);
  if (adaGr) terapkanGrainFilmOrganikData(img.data, kanvas.width, kanvas.height, efek.grainFilmKuat, efek.grainFilmUkuran, efek.grainFilmWarna);
  ctx.putImageData(img, 0, 0);
}

function terapkanAiLanjutF7(kanvas, efek) {
  const adaGlare = (efek.aiGlareKuat || 0) > 0 || (efek.aiMoireKuat || 0) > 0;
  const adaDeblur = (efek.aiDeblurKuat || 0) > 0;
  const adaRelight = (efek.aiRelightKuat || 0) > 0;
  if (!adaGlare && !adaDeblur && !adaRelight) return;
  const ctx = kanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return;
  let img;
  try { img = ctx.getImageData(0, 0, kanvas.width, kanvas.height); } catch { return; }
  if (adaGlare) terapkanAntiGlareDanMoireData(img.data, kanvas.width, kanvas.height, { glare: efek.aiGlareKuat, moire: efek.aiMoireKuat });
  if (adaDeblur) terapkanMotionDeblurData(img.data, kanvas.width, kanvas.height, { kuat: efek.aiDeblurKuat, panjang: efek.aiDeblurPanjang, sudut: efek.aiDeblurSudut });
  if (adaRelight) {
    terapkanRelight3dData(img.data, kanvas.width, kanvas.height, {
      kuat: efek.aiRelightKuat,
      x: efek.aiRelightX,
      y: efek.aiRelightY,
      z: efek.aiRelightZ,
      ambient: efek.aiRelightAmbient,
      warna: efek.aiRelightWarna,
      aiDepthMask: efek.aiDepthMask || '',
    });
  }
  ctx.putImageData(img, 0, 0);
}

function terapkanEfekOptik(kanvas, efek) {
  if (!adaEfekAktif(efek)) return;
  terapkanFotoMalamAi(kanvas, efek.aiMalamKuat);
  terapkanPewarnaBwAi(kanvas, efek.aiWarnaBwKuat);
  terapkanAiLanjutF7(kanvas, efek);
  terapkanDarkroomF7Awal(kanvas, efek);
  terapkanPotretAi(kanvas, efek);
  terapkanRestorasiWajahAi(kanvas, efek);
  terapkanLangitAi(kanvas, efek);
  terapkanMatchColor(kanvas, efek);
  terapkanScanDokumen(kanvas, efek);
  terapkanCermin(kanvas, efek.cermin);
  terapkanColorPop(kanvas, efek);
  terapkanGayaArtistik(kanvas, efek);
  terapkanGayaIlustrasiAi(kanvas, efek.aiIlustrasiJenis, efek.aiIlustrasiKuat);
  terapkanOptikBioskop(kanvas, efek);
  terapkanDepth3dAi(kanvas, efek);
  terapkanBokehTiltShift(kanvas, efek);
  terapkanRgbSplit(kanvas, efek);
  terapkanCineBloom(kanvas, efek);
  terapkanFilmF7Akhir(kanvas, efek);
  terapkanLightLeak(kanvas, efek);
  terapkanRainbowFlare(kanvas, efek);
  terapkanDebuFilm(kanvas, efek);
  terapkanChromaKey(kanvas, efek);
  terapkanLatarAiSubjek(kanvas, efek);
  gambarStempelTanggal(kanvas, efek);
}

/* ── Tahap 4b (F4.7): Watermark Preset 1-Ketuk & Pola Miring Transparan ── */
function gambarWatermark(kanvas, wm) {
  if (!adaWatermarkAktif(wm)) return;
  const ctx = kanvas.getContext('2d');
  if (!ctx) return;
  const w = kanvas.width, h = kanvas.height;
  const teks = wm.teks.trim();
  const px = Math.max(11, Math.round((wm.ukuran / 100) * Math.min(w, h)));
  const warna = wm.warna || '#ffffff';
  const alpha = jepit((wm.opasitas ?? 55) / 100, 0.1, 1);

  ctx.save();
  ctx.font = `600 ${px}px system-ui, -apple-system, sans-serif`;
  ctx.fillStyle = warna;
  ctx.globalAlpha = alpha;
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = Math.max(2, px * 0.18);
  ctx.shadowOffsetY = 1;

  if (wm.posisi === 'pola') {
    /* Pola miring berulang transparan untuk proteksi foto */
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const mw = (ctx.measureText ? ctx.measureText(teks).width : teks.length * px * 0.6);
    const stepX = Math.max(px * 4, mw + px * 2.4);
    const stepY = Math.max(px * 3.2, px * 4.2);
    ctx.translate(w / 2, h / 2);
    ctx.rotate((-28 * Math.PI) / 180);
    const diag = Math.hypot(w, h) * 0.72;
    for (let yy = -diag; yy <= diag; yy += stepY) {
      for (let xx = -diag; xx <= diag; xx += stepX) {
        ctx.fillText(teks, xx, yy);
      }
    }
    ctx.restore();
    return;
  }

  const padX = Math.round(w * 0.036);
  const padY = Math.round(h * 0.034);
  if (wm.posisi === 'tengah') {
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(teks, w / 2, h / 2);
  } else if (wm.posisi === 'tl') {
    ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    ctx.fillText(teks, padX, padY);
  } else if (wm.posisi === 'tr') {
    ctx.textAlign = 'right'; ctx.textBaseline = 'top';
    ctx.fillText(teks, w - padX, padY);
  } else if (wm.posisi === 'bl') {
    ctx.textAlign = 'left'; ctx.textBaseline = 'bottom';
    ctx.fillText(teks, padX, h - padY);
  } else {
    ctx.textAlign = 'right'; ctx.textBaseline = 'bottom';
    ctx.fillText(teks, w - padX, h - padY);
  }
  ctx.restore();
}

/* F4.6: Ambil warna rata-rata 5×5 piksel pada koordinat (nx, ny) dari foto pasca-geometri tanpa warna
   untuk kalibrasi Pipet White Balance (Eyedropper) yang akurat. */
export function ambilSampelRgbDasar(sumber, resep, nx, ny) {
  if (!sumber || typeof document === 'undefined') return null;
  const r = normalisasiResep(resep);
  const geo = renderGeometri(sumber, r, { maksSisi: 480 });
  const ctx = geo.getContext('2d', { willReadFrequently: true });
  if (!ctx || !geo.width || !geo.height) return null;
  const cx = jepit(Math.round(nx * geo.width), 0, geo.width - 1);
  const cy = jepit(Math.round(ny * geo.height), 0, geo.height - 1);
  const x0 = Math.max(0, cx - 2);
  const y0 = Math.max(0, cy - 2);
  const sw = Math.min(geo.width - x0, 5);
  const sh = Math.min(geo.height - y0, 5);
  try {
    const d = ctx.getImageData(x0, y0, sw, sh).data;
    let sr = 0, sg = 0, sb = 0, n = 0;
    for (let i = 0; i < d.length; i += 4) {
      sr += d[i]; sg += d[i + 1]; sb += d[i + 2]; n++;
    }
    if (!n) return null;
    return { r: Math.round(sr / n), g: Math.round(sg / n), b: Math.round(sb / n) };
  } catch {
    return null;
  }
}

/* F4.2: Hitung bounding box ternormalisasi (0..1) untuk Teks atau Lapisan Overlay
   agar kotak seleksi interaktif di kanvas menempel presisi mengikuti font/rasio/rotasi. */
export function hitungKotakItem(kanvas, jenis, item) {
  if (!kanvas || !kanvas.width || !kanvas.height || !item) return null;
  const w = kanvas.width;
  const h = kanvas.height;

  if (jenis === 'lapisan') {
    if (item.tipe === 'penyesuaian') return null;
    const img = item.dataUrl ? cacheOverlayImg.get(item.dataUrl) : null;
    const iw = img ? (img.naturalWidth || img.width || 0) : 0;
    const ih = img ? (img.naturalHeight || img.height || 0) : 0;
    const rasio = item.rasio || (iw && ih ? iw / ih : 1);
    const basis = Math.min(w, h);
    const drawW = basis * (item.skala ?? 0.4);
    const drawH = drawW / Math.max(0.05, rasio);
    return {
      cx: item.x,
      cy: item.y,
      w: jepit(drawW / w, 0.04, 1.8),
      h: jepit(drawH / h, 0.04, 1.8),
      rotasi: item.rotasi || 0,
    };
  }

  if (jenis === 'teks') {
    const isi = String(item.isi || '');
    const fontDef = FONT_TEKS.find(f => f.id === item.font) || FONT_TEKS[0];
    const px = Math.max(12, Math.round(((item.ukuran ?? 7) / 100) * h));
    const baris = (isi.trim() ? isi : 'Teks').split('\n');
    const lineH = px * 1.24;
    const spasiPx = (item.spasi || 0) * (px / 32);
    const ctx = kanvas.getContext('2d');
    let maksW = 0;
    if (ctx) {
      ctx.save();
      ctx.font = `${item.miring ? 'italic ' : ''}${item.tebal ? '700 ' : '400 '}${px}px ${fontDef.css}`;
      for (const b of baris) {
        const mw = (ctx.measureText ? ctx.measureText(b).width : b.length * px * 0.6)
          + Math.max(0, [...b].length - 1) * spasiPx;
        if (mw > maksW) maksW = mw;
      }
      ctx.restore();
    } else {
      maksW = Math.max(...baris.map(b => b.length)) * px * 0.6;
    }
    const padX = px * 0.42;
    const padY = px * 0.28;
    const boxW = Math.max(px * 1.4, maksW + padX * 2);
    const boxH = Math.max(px * 1.2, baris.length * lineH + padY * 2);
    let offsetX = 0;
    if (item.rata === 'left') offsetX = boxW / 2 - padX;
    else if (item.rata === 'right') offsetX = -(boxW / 2 - padX);
    const rad = ((item.rotasi || 0) * Math.PI) / 180;
    const cxPx = item.x * w + offsetX * Math.cos(rad);
    const cyPx = item.y * h + offsetX * Math.sin(rad);
    return {
      cx: cxPx / w,
      cy: cyPx / h,
      w: jepit(boxW / w, 0.06, 1.6),
      h: jepit(boxH / h, 0.04, 1.6),
      rotasi: item.rotasi || 0,
    };
  }
  return null;
}

/* Render pipeline penuh ke targetCanvas.
   F4.1: opsi.draft = true menurunkan resolusi sementara ke MAKS_DRAFT_SISI (640px)
   ketika ada operasi CPU berat (Selektif/Masker atau Retouch) agar seretan 60 FPS mulus. */
export function renderKeKanvas(sumber, resep, targetCanvas, opsi = {}) {
  if (!sumber || !targetCanvas) return { w: 0, h: 0, draft: false };
  const r = normalisasiResep(resep);
  const pakaiKeystone = !opsi.abaikanKeystone && adaKeystoneAktif(r.keystone);
  const pakaiDistorsi = !opsi.abaikanKeystone && Math.abs(r.lensa?.distorsi || 0) >= 1;
  const pakaiSharpenPro = r.sharpen > 0 && (r.sharpenMask > 0 || r.sharpenRadius !== 10);
  const beratCpu = r.masker.length > 0 || r.retouch.length > 0 || r.liquify.length > 0
    || r.goresan.length > 0 || r.lapisan.length > 0 || r.teks.length > 0 || !!r.lutId || pakaiKeystone
    || pakaiDistorsi || r.dehaze !== 0 || r.denoise > 0 || (r.lensa?.defringe || 0) > 0 || pakaiSharpenPro
    || (r.efek.bokehJenis !== 'tanpa' && r.efek.bokehKuat > 0)
    || (r.efek.halasiKuat || 0) > 0 || (r.efek.grainFilmKuat || 0) > 0
    || (r.efek.fsRatakan || 0) > 0 || (r.efek.aiDeblurKuat || 0) > 0
    || (r.efek.aiRelightKuat || 0) > 0 || (r.efek.aiGlareKuat || 0) > 0 || (r.efek.aiMoireKuat || 0) > 0
    || adaOptikBioskopAktif(r.efek)
    || (Array.isArray(r.efek.pointColor) && r.efek.pointColor.some(p => p && p.aktif && (p.hue || p.sat || p.lum)))
    || !!(opsi.softProofProfil && opsi.softProofProfil !== 'tanpa');
  const sumberBesar = Math.max(
    sumber.naturalWidth || sumber.width || 0,
    sumber.naturalHeight || sumber.height || 0
  ) > MAKS_DRAFT_SISI;
  const pakaiDraft = !!(opsi.draft && (beratCpu || sumberBesar || opsi.paksaDraft));

  const param = opsi.tanpaWarna
    ? gabungParameterEfektif({}, [])
    : gabungParameterEfektif(r, opsi.daftarPreset || (r.presetId && r.presetId !== 'asli' ? semuaPreset() : []));
  if (pakaiSharpenPro) param._pakaiSharpenPro = true;

  const butuh2DKhusus = !!(param.duotone || param.channelMix || param.kalibrasiAktif || param.bwAktif || pakaiSharpenPro);
  const batasDraft = (opsi.draftMaksSisi && (beratCpu || butuh2DKhusus)) ? opsi.draftMaksSisi : MAKS_DRAFT_SISI;
  const maksSisiEfektif = pakaiDraft
    ? (opsi.maksSisi ? Math.min(opsi.maksSisi, batasDraft) : batasDraft)
    : (opsi.maksSisi || 0);

  const perluPostDsp = !opsi.tanpaWarna && ((r.lensa?.defringe || 0) > 0 || param.denoise > 0 || param.dehaze !== 0 || pakaiSharpenPro);
  const perluLut = !opsi.tanpaWarna && !!(r.lutId && r.lutIntensitas > 0);
  const perluKreatif = !opsi.tanpaWarna && !opsi.abaikanCrop && !opsi.tanpaKreatif && !!(
    r.masker.length || adaEfekAktif(r.efek) || r.lapisan.length || r.goresan.length
    || r.teks.length || adaWatermarkAktif(r.watermark) || r.bingkai.jenis !== 'tanpa'
  );
  const perluClip = !!(opsi.tampilClipping && !opsi.tanpaWarna);
  const perluMutasiCpu = perluPostDsp || perluLut || perluKreatif || perluClip;

  /* Cache tahap geometri (rotasi, keystone, crop, distorsi, liquify, retouch):
     menggeser slider Light/Color/HSL/Grading/Curve tidak perlu menggambar ulang sumber. */
  const bolehCacheGeo = !!opsi.pakaiCacheGeo;
  const geoSig = bolehCacheGeo
    ? `${r.rotasi}|${r.balikH ? 1 : 0}|${r.balikV ? 1 : 0}|${r.lurus}|${r.perspektifH}|${r.perspektifV}|`
      + `${r.crop.x},${r.crop.y},${r.crop.w},${r.crop.h}|${maksSisiEfektif}|`
      + `${opsi.abaikanCrop ? 1 : 0}|${opsi.abaikanKeystone ? 1 : 0}|${opsi.tanpaWarna ? 1 : 0}|${opsi.tanpaKreatif ? 1 : 0}|`
      + `${pakaiKeystone ? JSON.stringify(r.keystone) : ''}|${pakaiDistorsi ? r.lensa.distorsi : ''}|`
      + `${(!opsi.tanpaWarna && !opsi.abaikanCrop && !opsi.tanpaKreatif && r.liquify.length) ? JSON.stringify(r.liquify) : ''}|`
      + `${(!opsi.tanpaWarna && !opsi.abaikanCrop && !opsi.tanpaKreatif && r.retouch.length) ? JSON.stringify(r.retouch) : ''}`
    : '';

  let geo;
  let geoTexKey = '';
  if (bolehCacheGeo && _cacheGeo && _cacheGeo.sumber === sumber && _cacheGeo.sig === geoSig) {
    geo = _cacheGeo.canvas;
    geoTexKey = _cacheGeo.texKey;
  } else {
    let sumberAktif = sumber;
    if (pakaiKeystone) {
      const ksCanvas = terapkanKeystoneKeKanvas(sumberAktif, r.keystone, maksSisiEfektif);
      if (ksCanvas) sumberAktif = ksCanvas;
    }

    geo = renderGeometri(sumberAktif, r, {
      abaikanCrop: !!opsi.abaikanCrop,
      maksSisi: maksSisiEfektif,
      _sudahNormal: true,
    });

    /* F6.5a: Koreksi distorsi lensa Barrel / Pincushion setelah geometri dasar agar resolusi sudah efisien */
    if (pakaiDistorsi) {
      const distC = terapkanDistorsiLensaKeKanvas(geo, r.lensa.distorsi);
      if (distC) {
        const gctx = geo.getContext('2d');
        if (gctx) { gctx.clearRect(0, 0, geo.width, geo.height); gctx.drawImage(distC, 0, 0); }
      }
    }

    /* F6.9: Liquify / Warp Mesh non-destruktif sebelum retouch & warna agar tekstur tetap menyatu */
    if (!opsi.tanpaWarna && !opsi.abaikanCrop && !opsi.tanpaKreatif && r.liquify.length) {
      terapkanLiquifyKeKanvas(geo, r.liquify);
    }

    /* F3.3 & F6.8: Retouch Lokal (Healing, Clone, Dodge, Burn, Soft Skin, Detail, Red-Eye) */
    if (!opsi.tanpaWarna && !opsi.abaikanCrop && !opsi.tanpaKreatif && r.retouch.length) {
      terapkanRetouch(geo, r.retouch);
    }

    if (bolehCacheGeo) {
      geoTexKey = `g${++_geoVersi}`;
      _cacheGeo = { sumber, sig: geoSig, canvas: geo, texKey: geoTexKey };
    }
  }

  let hasil = geo;
  let glLangsung = null;
  if (!opsi.tanpaWarna && !parameterNol(param)) {
    const glOut = (opsi.paksa2D || butuh2DKhusus) ? null : terapkanWarnaWebGL(geo, param, {
      texKey: geoTexKey,
      skipFloat16: pakaiDraft,
    });
    if (glOut) {
      if (!perluMutasiCpu) {
        /* Jalur tercepat: gambar hasil WebGL langsung ke targetCanvas tanpa kanvas perantara. */
        glLangsung = glOut;
      } else {
        const kerja = pastikanKanvasKerja(glOut.width, glOut.height);
        const kctx = kerja?.getContext('2d');
        if (kctx) {
          kctx.clearRect(0, 0, kerja.width, kerja.height);
          kctx.drawImage(glOut, 0, 0);
          hasil = kerja;
        }
      }
    } else {
      let sumber2D = geo;
      if (bolehCacheGeo) {
        const kerja = pastikanKanvasKerja(geo.width, geo.height);
        const kctx = kerja?.getContext('2d');
        if (kctx) {
          kctx.clearRect(0, 0, kerja.width, kerja.height);
          kctx.drawImage(geo, 0, 0);
          sumber2D = kerja;
        }
      }
      hasil = terapkanWarna2D(sumber2D, param);
    }
  } else if (bolehCacheGeo && perluMutasiCpu) {
    /* Jangan mutasi _cacheGeo.canvas ketika pascaproses CPU aktif (LUT/Masker/Efek/Teks/Bingkai). */
    const kerja = pastikanKanvasKerja(geo.width, geo.height);
    const kctx = kerja?.getContext('2d');
    if (kctx) {
      kctx.clearRect(0, 0, kerja.width, kerja.height);
      kctx.drawImage(geo, 0, 0);
      hasil = kerja;
    }
  }

  /* Fase 6 Gelombang 1: Darkroom Pro DSP (Defringe, Denoise Bilateral, Dehaze, & Sharpen Pro) */
  if (perluPostDsp) {
    const dctx = hasil.getContext('2d', { willReadFrequently: true });
    if (dctx && hasil.width > 2 && hasil.height > 2) {
      const imgD = dctx.getImageData(0, 0, hasil.width, hasil.height);
      if ((r.lensa?.defringe || 0) > 0) terapkanDefringeData(imgD.data, hasil.width, hasil.height, r.lensa.defringe);
      if (param.denoise > 0) terapkanDenoiseBilateralData(imgD.data, hasil.width, hasil.height, param.denoise);
      if (param.dehaze !== 0) terapkanDehazeData(imgD.data, hasil.width, hasil.height, param.dehaze);
      if (pakaiSharpenPro) terapkanSharpenProData(imgD.data, hasil.width, hasil.height, param.sharpen, param.sharpenRadius, param.sharpenMask);
      dctx.putImageData(imgD, 0, 0);
    }
  }

  /* F5.3: Terapkan 3D LUT (.CUBE) bila dipilih */
  if (perluLut) {
    const lut = opsi.lutObj || ambilLut(r.lutId);
    if (lut) terapkanLutKeKanvas(hasil, lut, r.lutIntensitas / 100);
  }

  /* Tahap Kreatif & Pro (Fase 2 + Fase 3 + Fase 4 + Fase 6 AI) dilewati saat Before/After Asli atau tab Potong */
  if (perluKreatif) {
    if (r.masker.length) terapkanMaskerSelektif(hasil, r.masker, opsi.overlayMaskerId || '', r.efek?.aiSubjekMask || '', r.efek?.aiLangitMask || '');
    if (adaEfekAktif(r.efek)) terapkanEfekOptik(hasil, r.efek);
    if (r.lapisan.length) gambarLapisanOverlay(hasil, r.lapisan, opsi.onAssetSiap);
    if (r.goresan.length) gambarGoresan(hasil, r.goresan);
    if (r.teks.length) gambarTeksDenganDepthSubjek(hasil, r.teks, r.efek, gambarLapisanTeks);
    if (adaWatermarkAktif(r.watermark)) gambarWatermark(hasil, r.watermark);
    if (r.bingkai.jenis !== 'tanpa') hasil = terapkanBingkai(hasil, r.bingkai);
  }

  /* F6.6: Clipping Warning Zebra — khusus pratinjau layar, tidak pernah diekspor */
  if (perluClip) {
    const cctx = hasil.getContext('2d', { willReadFrequently: true });
    if (cctx && hasil.width > 0 && hasil.height > 0) {
      const cImg = cctx.getImageData(0, 0, hasil.width, hasil.height);
      terapkanOverlayClippingData(cImg.data);
      cctx.putImageData(cImg, 0, 0);
    }
  }

  const outSumber = glLangsung || hasil;
  if (targetCanvas.width !== outSumber.width || targetCanvas.height !== outSumber.height) {
    targetCanvas.width = outSumber.width;
    targetCanvas.height = outSumber.height;
  }
  const tctx = targetCanvas.getContext('2d');
  if (tctx) {
    tctx.clearRect(0, 0, targetCanvas.width, targetCanvas.height);
    tctx.drawImage(outSumber, 0, 0);
  }

  /* F7.16 · Soft Proofing CMYK & Out-of-Gamut Warning (murni pratinjau layar, non-destruktif) */
  let softProof = null;
  if (opsi.softProofProfil && opsi.softProofProfil !== 'tanpa' && !opsi.tanpaWarna) {
    const pctx = targetCanvas.getContext('2d', { willReadFrequently: true });
    if (pctx && targetCanvas.width > 0 && targetCanvas.height > 0) {
      try {
        const img = pctx.getImageData(0, 0, targetCanvas.width, targetCanvas.height);
        softProof = terapkanSoftProofCmykData(img.data, targetCanvas.width, targetCanvas.height, {
          profil: opsi.softProofProfil,
          tampilGamut: !!opsi.tampilGamut,
          ambangDeltaE: Number(opsi.ambangGamutDeltaE) || 10,
        });
        pctx.putImageData(img, 0, 0);
      } catch {}
    }
  }
  return { w: targetCanvas.width, h: targetCanvas.height, draft: pakaiDraft, softProof };
}

export function buatThumbDataUrl(sumber, resep, maksSisi = 160, kualitas = 0.78) {
  if (!sumber || typeof document === 'undefined') return '';
  const c = document.createElement('canvas');
  renderKeKanvas(sumber, resep, c, { maksSisi, tanpaKreatif: true });
  try { return c.toDataURL('image/jpeg', kualitas); } catch { return ''; }
}

export function ambilHistogramDariKanvas(kanvas, jumlahBin = 64) {
  if (!kanvas || !kanvas.width || !kanvas.height || typeof document === 'undefined') {
    return hitungHistogram(null, jumlahBin);
  }
  const skala = Math.min(1, 180 / Math.max(kanvas.width, kanvas.height));
  const w = Math.max(1, Math.round(kanvas.width * skala));
  const h = Math.max(1, Math.round(kanvas.height * skala));
  const tmp = document.createElement('canvas');
  tmp.width = w; tmp.height = h;
  const ctx = tmp.getContext('2d', { willReadFrequently: true });
  if (!ctx) return hitungHistogram(null, jumlahBin);
  ctx.drawImage(kanvas, 0, 0, w, h);
  try {
    return hitungHistogram(ctx.getImageData(0, 0, w, h).data, jumlahBin);
  } catch {
    return hitungHistogram(null, jumlahBin);
  }
}

/* F2.6: Render Kolase Multi-Foto (2–6 foto) ke kanvas target (cover crop rapi per sel). */
export function renderKolaseKeKanvas(gambarList, selList, targetCanvas, opsi = {}) {
  const lebar = Math.max(100, Math.round(Number(opsi.lebar) || 1200));
  const tinggi = Math.max(100, Math.round(Number(opsi.tinggi) || 1200));
  const celah = Math.max(0, Math.round(Number(opsi.celah ?? 12)));
  const sudut = Math.max(0, Math.round(Number(opsi.sudut ?? 10)));
  const latar = opsi.latar || '#ffffff';

  targetCanvas.width = lebar;
  targetCanvas.height = tinggi;
  const ctx = targetCanvas.getContext('2d');
  if (!ctx) return { w: lebar, h: tinggi };

  ctx.fillStyle = latar;
  ctx.fillRect(0, 0, lebar, tinggi);

  const dalamW = Math.max(10, lebar - celah * 2);
  const dalamH = Math.max(10, tinggi - celah * 2);

  for (let i = 0; i < selList.length; i++) {
    const [nx, ny, nw, nh] = selList[i];
    const x = Math.round(celah + nx * dalamW + (nx > 0 ? celah * 0.5 : 0));
    const y = Math.round(celah + ny * dalamH + (ny > 0 ? celah * 0.5 : 0));
    const x2 = Math.round(celah + (nx + nw) * dalamW - (nx + nw < 0.999 ? celah * 0.5 : 0));
    const y2 = Math.round(celah + (ny + nh) * dalamH - (ny + nh < 0.999 ? celah * 0.5 : 0));
    const cw = Math.max(4, x2 - x);
    const ch = Math.max(4, y2 - y);

    ctx.save();
    if (sudut > 0) {
      gambarRectBulat(ctx, x, y, cw, ch, sudut);
      ctx.clip();
    } else {
      ctx.beginPath();
      ctx.rect(x, y, cw, ch);
      ctx.clip();
    }

    const img = gambarList[i];
    if (img) {
      const { w: iw, h: ih } = ukuranSumber(img);
      const scale = Math.max(cw / iw, ch / ih);
      const dw = iw * scale;
      const dh = ih * scale;
      ctx.drawImage(img, x + (cw - dw) / 2, y + (ch - dh) / 2, dw, dh);
    } else {
      ctx.fillStyle = '#242936';
      ctx.fillRect(x, y, cw, ch);
    }
    ctx.restore();
  }
  return { w: lebar, h: tinggi };
}

/* ── F5.9: Render Photobooth Strip 4-Pose (Life4Cuts) & Freestyle Scrapbook ── */
export function renderPhotoboothKeKanvas(gambarList, kanvasOut, opsi = {}) {
  const jumlah = jepit(Math.max(3, Math.min(4, gambarList.length || 4)), 3, 4);
  const w = Math.max(180, Math.round(opsi.lebar || 600));
  const h = Math.max(480, Math.round(opsi.tinggi || 1800));
  const latar = opsi.latar || '#ffffff';
  const judul = (opsi.judul || 'HARA 4CUTS').trim();
  const sub = (opsi.sub || new Date().toISOString().slice(0, 10).replace(/-/g, '.')).trim();
  const sudut = Math.max(0, Math.round(opsi.sudut ?? 12));

  kanvasOut.width = w;
  kanvasOut.height = h;
  const ctx = kanvasOut.getContext('2d');
  if (!ctx) return { w, h };

  ctx.fillStyle = latar;
  ctx.fillRect(0, 0, w, h);

  const padX = Math.round(w * 0.068);
  const padAtas = Math.round(w * 0.068);
  const footerH = Math.round(h * 0.125);
  const gap = Math.max(6, Math.round(opsi.celah ?? (w * 0.03)));
  const slotW = w - padX * 2;
  const tersediaH = h - padAtas - footerH - gap * (jumlah - 1);
  const slotH = Math.max(40, Math.floor(tersediaH / jumlah));

  for (let i = 0; i < jumlah; i++) {
    const x = padX;
    const y = padAtas + i * (slotH + gap);
    ctx.save();
    if (sudut > 0) {
      gambarRectBulat(ctx, x, y, slotW, slotH, sudut);
      ctx.clip();
    } else {
      ctx.beginPath();
      ctx.rect(x, y, slotW, slotH);
      ctx.clip();
    }
    const img = gambarList[i];
    if (img) {
      const { w: iw, h: ih } = ukuranSumber(img);
      const sc = Math.max(slotW / iw, slotH / ih);
      const dw = iw * sc, dh = ih * sc;
      ctx.drawImage(img, x + (slotW - dw) / 2, y + (slotH - dh) / 2, dw, dh);
    } else {
      ctx.fillStyle = '#242936';
      ctx.fillRect(x, y, slotW, slotH);
    }
    ctx.restore();
  }

  /* Teks footer ala Life4Cuts */
  const gelap = /^#(0|1|2|3)/i.test(latar.trim());
  const warnaTeks = gelap ? '#f4f4f5' : '#18181b';
  const warnaSub = gelap ? 'rgba(244,244,245,0.68)' : 'rgba(24,24,27,0.58)';
  const yFooter = h - footerH * 0.54;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = warnaTeks;
  ctx.font = `800 ${Math.max(12, Math.round(w * 0.056))}px Inter, system-ui, sans-serif`;
  gambarTeksBerjarak(ctx, judul.toUpperCase(), w / 2, yFooter - footerH * 0.1, Math.max(1.5, w * 0.006), false);
  ctx.fillStyle = warnaSub;
  ctx.font = `500 ${Math.max(9, Math.round(w * 0.028))}px "JetBrains Mono", ui-monospace, monospace`;
  ctx.fillText(sub, w / 2, yFooter + footerH * 0.22);
  ctx.restore();

  return { w, h };
}

export function renderScrapbookKeKanvas(gambarList, kanvasOut, opsi = {}) {
  const w = Math.max(200, Math.round(opsi.lebar || 1440));
  const h = Math.max(200, Math.round(opsi.tinggi || 1440));
  const latar = opsi.latar || '#f5efe6';
  const seed = opsi.seed || 1;
  const slots = daftarSlotScrapbook(Math.max(2, gambarList.length || 2), seed);

  kanvasOut.width = w;
  kanvasOut.height = h;
  const ctx = kanvasOut.getContext('2d');
  if (!ctx) return { w, h };

  ctx.fillStyle = latar;
  ctx.fillRect(0, 0, w, h);

  const pitaWarna = ['rgba(244,114,182,0.58)', 'rgba(251,191,36,0.58)', 'rgba(96,165,250,0.58)', 'rgba(52,211,153,0.58)'];

  for (let i = 0; i < slots.length; i++) {
    const s = slots[i];
    const cardW = Math.round(w * s.w);
    const cardH = Math.round(cardW * 1.12);
    const pad = Math.max(6, Math.round(cardW * 0.055));
    const padB = Math.round(cardW * 0.16);
    const imgW = cardW - pad * 2;
    const imgH = cardH - pad - padB;

    ctx.save();
    ctx.translate(s.x * w, s.y * h);
    ctx.rotate((s.rot * Math.PI) / 180);

    /* Bayangan kartu polaroid */
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.28)';
    ctx.shadowBlur = Math.max(8, Math.round(w * 0.018));
    ctx.shadowOffsetY = Math.max(3, Math.round(w * 0.008));
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-cardW / 2, -cardH / 2, cardW, cardH);
    ctx.restore();

    /* Foto di dalam kartu */
    ctx.save();
    ctx.beginPath();
    ctx.rect(-cardW / 2 + pad, -cardH / 2 + pad, imgW, imgH);
    ctx.clip();
    const img = gambarList[i];
    if (img) {
      const { w: iw, h: ih } = ukuranSumber(img);
      const sc = Math.max(imgW / iw, imgH / ih);
      const dw = iw * sc, dh = ih * sc;
      ctx.drawImage(img, -cardW / 2 + pad + (imgW - dw) / 2, -cardH / 2 + pad + (imgH - dh) / 2, dw, dh);
    } else {
      ctx.fillStyle = '#242936';
      ctx.fillRect(-cardW / 2 + pad, -cardH / 2 + pad, imgW, imgH);
    }
    ctx.restore();

    /* Pita washi di atas kartu */
    ctx.fillStyle = pitaWarna[i % pitaWarna.length];
    ctx.fillRect(-cardW * 0.18, -cardH / 2 - pad * 0.65, cardW * 0.36, pad * 1.45);
    ctx.restore();
  }
  return { w, h };
}

function kanvasKeBlob(cv, format, kualitas) {
  return new Promise((res, rej) => {
    if (typeof cv.toBlob === 'function') {
      cv.toBlob(b => (b ? res(b) : rej(new Error('Gagal mengekspor gambar'))), format, kualitas);
      return;
    }
    try {
      const dataUrl = cv.toDataURL(format, kualitas);
      const bin = atob(dataUrl.split(',')[1] || '');
      const arr = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
      res(new Blob([arr], { type: format }));
    } catch (e) {
      rej(e);
    }
  });
}

export async function eksporGambar(sumberAsli, resep, opsi = {}) {
  const format = ['image/jpeg', 'image/png', 'image/webp'].includes(opsi.format)
    ? opsi.format
    : 'image/jpeg';
  const kualitas = Math.max(0.1, Math.min(1, Number(opsi.kualitas ?? 0.92)));
  const maksSisi = Math.max(0, Math.round(Number(opsi.maksSisi) || 0));
  const targetKb = Math.max(0, Math.round(Number(opsi.targetKb) || 0));

  const { w: srcW, h: srcH } = ukuranSumber(sumberAsli);
  const dim = dimensiOutput(srcW, srcH, resep, maksSisi);

  /* Pastikan semua gambar overlay (F3.1) sudah ter-decode sebelum dirender ke hasil ekspor */
  if (resep && Array.isArray(resep.lapisan) && resep.lapisan.length) {
    await siapkanSemuaLapisan(resep.lapisan);
  }

  const kanvas = document.createElement('canvas');
  renderKeKanvas(sumberAsli, resep, kanvas, {
    maksSisi: maksSisi > 0 ? Math.max(dim.w, dim.h) : 0,
    daftarPreset: opsi.daftarPreset || semuaPreset(),
  });

  let finalCanvas = kanvas;
  if (maksSisi > 0 && Math.max(kanvas.width, kanvas.height) > maksSisi) {
    const sc = maksSisi / Math.max(kanvas.width, kanvas.height);
    const rw = Math.max(1, Math.round(kanvas.width * sc));
    const rh = Math.max(1, Math.round(kanvas.height * sc));
    const c2 = document.createElement('canvas');
    c2.width = rw; c2.height = rh;
    const ctx2 = c2.getContext('2d');
    if (ctx2) {
      ctx2.imageSmoothingEnabled = true;
      ctx2.imageSmoothingQuality = 'high';
      ctx2.drawImage(kanvas, 0, 0, rw, rh);
      finalCanvas = c2;
    }
  }

  /* F5.10: Kompresi Target Ukuran (KB) dengan binary search kualitas + downscale bila perlu */
  let formatPakai = format;
  if (targetKb > 0) {
    const targetBytes = targetKb * 1024;
    if (formatPakai === 'image/png') formatPakai = 'image/jpeg';
    let blob = await kanvasKeBlob(finalCanvas, formatPakai, kualitas);
    let qTerbaik = kualitas;

    if (blob.size > targetBytes) {
      let lo = 0.2, hi = kualitas;
      for (let step = 0; step < 6; step++) {
        const mid = (lo + hi) * 0.5;
        const b = await kanvasKeBlob(finalCanvas, formatPakai, mid);
        if (b.size <= targetBytes) {
          blob = b; qTerbaik = mid; lo = mid;
        } else {
          hi = mid;
        }
      }
      /* Jika pada kualitas rendah masih melebihi target KB, perkecil dimensi bertahap */
      let batasCoba = 0;
      while (blob.size > targetBytes && Math.max(finalCanvas.width, finalCanvas.height) > 240 && batasCoba < 4) {
        batasCoba++;
        const faktor = Math.max(0.5, Math.min(0.85, Math.sqrt(targetBytes / Math.max(1, blob.size)) * 0.94));
        const cKecil = document.createElement('canvas');
        cKecil.width = Math.max(64, Math.round(finalCanvas.width * faktor));
        cKecil.height = Math.max(64, Math.round(finalCanvas.height * faktor));
        const ctxK = cKecil.getContext('2d');
        if (ctxK) {
          ctxK.imageSmoothingEnabled = true;
          ctxK.imageSmoothingQuality = 'high';
          ctxK.drawImage(finalCanvas, 0, 0, cKecil.width, cKecil.height);
          finalCanvas = cKecil;
        }
        blob = await kanvasKeBlob(finalCanvas, formatPakai, Math.min(qTerbaik, 0.72));
      }
    }
    return { blob, lebar: finalCanvas.width, tinggi: finalCanvas.height, format: formatPakai, kualitasAkhir: qTerbaik };
  }

  const blob = await kanvasKeBlob(finalCanvas, formatPakai, kualitas);
  return { blob, lebar: finalCanvas.width, tinggi: finalCanvas.height, format: formatPakai };
}
