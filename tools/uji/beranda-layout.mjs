import assert from 'node:assert/strict';
import { urutanValid, buatDrafUrutan } from '../../docs/home/tata-letak.js';
const daftar = ['a','b','c','d'];
assert.deepEqual(urutanValid(['c','c','x'], daftar), ['c','a','b','d']);
assert.deepEqual(urutanValid(null, daftar), daftar);
const d = buatDrafUrutan({ urutan: Object.freeze(daftar), tampil: { b:false } });
d.pindah('a','b');
assert.equal(d.bisaUrung,false);
d.pindah('a','d');
assert.deepEqual(d.hasil(), ['c','b','d','a']);
d.urung(); assert.deepEqual(d.hasil(), daftar);
d.ulang(); assert.deepEqual(d.aktif,['c','d','a']);
d.urung(); d.pindah('d','a'); assert.equal(d.bisaUlang,false);
for(let i=0;i<100;i++) d.pindah(d.aktif[0], d.aktif[2]);
for(let i=0;i<60;i++) d.urung();
assert.equal(d.bisaUrung,false);
assert.equal(d.hasil()[1],'b');

import { lebarValid, pasanganGrid } from '../../docs/home/tata-letak.js';
import { tujuanGrid } from '../../docs/home/seret-layout.js';
assert.deepEqual(lebarValid({musik:2, agenda:8, sahabat:2, asing:2}), {musik:2});
const awal = {urutan:['musik','agenda','habit','coretan'], tampil:{habit:false}, lebar:{habit:2}};
const grid = buatDrafUrutan(awal);
const pasangan = () => [...pasanganGrid(grid.aktif,grid.lebar)];
grid.ubahLebar('musik'); assert.deepEqual(pasangan(),[]);
grid.ubahLebar('agenda'); assert.deepEqual(pasangan(),['musik','agenda']);
grid.pindah('coretan','agenda'); assert.deepEqual(pasangan(),[]);
grid.urung(); assert.deepEqual(pasangan(),['musik','agenda']);
grid.urung(); assert.deepEqual(grid.lebar,{habit:2,musik:2});
grid.ulang(); assert.deepEqual(pasangan(),['musik','agenda']);
assert.deepEqual(awal.lebar,{habit:2});
const rects = [0,160].map(left=>({left,right:left+150,top:10,bottom:210,height:200}));
assert.equal(tujuanGrid(rects,0,220,25),1);
assert.equal(tujuanGrid(rects,1,80,180),0);

const galeri = buatDrafUrutan({urutan:daftar, tampil:{b:false,c:false,d:false}});
galeri.toggle('x'); galeri.toggle('a');
assert.equal(galeri.bisaUrung,false);
galeri.toggle('c'); galeri.pindah('c','a'); galeri.toggle('a');
assert.deepEqual(galeri.aktif,['c']);
galeri.urung(); assert.deepEqual(galeri.aktif,['c','a']);
galeri.ulang(); assert.equal(galeri.tampil.a,false);
assert.deepEqual(galeri.hasil(),['c','b','a','d']);

const pin = buatDrafUrutan({urutan:daftar, tampil:{}, kunci:{b:true,c:1,x:true}});
assert.deepEqual(pin.kunci,{b:true});
for (const [asal,tujuan] of [['a','d'],['b','c'],['d','b']]) pin.pindah(asal,tujuan);
assert.equal(pin.bisaUrung,false);
pin.pindah('d','c'); assert.deepEqual(pin.hasil(),['a','b','d','c']);
pin.ubahKunci('b'); pin.urung(); assert.equal(pin.kunci.b,true);
pin.ulang(); assert.deepEqual(pin.kunci,{});

const draft = buatDrafUrutan({urutan:daftar,tampil:{}});
draft.pulihkan(); assert.equal(draft.bisaUrung,false);
draft.ubahKunci('a');
for(let i=0;i<62;i++) draft.toggle('d');
draft.pulihkan(); assert.equal(draft.berubah,false);
draft.urung(); assert.equal(draft.kunci.a,true);
draft.ulang(); assert.deepEqual(draft.kunci,{});

const stack = buatDrafUrutan({urutan:daftar,tampil:{},sambung:{a:'x',b:'a',d:'a'}});
assert.deepEqual(stack.sambung,{b:'a'});
stack.tumpuk('c'); assert.deepEqual(stack.sambung,{b:'a',c:'b'});
stack.toggle('b'); assert.deepEqual(stack.sambung,{});
stack.urung(); stack.pindah('d','b'); assert.deepEqual(stack.sambung,{c:'b'});
stack.pulihkan(); assert.deepEqual(stack.sambung,{b:'a'});

import { halamanAwal } from '../../docs/home/tata-letak.js';
const pilihan = ['agenda','musik','ringkas','fokus','habit'];
assert.deepEqual([4,5,9,10,16,17,20,21].map(j => halamanAwal(pilihan,j)),
  ['ringkas','ringkas','ringkas','fokus','fokus','habit','habit','ringkas']);
assert.equal(halamanAwal(['alat','spotlight'],6),'alat');
stack.ubahCerdas('b'); assert.deepEqual(stack.cerdas,{});
stack.ubahCerdas('a'); assert.equal(stack.cerdas.a,true);
stack.tumpuk('b'); assert.deepEqual(stack.cerdas,{});
stack.urung(); assert.equal(stack.cerdas.a,true);
stack.pulihkan(); assert.equal(stack.berubah,false);
