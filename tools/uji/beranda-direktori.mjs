import assert from 'node:assert/strict';
import { daftarFitur, saringFitur } from '../../docs/core/menu-fitur.js';
const jalan = () => {};
const arsip = {id:'arsip',label:'Arsip',hint:'Disimpan',jalan};
const daftar = daftarFitur([{judul:'Catatan',item:[arsip,arsip,null,{id:'x',label:'X'}]},
  {judul:'Studio',item:[{id:'foto',label:'Foto',utama:true,jalan}]}]);
assert.equal(daftar.length,2);
assert.equal(saringFitur(daftar,'')[0].id,'foto');
assert.equal(saringFitur(daftar,'  ＡＲＳＩＰ   catatan ')[0].jalan,jalan);
assert.equal(saringFitur(daftar,'disimpan','Studio').length,0);
assert.equal(saringFitur(daftar,'','Catatan').length,1);
assert.equal(daftar[0].id,'arsip');
