import assert from 'node:assert/strict';
import { aktivitas } from '../../docs/core/aktivitas.js?v=20261216024527';
import { pantauProses } from '../../docs/core/proses.js';
let akhir;
const satu = pantauProses('ekspor',progres=>{
  progres(2,5);
  return new Promise(resolve=>{akhir=resolve;});
});
await assert.rejects(pantauProses('ekspor',()=>{throw Error('gagal');}));
assert.equal(aktivitas.baca()[0].posisi,2);
akhir('ok');
assert.equal(await satu,'ok');
for (const jenis of ['renamer','impor','cadangan','pembaruan','unduhan']) {
  await pantauProses(jenis,()=>assert.equal(aktivitas.baca()[0].jenis,jenis));
  assert.equal(aktivitas.baca().length,0);
}
const { bacaKabar,catatKabar } = await import('../../docs/core/kabar.js?v=20261216024527');
assert.equal(bacaKabar().filter(x=>x.gagal).length,1);
const jumlah = bacaKabar().length;
await pantauProses('unduhan',()=>({paused:true}));
await pantauProses('impor',()=>({conflicts:['privat']}));
catatKabar('toast');
assert.equal(bacaKabar().length,jumlah);
for (let i=0;i<40;i++) catatKabar('impor');
assert.equal(bacaKabar().length,30);
assert.deepEqual(Object.keys(bacaKabar()[0]),['jenis','waktu','gagal']);
const kini = Date.now();
Date.now = ()=>kini+8*86400000;
assert.equal(bacaKabar().length,0);
