import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { privatAktif,aturPrivat,sinkronPrivat } from '../../docs/home/privat.js';
const {window} = new JSDOM('<main><button data-bh="tampilkan"></button><button data-bh="privat"></button></main>',{url:'https://hara.local'});
globalThis.localStorage = window.localStorage;
const root = window.document.querySelector('main');
assert.equal(privatAktif(),false);
assert.ok(aturPrivat(true));
sinkronPrivat(root,true);
assert.ok(root.hasAttribute('data-privat'));
assert.equal(window.document.activeElement.dataset.bh,'tampilkan');
delete globalThis.localStorage;
assert.equal(aturPrivat(false),false);
sinkronPrivat(root,true);
assert.equal(root.hasAttribute('data-privat'),false);
assert.equal(window.document.activeElement.dataset.bh,'privat');
import { privatWidget,aturPrivatWidget,sinkronWidgetPrivat } from '../../docs/home/privat.js';
root.id = 'bh-root';
root.innerHTML = '<section data-bh-widget="agenda"></section><section data-bh-widget="musik"></section>';
assert.equal(aturPrivatWidget('agenda',true),false);
sinkronWidgetPrivat(window.document);
assert.equal(root.querySelectorAll('[data-tertutup]').length,1);
assert.equal(root.firstChild.dataset.bhWidget,'agenda');
assert.equal(aturPrivatWidget('bad/id',true),false);
assert.deepEqual([...privatWidget()],['agenda']);
window.close();
import { tutupSlot,daftarSamar } from '../../docs/home/privat.js';
const info = new Set(['info-catatan','info-foto','info-nominal']);
assert.equal(daftarSamar(info),'nominal foto catatan');
for (const id of ['semat1','coretan3','kilas','kenangan','ringkas','fokus']) assert.ok(tutupSlot(id,info));
for (const id of ['musik','bento','sahabat']) assert.ok(!tutupSlot(id,info));
import { pantauPrivat,simpanJedaPrivat,jedaPrivat } from '../../docs/home/privat.js';
const w = new JSDOM('<main id="bh-root"></main>',{url:'https://hara.local',pretendToBeVisual:true}).window;
globalThis.localStorage = w.localStorage;
assert.equal(jedaPrivat(),'mati');
assert.equal(simpanJedaPrivat('10'),false);
let kini = 1000;
const lepas = pantauPrivat(w.document,()=>{},()=>kini);
for (const mode of ['mati','langsung','30','60','300']) {
  simpanJedaPrivat(mode);
  for (const duree of [0,Number(mode)*1000-1,Number(mode)*1000].filter(x=>x>=0)) {
    aturPrivat(false);
    w.dispatchEvent(new w.Event('pagehide'));
    assert.equal(privatAktif(),mode==='langsung');
    kini += duree;
    w.dispatchEvent(new w.Event('pagehide'));
    w.dispatchEvent(new w.Event('pageshow'));
    assert.equal(privatAktif(),mode==='langsung'||duree>=Number(mode)*1000);
  }
}
lepas(); w.close();

// Perubahan tab lain harus menutup panel, bukan hanya menyembunyikan widget.
import { pasangPrivat } from '../../docs/home/privat.js';
const tab = new JSDOM('<main id="bh-root"></main>',{url:'https://hara.local'}).window;
Object.assign(globalThis,{window:tab,document:tab.document,localStorage:tab.localStorage});
let ditutup = 0;
pasangPrivat(()=>ditutup++);
for (const aktif of [true,false]) {
  aturPrivat(aktif);
  tab.dispatchEvent(new tab.StorageEvent('storage',{key:'hara.beranda.privat.v1'}));
  assert.equal(tab.document.querySelector('main').hasAttribute('data-privat'),aktif);
  assert.equal(ditutup,1);
}
tab.close();
