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
const video='AbCdef_12-3', musik='0123456789abcdefABCDEF';
const pasangan=[
  [`youtu.be/${video}?si=abc`,`www.youtube.com/watch?v=${video}`,`youtube.com/shorts/${video}`],
  ['x.com/penulis/status/123?s=20','mobile.twitter.com/penulis/status/123','twitter.com/i/web/status/123'],
  ['instagram.com/p/Ab_c-1/','www.instagram.com/reel/Ab_c-1/?igsh=xyz'],
  ['pinterest.com/pin/123/','www.pinterest.com/pin/123?utm_source=share'],
  ['github.com/Owner/Repo.git','github.com/owner/repo/'],
  [`open.spotify.com/track/${musik}`,`open.spotify.com/intl-id/track/${musik}?si=a`],
  ['danbooru.donmai.us/posts/123','danbooru.donmai.us/posts/123/'],
  ['artstation.com/artwork/Aa123','www.artstation.com/artwork/Aa123/'],
];
const kunci=x=>alamat('https://'+x);
const unik=new Set();
for(const [a,...variasi] of pasangan){
  const key=kunci(a);
  assert.ok(key && !key.startsWith('https:'));
  unik.add(key);
  for(const x of variasi) assert.equal(kunci(x),key,x);
  assert.notEqual(kunci(a+'#bagian'),key);
  assert.notEqual(kunci(a+(a.includes('?')?'&':'?')+'khusus=1'),key);
}
assert.equal(unik.size,pasangan.length);
for(const x of [`youtube.com/watch?v=${video}&v=${video}`,`youtu.be/${video}?t=60`,
  `youtube.com/watch?v=${video}&list=42`,'instagram.com/p/Ab_c-1/?img_index=2',
  'github.com/Owner/Repo/issues/123','github.com/topics/Kotlin','x.com/user/status/123/photo/1',
  'x.com.example.org/user/status/123','pin.it/123','artstation.com/search?q=123']) {
  assert.equal(kunci(x),'https://'+x);
}
assert.notEqual(kunci(`open.spotify.com/track/${musik}`),kunci(`open.spotify.com/album/${musik}`));
assert.notEqual(kunci('instagram.com/p/ABC'),kunci('instagram.com/p/abc'));
console.log('OK');
