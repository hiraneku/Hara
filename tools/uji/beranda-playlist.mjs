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
window.close();
