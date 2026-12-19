const nama=x=>String(x).normalize('NFC').trim().toLowerCase();
const gagal={galat:'Periksa tabel, nama kolom dan kunci baris. Target harus unik dan rumus tidak boleh ditimpa.'};
const rumus=x=>/^\s*=/.test(x);

// Kolom pertama menjadi identitas baris; jangan pernah menebak tabel tujuan.
export function editTabel(blok,awal,akhir,instruksi) {
  const sel=instruksi.match(/^ubah kolom "([^"]+)" (?:pada |untuk )?baris "([^"]+)" menjadi "([^"]+)"[.]?$/i);
  const tambah=instruksi.match(/^tambahkan (baris|kolom) "([^"]+)"[.]?$/i);
  if (!sel && !tambah) return null;
  const indeks=[];
  for (let i=awal;i<akhir;i++) if (blok[i].type==='table') indeks.push(i);
  if (indeks.length!==1) return gagal;
  const i=indeks[0], b=blok[i], lama=b.meta?.rows;
  if (!Array.isArray(lama) || !lama[0]?.length || !lama.every(r=>Array.isArray(r) && r.length===lama[0].length)) return gagal;
  const rows=lama.map(r=>r.slice());
  const header=rows[0].map(nama);
  const kunci=rows.slice(1).map(r=>nama(r[0]));
  let detail=instruksi;
  if (sel) {
    const c=header.indexOf(nama(sel[1])), r=kunci.indexOf(nama(sel[2]))+1;
    if (!nama(sel[1]) || !nama(sel[2]) || !sel[3].trim() || c<0 || !r ||
        header.lastIndexOf(header[c])!==c || kunci.lastIndexOf(kunci[r-1])!==r-1 ||
        rumus(rows[r][c]) || rumus(sel[3]) || (c===0 && kunci.some((x,j)=>j!==r-1 && x===nama(sel[3])))) return gagal;
    detail=`R${r+1}C${c+1} · ${rows[r][0]} / ${rows[0][c]}: “${rows[r][c]}” → “${sel[3]}”`;
    rows[r][c]=sel[3];
  } else if (tambah[1].toLowerCase()==='baris') {
    const data=tambah[2].split('|').map(x=>x.trim());
    if (!data[0] || data.length!==header.length || kunci.includes(nama(data[0])) || data.some(rumus)) return gagal;
    rows.push(data);
  } else {
    const label=tambah[2].trim();
    if (!label || header.includes(nama(label)) || rumus(label)) return gagal;
    rows.forEach((r,j)=>r.push(j===0?label:''));
  }
  const hasil=blok.slice();
  hasil[i]={...b,meta:{...b.meta,rows}};
  return {hasil,rincian:[`#${i} · ${detail}`]};
}
