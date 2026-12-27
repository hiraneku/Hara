import { JSDOM } from 'jsdom';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { indexedDB as fakeIDB } from 'fake-indexeddb';

process.chdir(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'));
const dom = new JSDOM(fs.readFileSync('docs/index.html', 'utf8'), {
  url: 'https://hara.test/', pretendToBeVisual: true,
});
const { window: w } = dom;
w.indexedDB = fakeIDB;
for (const k of [
  'document', 'getSelection', 'HTMLElement', 'Node', 'Range', 'MouseEvent',
  'KeyboardEvent', 'Event', 'InputEvent', 'localStorage', 'Image', 'NodeFilter', 'FormData',
]) if (w[k] !== undefined) globalThis[k] = w[k];
globalThis.window = w;
globalThis.requestAnimationFrame = w.requestAnimationFrame.bind(w);
globalThis.self = w;
globalThis.indexedDB = w.indexedDB;
globalThis.addEventListener = w.addEventListener.bind(w);
Object.defineProperty(globalThis, 'navigator', { value: w.navigator, configurable: true });
w.URL.createObjectURL = () => 'blob:konteks/1';
w.URL.revokeObjectURL = () => {};
globalThis.URL = w.URL;
const V = fs.readFileSync('docs/app.js', 'utf8').match(/\?v=(\d+)/)[1];
await import(`../../docs/app.js?v=${V}`);
const { state } = await import(`../../docs/core/store.js?v=${V}`);
const { prosesPesanHybrid: tanya } = await import(`../../docs/asisten/router-otak.js?v=${V}`);
const { simpanSetelanLlm } = await import(`../../docs/asisten/mesin-llm.js?v=${V}`);
let jaringan = 0;
w.fetch = globalThis.fetch = async () => { jaringan++; throw Error('Offline'); };
w.Capacitor = { Plugins: { LocalLlm: { async generate() { throw Error('LLM tidak boleh dipanggil'); } } } };
simpanSetelanLlm({ modeRouter: 'instan' });

const user = teks => ({ peran: 'user', teks });
const assistant = hasil => ({ peran: 'assistant', ...hasil });
const riwayat = (teks, hasil) => [user(teks), assistant(hasil)];
const tanpaBukti = hasil => {
  assert.equal(hasil.bukti, undefined);
  assert.equal(hasil.ok, false);
};
const note = (id, title, blocks) => ({ id, title, updatedAt: 1, blocks });

// Pencarian literal dapat diulang dari pesan pengguna, bukan dari jawaban model.
const n = note('sumber', 'Sumber', [
  { id: 'alpha', type: 'paragraph', content: 'alpha' },
  { id: 'task-done', type: 'todo', content: 'Selesai', meta: { checked: true } },
  { id: 'task-open', type: 'todo', content: 'Tersisa', meta: { checked: false } },
]);
state.notes = [n];
const q = 'Di catatan "Sumber" ada "alpha"?';
const pertama = await tanya(q);
assert.equal(pertama.bukti.jenis, 'cari');
assert.equal(pertama.bukti.cocok, 1);
assert.ok(pertama.konteksSumber?.catatan?.[0]?.sidik);
const h1 = riwayat(q, pertama);
const kedua = await tanya('Yang tadi?', { riwayatPesan: h1 });
assert.equal(kedua.bukti.cocok, 1);
const h2 = [...h1, user('Yang tadi?'), assistant(kedua)];
const ketiga = await tanya('Itu', { riwayatPesan: h2 });
assert.equal(ketiga.bukti.cocok, 1);
const sebelumRegenerate = JSON.stringify(h1);
const regenerate = await tanya('Yang tadi?', { riwayatPesan: h1, mode: 'regenerate', variasiKe: 1 });
assert.equal(regenerate.bukti.jenis, 'cari');
assert.ok(regenerate.konteksSumber);
assert.equal(JSON.stringify(h1), sebelumRegenerate, 'payload pengguna asli tidak berubah');
tanpaBukti(await tanya('Yang tadi?', {
  riwayatPesan: [user(q), assistant({ ...pertama, bukti: { ...pertama.bukti, catatan: 2 } })],
}));

// Pergantian topik dan jawaban model memutus rantai.
const topik = [
  ...h1,
  user('Cuaca sekarang?'),
  assistant({ peran: 'assistant', sumber: 'llm', teks: 'Cerah.' }),
];
tanpaBukti(await tanya('Ada ga?', { riwayatPesan: topik }));

// Perintah tulis tidak boleh menjadi sumber rujukan baca/pencarian.
const sebelumTulis = JSON.stringify(n);
const tulis = [
  ...h1,
  user('Simpan "beta" di catatan "Sumber"'),
  assistant({ sumber: 'aksi', ok: true, teks: 'Tersimpan.', aksi: [] }),
];
tanpaBukti(await tanya('Yang tadi?', { riwayatPesan: tulis }));
assert.equal(JSON.stringify(n), sebelumTulis);

// Akses dicabut dan isi berubah tanpa updatedAt tetap ditolak.
n.locked = true;
tanpaBukti(await tanya('Yang tadi?', { riwayatPesan: h1 }));
delete n.locked;
n.deletedAt = Date.now();
tanpaBukti(await tanya('Yang tadi?', { riwayatPesan: h1 }));
delete n.deletedAt;
n.blocks[0].content = 'diubah';
tanpaBukti(await tanya('Yang tadi?', { riwayatPesan: h1 }));
tanpaBukti(await tanya('Ada ga?', { riwayatPesan: h1 }));
n.blocks[0].content = 'alpha';

// Follow-up baca positif dan rantai follow-up berikutnya.
const baca = await tanya('Baca catatan "Sumber"');
assert.equal(baca.bukti.jenis, 'baca');
assert.ok(baca.konteksSumber);
const hb = riwayat('Baca catatan "Sumber"', baca);
const tugas = await tanya('Berapa tugasnya?', { riwayatPesan: hb });
assert.match(tugas.teks, /1 selesai · 1 tersisa/);
const hb2 = [...hb, user('Berapa tugasnya?'), assistant(tugas)];
const tautan = await tanya('Berapa linknya?', { riwayatPesan: hb2 });
assert.equal(tautan.bukti.jenis, 'baca');
const bacaTanpaMetadata = { ...baca };
delete bacaTanpaMetadata.konteksSumber;
tanpaBukti(await tanya('Berapa tugasnya?', {
  riwayatPesan: [user('Baca catatan "Sumber"'), assistant(bacaTanpaMetadata)],
}));
n.blocks[1].meta.checked = false;
tanpaBukti(await tanya('Berapa tugasnya?', { riwayatPesan: hb }));
n.blocks[1].meta.checked = true;

// Homonim judul membatalkan rujukan ke satu catatan.
const lain = note('lain', 'Lain', []);
state.notes = [n, lain];
const sumberTunggal = await tanya('Di catatan "Sumber" ada "alpha"?');
const hs = riwayat('Di catatan "Sumber" ada "alpha"?', sumberTunggal);
state.notes.push(note('kembar', 'Sumber', []));
tanpaBukti(await tanya('Baca catatan itu', { riwayatPesan: hs }));
tanpaBukti(await tanya('Yang tadi?', { riwayatPesan: hs }));
state.notes = [n];

// Mode continue tidak menjalankan resolver atau mengubah payload pengguna.
const lanjut = await tanya(q, { riwayatPesan: [], mode: 'continue', teksSebelum: 'Jawaban sebelumnya' });
assert.notEqual(lanjut.bukti?.jenis, 'cari');
assert.equal(lanjut.teks.length > 0, true);

// Metadata tetap mengikuti varian, tetapi dihapus saat teks dilanjutkan.
const {
  buatSesiBaru, tambahPesan, tambahVarianPesan, lanjutkanIsiPesan,
  editPesanDanPotongSetelah, perbaruiPesan, sesiById,
} = await import(`../../docs/asisten/simpan.js?v=${V}`);
const sesi = buatSesiBaru({ judul: 'Uji konteks pencarian' });
tambahPesan(sesi.id, user(q));
const msg = tambahPesan(sesi.id, assistant(pertama));
assert.ok(msg.konteksSumber);
tambahVarianPesan(sesi.id, msg.id, { ...pertama, teks: 'Varian lain' });
assert.ok(sesiById(sesi.id).pesan.at(-1).konteksSumber);
lanjutkanIsiPesan(sesi.id, msg.id, 'Lanjutan');
const sesudahLanjut = sesiById(sesi.id).pesan.find(x => x.id === msg.id);
assert.equal(sesudahLanjut.bukti, null);
assert.equal(sesudahLanjut.konteksSumber, null);
const msgEdit = tambahPesan(sesi.id, assistant(pertama));
editPesanDanPotongSetelah(sesi.id, msgEdit.id, 'Teks yang diedit');
assert.equal(sesiById(sesi.id).pesan.at(-1).konteksSumber, null);
const msgAksi = tambahPesan(sesi.id, assistant(pertama));
perbaruiPesan(sesi.id, msgAksi.id, { aksi: [] });
assert.equal(sesiById(sesi.id).pesan.at(-1).konteksSumber, null);
const msgUser = tambahPesan(sesi.id, { ...user(q), konteksSumber: pertama.konteksSumber });
assert.equal(msgUser.konteksSumber, undefined);

// Overlay memakai riwayat lokal yang sama tanpa memanggil jaringan/LLM.
const { bukaAsistenCepat, tutupAsistenCepat } = await import(`../../docs/asisten/overlay-cepat.js?v=${V}`);
state.notes = [n];
bukaAsistenCepat({ abaikanKonteks: true });
async function kirim(teks) {
  const input = document.querySelector('#ac-input');
  input.value = teks;
  input.dispatchEvent(new w.Event('input', { bubbles: true }));
  const form = document.querySelector('[data-ac-form]');
  form.dispatchEvent(new w.Event('submit', { bubbles: true, cancelable: true }));
  for (let i = 0; i < 100; i++) {
    if (!document.querySelector('.ac-send')?.disabled) return;
    await new Promise(r => setTimeout(r, 10));
  }
  assert.fail('Overlay tidak selesai');
}
await kirim(q);
await kirim('Yang tadi?');
assert.equal(document.querySelectorAll('.ac-msg').length, 4);
assert.equal(jaringan, 0);
tutupAsistenCepat();
w.close();
console.log('OK');
