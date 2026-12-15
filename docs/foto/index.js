/* Modul Studio Foto untuk Hara.
   Mendaftarkan rute 'foto', memasang event interaksi, dan menyediakan jembatan
   2-arah untuk mengedit gambar langsung dari Catatan. */

import { registerViews, onAfterRender, onBeforeLeave, go } from '../core/router.js?v=20261215162703';
import { daftarkanKonteksLayar } from '../core/konteks-layar.js?v=20261215162703';
import {
  fotoView, pasangEventFoto, segarkanSesudahRender, saatMeninggalkanFoto,
  bukaBlobKeStudio, keadaanStudio,
} from './layar.js?v=20261215162703';

let terpasang = false;

export const fotoModule = {
  id: 'foto',
  init() {
    if (terpasang) return;
    terpasang = true;
    registerViews({ foto: fotoView }, { foto: 'Studio Foto' });
    daftarkanKonteksLayar('foto', () => {
      const k = keadaanStudio();
      if (!k) {
        return {
          modul: 'foto',
          namaModul: 'Studio Foto',
          tab: 'galeri',
          chips: [
            { id: 'ft-preset', label: 'Saran preset warna', prompt: 'Sarankan resep warna foto sinematik hangat di Studio Foto' },
          ],
        };
      }
      return {
        modul: 'foto',
        namaModul: 'Studio Foto',
        tab: k.tabAktif || 'cahaya',
        state: {
          nama: k.nama || '',
          dimensi: `${k.lebar}×${k.tinggi}`,
          modeCatatan: Boolean(k.modeCatatan),
        },
        selection: {
          jenis: 'foto',
          id: String(k.proyekId || ''),
          judul: k.nama || 'Foto aktif',
          ekstra: { tab: k.tabAktif || 'cahaya' },
        },
        chips: [
          { id: 'ft-saran', label: 'Rekomendasi warna', prompt: 'Rekomendasikan resep warna untuk foto yang sedang diedit' },
          { id: 'ft-film', label: 'Gaya film analog', prompt: 'Sarankan preset film analog hangat untuk foto ini' },
        ],
      };
    });
    pasangEventFoto();
    onAfterRender(v => {
      if (v === 'foto') segarkanSesudahRender();
    });
    onBeforeLeave((dari, ke) => {
      if (dari === 'foto' && ke !== 'foto') saatMeninggalkanFoto();
    });
  },
};

/* Jembatan 2-arah dari editor Catatan → Studio Foto → perbarui gambar Catatan. */
export async function bukaFotoDariCatatan({ blob, nama = 'foto-catatan.jpg', onTerapkan }) {
  go('foto');
  await bukaBlobKeStudio(blob, {
    nama,
    modeCatatan: true,
    onTerapkanCatatan: onTerapkan,
  });
}
