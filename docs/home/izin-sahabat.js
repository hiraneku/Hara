import { panelPerilaku } from './perilaku-sahabat.js?v=20261216024527';
import { pilihanSahabat } from './mode-sahabat.js?v=20261216024527';
import { t } from '../core/i18n.js?v=20261216024527';
import { ambilPrefAsisten } from '../asisten/simpan.js?v=20261216024527';
import { agendaPadaTanggal, daftarTugasTerbuka, faseWaktuDariJam, isoDariDate } from '../asisten/rag-lokal.js?v=20261216024527';
import { keadaan } from '../musik/mesin.js?v=20261216024527';
import { laguById } from '../musik/simpan.js?v=20261216024527';

// Terpisah dari tema, preset dan berkas yang dibagikan.
const KEY = 'hara.sahabat.izin.v1';
const sumber = ['agenda','tugas','musik'];
function baca() {
  const data = JSON.parse(localStorage.getItem(KEY) ?? '{}');
  return Object.fromEntries(sumber.map(k=>[k,data?.[k]===true]));
}
function batas(pref) {
  const aktif = pref.izinKonteksHidup === true;
  return {agenda:aktif && pref.izinKalender===true,tugas:aktif,musik:aktif && pref.izinMusik===true};
}
export function izinSahabat(pref = ambilPrefAsisten()) {
  const boleh = batas(pref);
  let data;
  try { data = baca(); } catch { data = {}; }
  return Object.fromEntries(sumber.map(k=>[k,boleh[k] && data[k]===true]));
}
export function ubahIzinSahabat(k,aktif) {
  if (!sumber.includes(k) || (aktif && !batas(ambilPrefAsisten())[k])) return false;
  try {
    localStorage.setItem(KEY,JSON.stringify({...baca(),[k]:aktif===true}));
    return true;
  } catch { return false; }
}

// Jangan kumpulkan konteks obrolan lengkap untuk sekadar merender kartu.
export function konteksSahabat(waktu,pref) {
  const izin = izinSahabat(pref);
  const lc = {faseWaktu:faseWaktuDariJam(waktu.getHours())};
  if (izin.agenda) lc.agendaHariIni = agendaPadaTanggal(isoDariDate(waktu)).map(({judul,mulai,sepanjangHari})=>({judul,mulai,sepanjangHari}));
  if (izin.tugas) lc.tugasTerbuka = daftarTugasTerbuka().length;
  if (izin.musik) {
    const k = keadaan();
    if (k?.bermain && k.id) {
      const judul = laguById(k.id)?.nama || k.judul;
      if (judul) lc.musik = {sedangPutar:true,judul};
    }
  }
  return lc;
}

export function panelIzinSahabat(tema) {
  const pref = ambilPrefAsisten(), izin = izinSahabat(pref), boleh = batas(pref);
  const label = {agenda:t('Judul dan waktu agenda hari ini'),tugas:t('Jumlah tugas terbuka'),musik:t('Judul lagu yang diputar')};
  return `<fieldset class="bh-izin-sahabat"><legend>${t('Sahabat Hara')}</legend>${pilihanSahabat(tema)}${panelPerilaku()}
    <p class="bh-sh-hint">${t('Pilih data yang boleh muncul di kartu Beranda. Izin obrolan diatur terpisah di Asisten.')}</p>
    ${sumber.map(k=>`<label><span>${label[k]}${boleh[k]?'':`<small>${t('Dibatasi oleh Asisten')}</small>`}</span><input type="checkbox" data-izin-sahabat="${k}" ${izin[k]?'checked':''} ${boleh[k]?'':'disabled'}></label>`).join('')}
  </fieldset>`;
}
