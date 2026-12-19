import assert from 'node:assert/strict';
import { alamat, polaUrl } from '../../docs/asisten/identitas-url.js';
assert.equal(alamat('HTTPS://Example.org:443/A_(B)).'),'https://example.org/A_(B)');
assert.equal(alamat('https://[::1]'),'https://[::1]/');
assert.deepEqual('「https://example.org/abc」 “https://x.test”'.match(polaUrl),['https://example.org/abc','https://x.test']);
for (const s of ['file:///a','javascript:test','https:///foo','https://x.test/a b','https://u:p@x.test','https://x.test\\a']) assert.equal(alamat(s),null);
for (const suffix of ['?page=2','#bagian','/','?utm_content=abc']) assert.notEqual(alamat('https://x.test/A'+suffix),alamat('https://x.test/A'));
assert.notEqual(alamat('https://x.test/A'),alamat('https://x.test/a'));
console.log('OK');
