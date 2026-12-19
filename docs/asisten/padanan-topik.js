// Hanya token topik. Jangan perluas ID, nama orang, tujuan edit, atau tag filter.
const kamus=new Map();
for (const grup of [
  ['ilustrasi','illustration','illustrations','イラスト'],
  ['seniman','artist','artists','アーティスト'],
  ['gambar','image','images','drawing','drawings','画像'],
  ['favorit','favorite','favorites','favourite','favourites','お気に入り'],
  ['referensi','reference','references','参考資料'],
  ['koleksi','collection','collections','コレクション'],
  ['proyek','project','projects','プロジェクト'],
  ['catatan','note','notes','ノート'],
  ['tautan','pranala','link','links','リンク'],
  ['foto','photo','photos','写真'],
  ['musik','music','音楽'],
  ['buku','book','books','本'],
  ['resep','recipe','recipes','レシピ'],
  ['jadwal','schedule','予定表'],
  ['tugas','task','tasks','タスク'],
  ['ide','idea','ideas','アイデア'],
  ['riset','penelitian','research','研究'],
  ['perjalanan','travel','旅行'],
  ['pengeluaran','expenses','支出'],
  ['pendapatan','income','収入'],
]) for (const k of grup) kamus.set(k,grup);

export function cocokTopik(istilah,lokasi,perluas) {
  const refs=[], via=[];
  let skor=0;
  for (const k of istilah) {
    const target=perluas?pilihToken(k,lokasi):k;
    const ref=lokasi.get(target);
    if (target!==k) via.push(`${k} → ${target}`);
    if (!ref) return null;
    refs.push(ref);
    skor+=ref.nilai;
  }
  return {refs,via,skor};
}

export function pilihToken(k,lokasi) {
  if (lokasi.has(k)) return k;
  let terbaik=k;
  for (const calon of kamus.get(k)||[]) {
    if ((lokasi.get(calon)?.nilai||0)>(lokasi.get(terbaik)?.nilai||0)) terbaik=calon;
  }
  return terbaik;
}
