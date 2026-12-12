/* Helper ringan unduh berkas & sanitasi nama berkas — dipisahkan dari
   data-io.js agar modul lain (Renamer, alat cerdas) tidak menarik 900+ LOC
   data-io/ekspor/impor saat cold start. */

import { simpanBerkasPerangkat } from '../core/unduh-berkas.js?v=20261212095459';

export const namaBerkasAman = nama => {
  const n = String(nama || '').replace(/[\\/:*?"<>|\u0000-\u001f]/g, '-')
    .replace(/\s+/g, ' ').trim().replace(/\.+$/g, '').slice(0, 120);
  return n || 'tanpa-judul';
};

export const namaHariIni = () => {
  const t = new Date();
  return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
};

/* Unduh berkas lintas platform: native MediaStore di APK Android, <a download> di web. */
export function unduh(nama, data, tipe = 'application/octet-stream') {
  return simpanBerkasPerangkat(nama, data, tipe);
}
