import { t } from '../core/i18n.js?v=20261216024527';

// Identitas berkonteks (misalnya video dengan waktu mulai) masih milik platformnya.
const jenis=new Map([
  ['pixiv',['Pixiv','Profil']],['pixiv-karya',['Pixiv','Karya']],
  ['yt-video',['YouTube','Video']],['yt-handle',['YouTube','Profil']],['yt-channel',['YouTube','Profil']],
  ['x-post',['X / Twitter','Postingan']],['x-profil',['X / Twitter','Profil']],
  ['ig-media',['Instagram','Media']],['ig-profil',['Instagram','Profil']],
  ['pin',['Pinterest','Pin']],['pin-profil',['Pinterest','Profil']],
  ['gh-repo',['GitHub','Repositori']],['gh-profil',['GitHub','Profil']],
  ['danbooru-post',['Danbooru','Postingan']],['danbooru-profil',['Danbooru','Profil']],
  ['artstation-work',['ArtStation','Karya']],['artstation-profil',['ArtStation','Profil']],['spotify-track',['Spotify','Lagu']],
  ['spotify-album',['Spotify','Album']],['spotify-playlist',['Spotify','Playlist']],
  ['spotify-episode',['Spotify','Episode']],['spotify-show',['Spotify','Acara']],
  ['spotify-artist',['Spotify','Artis']],
]);
const domain=new Map([
  ['pixiv.net','Pixiv'],['youtube.com','YouTube'],['m.youtube.com','YouTube'],['youtu.be','YouTube'],
  ['twitter.com','X / Twitter'],['mobile.twitter.com','X / Twitter'],['x.com','X / Twitter'],
  ['instagram.com','Instagram'],['pinterest.com','Pinterest'],['pin.it','Pinterest'],
  ['github.com','GitHub'],['open.spotify.com','Spotify'],['danbooru.donmai.us','Danbooru'],['artstation.com','ArtStation'],
]);
export function kategori(key) {
  const tipe=jenis.get(key.slice(0,key.indexOf(':')));
  if (tipe) return tipe;
  const host=new URL(key).hostname.replace(/^www\./,'');
  return [domain.get(host)||t('Web lainnya'),'URL'];
}

export function statistikKoleksi() {
  const grup=new Map();
  function catat(key,baru) {
    const [platform,tipe]=kategori(key);
    if (!grup.has(platform)) grup.set(platform,{total:0,unik:0,tipe:new Map()});
    const g=grup.get(platform);
    g.total++;
    if (baru) {
      g.unik++;
      g.tipe.set(tipe,(g.tipe.get(tipe)||0)+1);
    }
  }
  function laporan(jumlah,unik) {
    if (!jumlah) return [t('Tidak ada tautan HTTP(S) yang dapat dihitung.')];
    const baris=[t('Tingkat duplikasi: {p}%',{p:((jumlah-unik)*100/jumlah).toFixed(1)}),
      t('Per platform · total / unik')];
    for (const [platform,g] of [...grup].sort((a,b)=>b[1].total-a[1].total)) {
      const rincian=[...g.tipe].map(([k,v])=>`${t(k)} ${v}`).join(' · ');
      baris.push(`• ${platform}: ${g.total} / ${g.unik} (${rincian})`);
    }
    baris.push(t('Rincian jenis dihitung per identitas unik. URL berarti tautan tanpa kategori khusus.'));
    return baris;
  }
  return {catat,laporan};
}
