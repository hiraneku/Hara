import assert from 'node:assert/strict';
import { profilEfektif } from '../../docs/home/performa.js';
import { normalisasiTemaBeranda } from '../../docs/home/beranda-tema.js';
for (const gerak of ['auto','halus','maksimal','hemat']) {
  assert.equal(normalisasiTemaBeranda({hero:{gerak}}).hero.gerak, gerak);
  assert.equal(profilEfektif(gerak, {}, true), 'hemat');
}
for (const device of [{deviceMemory:2},{hardwareConcurrency:2},{connection:{saveData:true}}]) {
  assert.equal(profilEfektif('auto',device,false),'hemat');
  assert.equal(profilEfektif('maksimal',device,false),'maksimal');
}
assert.equal(profilEfektif('auto',{},false),'halus');
