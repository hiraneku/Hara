import assert from 'node:assert/strict';
import * as tema from '../../docs/home/beranda-tema.js';
const data = new Map();
let penuh = false;
globalThis.localStorage = { getItem:k=>data.get(k)??null,setItem(k,v){if(penuh)throw Error();data.set(k,v);},removeItem:k=>data.delete(k) };
const raw = {kartu:{bento:false},widget:{urutan:['agenda','musik','agenda','hilang'],tampil:{musik:false}}};
const lama = tema.normalisasiTemaBeranda(raw);
assert.deepEqual(lama.widget.urutan.slice(0,2),['agenda','musik']);
assert.equal(lama.widget.urutan.length,tema.DAFTAR_WIDGET_BERANDA.length);
assert.equal(lama.widget.tampil.bento,false);
assert.equal(lama.widget.tampil.musik,false);
for (const m of tema.DAFTAR_WIDGET_BERANDA.filter(w=>!w.bawaan)) assert.equal(lama.widget.tampil[m.id],false);
assert.deepEqual(tema.normalisasiTemaBeranda(lama),lama);
tema.simpanTemaBeranda(lama);
const format = tema.FORMAT_SETUP_TEMA;
for (const input of [{format,versi:99,tema:raw},{format,tema:[]},{format,tema:{}},'x'.repeat(tema.BATAS_SETUP+1)]) {
  assert.equal(tema.imporSetupTemaBeranda(input).ok,false);
  assert.deepEqual(tema.ambilTemaBeranda(),lama);
}
assert.equal(tema.imporSetupTemaBeranda({format,tema:raw}).ok,true);
