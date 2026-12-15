import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '../..');

/* Simulasi localStorage untuk uji persistensi Time-Lapse */
const store = new Map();
globalThis.localStorage = {
  getItem: k => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => { store.set(k, String(v)); },
  removeItem: k => { store.delete(k); },
  clear: () => { store.clear(); },
};

const mesin = await import('../../docs/pixel/mesin.js');
const warna = await import('../../docs/pixel/warna.js');
const mm = await import('../../docs/pixel/motion-magic.js');
const panelF11 = await import('../../docs/pixel/panel-fase11.js');
const proPipe = await import('../../docs/pixel/pro-pipeline.js');

const rgba = (r, g, b, a = 255) => (((a & 255) << 24) | ((b & 255) << 16) | ((g & 255) << 8) | (r & 255)) >>> 0;
const opaqueCount = buf => { let n = 0; for (let i = 0; i < buf.length; i++) if ((buf[i] >>> 24) > 0) n++; return n; };

let lulus = 0;
async function uji(nama, fn) {
  try {
    await fn();
    console.log(`PASS  ${nama}`);
    lulus++;
  } catch (e) {
    console.error(`FAIL  ${nama}`);
    console.error(e);
    process.exitCode = 1;
  }
}

await uji('P11.1 VFX Partikel Prosedural: 8 preset, deterministik seed, palette-lock & bake layer FX', () => {
  assert.equal(mm.JENIS_VFX.length, 8);
  const paletLock = ['#1a1c2c', '#f4f4f4', '#ef7d57', '#ffcd75'];
  const allowedRgb = new Set(paletLock.map(h => warna.hexKeU32(h, 255) & 0x00ffffff));

  for (const j of mm.JENIS_VFX) {
    const a = mm.renderPratinjauVfxFrame(24, 24, { jenis: j.id, frameIdx: 2, jumlahFrame: 6, kepadatan: 20, seed: 77 });
    const b = mm.renderPratinjauVfxFrame(24, 24, { jenis: j.id, frameIdx: 2, jumlahFrame: 6, kepadatan: 20, seed: 77 });
    assert.ok(opaqueCount(a) > 0, `Preset ${j.id} harus menghasilkan piksel`);
    assert.deepEqual(a, b, `Seed sama harus deterministik untuk ${j.id}`);

    const locked = mm.renderPratinjauVfxFrame(24, 24, {
      jenis: j.id, frameIdx: 1, jumlahFrame: 6, kepadatan: 20, seed: 77, kunciPalet: true, paletHex: paletLock,
    });
    for (let i = 0; i < locked.length; i++) {
      if ((locked[i] >>> 24) > 0) {
        assert.ok(allowedRgb.has(locked[i] & 0x00ffffff), `Piksel ${j.id} keluar dari palet terkunci`);
      }
    }
  }

  // Bake ke proyek: layer baru FX dibuat, karya lama utuh
  const p = mesin.buatProyekBaru({ lebar: 24, tinggi: 24, nama: 'VfxProj' });
  const k0 = mesin.kunciCel(p.layer[0].id, p.frame[0].id);
  p.cels[k0][5 * 24 + 5] = rgba(10, 200, 120, 255);
  const res = mm.hasilkanVfxPartikel(p, { jenis: 'sparkle', jumlahFrame: 4, kepadatan: 16, seed: 9, durasi: 90 });
  assert.ok(res);
  assert.equal(p.layer.length, 2);
  assert.equal(p.frame.length, 4);
  assert.equal(p.cels[k0][5 * 24 + 5], rgba(10, 200, 120, 255));
  assert.ok(opaqueCount(p.cels[mesin.kunciCel(res.layerId, p.frame[0].id)]) > 0);
});

await uji('P11.2 Palette Cycling 16-bit: rotasi exact forward/reverse/pingpong & bake timeline', () => {
  const c0 = warna.hexKeU32('#173f5f', 255);
  const c1 = warna.hexKeU32('#20639b', 255);
  const c2 = warna.hexKeU32('#38a3d1', 255);
  const keep = rgba(255, 0, 128, 180);
  const src = new Uint32Array([c0, c1, c2, keep]);

  const fwd1 = mm.terapkanCycleKeBuffer(src, [c0, c1, c2], 1, { mode: 'forward' });
  assert.equal(fwd1[0], c1);
  assert.equal(fwd1[1], c2);
  assert.equal(fwd1[2], c0);
  assert.equal(fwd1[3], keep, 'Warna di luar siklus & alpha harus utuh');

  const rev1 = mm.terapkanCycleKeBuffer(src, [c0, c1, c2], 1, { mode: 'reverse' });
  assert.equal(rev1[0], c2);
  assert.equal(rev1[1], c0);
  assert.equal(rev1[2], c1);

  assert.equal(mm.hitungTotalLangkahCycle(3, 'pingpong'), 4);
  const pp3 = mm.terapkanCycleKeBuffer(src, [c0, c1, c2], 3, { mode: 'pingpong' });
  assert.equal(pp3[0], c1, 'Step 3 pingpong 3-warna kembali ke shift 1');

  const extr = mm.ekstrakWarnaAktifUntukCycle(src, 4);
  assert.equal(extr.length, 4);

  const p = mesin.buatProyekBaru({ lebar: 4, tinggi: 1, nama: 'Cycle' });
  p.cels[mesin.kunciCel(p.layer[0].id, p.frame[0].id)] = src.slice();
  const baked = mm.bakePaletteCycle(p, ['#173f5f', '#20639b', '#38a3d1'], { mode: 'forward', durasi: 100 });
  assert.equal(baked.length, 3);
  assert.equal(p.frame.length, 3);
  assert.equal(p.cels[mesin.kunciCel(p.layer[0].id, p.frame[1].id)][0], c1);
  assert.equal(p.cels[mesin.kunciCel(p.layer[0].id, p.frame[2].id)][0], c2);
});

