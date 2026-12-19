// 18A — Identitas untuk perbandingan lokal. Jangan menulis ulang isi catatan.
export const polaUrl = /https?:\/\/[^\s<>"'`“”‘’「」]+/gi;

function tanpaPembungkus(s) {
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
    return u.href;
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
