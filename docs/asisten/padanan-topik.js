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
    let ref=lokasi.get(k);
    if (!ref && perluas) {
      let pilih;
      for (const alternatif of kamus.get(k)||[]) {
        const calon=lokasi.get(alternatif);
        if (calon && (!ref || calon.nilai>ref.nilai)) {
          ref=calon;
          pilih=alternatif;
        }
      }
      if (pilih) via.push(`${k} → ${pilih}`);
    }
    if (!ref) return null;
    refs.push(ref);
    skor+=ref.nilai;
  }
  return {refs,via,skor};
}