await uji('P11.3 Time-Lapse Recorder: sparse diff, skip no-op, resize, persist & ekspor GIF89a', () => {
  const rec = mm.buatTimelapseRecorder({ proyekId: 'TL_TEST', maksLangkah: 10, persisten: true });
  const f0 = new Uint32Array(16);
  assert.equal(rec.rekam(f0, 4, 4), true);
  assert.equal(rec.rekam(f0, 4, 4), false, 'Frame identik harus dilewati');

  const f1 = f0.slice(); f1[0] = rgba(255, 80, 40, 255);
  assert.equal(rec.rekam(f1, 4, 4), true);
  const f2 = f1.slice(); f2[5] = rgba(40, 180, 255, 255);
  assert.equal(rec.rekam(f2, 4, 4), true);

  assert.equal(rec.getInfo().jumlahLangkah, 3);
  assert.deepEqual(rec.bangunFrame(0), f0);
  assert.deepEqual(rec.bangunFrame(1), f1);
  assert.deepEqual(rec.bangunFrame(2), f2);

  // Persistensi round-trip
  const rec2 = mm.buatTimelapseRecorder({ proyekId: 'TL_TEST', maksLangkah: 10, persisten: true });
  assert.equal(rec2.getInfo().jumlahLangkah, 3);
  assert.deepEqual(rec2.bangunFrame(2), f2);

  // Uji lipat delta saat melebihi maksLangkah
  let cur = f2.slice();
  for (let k = 0; k < 12; k++) {
    cur = cur.slice();
    cur[k % 16] = rgba(10 + k * 10, 100, 200, 255);
    rec2.rekam(cur, 4, 4);
  }
  assert.ok(rec2.getInfo().jumlahDelta <= 10);
  assert.deepEqual(rec2.bangunFrame(rec2.getInfo().jumlahLangkah - 1), cur);

  // Ekspor GIF89a murni
  const gif = mm.encodeTimelapseGif(rec2, { skala: 2, durasiMs: 80 });
  assert.ok(gif instanceof Uint8Array && gif.length > 32);
  const hdr = String.fromCharCode(gif[0], gif[1], gif[2], gif[3], gif[4], gif[5]);
  assert.equal(hdr, 'GIF89a');

  // Resize kanvas mereset keyframe secara bersih
  const big = new Uint32Array(36);
  assert.equal(rec2.rekam(big, 6, 6), true);
  assert.equal(rec2.getInfo().w, 6);
  assert.equal(rec2.getInfo().jumlahLangkah, 1);
  rec2.hapus();
  assert.equal(rec2.getInfo().jumlahLangkah, 0);
});

await uji('P11.4 Audit UI/Handler panel-fase11, Command Palette & token CSS pixel.css', () => {
  const p = mesin.buatProyekBaru({ lebar: 16, tinggi: 16, nama: 'Audit11' });
  const st = {
    tab: 'vfx', vfxJenis: 'api', vfxFrames: 6, vfxPadat: 20, vfxUkuran: 1, vfxDurasi: 85, vfxSeed: 42,
    vfxGlow: true, vfxLockPal: false, cyclePreset: 'air', cycleColors: ['#173f5f', '#20639b'],
    cycleMode: 'forward', cycleMs: 120, tlIdx: 0, tlSpeed: 2, tlSkala: 2, tlPlaying: false,
  };
  const hVfx = panelF11.renderModalFase11(p, { cycleAktif: false }, st, { tlInfo: { jumlahLangkah: 2, jumlahDelta: 1, estimasiByte: 1024, w: 16, h: 16 } });
  const hCyc = panelF11.renderModalFase11(p, { cycleAktif: true }, { ...st, tab: 'cycle' }, { warnaKanvas: ['#112233'] });
  const hTl = panelF11.renderModalFase11(p, { cycleAktif: false }, { ...st, tab: 'timelapse' }, { tlInfo: { jumlahLangkah: 2, jumlahDelta: 1, estimasiByte: 1024, w: 16, h: 16 } });
  const htmlAll = hVfx + hCyc + hTl;

  const layarSrc = fs.readFileSync(path.join(root, 'docs/pixel/layar.js'), 'utf8');
  const attrs = [...new Set([...htmlAll.matchAll(/data-px-f11-[a-z-]+/g)].map(m => m[0]))];
  const ids = [...new Set([...htmlAll.matchAll(/id="(px-f11-[a-z0-9-]+)"/g)].map(m => m[1]))];
  for (const a of attrs) assert.ok(layarSrc.includes(a), `Handler untuk ${a} tidak ditemukan di layar.js`);
  for (const id of ids) assert.ok(layarSrc.includes(id), `Handler/render untuk #${id} tidak ditemukan di layar.js`);

  // Command palette Fase 11
  assert.ok(proPipe.cariPerintah('magic').some(x => x.id === 'modal:f11'));
  assert.ok(proPipe.cariPerintah('time-lapse').some(x => x.id === 'f11:tl-gif'));

  // Tidak ada variabel CSS legacy tak terdefinisi di pixel.css
  const css = fs.readFileSync(path.join(root, 'docs/styles/pixel.css'), 'utf8');
  const legacyVars = ['var(--line)', 'var(--acc)', 'var(--bg)', 'var(--bg-2)', 'var(--ink)', 'var(--ink-2)'];
  for (const v of legacyVars) assert.equal(css.includes(v), false, `CSS var legacy tak terdefinisi ditemukan: ${v}`);
});

console.log(`\nStudio Piksel Fase 11: ${lulus} pengujian lulus`);
