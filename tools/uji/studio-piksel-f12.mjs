import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '../..');

const mesin = await import('../../docs/pixel/mesin.js');
const simpan = await import('../../docs/pixel/simpan.js');
const rigEng = await import('../../docs/pixel/rig-engine.js');
const panelF12 = await import('../../docs/pixel/panel-fase12.js');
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

await uji('P12.1 Pixel Bone Rig 2D: auto-rig, FK hierarchy, cycle guard, RotSprite render & bake', () => {
  const p = mesin.buatProyekBaru({ lebar: 24, tinggi: 24, nama: 'HeroRig' });
  const k0 = mesin.kunciCel(p.layer[0].id, p.frame[0].id);
  for (let y = 3; y < 22; y++) {
    for (let x = 9; x < 15; x++) p.cels[k0][y * 24 + x] = rgba(80, 180, 240, 255);
  }
  // Auto-rig 1-layer = 6 sendi humanoid
  const r1 = rigEng.normalisasiRig(p);
  assert.equal(r1.bones.length, 6);

  // FK parent angle cascades to child
  const rootB = r1.bones.find(b => !b.parentId);
  const childB = r1.bones.find(b => b.parentId === rootB.id);
  rootB.sudut = 90;
  const wm = rigEng.hitungTransformDuniaRig(r1);
  assert.equal(wm.get(childB.id).sudutDunia, 90);
  rootB.sudut = 0;

  // Cycle guard tidak infinite loop
  const cyclic = {
    versi: 1,
    bones: [
      { id: 'a', parentId: 'b', pivotX: 0, pivotY: 0, sudut: 10 },
      { id: 'b', parentId: 'a', pivotX: 0, pivotY: 0, sudut: 20 },
    ],
  };
  assert.equal(rigEng.hitungTransformDuniaRig(cyclic).size, 2);

  // Render pose walk + bake ke layer baru tanpa menghapus layer asli
  const posed = rigEng.evaluasiRigPose(r1, 'walk', 0.25);
  const poseBuf = rigEng.renderPoseRig(p, posed, 0);
  assert.ok(opaqueCount(poseBuf) > 0);
  const bake = rigEng.bakeRigKeTimeline(p, r1, { preset: 'walk', jumlahFrame: 4, durasi: 90 });
  assert.ok(bake);
  assert.equal(p.frame.length, 4);
  assert.equal(p.layer.length, 2);
  assert.ok(opaqueCount(p.cels[mesin.kunciCel(bake.layerId, p.frame[1].id)]) > 0);
});

await uji('P12.2 Live Parallax Stage Physics: gerak, facing, coyote jump, ground clamp & parallax offsets', () => {
  const st = rigEng.buatStatePlaytest({ stageW: 360, stageH: 192, groundH: 34 });
  const x0 = st.x;
  const pRight = rigEng.langkahPlaytest(st, { right: true }, 1 / 30, 4, 8);
  assert.ok(st.x > x0);
  assert.equal(st.facing, 1);
  assert.ok(typeof pRight.offsetBg === 'number' && typeof pRight.offsetMid === 'number');

  // Lompat ke atas lalu jatuh kembali ke ground
  rigEng.langkahPlaytest(st, { jump: true }, 1 / 60, 4, 8);
  assert.equal(st.onGround, false);
  assert.ok(st.y < st.groundY);
  for (let i = 0; i < 60; i++) rigEng.langkahPlaytest(st, {}, 1 / 60, 4, 8);
  assert.equal(st.onGround, true);
  assert.equal(st.y, st.groundY);
  rigEng.langkahPlaytest(st, { left: true }, 1 / 30, 4, 8);
  assert.equal(st.facing, -1);
});

