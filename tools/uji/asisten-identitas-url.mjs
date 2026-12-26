import assert from 'node:assert/strict';
import { alamat, polaUrl, identitasProfil, kunciProfilDariKueri } from '../../docs/asisten/identitas-url.js';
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
assert.equal(alamat(p+'users/'+id+'?foo=bar'),p+'users/'+id+'?foo=bar');
assert.equal(alamat(p+'users/'+id+'#bio'),p+'users/'+id+'#bio');
assert.equal(alamat(p+'member.php?id='+id+'&foo=bar'),p+'member.php?id='+id+'&foo=bar');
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

// 19K.6: profil lintas platform mempunyai kunci sendiri, bukan identitas konten.
const channel='UC'+'1'.repeat(22);
const profilPasangan=[
  ['x.com/Penulis?s=20','twitter.com/penulis','mobile.twitter.com/PENULIS'],
  ['youtube.com/@Yuki_?si=abc','www.youtube.com/@yuki_'],
  [`youtube.com/channel/${channel}?si=abc`,`m.youtube.com/channel/${channel}`],
  ['instagram.com/Yuki._Art?igsh=xyz','www.instagram.com/yuki._art/'],
  ['github.com/Owner-Name?utm_source=share','www.github.com/owner-name/'],
  ['danbooru.donmai.us/users/123','danbooru.donmai.us/users/123/'],
  ['artstation.com/Yuki_Art?utm_source=share','www.artstation.com/yuki_art/'],
  ['pinterest.com/Yuki_Art?utm_source=share','www.pinterest.com/yuki_art/'],
];
const kunciProfil=new Set();
for (const [a,...variasi] of profilPasangan) {
  const key=kunci(a), detail=identitasProfil('https://'+a);
  assert.ok(key && !key.startsWith('https:'),a);
  assert.equal(detail?.kunci,key,a);
  assert.equal(detail.profil,true,a);
  assert.ok(detail.platform && detail.nilai,a);
  kunciProfil.add(key);
  for (const x of variasi) assert.equal(kunci(x),key,x);
  assert.notEqual(kunci(a+'#bagian'),key,a);
  assert.notEqual(kunci(a+(a.includes('?')?'&':'?')+'khusus=1'),key,a);
}
assert.equal(kunciProfil.size,profilPasangan.length);
const artistKey=kunci(`open.spotify.com/artist/${musik}?si=a`);
assert.equal(artistKey,`spotify-artist:${musik}`);
assert.equal(identitasProfil(`https://open.spotify.com/artist/${musik}`).platform,'Spotify');
assert.notEqual(artistKey,kunci(`open.spotify.com/track/${musik}`));
assert.equal(identitasProfil('https://x.com/penulis/status/123'),null);
assert.equal(identitasProfil('https://pixiv.net/artworks/123'),null);
assert.notEqual(kunci('x.com/penulis/status/123'),kunci('x.com/penulis'));
assert.notEqual(kunci('github.com/Owner/Repo'),kunci('github.com/Owner'));
assert.notEqual(kunci(`youtube.com/watch?v=${video}`),kunci('youtube.com/@Yuki_'));
assert.notEqual(kunci('instagram.com/p/ABC'),kunci('instagram.com/ABC'));
for (const x of ['youtube.com/user/Yuki','youtube.com/c/Yuki','x.com/home','instagram.com/explore',
  'github.com/settings','github.com/blog','github.com/careers','artstation.com/search?q=123','pinterest.com/search',
  'x.com/penulis?foo=bar','x.com/penulis#bio','x.com.example.org/penulis',
  'x.com/penulis?s=20&s=21','youtube.com/@Yuki_?si=a&si=b','github.com/Owner?utm_source=a&utm_source=b']) {
  assert.equal(kunci(x),'https://'+x,x);
}
assert.equal(kunciProfilDariKueri('X Penulis'),'x-profil:penulis');
assert.equal(kunciProfilDariKueri('X:Penulis'),'x-profil:penulis');
assert.equal(kunciProfilDariKueri('Twitter @Penulis'),'x-profil:penulis');
assert.equal(kunciProfilDariKueri('YouTube @Yuki_'),'yt-handle:yuki_');
assert.equal(kunciProfilDariKueri(`YouTube channel ${channel}`),`yt-channel:${channel}`);
assert.deepEqual(kunciProfilDariKueri(`YouTube channel uc${'1'.repeat(22)}`),{galat:true});
assert.equal(kunci(`youtube.com/channel/uc${'1'.repeat(22)}`),`https://youtube.com/channel/uc${'1'.repeat(22)}`);
assert.equal(kunciProfilDariKueri(`Spotify artist ${musik}`),`spotify-artist:${musik}`);
assert.equal(kunciProfilDariKueri('GitHub Owner-Name'),'gh-profil:owner-name');
assert.equal(kunciProfilDariKueri('Danbooru 123'),'danbooru-profil:123');
assert.equal(kunciProfilDariKueri('ArtStation Yuki_Art'),'artstation-profil:yuki_art');
assert.equal(kunciProfilDariKueri('Pinterest Yuki_Art'),'pin-profil:yuki_art');
assert.equal(kunciProfilDariKueri('Yuki'),null);
assert.deepEqual(kunciProfilDariKueri('X not-valid!'),{galat:true});
console.log('OK');
