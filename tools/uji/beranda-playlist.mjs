import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
const {window} = new JSDOM('',{url:'https://hara.local'});
Object.assign(globalThis,{window,document:window.document,localStorage:window.localStorage});
const {acak} = await import('../../docs/home/playlist.js');
const d = {items:['a','b','c','d'].map(id=>({id,bintang:id<'c'})),aktif:'a',sisa:[]};
const rotasi = new Set([d.aktif]);
for(let i=0;i<3;i++) { acak(d); rotasi.add(d.aktif); }
assert.equal(rotasi.size,4);
d.favorit=true;
for(let i=0;i<10;i++) { const lama=d.aktif; acak(d); assert.notEqual(lama,d.aktif); assert.ok(['a','b'].includes(d.aktif)); }
const {kondisi,sesuai} = await import('../../docs/home/playlist.js');
d.mode='fase'; d.favorit=false;
for (const [i,jam] of [5,12,16,22].entries()) assert.equal(sesuai(d,kondisi(d.mode,new Date(2026,1,1,jam))),d.items[i].id);
d.mode='hari'; assert.equal(sesuai(d,'0'),'a');
d.mode='cuaca'; assert.equal(sesuai(d,'rain'),'d');
assert.equal(kondisi('cuaca',null,null,{detail:null,ikon:'cloud'}),'');
d.mode='profil';d.aturan={profil:{kerja:'c'}};
assert.equal(sesuai(d,'kerja'),'c'); assert.equal(sesuai(d,'lain'),'');
const {kegelapan} = await import('../../docs/home/kedalaman.js');
const [kiri,tengah,kanan] = kegelapan([0,0,0,255,128,128,128,255,255,255,255,255]);
assert.equal(kiri,0);
assert.ok(kanan>tengah && tengah>kiri);

// Hanya pengamat terkini boleh menghitung ulang saat ukuran Hero berubah.
const {pasangVisual,lepasKontras} = await import('../../docs/home/kedalaman.js');
const bg = document.createElement('div');
bg.innerHTML = '<img src="lama"><div class="bh-hero-scrim"></div>';
const img = bg.firstChild;
let lebar = 320, pantau, jumlah = 0;
Object.defineProperties(bg,{clientWidth:{get:()=>lebar},clientHeight:{value:250}});
Object.defineProperties(img,{naturalWidth:{value:800},naturalHeight:{value:600}});
window.HTMLCanvasElement.prototype.getContext = () => ({drawImage(){jumlah++;},getImageData:()=>({data:new Uint8ClampedArray(24*12*4)})});
globalThis.ResizeObserver = class {
  constructor(cb) { this.cb = cb; }
  observe() { pantau = this.cb; }
  disconnect() { pantau = null; }
};
const terapkan = adaptif => pasangVisual(img,'lama',{zoom:100,posX:50,posY:50},{adaptif},()=>true);
await terapkan(true);
pantau();
assert.equal(jumlah,1);
lebar = 844;
pantau();
assert.equal(jumlah,2);
await terapkan(false);
assert.equal(pantau,null);
assert.equal(bg.lastChild.style.getPropertyValue('--pl-kontras'),'');
await terapkan(true);
lepasKontras();
assert.equal(pantau,null);
window.close();
