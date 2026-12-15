import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '../..');

/* Simulasi localStorage untuk uji persistensi lintas sesi */
const store = new Map();
globalThis.localStorage = {
  getItem: k => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => { store.set(k, String(v)); },
  removeItem: k => { store.delete(k); },
  clear: () => { store.clear(); },
};

const mesin = await import('../../docs/pixel/mesin.js');
const proEkspor = await import('../../docs/pixel/pro-ekspor.js');
const proPipe = await import('../../docs/pixel/pro-pipeline.js');
const panelLayer = await import('../../docs/pixel/panel-layer.js');
const panelF9 = await import('../../docs/pixel/panel-fase9.js');

const rgba = (r, g, b, a = 255) => (((a & 255) << 24) | ((b & 255) << 16) | ((g & 255) << 8) | (r & 255)) >>> 0;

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

await uji('P10.1 Persistensi Snapshots, Macro Recorder & Custom Font ke localStorage', () => {
  const p = mesin.buatProyekBaru({ lebar: 8, tinggi: 8, nama: 'Persist' });
  p.cels[mesin.kunciCel(p.layer[0].id, 'F1')][2 * 8 + 3] = rgba(12, 180, 240, 255);

  // Snapshots persist & round-trip Uint32Array exact
  const rec = proPipe.buatSnapshotProyek(p, 'V1');
  assert.equal(proPipe.simpanSnapshotsKeLokal(p.id, [rec]), true);
  const loaded = proPipe.muatSnapshotsDariLokal(p.id);
  assert.equal(loaded.length, 1);
  assert.equal(loaded[0].label, 'V1');
  assert.equal(loaded[0].cels[mesin.kunciCel(p.layer[0].id, 'F1')][2 * 8 + 3], rgba(12, 180, 240, 255));

  // Macro Recorder persistence across new instance + import/export JSON + delete
  const m1 = proPipe.buatMacroRecorder({ persisten: true });
  m1.mulai();
  m1.catat('flash');
  m1.catat('smear');
  const saved = m1.henti('Combo');
  assert.ok(saved);

  const m2 = proPipe.buatMacroRecorder({ persisten: true });
  assert.equal(m2.daftar().length, 1);
  assert.equal(m2.daftar()[0].nama, 'Combo');
  const json = m2.eksporJson();
  m2.hapus(saved.id);
  assert.equal(m2.daftar().length, 0);
  assert.equal(m2.imporJson(json), 1);
  assert.equal(m2.daftar().length, 1);

  // Custom Font persisted in localStorage
  const f = proPipe.buatTemplateFontKustom('FiraPix', 5, 7);
  f.glifs['X'] = [0b10001, 0b01010, 0b00100, 0b00100, 0b01010, 0b10001, 0b00000];
  assert.equal(proPipe.simpanFontKustom(f), true);
  const rawFonts = JSON.parse(localStorage.getItem('hara.pixel.fonts.v1'));
  assert.ok(rawFonts.some(x => x.nama === 'FiraPix'));
  assert.equal(proPipe.hapusFontKustom(f.id), true);
});

await uji('P10.2 Impor Penuh Aseprite .ase (Multi-Layer + Multi-Frame RGBA Exact Round-Trip)', async () => {
  const p = mesin.buatProyekBaru({ lebar: 8, tinggi: 8, nama: 'Knight' });
  p.layer[0].nama = 'Body';
  const l2 = mesin.tambahLayer(p, 'Cape');
  p.frame.push({ id: 'F2', durasi: 150 });
  const c1 = new Uint32Array(64);
  c1[1 * 8 + 2] = rgba(255, 10, 20, 255);
  const c2 = new Uint32Array(64);
  c2[5 * 8 + 6] = rgba(30, 200, 250, 255);
  p.cels[mesin.kunciCel(p.layer[0].id, 'F1')] = c1;
  p.cels[mesin.kunciCel(l2.id, 'F2')] = c2;

  const bytes = proEkspor.encodeAsepriteFile(p);
  const imp = await proEkspor.parseAsepritePenuh(bytes, 'knight.ase');
  assert.equal(imp.nama, 'knight');
  assert.equal(imp.lebar, 8);
  assert.equal(imp.tinggi, 8);
  assert.equal(imp.layer.length, 2);
  assert.equal(imp.layer[0].nama, 'Body');
  assert.equal(imp.layer[1].nama, 'Cape');
  assert.equal(imp.frame.length, 2);
  assert.equal(imp.frame[1].durasi, 150);
  assert.equal(imp.cels['L1:F1'][1 * 8 + 2], rgba(255, 10, 20, 255));
  assert.equal(imp.cels['L2:F2'][5 * 8 + 6], rgba(30, 200, 250, 255));
});

