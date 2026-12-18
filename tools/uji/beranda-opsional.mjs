import assert from 'node:assert/strict';
import {pilihanOpsional} from '../../docs/home/widget-opsional.js';
const daftar = [{id:'a',bawaan:true},{id:'b',bawaan:false},{id:'c',bawaan:false}];
const widget = {urutan:['c','lama','a','b'],tampil:{a:false,b:true}};
assert.deepEqual(pilihanOpsional(daftar,widget).map(m=>[m.id,m.aktif]),[['c',false],['b',true]]);
assert.equal(widget.tampil.c,undefined);
