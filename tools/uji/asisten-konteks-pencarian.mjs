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
const { go } = await import(`../../docs/core/router.js?v=${V}`);
const { pilihKarakter } = await import(`../../docs/asisten/karakter.js?v=${V}`);
const {
  kirimPesanPengguna, regenerasiPesanAi, lanjutkanPesanAi, simpanEditPesanUser,
} = await import(`../../docs/asisten/layar.js?v=${V}`);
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
// Riwayat lama tanpa snapshot tetap kompatibel untuk bentuk tanya-ulang.
const buktiPositifLama = { ...pertama };
delete buktiPositifLama.konteksSumber;
for (const pertanyaan of ['Ada ga?', 'Jadi ketemu gak?', 'Blok berapa?']) {
  const kompatibel = await tanya(pertanyaan, {
    riwayatPesan: [user(q), assistant(buktiPositifLama)],
  });
  assert.equal(kompatibel.bukti?.jenis, 'cari', pertanyaan);
  assert.equal(kompatibel.bukti?.cocok, 1, pertanyaan);
}
const qNihil = 'Di catatan "Sumber" ada "absen"?';
const nihil = await tanya(qNihil);
assert.equal(nihil.bukti?.cocok, 0);
assert.equal(nihil.konteksSumber, undefined);
n.updatedAt = nihil.bukti.waktu + 1;
const nihilUlang = await tanya('Ada ga?', {
  riwayatPesan: [user(qNihil), assistant(nihil)],
});
assert.equal(nihilUlang.bukti?.cocok, 0);
n.updatedAt = 1;
// Potongan delapan pesan boleh diawali sisa turn lama; jangan memulai
// resolusi dari assistant tanpa pesan pengguna pendampingnya.
const jendelaDelapan = [
  assistant({ sumber: 'llm', teks: 'Sisa turn lama' }),
  user('Topik lama'), assistant({ sumber: 'llm', teks: 'Jawaban lama' }),
  assistant({ sumber: 'llm', teks: 'Tambahan lama' }),
  ...h1,
  user('Yang tadi?'), assistant(kedua),
];
const dalamJendela = await tanya('Itu', { riwayatPesan: jendelaDelapan });
assert.equal(dalamJendela.bukti?.cocok, 1);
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

// Konteks editor adalah pilihan eksplisit, tetapi tidak menggantikan
// judul eksplisit atau follow-up yang berakar dari riwayat baca.
const editor = note('editor', 'Editor', [
  { id: 'editor-1', type: 'paragraph', content: 'Editor alpha' },
]);
const riwayatNote = note('riwayat', 'Riwayat', [
  { id: 'riwayat-1', type: 'paragraph', content: 'Riwayat alpha' },
]);
state.notes = [editor, riwayatNote];
const bacaRiwayat = await tanya('Baca catatan "Riwayat"');
const hRiwayat = riwayat('Baca catatan "Riwayat"', bacaRiwayat);
const ctxEditor = { id: editor.id, judul: editor.title, isi: 'Editor alpha' };
const dariEditor = await tanya('Baca catatan itu', {
  riwayatPesan: hRiwayat, catatanKonteks: ctxEditor,
});
assert.match(dariEditor.teks, /Editor/);
assert.equal(dariEditor.konteksSumber.catatan[0].id, editor.id);
const judulEksplisit = await tanya('Baca catatan "Riwayat"', { catatanKonteks: ctxEditor });
assert.match(judulEksplisit.teks, /Riwayat/);
const followEditor = await tanya('Berapa tugasnya?', {
  riwayatPesan: hRiwayat, catatanKonteks: ctxEditor,
});
assert.match(followEditor.teks, /Riwayat/);
const hTulisEditor = [
  ...hRiwayat,
  user('Simpan "beta" di catatan "Riwayat"'),
  assistant({ sumber: 'aksi', ok: true, teks: 'Tersimpan.', aksi: [] }),
];
const editorSetelahTulis = await tanya('Baca catatan itu', {
  riwayatPesan: hTulisEditor, catatanKonteks: ctxEditor,
});
assert.match(editorSetelahTulis.teks, /Editor/);
tanpaBukti(await tanya('Berapa tugasnya?', {
  riwayatPesan: hTulisEditor, catatanKonteks: ctxEditor,
}));
state.notes = [n];

