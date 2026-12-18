import assert from 'node:assert/strict';
import {objekDunia} from '../../docs/home/objek-dunia.js';
assert.equal(new Set(objekDunia.map(o=>o.id)).size,9);
const w=235,h=w*1152/928;
for(const [i,a] of objekDunia.entries()) {
  assert.ok(Math.min(a.x,100-a.x)*w/100>=22);
  assert.ok(Math.min(a.y,100-a.y)*h/100>=22);
  for(const b of objekDunia.slice(i+1)) {
    assert.ok(Math.abs(a.x-b.x)*w/100>=44 || Math.abs(a.y-b.y)*h/100>=44);
  }
}
import {faseHarian} from '../../docs/home/fase-harian.js';
assert.deepEqual([3,4,11,15,19].map(h=>faseHarian(new Date(2026,0,1,h))),['malam','pagi','siang','sore','malam']);
import {tanaman,siram} from '../../docs/home/tumbuh.js';
let pot = tanaman();
for (const [i,tahap] of [1,1,2,2,3,3,4].entries()) {
  const d = new Date(2026,0,1+i*30);
  pot = siram(pot,d);
  assert.equal(pot.tahap,tahap);
  assert.deepEqual(siram(pot,d),pot);
}
assert.deepEqual(siram(pot,new Date(2025,0,1)),pot);
import {pilihBintang} from '../../docs/home/bintang.js';
const notes = [{id:'a'},{id:'b',deletedAt:1},{id:'c'},{id:'d'},{id:'e',archived:true}];
assert.deepEqual(pilihBintang(notes,n=>n.id==='c',new Set(['d'])),[{id:'a'}]);
