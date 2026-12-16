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

import { DOCK_AWAL, dockValid, pilihDock } from '../../docs/home/dock.js';
const tujuan = new Set([...DOCK_AWAL,'u-music']);
assert.deepEqual(dockValid(null),DOCK_AWAL);
assert.deepEqual(dockValid(['f-baru','u-kal','u-kal','u-music'],tujuan),['u-notes','u-kal','u-task','u-music']);
assert.deepEqual(dockValid(['u-lama','u-music','u-task','u-rem'],tujuan),['u-notes','u-music','u-task','u-rem']);
const musik = pilihDock(DOCK_AWAL,0,'u-music');
assert.deepEqual(pilihDock(musik,1,'u-music'),['u-kal','u-music','u-task','u-rem']);
assert.equal(musik[0],'u-music');
assert.equal(DOCK_AWAL[0],'u-notes');

import { gayaDockValid } from '../../docs/home/dock.js';
assert.deepEqual(gayaDockValid(null),{label:true,indikator:'mati',fitur:{}});
const gaya = gayaDockValid({label:false,fitur:{
  'u-notes':{nama:'   Ide   baru  ',ikon:'i-bulb'},
  'u-task':{nama:'1234567890123456789',ikon:'i-asing'},
  'u-rem':{nama:42,ikon:'constructor'},
  'f-baru':{nama:'Aksi'},
}});
assert.deepEqual(gaya,{label:false,indikator:'mati',fitur:{
  'u-notes':{nama:'Ide baru',ikon:'i-bulb'},
  'u-task':{nama:'1234567890123456',ikon:''},
}});

import { anggotaFolder } from '../../docs/home/dock.js';
const folder = gayaDockValid({fitur:{'u-notes':{
  nama:'Ide',folder:'  Kerja  ',anggota:['u-task','u-task','u-notes','f-baru','u-lama','u-rem',null],
}}}).fitur['u-notes'];
assert.equal(folder.folder,'Kerja');
assert.deepEqual(anggotaFolder('u-notes',folder,tujuan),['u-notes','u-task','u-rem']);
assert.deepEqual(gayaDockValid({fitur:{'u-notes':{...folder,anggota:[]}}}).fitur['u-notes'],{nama:'Ide',ikon:''});
