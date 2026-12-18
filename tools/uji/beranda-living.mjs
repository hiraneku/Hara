import assert from 'node:assert/strict';
import { posisiAudio,simpanPosisi } from '../../docs/rekaman/posisi.js';
const data = new Map();
globalThis.localStorage = {getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
simpanPosisi('a',32.2);
assert.equal(posisiAudio('a'),32);
assert.equal(posisiAudio('b'),0);
simpanPosisi('a',0);
assert.equal(data.size,0);
