import assert from 'node:assert/strict';
import {opsiLayar,kondisiLayar} from '../../docs/home/layar-meja.js';
const pref = opsiLayar({redup:-1,hitam:'true'});
assert.deepEqual(pref,{hitam:false,geser:true,redup:60});
assert.deepEqual(kondisiLayar(pref,59),{x:0,y:0,tingkat:0});
assert.deepEqual(kondisiLayar(pref,60),{x:3,y:-2,tingkat:1});
assert.equal(kondisiLayar(pref,90).tingkat,2);
assert.deepEqual(kondisiLayar(opsiLayar({geser:false,redup:0}),3600),{x:0,y:0,tingkat:0});
