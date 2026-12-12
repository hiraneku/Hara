/* Modul Studio Foto untuk Hara.
   Mendaftarkan rute 'foto', memasang event interaksi, dan menyediakan jembatan
   2-arah untuk mengedit gambar langsung dari Catatan. */

import { registerViews, onAfterRender, onBeforeLeave, go } from '../core/router.js?v=20261212080826';
import {
  fotoView, pasangEventFoto, segarkanSesudahRender, saatMeninggalkanFoto,
  bukaBlobKeStudio,
} from './layar.js?v=20261212080826';

let terpasang = false;

export const fotoModule = {
  id: 'foto',
  init() {
    if (terpasang) return;
    terpasang = true;
    registerViews({ foto: fotoView }, { foto: 'Studio Foto' });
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
