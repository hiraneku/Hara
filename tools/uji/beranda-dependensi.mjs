import assert from 'node:assert/strict';
import {readFileSync,readdirSync,existsSync} from 'node:fs';
const root = new URL('../../docs/',import.meta.url);
const baca = url=>readFileSync(url,'utf8');
const versi = baca(new URL('index.html',root)).match(/app\.js\?v=(\d+)/)[1];
const files = readdirSync(new URL('home/',root)).filter(f=>f.endsWith('.js'));
let jumlah = 0;
for (const f of files) {
  const url = new URL('home/'+f,root);
  for (const [,spec] of baca(url).matchAll(/(?:\bfrom\s*|\bimport\s*\(?\s*)['"](\.{1,2}\/[^'"\s]+\.js(?:\?[^'"\s]*)?)['"]/g)) {
    const target = new URL(spec,url);
    assert.ok(existsSync(target),`${f}: ${spec}`);
    assert.equal(target.searchParams.get('v'),versi,`${f}: ${spec}`);
    jumlah++;
  }
}
assert.ok(jumlah>100);
for (const id of ['senja','bintang','rimba']) assert.ok(existsSync(new URL(`home/aset/${id}.webp`,root)));
console.log(`Beranda: ${files.length} modul, ${jumlah} impor lokal.`);
