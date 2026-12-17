import { catatKabar } from './kabar.js?v=20261216024527';
import { aktivitas } from './aktivitas.js?v=20261216024527';

// Satu indikator per jenis. Jika beberapa pekerjaan bertumpuk, tampilkan yang terbaru.
const berjalan = new Map();
export async function pantauProses(jenis, kerja) {
  let grup = berjalan.get(jenis);
  if (!grup) {
    grup = { sumber:aktivitas.daftarSumber(jenis), tugas:[] };
    berjalan.set(jenis,grup);
  }
  const tugas = {status:'aktif'};
  grup.tugas.push(tugas);
  function progres(posisi,total) {
    Object.assign(tugas,{posisi,total});
    if (grup.tugas.at(-1)===tugas) grup.sumber.ubah(tugas);
  }
  progres(0,0);
  try {
    const hasil = await kerja(progres);
    if (hasil!==false && !hasil?.paused && !hasil?.conflicts?.length) catatKabar(jenis);
    return hasil;
  } catch (err) {
    catatKabar(jenis,true);
    throw err;
  } finally {
    grup.tugas.splice(grup.tugas.indexOf(tugas),1);
    if (grup.tugas.length) grup.sumber.ubah(grup.tugas.at(-1));
    else { berjalan.delete(jenis); grup.sumber.lepas(); }
  }
}
