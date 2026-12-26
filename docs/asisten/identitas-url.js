// 18A — Identitas untuk perbandingan lokal. Jangan menulis ulang isi catatan.
export const polaUrl = /https?:\/\/[^\s<>"'`“”‘’「」]+/gi;

export function tanpaPembungkus(s) {
  if (!/[).,!?;。！？、}\]]$/.test(s)) return s;
  const pasangan={')':'(',']':'[','}':'{'};
  const saldo={'(':0,'[':0,'{':0};
  for (const c of s) {
    if (Object.hasOwn(saldo,c)) saldo[c]++;
    else if (pasangan[c]) saldo[pasangan[c]]--;
  }
  let i=s.length;
  while (i) {
    const c=s[i-1], buka=pasangan[c];
    if (buka && saldo[buka]<0) saldo[buka]++;
    else if (!'.,!?;。！？、'.includes(c)) break;
    i--;
  }
  return s.slice(0,i);
}

// Parameter berbagi boleh diabaikan hanya bila namanya dikenal dan tidak berulang.
function parameterBoleh(u,...boleh) {
  const dilihat=new Set();
  for (const key of u.searchParams.keys()) {
    if (dilihat.has(key)) return false;
    dilihat.add(key);
    if (!/^utm_(source|medium|campaign|term|content|id)$/.test(key) && !boleh.includes(key)) return false;
  }
  return true;
}