// Mutasi isi di tempat selama pemindaian panjang harus membatalkan hasil,
// walaupun referensi array, panjang blok, dan updatedAt tidak berubah.
const { bacaMendalam } = await import(`../../docs/asisten/baca-mendalam.js?v=${V}`);
const raceNote = note('race', 'Race', Array.from({ length: 10000 }, (_, i) => ({
  id: `race-${i}`, type: 'paragraph', content: i ? 'isi' : 'alpha',
})));
state.notes = [raceNote];
const pemindaianRace = bacaMendalam('Baca catatan "Race"');
setTimeout(() => { raceNote.blocks[0].content = 'diubah'; }, 0);
const hasilRace = await pemindaianRace;
assert.match(hasilRace?.teks || '', /aksesnya berubah/);
const { verifikasiCatatan } = await import(`../../docs/asisten/verifikasi-catatan.js?v=${V}`);
const raceSearchNote = note('race-search', 'Race Pencarian', Array.from({ length: 10000 }, (_, i) => ({
  id: `race-search-${i}`, type: 'paragraph', content: i ? 'isi' : 'alpha',
})));
state.notes = [raceSearchNote];
const pencarianRace = verifikasiCatatan('Di catatan "Race Pencarian" ada "alpha"?');
setTimeout(() => { raceSearchNote.blocks[0].content = 'diubah'; }, 0);
const hasilPencarianRace = await pencarianRace;
assert.match(hasilPencarianRace?.teks || '', /aksesnya berubah/);
state.notes = [n];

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
  editPesanDanPotongSetelah, perbaruiPesan, sesiById, pilihSesi, pilihVarianPesan,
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
const msgAksiUbah = tambahPesan(sesi.id, assistant({ ...pertama, ok: true }));
perbaruiPesan(sesi.id, msgAksiUbah.id, {
  aksi: [{ jenis: 'buka-catatan', target: 'lain', label: 'Lain' }],
});
const pesanAksiUbah = sesiById(sesi.id).pesan.find(x => x.id === msgAksiUbah.id);
assert.equal(pesanAksiUbah.konteksSumber, null);
assert.equal(pesanAksiUbah.bukti, null);
assert.equal(pesanAksiUbah.ok, undefined);
state.notes = [n, lain];
const { konteksCari } = await import(`../../docs/asisten/verifikasi-catatan.js?v=${V}`);
assert.equal(konteksCari([user(q), assistant(pesanAksiUbah)]), null);
state.notes = [n];
const msgMetadataRusak = tambahPesan(sesi.id, assistant({
  ...pertama,
  konteksSumber: { ...pertama.konteksSumber, catatan: 'rusak' },
}));
assert.equal(msgMetadataRusak.bukti, null);
assert.equal(msgMetadataRusak.konteksSumber, undefined);
n.blocks[0].content = 'diubah';
assert.equal(konteksCari([user(q), assistant(msgMetadataRusak)]), null);
const buktiPositifTanpaMetadata = { ...pertama };
delete buktiPositifTanpaMetadata.konteksSumber;
n.blocks[0].content = 'diubah';
n.updatedAt = pertama.bukti.waktu + 1;
assert.equal(konteksCari([user(q), assistant(buktiPositifTanpaMetadata)]), null);
n.blocks[0].content = 'alpha';
n.updatedAt = 1;
const msgUser = tambahPesan(sesi.id, { ...user(q), konteksSumber: pertama.konteksSumber });
assert.equal(msgUser.konteksSumber, undefined);

