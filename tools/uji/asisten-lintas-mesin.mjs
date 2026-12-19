import { JSDOM } from 'jsdom';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { indexedDB as fakeIDB } from 'fake-indexeddb';

process.chdir(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'));

const dom = new JSDOM(fs.readFileSync('docs/index.html', 'utf8'), {
  url: 'https://hara.test/',
  pretendToBeVisual: true,
});
const { window: w } = dom;
w.indexedDB = fakeIDB;
for (const k of [
  'document', 'getSelection', 'HTMLElement', 'Node', 'Range', 'MouseEvent',
  'KeyboardEvent', 'Event', 'InputEvent', 'localStorage', 'Image', 'NodeFilter', 'FormData',
]) {
  if (w[k] !== undefined) globalThis[k] = w[k];
}
globalThis.window = w;
globalThis.requestAnimationFrame = w.requestAnimationFrame.bind(w);
globalThis.self = w;
globalThis.indexedDB = w.indexedDB;
globalThis.addEventListener = w.addEventListener.bind(w);
Object.defineProperty(globalThis, 'navigator', { value: w.navigator, configurable: true });
w.URL.createObjectURL = () => 'blob:f5/1';
w.URL.revokeObjectURL = () => {};
globalThis.URL = w.URL;

const V = fs.readFileSync('docs/app.js', 'utf8').match(/\?v=(\d+)/)[1];
await import(`../../docs/app.js?v=${V}`);

const {state}=await import(`../../docs/core/store.js?v=${V}`);
const {statusMesinLlm,simpanSetelanLlm}=await import(`../../docs/asisten/mesin-llm.js?v=${V}`);
const {prosesPesanHybrid:tanya}=await import(`../../docs/asisten/router-otak.js?v=${V}`);
const {batalKonfirmasiCatatan,jalankanTool,pulihPresisi}=await import(`../../docs/asisten/tools.js?v=${V}`);
const {bukaAsistenCepat,tutupAsistenCepat}=await import(`../../docs/asisten/overlay-cepat.js?v=${V}`);
let jaringan=0, inferensi=0;
w.fetch=globalThis.fetch=async()=>{jaringan++;throw Error('Offline');};
w.Capacitor={Plugins:{LocalLlm:{async getDeviceInfo(){return {nativeAvailable:true};},
  async generate(){inferensi++;throw Error('Tidak boleh dipanggil');}}}};
const link='https://pixiv.net/users/23107374';
const soal=`Di catatan "Pixiv" ada link ini: ${link}`;
const lanjut='Kalau belum ada, masukin';
const terapkan=k=>jalankanTool(k.tool,k.args,{sudahKonfirmasi:true});
for (const jenis of ['instan','native','endpoint']) {
  simpanSetelanLlm({modeRouter:jenis==='instan'?'instan':'otomatis',sumberLlm:jenis==='instan'?'native':jenis,
    modelAktifFile:'uji.gguf',endpointAktif:true,endpointUrl:'https://example.org/v1',endpointModel:'uji'});
  assert.equal(statusMesinLlm().jenis,jenis);
  const n={id:'satu',title:'Pixiv',blocks:[{id:'a',type:'paragraph',content:'Awal'}]};
  state.notes=[n,{id:'dua',title:'Salinan',blocks:[]}];
  assert.equal((await tanya('Cari catatan tentang Pixiv')).bukti.terkait,1);
  state.notes[1].blocks=[{id:'ref',type:'paragraph',content:'[[Pixiv]] Artist: Yuki'}];
  for (const q of ['Graf pengetahuan','Cari catatan tentang seniman','Backlink "Pixiv"','Cari catatan tanpa tag','Cari catatan mirip dengan "Pixiv"','Hubungan "Pixiv" dengan "Salinan"']) {
    const hasil=await tanya(q);
    assert.ok(hasil.bukti.terkait,jenis+': '+q);
  }
  state.notes[1].blocks=[];
  const cek=await tanya(soal);
  assert.equal(cek.bukti.cocok,0);
  const riwayatLokal=[{peran:'user',teks:soal},{peran:'assistant',...cek}];
  n.blocks.push({type:'paragraph',id:'kategori',content:'Adult'},
    {type:'paragraph',id:'contoh',content:'https://pixiv.net/users/99'});
  const natural=await tanya('Coba catat itu di bagian paling bawah kategori adult',{riwayatLokal});
  assert.equal(natural.konfirmasi.tool,'catatan_presisi');
  const tambahKategori=await terapkan(natural.konfirmasi);
  assert.equal(n.blocks.at(-1).content,link);
  assert.ok(await pulihPresisi(tambahKategori.aksi[1].target));
  n.blocks.splice(1);
  const {konfirmasi}=await tanya(lanjut,{riwayatLokal});
  assert.equal(n.blocks.length,1);
  const simpan=await terapkan(konfirmasi);
  assert.equal(simpan.bukti.jenis,'simpan');
  assert.equal((await tanya('Ada ga?',{riwayatLokal})).bukti.cocok,1);
  assert.equal((await tanya('Baca catatan "Pixiv"')).bukti.unik,1);
  assert.equal((await tanya('Bandingkan "Pixiv" dan "Salinan"')).bukti.jenis,'banding');
  assert.equal((await tanya('Statistik koleksi di catatan Pixiv')).bukti.unik,1);
  assert.equal((await tanya('Cek format link di catatan Pixiv')).bukti.masalah,0);
  assert.equal((await tanya('Tampilkan hanya profil Pixiv di catatan "Pixiv"')).bukti.unik,1);
  assert.equal((await tanya('Bandingkan koleksi "Pixiv" dan "Salinan"')).bukti.beda,1);
  const gabungan=await tanya('Gabungkan koleksi "Pixiv" ke "Salinan"');
  assert.equal(gabungan.konfirmasi.tool,'catatan_presisi');
  batalKonfirmasiCatatan(gabungan.konfirmasi);
  assert.equal((await terapkan(gabungan.konfirmasi)).ok,false);
  assert.ok(await pulihPresisi(simpan.aksi[1].target));
  assert.equal(n.blocks.length,1);
  n.blocks.push(...['satu','dua'].map(id=>({id,type:'paragraph',content:link})));
  const bersih=await tanya('Hapus duplikat identik di catatan Pixiv');
  assert.equal(bersih.konfirmasi.tool,'catatan_presisi');
  batalKonfirmasiCatatan(bersih.konfirmasi);
  n.blocks.splice(1);
  const buat=await tanya('Buat catatan "Baru":\nisi "Uji"');
  batalKonfirmasiCatatan(buat.konfirmasi);
  assert.equal((await terapkan(buat.konfirmasi)).ok,false);
  assert.equal(state.notes.length,2);
}
bukaAsistenCepat({abaikanKonteks:true});
async function tunggu(cek) {
  for (let i=0;i<100;i++) {
    if (cek()) return;
    await new Promise(r=>setTimeout(r,10));
  }
  assert.fail('Asisten cepat tidak selesai');
}
async function kirim(teks) {
  const input=document.querySelector('#ac-input');
  input.value=teks;
  input.dispatchEvent(new w.Event('input',{bubbles:true}));
  input.form.dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}));
  await tunggu(()=>!document.querySelector('.ac-send').disabled);
}
await kirim(soal);
assert.ok(document.querySelector('#ac-body .ma-bukti'));
await kirim(lanjut);
assert.ok(document.querySelector('#ac-body .ma-beda[open]'));
assert.match(document.querySelector('.ma-beda .ma-sr').textContent,/Setelah perubahan/);
document.querySelector('[data-ac-konf-ya]').click();
await tunggu(()=>document.querySelectorAll('#ac-body .ma-bukti').length===2);
assert.equal(state.notes[0].blocks.length,2);
assert.equal(document.querySelectorAll('#ac-body .ma-bukti').length,2);
const note=state.notes[0];
note.blocks.push(...['dua','tiga'].map(id=>({id,type:'paragraph',content:link})));
await kirim('Hapus duplikat identik di catatan Pixiv');
const pilihan=[...document.querySelectorAll('#ac-body [data-ma-blok]')];
assert.equal(pilihan.length,2);
pilihan[0].click();
pilihan[1].click();
const hapus=document.querySelector('[data-ac-konf-ya]');
assert.ok(hapus.disabled);
pilihan[1].click();
assert.match(document.querySelector('[data-ma-jumlah]').textContent,/1$/);
hapus.click();
await tunggu(()=>document.querySelectorAll('#ac-body .ma-bukti').length===3);
assert.equal(note.blocks.at(-1).id,'dua');
assert.equal(note.blocks.length,3);
tutupAsistenCepat();
assert.equal(jaringan,0);
assert.equal(inferensi,0);
w.close();
console.log('OK');