export function alamat(s) {
  if (typeof s!=='string' || !/^https?:\/\/[^/?#]/i.test(s) || /[\s\\<>\u0000-\u001f]/.test(s)) return null;
  try {
    const u=new URL(tanpaPembungkus(s));
    if (u.username || u.password) return null;
    if (!u.port && /^(?:www\.)?pixiv\.net$/.test(u.hostname)) return identitasPixiv(u);
    return u.port || u.hash ? u.href : identitasPlatform(u) ?? profilUrl(u) ?? u.href;
  } catch { return null; }
}

// ID tetap string, termasuk angka panjang. Subhalaman koleksi bukan profil.
function identitasPixiv(u) {
  if (u.hash) return u.href;
  const m=u.pathname.match(/^\/(?:[a-z]{2}\/)?(users|artworks)\/(\d+)\/?$/);
  if (m) {
    if (!parameterBoleh(u)) return u.href;
    return m[1]==='users' ? `pixiv:${m[2]}` : `pixiv-karya:${m[2]}`;
  }
  const profil=u.pathname==='/member.php';
  if (!profil && u.pathname!=='/member_illust.php') return u.href;
  const ids=u.searchParams.getAll(profil?'id':'illust_id');
  if (!parameterBoleh(u,...(profil?['id']:['illust_id','mode']))) return u.href;
  if (ids.length!==1 || !/^\d+$/.test(ids[0])) return u.href;
  if (profil) return `pixiv:${ids[0]}`;
  const modes=u.searchParams.getAll('mode');
  if (modes.length && (modes.length!==1 || modes[0]!=='medium')) return u.href;
  return `pixiv-karya:${ids[0]}`;
}

// Hanya abaikan parameter berbagi yang dikenal. Waktu, daftar putar, komentar,
// slide, filter dan parameter asing tetap memakai URL lengkap agar tidak hilang.
function identitasPlatform(u) {
  const host=u.hostname.replace(/^www\.(?=(?:youtube|twitter|x|instagram|pinterest|github|artstation)\.com$)/,'');
  const path=u.pathname;
  function hanya(...boleh) {
    return parameterBoleh(u,...boleh);
  }
  let m;
  switch (host) {
    case 'youtube.com': case 'm.youtube.com': case 'youtu.be': {
      if (host!=='youtu.be' && path==='/watch') {
        const ids=u.searchParams.getAll('v');
        if (ids.length===1 && /^[\w-]{11}$/.test(ids[0]) && hanya('v','si','feature')) return `yt-video:${ids[0]}`;
        break;
      }
      m=host==='youtu.be' ? path.match(/^\/([\w-]{11})\/?$/) : path.match(/^\/(?:shorts|embed|live)\/([\w-]{11})\/?$/);
      if (m && hanya('si','feature')) return `yt-video:${m[1]}`;
      break;
    }
    case 'x.com': case 'twitter.com': case 'mobile.twitter.com':
      m=path.match(/^\/(?:[a-zA-Z0-9_]{1,15}|i\/web)\/status\/(\d+)\/?$/);
      if (m && hanya('s','t','ref_src')) return `x-post:${m[1]}`;
      break;
    case 'instagram.com':
      m=path.match(/^\/(?:p|reel|tv)\/([\w-]+)\/?$/);
      if (m && hanya('igsh','igshid')) return `ig-media:${m[1]}`;
      break;
    case 'pinterest.com':
      m=path.match(/^\/pin\/(\d+)\/?$/);
      if (m && hanya()) return `pin:${m[1]}`;
      break;
    case 'github.com':
      m=path.match(/^\/([\w-]+)\/([\w.-]+)\/?$/);
      if (m && !/^(?:orgs|users|settings|topics|marketplace|collections|features|search|sponsors|explore|apps|login|notifications|enterprise|organizations|account|codespaces|events|site|security|about|pricing|new)$/i.test(m[1]) && hanya()) {
        const repo=m[2].replace(/\.git$/i,'');
        if (repo) return `gh-repo:${m[1].toLowerCase()}/${repo.toLowerCase()}`;
      }
      break;
    case 'open.spotify.com':
      m=path.match(/^\/(?:intl-[a-z]{2}\/)?(track|artist|album|playlist|episode|show)\/([A-Za-z0-9]{22})\/?$/);
      if (m && hanya('si')) return `spotify-${m[1]}:${m[2]}`;
      break;
    case 'danbooru.donmai.us':
      m=path.match(/^\/posts\/(\d+)\/?$/);
      if (m && hanya()) return `danbooru-post:${m[1]}`;
      break;
    case 'artstation.com':
      m=path.match(/^\/artwork\/([a-zA-Z0-9]+)\/?$/);
      if (m && hanya()) return `artstation-work:${m[1]}`;
      break;
  }
}

/* 19K.6 — Profil adalah identitas tersendiri, bukan bukti bahwa dua akun
   lintas platform milik orang yang sama. Hanya rute yang jelas yang dipakai. */
const RESERVED_PROFIL={
  x:new Set('status home explore notifications messages settings login signup search i intent share download about privacy terms help ads business creator analytics security en id compose tweet repost follow followers following verified account logout recover password support contact blog careers news press legal cookies accessibility developers api'.split(' ')),
  instagram:new Set('p reel reels tv live stories explore accounts account api web login signup direct activity search developer about blog press terms privacy help en id contact support status news advertising business creators meta facebook whatsapp threads logout auth policies cookies accessibility legal'.split(' ')),
  github:new Set('orgs users settings topics marketplace collections features search sponsors explore apps login notifications enterprise organizations account codespaces events site security about pricing new signup join blog careers customer-stories team contact support status news press legal cookies accessibility developers api product products solutions resources docs documentation actions packages copilot advisories'.split(' ')),
  artstation:new Set('artwork artworks artist artists profile profiles search market jobs learning blog about privacy terms help login signup en id communities community challenges contests job shop store products courses tutorials contact support status news press developers api explore discover logout account settings cookies'.split(' ')),
  pinterest:new Set('pin pins board boards profile profiles user users search ideas resource about business login signup explore topics shop build saved settings privacy terms guidelines careers press ads developer api help policy en id blog contact support status news advertising creators tool tools download mobile web logout account auth cookies legal'.split(' ')),
};
const DETAIL_PROFIL={
  pixiv:['Pixiv','Pixiv'], 'x-profil':['X / Twitter','Profil'],
  'yt-handle':['YouTube','Profil'], 'yt-channel':['YouTube','Profil'],
  'ig-profil':['Instagram','Profil'], 'gh-profil':['GitHub','Profil'],
  'spotify-artist':['Spotify','Artis'], 'danbooru-profil':['Danbooru','Profil'],
  'artstation-profil':['ArtStation','Profil'], 'pin-profil':['Pinterest','Profil'],
};
function profilUrl(u) {
  const host=u.hostname.replace(/^www\./,''), path=u.pathname;
  const hanya=(...boleh)=>parameterBoleh(u,...boleh);
  let m;
  switch (host) {
    case 'x.com': case 'twitter.com': case 'mobile.twitter.com':
      m=path.match(/^\/([a-zA-Z0-9_]{1,15})\/?$/);
      if (m && !RESERVED_PROFIL.x.has(m[1].toLowerCase()) && hanya('s','t','ref_src')) {
        return `x-profil:${m[1].toLowerCase()}`;
      }
      break;
    case 'youtube.com': case 'm.youtube.com':
      m=path.match(/^\/(@[a-zA-Z0-9._-]+)\/?$/);
      if (m && hanya('si','feature')) return `yt-handle:${m[1].slice(1).toLowerCase()}`;
      m=path.match(/^\/channel\/(UC[a-zA-Z0-9_-]{22})\/?$/);
      if (m && hanya('si','feature')) return `yt-channel:${m[1]}`;
      break;
    case 'instagram.com':
      m=path.match(/^\/([a-zA-Z0-9._]{1,30})\/?$/);
      if (m && !RESERVED_PROFIL.instagram.has(m[1].toLowerCase()) && hanya('igsh','igshid')) {
        return `ig-profil:${m[1].toLowerCase()}`;
      }
      break;
    case 'github.com':
      m=path.match(/^\/([a-zA-Z0-9-]{1,39})\/?$/);
      if (m && !RESERVED_PROFIL.github.has(m[1].toLowerCase()) && hanya()) {
        return `gh-profil:${m[1].toLowerCase()}`;
      }
      break;
    case 'danbooru.donmai.us':
      m=path.match(/^\/users\/(\d+)\/?$/);
      if (m && hanya()) return `danbooru-profil:${m[1]}`;
      break;
    case 'artstation.com':
      m=path.match(/^\/([a-zA-Z0-9_-]+)\/?$/);
      if (m && !RESERVED_PROFIL.artstation.has(m[1].toLowerCase()) && hanya()) {
        return `artstation-profil:${m[1].toLowerCase()}`;
      }
      break;
    case 'pinterest.com':
      m=path.match(/^\/([a-zA-Z0-9_]+)\/?$/);
      if (m && !RESERVED_PROFIL.pinterest.has(m[1].toLowerCase()) && hanya()) {
        return `pin-profil:${m[1].toLowerCase()}`;
      }
      break;
  }
  return null;
}

// Metadata hanya untuk kunci profil; URL karya/postingan tidak ikut ter-resolusi.
export function identitasDariKunci(kunci) {
  if (typeof kunci!=='string') return null;
  const i=kunci.indexOf(':'), detail=DETAIL_PROFIL[kunci.slice(0,i)];
  if (!detail) return null;
  return {kunci,platform:detail[0],tipe:detail[1],nilai:kunci.slice(i+1),profil:true};
}
export function identitasProfil(s) {
  return identitasDariKunci(alamat(s));
}

// Kueri platform eksplisit; username tanpa platform tetap memakai ruang nama 19K.5.
export function kunciProfilDariKueri(body) {
  const m=String(body??'').trim().match(/^(pixiv|x|twitter|youtube|instagram|github|spotify|danbooru|artstation|pinterest)(?:\s*[:]\s*|\s+)(.+)$/iu);
  if (!m) return null;
  const platform=m[1].toLowerCase();
  const nilai=m[2].trim().replace(/^@/,'');
  const gagal=()=>({galat:true});
  if (!nilai || nilai.length>160 || /https?:\/\//i.test(nilai)) return gagal();
  switch (platform) {
    case 'pixiv': return /^\d+$/.test(nilai)?`pixiv:${nilai}`:gagal();
    case 'x': case 'twitter':
      return /^[a-zA-Z0-9_]{1,15}$/.test(nilai) && !RESERVED_PROFIL.x.has(nilai.toLowerCase())?`x-profil:${nilai.toLowerCase()}`:gagal();
    case 'youtube': {
      const channel=nilai.match(/^(?:channel\s+)?(UC[a-zA-Z0-9_-]{22})$/iu);
      if (channel) {
        if (!channel[1].startsWith('UC')) return gagal();
        return `yt-channel:${channel[1]}`;
      }
      const handle=nilai.match(/^([a-zA-Z0-9._-]+)$/);
      if (handle && !/^channel$/iu.test(handle[1])) return `yt-handle:${handle[1].toLowerCase()}`;
      return gagal();
    }
    case 'instagram':
      return /^[a-zA-Z0-9._]{1,30}$/.test(nilai) && !RESERVED_PROFIL.instagram.has(nilai.toLowerCase())?`ig-profil:${nilai.toLowerCase()}`:gagal();
    case 'github':
      return /^[a-zA-Z0-9-]{1,39}$/.test(nilai) && !RESERVED_PROFIL.github.has(nilai.toLowerCase())?`gh-profil:${nilai.toLowerCase()}`:gagal();
    case 'spotify': {
      const id=nilai.match(/^(?:artist\s+)?([A-Za-z0-9]{22})$/iu);
      return id?`spotify-artist:${id[1]}`:gagal();
    }
    case 'danbooru': return /^\d+$/.test(nilai)?`danbooru-profil:${nilai}`:gagal();
    case 'artstation':
      return /^[a-zA-Z0-9_-]+$/.test(nilai) && !RESERVED_PROFIL.artstation.has(nilai.toLowerCase())?`artstation-profil:${nilai.toLowerCase()}`:gagal();
    case 'pinterest':
      return /^[a-zA-Z0-9_]+$/.test(nilai) && !RESERVED_PROFIL.pinterest.has(nilai.toLowerCase())?`pin-profil:${nilai.toLowerCase()}`:gagal();
  }
  return gagal();
}
