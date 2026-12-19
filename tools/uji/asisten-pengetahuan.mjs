import { JSDOM } from 'jsdom';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { indexedDB as fakeIDB } from 'fake-indexeddb';

process.chdir(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'));

const dom = new JSDOM(fs.readFileSync('docs/index.html', 'utf8'), {
  url: 'https://hara.test/',
  pretendToBeVisual: true,
});
const { window: w } = dom;
w.indexedDB = fakeIDB;
for (const k of [
  'document', 'getSelection', 'HTMLElement', 'Node', 'Range', 'MouseEvent',
  'KeyboardEvent', 'Event', 'InputEvent', 'localStorage', 'Image', 'NodeFilter', 'FormData',
]) {
  if (w[k] !== undefined) globalThis[k] = w[k];
}
globalThis.window = w;
globalThis.requestAnimationFrame = w.requestAnimationFrame.bind(w);
globalThis.self = w;
globalThis.indexedDB = w.indexedDB;
globalThis.addEventListener = w.addEventListener.bind(w);
Object.defineProperty(globalThis, 'navigator', { value: w.navigator, configurable: true });
w.URL.createObjectURL = () => 'blob:f5/1';
w.URL.revokeObjectURL = () => {};
globalThis.URL = w.URL;

const V = fs.readFileSync('docs/app.js', 'utf8').match(/\?v=(\d+)/)[1];
await import(`../../docs/app.js?v=${V}`);

const { state } = await import(`../../docs/core/store.js?v=${V}`);
const {prosesPesanHybrid: tanya} = await import(`../../docs/asisten/router-otak.js?v=${V}`);
const a={id:'a',title:'Riset',tagsManual:['Proyek'],blocks:[{id:'sel',type:'table',meta:{rows:[['Bunga','Ilustrasi']]}}]};
const b={id:'b',title:'Proyek Ilustrasi',blocks:[]};
const c={id:'c',title:'Proyek',blocks:[{id:'teks',type:'paragraph',content:'ilustrasinya <a href="https://example.org/ilustrasi">contoh</a>'}]};
state.notes=[a,b,c,{...b,id:'d',title:'Proyek Ilustrasi Rahasia',locked:true},{...b,id:'e',deletedAt:1}];
const q='Maou, cari catatan tentang "proyek ilustrasi"';
const r=await tanya(q);
assert.equal(r.bukti.catatan,3);
assert.equal(r.bukti.terkait,2);
assert.deepEqual(r.aksi.map(x=>x.target),['b','a']);
assert.equal(r.aksi[1].sub,'sel');
assert.match(r.teks,/R1C2/);
assert.doesNotMatch(r.teks,/Rahasia/);
assert.equal((await tanya('Dari semua catatanku, mana saja yang berhubungan dengan proyek ilustrasi?')).bukti.terkait,2);
assert.equal((await tanya('Cari catatan tentang "bunga"')).bukti.terkait,1);
assert.equal((await tanya('Cari catatan tentang senja')).bukti.terkait,0);
w.close();
console.log('OK');
