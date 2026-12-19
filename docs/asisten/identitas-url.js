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

export function alamat(s) {
  if (typeof s!=='string' || !/^https?:\/\/[^/?#]/i.test(s) || /[\s\\<>\u0000-\u001f]/.test(s)) return null;
  try {
    const u=new URL(tanpaPembungkus(s));
    if (u.username || u.password) return null;
    if (!u.port && /^(?:www\.)?pixiv\.net$/.test(u.hostname)) return identitasPixiv(u);
    return u.port || u.hash ? u.href : identitasPlatform(u) ?? u.href;
  } catch { return null; }
}

// ID tetap string, termasuk angka panjang. Subhalaman koleksi bukan profil.
function identitasPixiv(u) {
  const m=u.pathname.match(/^\/(?:[a-z]{2}\/)?(users|artworks)\/(\d+)\/?$/);
  if (m) return m[1]==='users' ? `pixiv:${m[2]}` : `pixiv-karya:${m[2]}`;
  const profil=u.pathname==='/member.php';
  if (!profil && u.pathname!=='/member_illust.php') return u.href;
  const ids=u.searchParams.getAll(profil?'id':'illust_id');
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
    for (const key of u.searchParams.keys()) {
      if (!/^utm_(source|medium|campaign|term|content|id)$/.test(key) && !boleh.includes(key)) return false;
    }
    return true;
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