await uji('P12.3 True Live Indexed-Color Mode: multi-frame slot update, collision-safe, alpha-safe, variants & serialize', () => {
  const p = mesin.buatProyekBaru({ lebar: 4, tinggi: 2, nama: 'Slime' });
  p.frame.push({ id: 'F2', durasi: 100 });
  const k1 = mesin.kunciCel(p.layer[0].id, 'F1');
  const k2 = mesin.kunciCel(p.layer[0].id, 'F2');
  const cDark = rgba(20, 40, 60, 255);
  const cLight = rgba(120, 200, 240, 180);
  p.cels[k1] = new Uint32Array([cDark, cLight, 0, 0, 0, 0, 0, 0]);
  p.cels[k2] = new Uint32Array([cLight, cDark, 0, 0, 0, 0, 0, 0]);

  const ind = rigEng.aktifkanModeIndeks(p);
  assert.equal(ind.aktif, true);
  assert.equal(ind.slots.length, 2);

  // Ubah slot 0 jadi warna SAMA dengan slot 1 — lalu ubah slot 1 jadi berbeda → slot 0 tetap terpisah!
  const slot1Hex = ind.slots[1];
  assert.equal(rigEng.ubahWarnaSlotIndeks(p, 0, slot1Hex), true);
  assert.equal(rigEng.ubahWarnaSlotIndeks(p, 1, '#ff0066'), true);
  // Di F1: idx 0 = slot 0 (slot1Hex, alpha 255), idx 1 = slot 1 (#ff0066, alpha 180)
  assert.equal((p.cels[k1][1] >>> 24), 180, 'Alpha asli harus terjaga');
  assert.equal((p.cels[k1][1] & 0x00ffffff), 0x006600ff, 'Slot 1 di F1 menjadi #ff0066 (ABGR)');
  assert.equal((p.cels[k2][0] & 0x00ffffff), 0x006600ff, 'Slot 1 di F2 ikut berubah live');
  assert.notEqual((p.cels[k1][0] & 0x00ffffff), 0x006600ff, 'Slot 0 tetap terpisah meski sempat warna sama');

  // Varian preset + serialisasi simpan.js round-trip
  assert.equal(rigEng.terapkanVarianIndeks(p, 'api'), true);
  p.rig = rigEng.buatRigDefault(p);
  const ser = simpan.serialisasiProyek(p);
  const rec = simpan.deserialisasiProyek(ser);
  assert.equal(rec.indeks?.aktif, true);
  assert.equal(rec.rig?.bones?.length, 6);

  // Reset & flatten ke RGBA
  assert.equal(rigEng.resetWarnaIndeks(p), true);
  assert.equal(p.cels[k1][0], cDark);
  assert.equal(rigEng.nonaktifkanModeIndeks(p), true);
  assert.equal(p.indeks, null);
  assert.equal(p.cels[k1][0], cDark, 'Kunci RGBA mempertahankan piksel akhir');
});

await uji('P12.4 Audit UI/Handler panel-fase12, Command Palette & token CSS pixel.css', () => {
  const p = mesin.buatProyekBaru({ lebar: 16, tinggi: 16, nama: 'Audit12' });
  rigEng.aktifkanModeIndeks(p);
  const st = { tab: 'rig', rigPreset: 'walk', rigFrames: 6, rigDurasi: 100, rigPlaying: true, rigOverlay: true, stageSkala: 2, stageSpeed: 135, stageBg: 0.15, stageMid: 0.42 };
  const htmlAll = panelF12.renderModalFase12(p, {}, st)
    + panelF12.renderModalFase12(p, {}, { ...st, tab: 'stage' })
    + panelF12.renderModalFase12(p, {}, { ...st, tab: 'indexed' });

  const layarSrc = fs.readFileSync(path.join(root, 'docs/pixel/layar.js'), 'utf8');
  const attrs = [...new Set([...htmlAll.matchAll(/data-px-f12-[a-z-]+/g)].map(m => m[0]))];
  const ids = [...new Set([...htmlAll.matchAll(/id="(px-f12-[a-z0-9-]+)"/g)].map(m => m[1]))];
  for (const a of attrs) assert.ok(layarSrc.includes(a), `Handler ${a} tidak ditemukan di layar.js`);
  for (const id of ids) assert.ok(layarSrc.includes(id), `Handler/render #${id} tidak ditemukan di layar.js`);

  assert.ok(proPipe.cariPerintah('rig').some(x => x.id === 'modal:f12'));
  assert.ok(proPipe.cariPerintah('parallax').some(x => x.id === 'f12:playtest'));

  const css = fs.readFileSync(path.join(root, 'docs/styles/pixel.css'), 'utf8');
  for (const v of ['var(--line)', 'var(--acc)', 'var(--bg)', 'var(--bg-2)', 'var(--ink)', 'var(--ink-2)']) {
    assert.equal(css.includes(v), false, `CSS var legacy tak terdefinisi: ${v}`);
  }
});

console.log(`\nStudio Piksel Fase 12: ${lulus} pengujian lulus`);