const sesiVarianRusak = buatSesiBaru({ judul: 'Uji varian metadata rusak' });
tambahPesan(sesiVarianRusak.id, user(q));
const msgVarianRusak = tambahPesan(sesiVarianRusak.id, assistant(pertama));
tambahVarianPesan(sesiVarianRusak.id, msgVarianRusak.id, {
  ...pertama,
  ok: true,
  konteksSumber: { ...pertama.konteksSumber, catatan: 'rusak' },
});
const varianRusak = sesiById(sesiVarianRusak.id).pesan.find(x => x.id === msgVarianRusak.id);
assert.equal(varianRusak.bukti, null);
assert.equal(varianRusak.konteksSumber, null);
assert.equal(varianRusak.ok, undefined);
// Varian lama/corrupt di status sesi pun tidak boleh memulihkan bukti saat dipilih.
const msgVarianPilih = sesiById(sesiVarianRusak.id).pesan.find(x => x.id === msgVarianRusak.id);
const varianMentah = msgVarianPilih.varians.at(-1);
varianMentah.konteksSumber = { ...pertama.konteksSumber, catatan: 'rusak' };
varianMentah.bukti = pertama.bukti;
varianMentah.ok = true;
const varianDiterapkan = pilihVarianPesan(sesiVarianRusak.id, msgVarianRusak.id, msgVarianPilih.varians.length - 1);
assert.equal(varianDiterapkan.bukti, null);
assert.equal(varianDiterapkan.konteksSumber, null);
assert.equal(varianDiterapkan.ok, undefined);

// Pemanggil layar yang nyata harus meneruskan metadata, bukan hanya router.
go('asisten');
pilihKarakter('hara');
const uiSesi = buatSesiBaru({ karakterId: 'hara' });
pilihSesi(uiSesi.id);
state.notes = [n];
await kirimPesanPengguna(q);
let uiPesan = sesiById(uiSesi.id).pesan;
assert.equal(uiPesan.length, 2);
assert.ok(uiPesan.at(-1).konteksSumber);
await kirimPesanPengguna('Yang tadi?');
uiPesan = sesiById(uiSesi.id).pesan;
assert.equal(uiPesan.length, 4);
const uiFollow = uiPesan.at(-1);
assert.ok(uiFollow.konteksSumber);
await regenerasiPesanAi(uiFollow.id);
uiPesan = sesiById(uiSesi.id).pesan;
const uiRegen = uiPesan.find(x => x.id === uiFollow.id);
assert.ok(uiRegen.konteksSumber);
assert.equal(uiRegen.bukti?.cocok, 1);
assert.ok(uiRegen.varians.at(-1).konteksSumber);
const uiUserFollow = uiPesan.find(x => x.peran === 'user' && x.teks === 'Yang tadi?');
await simpanEditPesanUser(uiUserFollow.id, 'Itu');
uiPesan = sesiById(uiSesi.id).pesan;
assert.equal(uiPesan.length, 4);
const uiEdit = uiPesan.at(-1);
assert.ok(uiEdit.konteksSumber);
assert.equal(uiEdit.bukti?.cocok, 1);
await lanjutkanPesanAi(uiEdit.id);
uiPesan = sesiById(uiSesi.id).pesan;
const uiContinue = uiPesan.find(x => x.id === uiEdit.id);
assert.equal(uiContinue.konteksSumber, null);
assert.equal(uiContinue.bukti, null);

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
assert.equal(document.querySelectorAll('#ac-body .ma-bukti').length, 2);
const jumlahCatatanSebelumBatal = state.notes.length;
await kirim('Buat catatan "Baru":\nisi "Uji"');
assert.ok(document.querySelector('[data-ac-konf-batal]'));
document.querySelector('[data-ac-konf-batal]').click();
assert.equal(state.notes.length, jumlahCatatanSebelumBatal);
assert.equal(document.querySelector('#ac-body .ac-msg.ai:last-child .ma-bukti'), null);
await kirim('Yang tadi?');
assert.equal(document.querySelectorAll('#ac-body .ma-bukti').length, 2);
assert.equal(jaringan, 0);
tutupAsistenCepat();
w.close();
console.log('OK');
