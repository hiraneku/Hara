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
