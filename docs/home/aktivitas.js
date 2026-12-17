import { aktivitas } from '../core/aktivitas.js?v=20261216024527';
import { keadaan, dengar, togglePutar } from '../musik/mesin.js?v=20261216024527';
import { statusPerekam, jedaRekam, lanjutRekam } from '../rekaman/perekam.js?v=20261216024527';
import { ambilStatusFokus, toggleMulaiFokus } from './beranda-bento.js?v=20261216024527';
import { ikutiDetak } from './detak.js?v=20261216024527';

// Posisi dan total media dalam detik. Fokus juga memakai waktu berlalu.
export function statusAktivitas(jenis,s) {
  if (jenis==='musik' && s.id && ['putar','jeda','memuat'].includes(s.status)) {
    return {status:s.status==='putar'?'aktif':s.status,posisi:s.posisi,total:s.durasi};
  }
  if (jenis==='rekaman' && ['rekam','jeda','menyimpan'].includes(s.status)) {
    return {status:s.status==='rekam'?(s.terinterupsi?'jeda':'aktif'):s.status,
      posisi:s.elapsed,total:s.durasiMaksMenit*60};
  }
  if (jenis==='fokus' && s.sisaMs>0 && (s.berjalan || s.sisaMs<s.totalMs)) {
    return {status:s.berjalan?'aktif':'jeda',istirahat:s.mode==='istirahat',
      posisi:(s.totalMs-s.sisaMs)/1000,total:s.totalMs/1000};
  }
  return null;
}

let lepas;
export function mulaiAktivitas() {
  if (lepas) return lepas;
  const musik = aktivitas.daftarSumber('musik');
  const fokus = aktivitas.daftarSumber('fokus');
  const rekaman = aktivitas.daftarSumber('rekaman');
  let stopDetak;
  function bacaFokus() {
    const data = statusAktivitas('fokus',ambilStatusFokus());
    fokus.ubah(data);
    if (data?.status==='aktif') stopDetak ??= ikutiDetak(bacaFokus);
    else { stopDetak?.(); stopDetak = null; }
  }
  function bacaRekaman(e) { rekaman.ubah(statusAktivitas('rekaman',e.detail)); }
  function segarkan() {
    musik.ubah(statusAktivitas('musik',keadaan()));
    rekaman.ubah(statusAktivitas('rekaman',statusPerekam()));
    bacaFokus();
  }
  const stopMusik = dengar((_,s)=>musik.ubah(statusAktivitas('musik',s)));
  window.addEventListener('hara:perekam-update',bacaRekaman);
  document.addEventListener('bh-profil-fokus',bacaFokus);
  window.addEventListener('pageshow',segarkan);
  lepas = function tutup() {
    if (lepas!==tutup) return;
    lepas = null;
    stopMusik(); stopDetak?.();
    window.removeEventListener('hara:perekam-update',bacaRekaman);
    document.removeEventListener('bh-profil-fokus',bacaFokus);
    window.removeEventListener('pageshow',segarkan);
    musik.lepas(); fokus.lepas(); rekaman.lepas();
  };
  segarkan();
  return lepas;
}

// Jangan memulai sesi baru bila sumber sudah berakhir saat tombol disentuh.
export async function kendaliAktivitas({jenis,status}) {
  if (jenis==='musik') {
    const k = keadaan();
    if (k.status!==(status==='aktif'?'putar':'jeda')) return false;
    return togglePutar();
  }
  if (jenis==='rekaman') {
    const k = statusPerekam();
    if (k.terinterupsi || k.status!==(status==='aktif'?'rekam':'jeda')) return false;
    return status==='aktif'?jedaRekam():lanjutRekam();
  }
  if (jenis==='fokus') {
    const k = ambilStatusFokus();
    if (k.sisaMs<=1000 || statusAktivitas('fokus',k)?.status!==status) return false;
    return toggleMulaiFokus();
  }
  return false;
}