await uji('P10.3 UI Hitbox Editor, Macro Exp/Imp & FX Customization Sub-Bar + Static Audit', () => {
  const p = mesin.buatProyekBaru({ lebar: 16, tinggi: 16, nama: 'FX' });
  p.layer[0].fx = {
    outline: { warna: '#ff0055', arah: 8 },
    shadow: { warna: '#111122', dx: 2, dy: 3, opacity: 0.6 },
    glow: { warna: '#38bdf8', radius: 3, kekuatan: 0.7 },
  };
  p.hitboxes = [{ id: 'HB1', nama: 'Sword', jenis: 'hitbox', x: 1, y: 2, w: 6, h: 4 }];
  const lHtml = panelLayer.renderIsiLayer(p);
  assert.ok(lHtml.includes('data-px-l-fx-col="outline"'));
  assert.ok(lHtml.includes('data-px-l-fx-arah'));
  assert.ok(lHtml.includes('data-px-l-fx-sh="dx"'));
  assert.ok(lHtml.includes('data-px-l-fx-rad'));
  assert.ok(!lHtml.includes('undefined') && !lHtml.includes('NaN'));

  const st = {
    tab: 'anim', jmlFrame: 4, amp: 1.6, bpm: 120, apngSkala: 2, upscaleAlgo: 'scale2x',
    fontNama: 'Hara', fontChar: 'A', fontGrid: [0, 0, 0, 0, 0, 0, 0],
    karId: '', slotEkspresi: 'bahagia', karSkala: 8,
  };
  const aHtml = panelF9.renderModalPro(p, { shakeAmp: 0 }, st);
  assert.ok(aHtml.includes('data-px-f9-hb-jenis="0"'));
  assert.ok(aHtml.includes('data-px-f9-hb-nama="0"'));
  assert.ok(aHtml.includes('data-px-f9-hb-del="0"'));

  st.tab = 'analisis';
  const anHtml = panelF9.renderModalPro(p, { butaWarna: 'off' }, st, {
    audit: { totalOpaque: 1, totalUnik: 1, daftar: [{ hex: '#ff0055', persen: 100 }] },
    macros: [{ id: 'M1', nama: 'Test', langkah: [{}] }],
    snapshots: [{ id: 'S1', label: 'V1' }],
    macroStatus: { merekam: false, jumlahLangkah: 0 },
  });
  assert.ok(anHtml.includes('data-px-f9-act="macro-exp"'));
  assert.ok(anHtml.includes('data-px-f9-act="macro-imp"'));
  assert.ok(anHtml.includes('data-px-f9-macro-del="M1"'));
  assert.ok(anHtml.includes('data-px-f9-snap-del="S1"'));

  // Zero dead handlers in layar.js
  const ly = fs.readFileSync(path.join(root, 'docs/pixel/layar.js'), 'utf8');
  for (const attr of [
    'data-px-l-fx-col', 'data-px-l-fx-arah', 'data-px-l-fx-sh', 'data-px-l-fx-rad',
    'data-px-f9-hb-jenis', 'data-px-f9-hb-nama', 'data-px-f9-hb-n', 'data-px-f9-hb-del',
    'data-px-f9-snap-del', 'data-px-f9-macro-del', 'macro-exp', 'macro-imp',
  ]) {
    assert.ok(ly.includes(attr), `Attr ${attr} belum terhubung di layar.js`);
  }
});

await uji('P10.4 Aesthetic CSS Token Audit (0 undefined legacy vars in pixel.css)', () => {
  const css = fs.readFileSync(path.join(root, 'docs/styles/pixel.css'), 'utf8');
  for (const bad of ['var(--line)', 'var(--acc)', 'var(--bg)', 'var(--bg-2)', 'var(--ink)', 'var(--ink-2)']) {
    assert.equal(css.includes(bad), false, `Token CSS tak terdefinisi masih ada: ${bad}`);
  }
  assert.ok(css.includes('.px-top-suite'));
  assert.ok(css.includes('.px-fx-ctrl'));
  assert.ok(css.includes('.px-hb-row'));
  const roadmap = fs.readFileSync(path.join(root, 'docs/pixel/ROADMAP-STUDIO-PIKSEL.md'), 'utf8');
  assert.ok(roadmap.includes('(Fase 1 – Fase 10)'));
});

console.log(`\nStudio Piksel Fase 10: ${lulus} pengujian lulus.`);
