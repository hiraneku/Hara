/**
 * Pengujian Otomatis — Renamer V2 Fase 4 (Mesin Cerdas & Ekosistem Hara):
 *   1. R4.1 Flash Fill Inline (deteksi pola dari 1–2 edit manual + ekstensi + slugify)
 *   2. R4.2 Detektor Duplikat & Pembersih Antrean (kualitas terbaik + keep-best / tag-dup / remove-dup)
 *   3. R4.3 Saran Resep Cerdas Otomatis (Musik ID3, Foto EXIF, Komik, Dokumen, Spam Web)
 *   4. JSDOM E2E: Banner Saran Cerdas, Flash Fill 1-Ketuk, Banner Duplikat & Lencana, Dialog Ekosistem + Rename Langsung
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { JSDOM } from 'jsdom';

const idxSrc = fs.readFileSync(new URL('../../docs/renamer/index.js', import.meta.url), 'utf8');
const vMatch = idxSrc.match(/\?v=([0-9]+)/);
const v = vMatch ? `?v=${vMatch[1]}` : '';

const { createRenamerItem, RULE_TYPES, createRule } = await import(`../../docs/renamer/model.js${v}`);
const {
  deteksiFlashFillInline,
  analisisDuplikatAntrean,
  terapkanAksiDuplikat,
  sarankanResepOtomatis,
} = await import(`../../docs/renamer/asisten.js${v}`);

let lulus = 0;
async function uji(nama, fn) {
  await fn();
  console.log(`  ✓ ${nama}`);
  lulus++;
}

console.log('=== Uji Renamer V2 — Fase 4 (Smart Assist & Ekosistem Hara) ===');

await uji('1. R4.1 deteksiFlashFillInline menebak awalan, pola nomor, & ganti ekstensi dari 1–2 edit manual', () => {
  const f1 = createRenamerItem({ id: 'a1', originalName: 'pantai.jpg', manualName: 'Bali_pantai.jpg' });
  const f2 = createRenamerItem({ id: 'a2', originalName: 'gunung.jpg' });
  const res = deteksiFlashFillInline([f1, f2]);
  assert.equal(res.contohCount, 1);
  assert.ok(res.kandidat.length >= 1, 'Harus menebak minimal 1 kandidat aturan');
  assert.equal(res.kandidat[0].previewDari, 'gunung.jpg');
  assert.equal(res.kandidat[0].previewKe, 'Bali_gunung.jpg');

  // Uji tebak ubah ekstensi ke huruf kecil
  const e1 = createRenamerItem({ id: 'e1', originalName: 'FOTO_1.JPG', manualName: 'FOTO_1.jpg' });
  const e2 = createRenamerItem({ id: 'e2', originalName: 'FOTO_2.JPG' });
  const resExt = deteksiFlashFillInline([e1, e2]);
  assert.ok(resExt.kandidat.some(k => k.rule.type === RULE_TYPES.EXTENSION), 'Harus menebak aturan EXTENSION');
});

await uji('2. R4.2 analisisDuplikatAntrean memilih kualitas tertinggi & 3 aksi pembersih (keep-best/tag-dup/remove-dup)', () => {
  const fLo = createRenamerItem({
    id: 'd1',
    originalName: 'sunset (1).jpg',
    size: 500000,
    meta: { exif: { width: 1280, height: 720 } },
  });
  const fHi = createRenamerItem({
    id: 'd2',
    originalName: 'sunset.jpg',
    size: 2400000,
    meta: { exif: { width: 4000, height: 3000 } },
  });
  const fUnik = createRenamerItem({ id: 'd3', originalName: 'lain.jpg', size: 120000 });

  const hashMap = new Map([
    ['d1', { sha: 'abc123' }],
    ['d2', { sha: 'abc123' }],
    ['d3', { sha: 'zzz999' }],
  ]);

  const info = analisisDuplikatAntrean([fLo, fHi, fUnik], hashMap);
  assert.equal(info.groups.length, 1);
  assert.equal(info.groups[0].bestId, 'd2', 'Foto resolusi 4000x3000 harus dipilih sebagai kualitas terbaik');
  assert.equal(info.byFileId.d2.isBest, true);
  assert.equal(info.byFileId.d1.isBest, false);

  const rKeep = terapkanAksiDuplikat([fLo, fHi, fUnik], info.groups, 'keep-best');
  assert.equal(rKeep.affected, 1);
  assert.equal(rKeep.files.find(x => x.id === 'd1').selected, false);
  assert.equal(rKeep.files.find(x => x.id === 'd2').selected, true);

  const rTag = terapkanAksiDuplikat([fLo, fHi, fUnik], info.groups, 'tag-dup');
  assert.equal(rTag.files.find(x => x.id === 'd1').manualName, '[DUP] sunset (1).jpg');

  const rRem = terapkanAksiDuplikat([fLo, fHi, fUnik], info.groups, 'remove-dup');
  assert.equal(rRem.files.length, 2);
  assert.ok(!rRem.files.some(x => x.id === 'd1'));
});

await uji('3. R4.3 sarankanResepOtomatis merekomendasikan resep & subfolder sesuai jenis berkas', () => {
  const musik = [
    createRenamerItem({ originalName: '01.mp3', meta: { id3: { artist: 'NIKI', album: 'Nicole' } } }),
    createRenamerItem({ originalName: '02.mp3', meta: { id3: { artist: 'NIKI', album: 'Nicole' } } }),
  ];
  const sMusik = sarankanResepOtomatis(musik);
  assert.ok(sMusik.some(s => s.presetId === 'preset-audio-track'), 'Harus menyarankan Format Musik ID3');
  assert.ok(sMusik.some(s => s.folderPattern === '{artist}/{album}'), 'Harus menyarankan folder {artist}/{album}');

  const foto = [
    createRenamerItem({ originalName: 'IMG_20260412_01.jpg', meta: { exif: { model: 'Sony A7C' } } }),
    createRenamerItem({ originalName: 'IMG_20260412_02.jpg', meta: { exif: { model: 'Sony A7C' } } }),
  ];
  const sFoto = sarankanResepOtomatis(foto);
  assert.ok(sFoto.some(s => s.presetId === 'preset-smart-date-photo'), 'Harus menyarankan Tanggal Cerdas Foto');
  assert.ok(sFoto.some(s => s.folderPattern === '{year}/{month}'), 'Harus menyarankan folder {year}/{month}');

  const dok = [
    createRenamerItem({ originalName: 'Invoice%20Jan.pdf' }),
    createRenamerItem({ originalName: 'Invoice%20Feb.pdf' }),
  ];
  const sDok = sarankanResepOtomatis(dok);
  assert.ok(sDok.some(s => s.presetId === 'preset-invoice-doc'), 'Harus menyarankan Dokumen & Invoice');
});

await uji('4. JSDOM E2E — Saran Cerdas 1-Ketuk, Flash Fill Inline, Duplikat Antrean & Ekosistem Hara', async () => {
  const rawHtml = fs.readFileSync(new URL('../../docs/index.html', import.meta.url), 'utf8')
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '');
  const dom = new JSDOM(rawHtml, { url: 'http://localhost/' });
  globalThis.window = dom.window;
  globalThis.document = dom.window.document;
  globalThis.HTMLElement = dom.window.HTMLElement;
  globalThis.Element = dom.window.Element;
  globalThis.Node = dom.window.Node;
  globalThis.Event = dom.window.Event;
  globalThis.CustomEvent = dom.window.CustomEvent;
  globalThis.localStorage = dom.window.localStorage;
  globalThis.sessionStorage = dom.window.sessionStorage;
  globalThis.URL = dom.window.URL;
  globalThis.Blob = dom.window.Blob;
  Object.defineProperty(globalThis, 'navigator', { value: dom.window.navigator, configurable: true });

  const renamerMod = await import(`../../docs/renamer/index.js${v}`);
  const routerMod = await import(`../../docs/core/router.js${v}`);

  renamerMod.renamerModule.init();
  routerMod.go('renamer');

  // 4a. Demo memuat Saran Cerdas otomatis & klik 1-ketuk
  renamerMod.muatBerkasDemo();
  const sugChip = document.querySelector('[data-rn-apply-sug="0"]');
  assert.ok(sugChip, 'Bar Saran Cerdas harus tampil setelah memuat berkas');
  sugChip.click();

  // 4b. Flash Fill Inline setelah 1 edit manual -> klik Terapkan ke Semua
  renamerMod.renamerState.rules = [];
  renamerMod.renamerState.files = [
    createRenamerItem({ id: 'ff1', originalName: 'foto_a.jpg', manualName: 'Trip_foto_a.jpg' }),
    createRenamerItem({ id: 'ff2', originalName: 'foto_b.jpg' }),
  ];
  renamerMod.renderRenamerScreen();
  const ffApply = document.querySelector('[data-rn-apply-ff="0"]');
  assert.ok(ffApply, 'Banner Flash Fill Inline harus muncul otomatis');
  ffApply.click();
  assert.equal(renamerMod.renamerState.files[0].manualName, '', 'manualName dibersihkan setelah aturan diterapkan');
  assert.ok(renamerMod.renamerState.rules.length >= 1, 'Aturan hasil Flash Fill ditambahkan ke pipeline');

  // 4c. Duplikat terintegrasi di antrean + lencana + tombol Simpan Terbaik
  renamerMod.renamerState.files = [
    createRenamerItem({ id: 'dp1', originalName: 'liburan.jpg', size: 8000 }),
    createRenamerItem({ id: 'dp2', originalName: 'liburan (1).jpg', size: 8000 }),
  ];
  renamerMod.renderRenamerScreen();
  assert.ok(document.querySelector('.rn-dup-banner'), 'Banner Duplikat harus tampil');
  assert.ok(document.querySelector('.rn-dup-pill.best'), 'Lencana ★ Terbaik harus tampil');
  document.querySelector('[data-rn-dup-act="keep-best"]').click();
  assert.equal(renamerMod.renamerState.files.find(x => x.id === 'dp2').selected, false, 'Salinan duplikat otomatis dilewati');

  // 4d. Dialog Impor dari Ekosistem Hara & ubah nama langsung Proyek Studio Foto
  document.querySelector('[data-rn-act="import-ecosystem"]').click();
  assert.equal(document.querySelectorAll('[data-rn-eco]').length, 4, 'Harus ada 4 kartu sumber Ekosistem Hara');

  const fotoSimpan = await import(`../../docs/foto/simpan.js${v}`);
  localStorage.setItem('hara.v1.foto.proyek', JSON.stringify([
    { id: 'pf1', nama: 'IMG_001', lebar: 1920, tinggi: 1080, dibuat: Date.now(), diubah: Date.now(), resep: {} },
    { id: 'pf2', nama: 'IMG_002', lebar: 1920, tinggi: 1080, dibuat: Date.now(), diubah: Date.now(), resep: {} },
  ]));
  await renamerMod.imporStudioFotoHara();
  assert.equal(renamerMod.renamerState.files.length, 2);
  renamerMod.renamerState.rules = [createRule(RULE_TYPES.INSERT, { text: 'Kyoto_', position: 'prefix' })];
  await renamerMod.terapkanGantiNama();
  const updatedFoto = fotoSimpan.daftarProyek();
  assert.equal(updatedFoto.find(p => p.id === 'pf1')?.nama, 'Kyoto_IMG_001', 'Nama proyek Studio Foto pf1 langsung terbarui!');
  assert.equal(updatedFoto.find(p => p.id === 'pf2')?.nama, 'Kyoto_IMG_002', 'Nama proyek Studio Foto pf2 langsung terbarui!');
});

console.log(`\n✓ Semua ${lulus} pengujian Renamer V2 Fase 4 LULUS!`);
