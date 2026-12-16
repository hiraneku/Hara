import assert from 'node:assert/strict';
import { buatDetak } from '../../docs/home/detak.js';
const doc = new EventTarget();
let tick = null, jam = 0, fokus = 0;
const ikut = buatDetak(doc, {
  setInterval(fn, ms) { assert.equal(ms, 1000); assert.equal(tick, null); tick = fn; return 0; },
  clearInterval(id) { assert.equal(id, 0); tick = null; },
});
const a = ikut(() => jam++), b = ikut(() => fokus++);
tick();
doc.hidden = true;
doc.dispatchEvent(new Event('visibilitychange'));
assert.equal(tick, null);
a(); a();
doc.hidden = false;
doc.dispatchEvent(new Event('visibilitychange'));
assert.deepEqual([jam, fokus], [1, 2]);
tick(); b();
assert.equal(tick, null);
assert.deepEqual([jam, fokus], [1, 3]);
