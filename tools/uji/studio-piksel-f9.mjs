import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '../..');

const mesin = await import('../../docs/pixel/mesin.js');
const proAnim = await import('../../docs/pixel/pro-animasi.js');
const proEkspor = await import('../../docs/pixel/pro-ekspor.js');
const proPipe = await import('../../docs/pixel/pro-pipeline.js');
const panelF9 = await import('../../docs/pixel/panel-fase9.js');
const teksPiksel = await import('../../docs/pixel/teks-piksel.js');
const simpan = await import('../../docs/pixel/simpan.js');
const eksporIndustri = await import('../../docs/pixel/ekspor-industri.js');
const persona = await import('../../docs/asisten/persona-runtime.js');

const rgba = (r, g, b, a = 255) => (((a & 255) << 24) | ((b & 255) << 16) | ((g & 255) << 8) | (r & 255)) >>> 0;
const getR = u => u & 255;
const getA = u => (u >>> 24) & 255;

let lulus = 0;
function uji(nama, fn) {
  try {
    fn();
    console.log(`PASS  ${nama}`);
    lulus++;
  } catch (e) {
    console.error(`FAIL  ${nama}`);
    console.error(e);
    process.exitCode = 1;
  }
}

function buatProyekTest() {
  const p = mesin.buatProyekBaru({ lebar: 12, tinggi: 12, nama: 'Hero' });
  const k = mesin.kunciCel(p.layer[0].id, p.frame[0].id);
  const b = new Uint32Array(12 * 12);
  for (let y = 2; y <= 10; y++) {
    for (let x = 4; x <= 7; x++) {
      b[y * 12 + x] = y < 5 ? rgba(240, 180, 120) : rgba(80, 110, 220);
    }
  }
  p.cels[k] = b;
  return p;
}

uji('P9.1 Secondary Motion, Idle Bounce, Squash & Stretch, Smear, Flash & Shake', () => {
  const p1 = buatProyekTest();
  assert.equal(proAnim.hasilkanSecondaryMotion(p1, { jumlahFrame: 4, amplitudo: 1.8 }).length, 3);
  assert.equal(p1.frame.length, 4);

  const p2 = buatProyekTest();
  assert.equal(proAnim.hasilkanIdleBounce(p2, { jumlahFrame: 4, kedip: true }).length, 3);
  assert.equal(p2.frame.length, 4);

  const p3 = buatProyekTest();
  assert.equal(proAnim.hasilkanSquashStretch(p3, { intensitas: 0.25 }).length, 3);
  assert.equal(p3.frame.length, 4);

  const p4 = buatProyekTest();
  const sf = proAnim.hasilkanSmearFrame(p4, { dx: 3, dy: 0 });
  assert.ok(sf);
  assert.equal(p4.frame.length, 2);

  const p5 = buatProyekTest();
  proAnim.sisipkanImpactFlash(p5, { warnaHex: '#ffffff' });
  assert.equal(p5.frame.length, 2);
  const flashBuf = p5.cels[mesin.kunciCel(p5.layer[0].id, p5.frame[1].id)];
  assert.equal(flashBuf[6 * 12 + 5], rgba(255, 255, 255, 255));
  assert.equal(getA(flashBuf[0]), 0);

  assert.deepEqual(proAnim.hitungShakeOffset(0, 100, 0), { x: 0, y: 0 });
  const sh = proAnim.hitungShakeOffset(1, 100, 4);
  assert.ok(Math.abs(sh.x) <= 4 && Math.abs(sh.y) <= 4);
});

uji('P9.2 Multi-Frame Shift (Dedup Linked Cels), Pivot/Hitbox/9-Slice & BPM Sync', () => {
  const p = buatProyekTest();
  p.frame.push({ id: 'F2', durasi: 120 });
  p.celLinks[`${p.layer[0].id}:F2`] = `${p.layer[0].id}:F1`;
  const count = proAnim.geserLintasFrame(p, 1, 0, { wrap: true });
  assert.equal(count, 1, 'Linked Cel tidak boleh digeser ganda');
  const shifted = p.cels[`${p.layer[0].id}:F1`];
  assert.ok(getA(shifted[6 * 12 + 8]) === 255, 'Konten bergeser +1 X');

  p.pivot = { x: 6, y: 11 };
  p.hitboxes = [{ id: 'HB1', nama: 'Body', jenis: 'hurtbox', x: 3, y: 2, w: 6, h: 9 }];
  p.nineSlice = { l: 2, r: 2, t: 2, b: 2 };
  const cj = proAnim.eksporCollisionJson(p);
  assert.deepEqual(cj.pivot, { x: 6, y: 11 });
  assert.equal(cj.hitboxes.length, 1);

  const ser = simpan.serialisasiProyek(p);
  const des = simpan.deserialisasiProyek(ser);
  assert.deepEqual(des.pivot, { x: 6, y: 11 });
  assert.equal(des.hitboxes[0].jenis, 'hurtbox');
  assert.deepEqual(des.nineSlice, { l: 2, r: 2, t: 2, b: 2 });

  const hx = eksporIndustri.serialisasiHarapx(p);
  const hxDes = eksporIndustri.deserialisasiHarapx(hx);
  assert.deepEqual(hxDes.pivot, { x: 6, y: 11 });
  assert.deepEqual(hxDes.nineSlice, { l: 2, r: 2, t: 2, b: 2 });

  const ms = proAnim.sinkronTimelineKeBpm(p, 120);
  assert.equal(ms, 125);
  assert.equal(p.frame[0].durasi, 125);
  assert.equal(proAnim.ambilInfoAudioAktif({ judul: 'Lagu A', bpm: 140 }).bpmSaran, 140);
});

