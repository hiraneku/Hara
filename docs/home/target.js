export function targetValid(data) {
  if (!Array.isArray(data)) return [];
  return data.filter(x=>typeof x?.nama==='string' && x.nama.trim() && x.nama.length<=60 &&
    Number.isInteger(x.maks) && x.maks>=1 && x.maks<=999999 &&
    Number.isInteger(x.nilai) && x.nilai>=0 && x.nilai<=x.maks).slice(0,6);
}
export function ubahTarget(data,i,delta) {
  return data.map((x,j)=>j!==i?x:{...x,nilai:Math.min(x.maks,Math.max(0,x.nilai+delta))});
}
