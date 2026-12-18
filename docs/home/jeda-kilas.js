const kunci = 'hara.kilas.jeda.v1';
export function jedaKilas(now=Date.now()) {
  try {
    const data = JSON.parse(localStorage.getItem(kunci)||'[]');
    return new Map(data.filter(x=>Array.isArray(x) && typeof x[0]==='string' &&
      (x[1]===0 || (Number.isFinite(x[1]) && x[1]>now))));
  } catch { return new Map(); }
}
export function aturKilas(aksi,id,now=Date.now()) {
  try {
    if (aksi==='kilas-pulih') localStorage.removeItem(kunci);
    else {
      if (!id || !['kilas-tunda','kilas-sembunyi'].includes(aksi)) return false;
      const data = jedaKilas(now);
      data.set(id,aksi==='kilas-tunda'?now+86400000:0);
      localStorage.setItem(kunci,JSON.stringify([...data]));
    }
    return true;
  } catch { return false; }
}
