// Anggaran per pemindaian. Periksa jam berkala, tanpa Promise per sel.
export function jadwalBaca(jam=()=>performance.now()) {
  let mulai=jam(), unit=0, batas=256;
  return () => {
    if (++unit%32 || (unit<batas && jam()-mulai<8)) return null;
    return new Promise(resolve=>setTimeout(()=>{
      mulai=jam();
      unit=0;
      batas=2048;
      resolve();
    },0));
  };
}
