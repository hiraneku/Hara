import { alamat, tanpaPembungkus } from './identitas-url.js?v=20261216024527';

// Kandidat eksplisit saja. Jangan menyimpulkan status jaringan dari bentuk URL.
export function* kandidatUrl(teks,pos) {
  if (pos==='href') {
    yield [teks];
    return;
  }
  yield* teks.matchAll(/\b(?:https?:|https?\/\/|www\.)[^\s<>"'`“”‘’「」]*/gi);
}

export function masalahFormat(raw) {
  if (!/^https?:\/\/[^/?#]/i.test(raw)) return 'Awalan atau domain tidak lengkap';
  const s=tanpaPembungkus(raw);
  let u;
  try { u=new URL(s); } catch { return 'Alamat tidak dapat diurai'; }
  if (u.username || u.password) return 'Kredensial di dalam URL';
  if (!alamat(raw) || /%(?![\da-f]{2})/i.test(s) || u.hostname.includes('..') || u.hostname.startsWith('.'))
    return 'Format URL perlu diperiksa';
  if (/^(?:www\.)?pixiv\.net$/.test(u.hostname)) {
    const path=u.pathname.replace(/^\/[a-z]{2}\//,'/');
    const id=path.match(/^\/(?:users|artworks)(?:\/([^/]*))?(?:\/|$)/);
    if (id && !/^\d+$/.test(id[1]||'')) return 'ID Pixiv tidak lengkap atau tidak numerik';
    if (path==='/member.php' || path==='/member_illust.php') {
      const ids=u.searchParams.getAll(path==='/member.php'?'id':'illust_id');
      if (ids.length>1) return 'ID tujuan berulang';
      if (!/^\d+$/.test(ids[0]||'')) return 'ID Pixiv tidak lengkap atau tidak numerik';
    }
  }
  if (/^(?:www\.|m\.)?youtube\.com$/.test(u.hostname) && u.pathname==='/watch') {
    const ids=u.searchParams.getAll('v');
    if (ids.length>1) return 'ID tujuan berulang';
    if (!/^[\w-]{11}$/.test(ids[0]||'')) return 'Periksa ID video YouTube';
  }
  return null;
}
