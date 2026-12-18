import assert from 'node:assert/strict';
import {objekDunia} from '../../docs/home/objek-dunia.js';
assert.equal(new Set(objekDunia.map(o=>o.id)).size,8);
const w=235,h=w*1152/928;
for(const [i,a] of objekDunia.entries()) {
  assert.ok(Math.min(a.x,100-a.x)*w/100>=22);
  assert.ok(Math.min(a.y,100-a.y)*h/100>=22);
  for(const b of objekDunia.slice(i+1)) {
    assert.ok(Math.abs(a.x-b.x)*w/100>=44 || Math.abs(a.y-b.y)*h/100>=44);
  }
}
