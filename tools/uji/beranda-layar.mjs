import assert from 'node:assert/strict';
import {opsiLayar,kondisiLayar} from '../../docs/home/layar-meja.js';
const pref = opsiLayar({redup:-1,hitam:'true'});
assert.deepEqual(pref,{daya:'mati',privat:false,hitam:false,geser:true,redup:60});
assert.deepEqual(kondisiLayar(pref,59),{x:0,y:0,tingkat:0});
assert.deepEqual(kondisiLayar(pref,60),{x:3,y:-2,tingkat:1});
assert.equal(kondisiLayar(pref,90).tingkat,2);
assert.deepEqual(kondisiLayar(opsiLayar({geser:false,redup:0}),3600),{x:0,y:0,tingkat:0});

import {kelolaDaya} from '../../docs/home/daya-meja.js';
const doc = new EventTarget();
const bat = new EventTarget();
bat.charging = false;
let minta=0,lepas=0;
const nav = {wakeLock:{request:async()=>{minta++;return Object.assign(new EventTarget(),{release(){lepas++;}});}}};
const daya = kelolaDaya(doc,nav,()=>{});
await daya.atur('isi');
assert.equal(minta,0);
nav.getBattery = async()=>bat;
await daya.atur('isi');
assert.equal(minta,0);
async function ubah(nilai) {
  bat.charging = nilai;
  bat.dispatchEvent(new Event('chargingchange'));
  await new Promise(r=>setImmediate(r));
}
await ubah(true); assert.equal(minta,1);
await ubah(false); assert.equal(lepas,1);
await daya.atur('aktif');
doc.hidden=true;doc.dispatchEvent(new Event('visibilitychange'));
assert.equal(lepas,2);
doc.hidden=false;doc.dispatchEvent(new Event('visibilitychange'));
daya.lepas();
await new Promise(r=>setImmediate(r));
assert.equal(lepas,3);
await ubah(true);assert.equal(minta,3);

// Permintaan yang selesai sesudah sesi berakhir harus langsung dilepas.
let jawab, pesan;
const lambat = kelolaDaya(doc,{wakeLock:{request:()=>new Promise(r=>{jawab=r;})}},s=>{pesan=s;});
const pending = lambat.atur('aktif');
lambat.lepas();
jawab({release(){lepas++;}});
await pending;
assert.equal(lepas,4);
const ditolak = kelolaDaya(doc,{wakeLock:{request:async()=>{throw Error();}}},s=>{pesan=s;});
await ditolak.atur('aktif');
assert.match(pesan,/Tidak dapat/);
ditolak.lepas();
