import assert from 'node:assert/strict';
import { alamat, polaUrl } from '../../docs/asisten/identitas-url.js';
assert.equal(alamat('HTTPS://Example.org:443/A_(B)).'),'https://example.org/A_(B)');
assert.equal(alamat('https://[::1]'),'https://[::1]/');
assert.deepEqual('「https://example.org/abc」 “https://x.test”'.match(polaUrl),['https://example.org/abc','https://x.test']);
for (const s of ['file:///a','javascript:test','https:///foo','https://x.test/a b','https://u:p@x.test','https://x.test\\a']) assert.equal(alamat(s),null);
for (const suffix of ['?page=2','#bagian','/','?utm_content=abc']) assert.notEqual(alamat('https://x.test/A'+suffix),alamat('https://x.test/A'));
assert.notEqual(alamat('https://x.test/A'),alamat('https://x.test/a'));
const p='https://www.pixiv.net/';
const id='9007199254740993123';
const profil=alamat(p+'users/'+id), karya=alamat(p+'artworks/'+id);
assert.notEqual(profil,karya);
assert.equal(alamat(p+'member.php?id='+id),profil);
assert.equal(alamat(p+'member_illust.php?mode=medium&illust_id='+id),karya);
assert.equal(alamat('http://pixiv.net/en/artworks/'+id+'/?utm_source=share'),karya);
for(const path of ['users/'+id+'/bookmarks','member.php?id='+id+'&id=9','member_illust.php?mode=manga&illust_id='+id]) {
  assert.equal(alamat(p+path),p+path);
}
assert.notEqual(alamat('https://pixiv.net.example.org/users/'+id),profil);
assert.notEqual(alamat('https://pixiv.net:8443/users/'+id),profil);
console.log('OK');
