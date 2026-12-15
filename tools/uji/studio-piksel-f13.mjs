import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '../..');

const mesin = await import('../../docs/pixel/mesin.js');
const warna = await import('../../docs/pixel/warna.js');
const wa = await import('../../docs/pixel/world-ai.js');
const panelF13 = await import('../../docs/pixel/panel-fase13.js');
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

await uji('P13.1 Tekstur Prosedural Seamless (6 pola + determinisme + palet lock) & Kubus Isometrik 2:1', () => {
  assert.equal(wa.JENIS_TEKSTUR.length, 6);
  const customPal = ['#112233', '#446688', '#88bbdd', '#eef7ff'];
  const allowedRgb = new Set(customPal.map(h => warna.hexKeU32(h, 255) & 0x00ffffff));

  for (const j of wa.JENIS_TEKSTUR) {
    const a = wa.hasilkanTeksturProsedural(16, 16, { jenis: j.id, paletHex: customPal, skala: 4, seed: 21, dither: true });
    const b = wa.hasilkanTeksturProsedural(16, 16, { jenis: j.id, paletHex: customPal, skala: 4, seed: 21, dither: true });
    assert.deepEqual(a, b, `Seed sama harus deterministik untuk ${j.id}`);
    for (let i = 0; i < a.length; i++) {
      assert.ok(allowedRgb.has(a[i] & 0x00ffffff), `Piksel tekstur ${j.id} keluar dari palet`);
    }
  }

  // Kubus Iso 2:1 menghasilkan 3 sisi bershading jelas
  const tex = wa.hasilkanTeksturProsedural(24, 24, { jenis: 'bata', biome: 'bata', skala: 4, seed: 7 });
  const iso = wa.petaKubusIsometrik(tex, tex, tex, 24, 24, { outW: 24, outH: 24, shading: true });
  assert.ok(opaqueCount(iso) > 60 && opaqueCount(iso) < 24 * 24, 'Kubus iso harus memiliki latar transparan di sudut');

  const p = mesin.buatProyekBaru({ lebar: 24, tinggi: 24, nama: 'WorldTest' });
  assert.ok(wa.terapkanTeksturKeLayer(p, { jenis: 'rumput', biome: 'rumput' }));
  assert.ok(wa.terapkanKubusIsoKeLayer(p, { jenis: 'bata', biome: 'bata' }));
  assert.equal(p.layer.length, 3);
});

await uji('P13.3 AI Studio: Palet Mood, Prompt Harian, Auto-Nama Layer, Kritik & Offline Fallback', async () => {
  const m1 = wa.hasilkanPaletMood('gua kristal gelap');
  assert.equal(m1.nama, 'Gua Kristal');
  assert.equal(m1.warna.length, 6);
  const m2 = wa.hasilkanPaletMood('suasana tak terduga xyz');
  assert.equal(m2.warna.length, 6);
  assert.equal(m2.sumber, 'offline-generatif');

  const d0 = wa.ambilPromptLatihanHarian(0, new Date('2026-12-15T00:00:00Z'));
  const d1 = wa.ambilPromptLatihanHarian(1, new Date('2026-12-15T00:00:00Z'));
  assert.ok(d0.prompt && d0.prompt !== d1.prompt);

  const p = mesin.buatProyekBaru({ lebar: 12, tinggi: 12, nama: 'Critique' });
  const k0 = mesin.kunciCel(p.layer[0].id, p.frame[0].id);
  for (let y = 2; y < 10; y++) {
    for (let x = 2; x < 10; x++) p.cels[k0][y * 12 + x] = rgba(30, 40, 60, 255);
  }
  p.cels[k0][4 * 12 + 4] = rgba(250, 240, 200, 255);
  const kritik = wa.analisisKritikKarya(p);
  assert.ok(kritik.skor >= 60 && kritik.kontras >= 60);
  assert.equal(kritik.warnaUnik, 2);

  const saran = wa.saranNamaLayerDanTag(p);
  assert.ok(saran.layer.length === 1);
  assert.equal(wa.terapkanSaranNama(p, saran), 1);
  assert.equal(p.layer[0].nama, 'Karakter Utama');

  // Fallback offline aman tanpa jaringan/API key
  const reply = await wa.tanyaAiStudio(p, 'Bagaimana kontrasnya?');
  assert.ok(reply.teks && reply.teks.length > 10);
});

await uji('P13.2 & P13.4 Audit UI/Handler panel-fase13 + Floating Inspector + Command Palette + CSS', () => {
  const p = mesin.buatProyekBaru({ lebar: 16, tinggi: 16, nama: 'Audit13' });
  const st = {
    tab: 'tekstur', isoMode: false, jenis: 'fbm', biome: 'batu', skala: 4, seed: 42,
    dither: true, shading: true, lockPal: false, inspX: 16, inspY: 16, inspScale: 2,
    refUrl: 'data:image/png;base64,iVBOR', refZoom: 1, refGray: false,
    moodQuery: 'senja', moodResult: null, promptOffset: 0, aiReply: 'ok', aiSumber: 'offline',
  };
  const htmlAll = panelF13.renderModalFase13(p, { tampilInspector: true }, st)
    + panelF13.renderModalFase13(p, { tampilInspector: true }, { ...st, tab: 'inspector' })
    + panelF13.renderModalFase13(p, { tampilInspector: true }, { ...st, tab: 'ai' })
    + panelF13.renderInspectorHtml(p, { tampilInspector: true }, st);

  const layarSrc = fs.readFileSync(path.join(root, 'docs/pixel/layar.js'), 'utf8');
  const attrs = [...new Set([...htmlAll.matchAll(/data-px-(?:f13|insp)-[a-z-]+/g)].map(m => m[0]))];
  const ids = [...new Set([...htmlAll.matchAll(/id="(px-(?:f13|insp)[a-z0-9-]*)"/g)].map(m => m[1]))];
  for (const a of attrs) assert.ok(layarSrc.includes(a), `Handler ${a} tidak ditemukan di layar.js`);
  for (const id of ids) assert.ok(layarSrc.includes(id), `Handler/render #${id} tidak ditemukan di layar.js`);

  assert.ok(proPipe.cariPerintah('isometrik').some(x => x.id === 'f13:iso-block'));
  assert.ok(proPipe.cariPerintah('inspector').some(x => x.id === 'toggle:inspector'));

  const css = fs.readFileSync(path.join(root, 'docs/styles/pixel.css'), 'utf8');
  for (const v of ['var(--line)', 'var(--acc)', 'var(--bg)', 'var(--bg-2)', 'var(--ink)', 'var(--ink-2)']) {
    assert.equal(css.includes(v), false, `CSS var legacy tak terdefinisi: ${v}`);
  }
});

console.log(`\nStudio Piksel Fase 13: ${lulus} pengujian lulus`);
