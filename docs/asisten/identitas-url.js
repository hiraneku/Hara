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
    const profil=!u.port && /^(?:www\.)?pixiv\.net$/.test(u.hostname) && u.pathname.match(/^\/(?:[a-z]{2}\/)?users\/(\d+)\/?$/);
    return profil ? `pixiv:${profil[1]}` : u.href;
  } catch { return null; }
}