uji('P9.3 APNG, Upscalers, CRT, MaxRects, .ase, .tsx & Engine Templates', () => {
  const p = buatProyekTest();
  p.frame.push({ id: 'F2', durasi: 100 });
  p.cels[mesin.kunciCel(p.layer[0].id, 'F2')] = p.cels[mesin.kunciCel(p.layer[0].id, 'F1')].slice();
  p.pivot = { x: 6, y: 11 };
  p.nineSlice = { l: 2, r: 2, t: 2, b: 2 };

  // APNG binary signature + acTL + fcTL + IDAT + fdAT + IEND
  const apng = proEkspor.encodeApngAnimasi(p, { skala: 1 });
  assert.deepEqual([...apng.slice(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
  const apngStr = new TextDecoder('latin1').decode(apng);
  for (const tag of ['IHDR', 'acTL', 'fcTL', 'IDAT', 'fdAT', 'IEND']) {
    assert.ok(apngStr.includes(tag), `APNG memuat chunk ${tag}`);
  }

  // All upscalers
  const buf = p.cels[mesin.kunciCel(p.layer[0].id, 'F1')];
  assert.equal(proEkspor.upscaleBuffer(buf, 12, 12, 'scale2x').w, 24);
  assert.equal(proEkspor.upscaleBuffer(buf, 12, 12, 'scale3x').w, 36);
  assert.equal(proEkspor.upscaleBuffer(buf, 12, 12, 'eagle2x').w, 24);
  assert.equal(proEkspor.upscaleBuffer(buf, 12, 12, 'hq2x').w, 24);
  assert.equal(proEkspor.upscaleBuffer(buf, 12, 12, 'hq4x').w, 48);
  assert.equal(proEkspor.upscaleBuffer(buf, 12, 12, 'xbr2x').w, 24);

  // CRT Shader keeps transparent pixels transparent
  const crt = proEkspor.terapkanEfekCrt(buf, 12, 12);
  assert.equal(getA(crt[0]), 0);
  assert.ok(getR(crt[3 * 12 + 5]) < getR(buf[3 * 12 + 5]), 'Baris ganjil digelapkan scanline');

  // MaxRects tight packing
  const atlas = proEkspor.buatSpriteSheetMaxRects(p, { trim: true, padding: 1 });
  assert.equal(Object.keys(atlas.json.frames).length, 2);
  assert.deepEqual(atlas.json.meta.nineSlice, { l: 2, r: 2, t: 2, b: 2 });

  // Aseprite .ase binary encoder + parser round-trip
  const ase = proEkspor.encodeAsepriteFile(p);
  const info = proEkspor.parseAsepriteRingkas(ase);
  assert.equal(info.valid, true);
  assert.equal(info.frames, 2);
  assert.equal(info.width, 12);
  assert.equal(info.depth, 32);

  // Tiled .tsx + Engine templates
  assert.ok(proEkspor.buatTilesetTsx(p, 6, 'hero.png').includes('<tileset'));
  assert.ok(proEkspor.buatTemplateGodotTres(p, { sheetObj: atlas }).includes('SpriteFrames'));
  assert.ok(proEkspor.buatTemplateUnityMeta(p, { sheetObj: atlas }).includes('TextureImporter'));
  assert.ok(proEkspor.buatTemplatePhaserJson(p, { sheetObj: atlas }).includes('textures'));
  assert.ok(proEkspor.buatTemplateCssSprite(p, { skala: 2 }).includes('image-rendering: pixelated'));
  assert.ok(proEkspor.buatTemplateSvgPixel(buf, 12, 12).includes('shape-rendering="crispEdges"'));
});

uji('P9.4 Colorblindness, Audit/Heatmap, Macro, Snapshots & Command Palette', () => {
  const buf = new Uint32Array(4);
  buf[0] = rgba(255, 40, 40);
  buf[1] = rgba(255, 40, 40);
  buf[2] = rgba(40, 220, 40);
  buf[3] = 0;

  const cb = proPipe.simulasiButaWarna(buf.slice(), 'protanopia');
  assert.equal(getA(cb[3]), 0);
  assert.notEqual(cb[0], buf[0]);

  const audit = proPipe.auditFrekuensiWarna(buf, 2, 2);
  assert.equal(audit.totalOpaque, 3);
  assert.equal(audit.totalUnik, 2);
  const hm = proPipe.buatHeatmapWarna(buf, 2, 2);
  assert.equal(getA(hm[3]), 0);
  assert.equal(getR(hm[0]), 255, 'Warna terbanyak cenderung merah');

  const rec = proPipe.buatMacroRecorder();
  rec.mulai();
  rec.catat('flash');
  const m = rec.henti('Test');
  assert.equal(m.langkah.length, 1);
  assert.ok(JSON.parse(rec.eksporJson()).length === 1);

  const p = buatProyekTest();
  const snap = proPipe.buatSnapshotProyek(p, 'V1');
  p.layer[0].nama = 'Diubah';
  p.cels[mesin.kunciCel(p.layer[0].id, 'F1')][0] = rgba(1, 2, 3);
  assert.equal(proPipe.pulihkanSnapshotProyek(p, snap), true);
  assert.equal(p.layer[0].nama, 'Layer 1');
  assert.equal(p.cels[mesin.kunciCel(p.layer[0].id, 'F1')][0], 0);

  assert.ok(proPipe.cariPerintah('apng').length === 0 || proPipe.cariPerintah('pro').length > 0);
  assert.ok(proPipe.cariPerintah('bezier').some(x => x.id === 'alat:bezier'));
});

uji('P9.5 Custom Font Live in teks-piksel.js & 8-State EMOSI_8_META Exact Parity', () => {
  assert.deepEqual(
    proPipe.SLOT_EKSPRESI_8.map(s => s.id),
    [...persona.KUNCI_EKSPRESI_EMOSI],
    'SLOT_EKSPRESI_8 wajib identik dengan KUNCI_EKSPRESI_EMOSI Asisten Hara',
  );

  const f = proPipe.buatTemplateFontKustom('TestFont', 5, 7);
  f.glifs['Z'] = [0b11111, 0b00001, 0b00010, 0b00100, 0b01000, 0b10000, 0b11111];
  assert.equal(proPipe.simpanFontKustom(f), true);
  const bmf = proPipe.eksporBmFontJson(f);
  assert.ok(bmf.chars.some(c => c.char === 'Z'));

  const frag = teksPiksel.renderTeksKeFragmen('Z', { font: f.id, warnaU32: rgba(255, 255, 255) });
  assert.equal(frag.w, 5);
  assert.equal(frag.h, 7);
  assert.equal(frag.data[0], rgba(255, 255, 255), 'Piksel kiri atas Z dari font kustom tergambar');
});

uji('Render UI panel-fase9.js (5 Tab + Command Palette) & Audit Statis', () => {
  const p = buatProyekTest();
  const opsi = { shakeAmp: 2, tampilPivotHitbox: true, butaWarna: 'off' };
  const st = {
    tab: 'anim', jmlFrame: 4, amp: 1.6, bpm: 120, apngSkala: 2, upscaleAlgo: 'scale2x',
    fontNama: 'Hara', fontChar: 'A', fontGrid: [0, 0, 0, 0, 0, 0, 0],
    karId: '', slotEkspresi: 'bahagia', karSkala: 8,
  };
  for (const tab of ['anim', 'ekspor', 'analisis', 'font', 'asisten']) {
    st.tab = tab;
    const html = panelF9.renderModalPro(p, opsi, st, {
      audit: { totalOpaque: 2, totalUnik: 1, daftar: [{ hex: '#ffffff', persen: 100 }] },
      snapshots: [],
      macros: [],
      macroStatus: { merekam: false, jumlahLangkah: 0 },
      karakterList: [],
      musikInfo: { tersedia: false, judul: '', bpmSaran: 120 },
    });
    assert.ok(html.includes(`data-px-f9-tab="${tab}"`));
    assert.ok(!html.includes('undefined') && !html.includes('NaN') && !html.includes('[object Object]'));
  }
  const cmdHtml = panelF9.renderCommandPalettePx('bezier');
  assert.ok(cmdHtml.includes('data-px-cmd-run="alat:bezier"'));

  const p9 = fs.readFileSync(path.join(root, 'docs/pixel/panel-fase9.js'), 'utf8');
  const ly = fs.readFileSync(path.join(root, 'docs/pixel/layar.js'), 'utf8');
  const attrs = [...new Set([...p9.matchAll(/data-px-(?:f9|cmd)-[a-z0-9-]+/g)].map(m => m[0]))];
  assert.deepEqual(attrs.filter(a => !ly.includes(a)), []);
  const ids = [...new Set([...p9.matchAll(/id="(px-(?:f9|cmd)-[a-z0-9-]+)"/g)].map(m => m[1]))];
  assert.deepEqual(ids.filter(id => !ly.includes(id)), []);
});

console.log(`\nStudio Piksel Fase 9: ${lulus} pengujian lulus.`);
