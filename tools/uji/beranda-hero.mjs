import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
const {window} = new JSDOM('',{url:'https://hara.local'});
Object.assign(globalThis,{window,document:window.document,localStorage:window.localStorage});
const {HERO,pemilihHero} = await import('../../docs/home/hero-layout.js');
const {normalisasiTemaBeranda: normal} = await import('../../docs/home/beranda-tema.js');
assert.equal(normal({hero:{layout:'inconnu'}}).hero.layout,'klasik');
assert.equal(normal({}).hero.layout,'klasik');
for (const [layout] of HERO) {
  const t = normal({hero:{layout,jam:'flip'},atas:{tinggi:'tinggi'}});
  assert.equal(t.hero.layout,layout);
  assert.equal(t.hero.jam,'flip');
  assert.equal(t.atas.tinggi,'tinggi');
  document.body.innerHTML = pemilihHero(layout,k=>k);
  const pilihan = document.querySelectorAll('[aria-pressed=true]');
  assert.equal(pilihan.length,1);
  assert.equal(pilihan[0].dataset.val,layout);
}
console.log(HERO.length,'tata letak Hero lulus');
window.close();
const {waktuHero} = await import('../../docs/home/jam-hero.js');
for (const [jam,hm,periode] of [[0,'12:05','AM'],[12,'12:05','PM'],[23,'11:05','PM']]) {
  const hasil = waktuHero(new Date(2026,0,1,jam,5),{formatJam:'12'});
  assert.equal(hasil.hm,hm);
  assert.equal(hasil.periode,periode);
}
