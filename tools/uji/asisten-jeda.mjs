import assert from 'node:assert/strict';
import { jadwalBaca } from '../../docs/asisten/jeda-baca.js';

let waktu=0;
const jeda=jadwalBaca(()=>waktu);
const titik=[];
for (let i=1;i<=20000;i++) {
  const giliran=jeda();
  if (giliran) { titik.push(i); await giliran; }
}
assert.equal(titik[0],256);
assert.equal(titik.length,10);
const berat=jadwalBaca(()=>waktu);
for (let i=1;i<32;i++) assert.equal(berat(),null);
waktu=9;
const giliran=berat();
assert.ok(giliran instanceof Promise);
await giliran;
for (let i=1;i<=32;i++) assert.equal(berat(),null);
console.log('OK');
