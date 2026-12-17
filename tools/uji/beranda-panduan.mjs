import assert from 'node:assert/strict';
import { urutanPanduan } from '../../docs/home/panduan.js';
const urutan = ['musik','agenda','coretan','fokus','bento','lanjut','spotlight'];
const w = {urutan,tampil:Object.fromEntries(urutan.map(id=>[id,id!=='coretan'])),kunci:{bento:true},sambung:{fokus:'agenda'}};
const asli = JSON.stringify(w);
assert.deepEqual(urutanPanduan(w,[]),urutan);
assert.deepEqual(urutanPanduan(w,['ide']),['lanjut','agenda','coretan','fokus','bento','spotlight','musik']);
assert.equal(urutanPanduan(w,['santai','ide'])[0],'musik');
assert.equal(JSON.stringify(w),asli);
