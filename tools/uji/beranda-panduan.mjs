import assert from 'node:assert/strict';
import { urutanPanduan } from '../../docs/home/panduan.js';
const urutan = ['musik','agenda','coretan','fokus','bento','lanjut','spotlight'];
const w = {urutan,tampil:Object.fromEntries(urutan.map(id=>[id,id!=='coretan'])),kunci:{bento:true},sambung:{fokus:'agenda'}};
const asli = JSON.stringify(w);
assert.deepEqual(urutanPanduan(w,[]),urutan);
assert.deepEqual(urutanPanduan(w,['ide']),['lanjut','agenda','coretan','fokus','bento','spotlight','musik']);
assert.equal(urutanPanduan(w,['santai','ide'])[0],'musik');
assert.equal(JSON.stringify(w),asli);

import { JSDOM } from 'jsdom';
import { panelPanduan, pasangPanduan } from '../../docs/home/panduan.js';
const tr = s=>s;
const {window} = new JSDOM(panelPanduan(tr));
const doc = window.document;
const asal = {widget:w,sahabat:{mode:'kartu',kiri:false}};
let ukuran = 'normal', hasil;
pasangPanduan(doc,{
  ambil:()=>asal, simpan:draf=>{hasil=draf;return false;},
  paduVisual:(tema,patch)=>({...tema,...patch}),
  perilaku:()=>({ukuran}),simpanPerilaku:(_,nilai)=>{ukuran=nilai;return true;},
  daftar:urutan.map(id=>({id,nama:id})),tr,
});
const pilih = (id,nilai)=>{
  const el = doc.querySelector(`[data-bp-opsi=${id}]`);
  el.value = nilai;
  el.dispatchEvent(new window.Event('change',{bubbles:true}));
};
doc.querySelector('[data-bp-tema=midnight]').click();
pilih('mode','melayang'); pilih('sisi','kiri'); pilih('ukuran','besar');
assert.equal(ukuran,'normal');
assert.equal(doc.querySelectorAll(".bh-panduan li").length,6);
doc.querySelector('[data-bp=simpan]').click();
assert.equal(hasil.kartu.corak,'midnight');
assert.equal(hasil.sahabat.kiri,true);
assert.equal(ukuran,'normal');
assert.equal(doc.querySelectorAll(".bh-panduan li").length,6);
assert.equal(asal.sahabat.mode,'kartu');
assert.equal(doc.querySelector('[role=status]').textContent,'Pengaturan gagal disimpan');
window.close();
