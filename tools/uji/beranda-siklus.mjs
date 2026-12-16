import assert from 'node:assert/strict';
import { pantauMedia, selamaTerlihat } from '../../docs/home/siklus.js';
const doc = new EventTarget();
let aktif = 0;
const lepas = selamaTerlihat(doc, () => { aktif++; return () => aktif--; });
for (const hidden of [false, true, true, false]) {
  doc.hidden = hidden;
  doc.dispatchEvent(new Event('visibilitychange'));
  assert.equal(aktif, hidden ? 0 : 1);
}
lepas(); lepas();
assert.equal(aktif, 0);
let panggil, jumlah = 0;
class Observer {
  constructor(fn) { panggil = fn; }
  observe() {}
  disconnect() {}
}
const slot = { hidden: false, isConnected: true };
const muat = () => jumlah++;
const p = pantauMedia(slot, muat, Observer);
panggil([{isIntersecting:false}]);
slot.hidden = true; p.sinkron(); panggil([{isIntersecting:true}]);
assert.equal(jumlah, 0);
slot.hidden = false; p.sinkron(); panggil([{isIntersecting:true}]);
panggil([{isIntersecting:true}]);
assert.equal(jumlah, 1);
pantauMedia(slot, muat, Observer).lepas(); panggil([{isIntersecting:true}]);
assert.equal(jumlah, 1);
pantauMedia(slot, muat, null).sinkron();
assert.equal(jumlah, 2);
